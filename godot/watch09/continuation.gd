extends RefCounted

const Folio=preload("res://watch09/continuation_folio.gd")
const RIGHT=801
const WIDTH=528
const TOP=159
const BOTTOM=746
const HEADINGS={
	"today":"今日之选","journal":"旧事","stats":"随身资源","saves":"保存与读取",
	"save":"覆盖存档","load":"读取存档","undo":"撤回上一步",
	"ask":"写在页边","consent":"本次授权","offer":"页边提议"
}
const PARENT={"consent":"ask","save":"saves","load":"saves","undo":"saves"}
var _pane:="today"
var _pending:=""
var _draft:=""
var _offset:=0
var _print:=FontVariation.new()

func _init()->void:
	var font:=SystemFont.new()
	font.font_names=PackedStringArray(["Georgia","FangSong","SimSun","Microsoft YaHei"])
	_print.base_font=font
	_print.variation_embolden=.42

func reset()->void:
	_pane="today"
	_pending=""
	_draft=""
	_offset=0

func _turn(g,to:String)->void:
	if g.page!="continuation" or g.month_busy:return
	_pane=to
	g.ui.show_page("continuation")

func back(g)->void:
	if g.page!="continuation" or g.month_busy:return
	if _pane=="today":
		reset()
		g.month_exit()
	else:
		_turn(g,PARENT.get(_pane,"today"))

func _send(g,op:String,value:="")->void:
	if g.page!="continuation" or g.month_busy:return
	if op=="live" and (_pane!="consent" or not g.month.get("available",false)):return
	if op in ["ask","live","act"] and g.month.get("ending",""):return
	_pending=op
	_pane="today" # Consume consent before dispatch, including on immediate failure.
	g.month_send(op,value.strip_edges())

func _returned(g)->void:
	if not _pending:return
	if _pending in ["ask","live"]:
		if g.month_error:_pane="ask"
		elif g.month.get("offer"):_pane="offer"
	elif not g.month_error and _pending in ["load","act","undo","open"]:
		_draft=""
		_offset=0
	_pending=""

func _scroll(ui,x:int,y:int,w:int,h:int,gap:=12)->VBoxContainer:
	var area:=ScrollContainer.new()
	area.position=Vector2(x,y)
	area.size=Vector2(w,h)
	area.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	area.follow_focus=true
	ui.body.add_child(area)
	var bar:=area.get_v_scroll_bar()
	for key in ["scroll","grabber","grabber_highlight","grabber_pressed"]:
		var style:StyleBoxFlat=ui.box(Color("263d3d") if key=="scroll" else Color("75988b") if key=="grabber" else ui.GOLD)
		style.content_margin_left=7
		style.content_margin_top=8
		bar.add_theme_stylebox_override(key,style)
	var rows:=VBoxContainer.new()
	rows.custom_minimum_size.x=w-16
	rows.size_flags_horizontal=Control.SIZE_SHRINK_BEGIN
	rows.add_theme_constant_override("separation",gap)
	area.add_child(rows)
	return rows

func _words(ui,rows:VBoxContainer,words:String,px:int,color:Color,title:=false)->Label:
	if TranslationServer.get_locale().begins_with("en"):px=maxi(16,px-3)
	var l:Label=ui.label(words,0,0,int(rows.custom_minimum_size.x),0,px,color,false,title)
	if title:
		l.add_theme_font_override("font",_print)
		l.add_theme_color_override("font_shadow_color",Color("0611147f"))
		l.add_theme_constant_override("shadow_offset_y",1)
	l.add_theme_constant_override("line_spacing",9 if px>=22 else 5)
	l.reparent(rows,false)
	return l

func _rule(rows:VBoxContainer)->void:
	var line:=ColorRect.new()
	line.mouse_filter=Control.MOUSE_FILTER_IGNORE
	line.custom_minimum_size.y=1
	line.color=Color("405854")
	rows.add_child(line)

func _button(ui,txt:String,x:int,y:int,w:int,cb:Callable,gold:=false)->Button:
	var b:Button=ui.btn(txt,x,y,w,cb,gold,46,18)
	b.focus_mode=Control.FOCUS_ALL
	b.add_theme_color_override("font_disabled_color",ui.GREY)
	b.add_theme_stylebox_override("focus",ui.box(Color.TRANSPARENT,ui.GOLD))
	return b

func _left(ui,m:Dictionary)->void:
	ui.label("第",119,43,58,24,16,ui.PAPER,true)
	ui.label("%02d"%int(m.day),119,65,58,39,30,ui.PAPER,true,true)
	ui.label("日",119,105,58,24,16,ui.PAPER,true)
	ui.label("未定稿",209,78,220,42,29,ui.GOLD,false,true).add_theme_font_override("font",_print)
	var route:String={"public":"公开应到","private":"闭门应到","echo":"无人应到"}.get(m.route,"")
	ui.label(("独立样卷" if m.get("sample","") else "灰港档案馆")+" · "+route,209,121,198,31,16,ui.GREY)
	var date:Label=ui.label(m.date+"    ·    "+m.time,374,91,320,50,20,ui.SEA)
	date.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
	var rows:=_scroll(ui,112,186,586,523,19)
	var area:ScrollContainer=rows.get_parent()
	area.name="Chapter"
	rows.custom_minimum_size.y=area.size.y
	_words(ui,rows,m.title,35,ui.GOLD,true)
	for p in str(m.scene).split("\n",false):
		_words(ui,rows,p,24,ui.PAPER,true)
	if m.question:
		_rule(rows)
		_words(ui,rows,m.question,22,ui.SEA)
	var mark:=Control.new()
	mark.size_flags_vertical=Control.SIZE_EXPAND_FILL
	mark.mouse_filter=Control.MOUSE_FILTER_IGNORE
	mark.draw.connect(Folio.harbour.bind(mark))
	rows.add_child(mark)
	if _offset:area.set_deferred("scroll_vertical",_offset)
	area.get_v_scroll_bar().value_changed.connect(func(pos:float):_offset=int(pos))

func _choice(g,ui,rows:VBoxContainer,a:Dictionary)->void:
	var w:=int(rows.custom_minimum_size.x)
	var b:=_button(ui,a.label,0,0,w,_send.bind(g,"act",a.id))
	b.clip_text=false
	b.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	b.alignment=HORIZONTAL_ALIGNMENT_LEFT
	b.add_theme_font_size_override("font_size",21)
	b.custom_minimum_size.y=75
	b.reparent(rows,false)
	var note:String=a.get("hint","")
	var cost:String=a.get("cost","")
	if a.id=="death":
		cost="断环 · 致命危险"
		b.add_theme_color_override("font_color",Color("fdada1"))
		b.get_theme_stylebox("normal").bg_color=Color("080c0d")
	var amount:=0
	if cost:
		var cost_width:=ceili(ui.font.get_string_size(g.language.render(cost) if "language" in g else cost,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x)+12
		var action_width:=ceili(ui.font.get_string_size(ui.tr(a.label),HORIZONTAL_ALIGNMENT_LEFT,-1,21).x)
		if action_width+cost_width+56<=w:
			amount=cost_width+16
			var price:Label=ui.label(cost,w-amount,10,cost_width,28,17,ui.GOLD)
			price.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
			price.reparent(b,false)
		else:note=cost+("   ·   "+note if note else "")
	var extra:=0
	if note:
		var detail:Label=ui.label(note,0,0,w-34,0,17,ui.SEA)
		detail.reparent(b,false)
		extra=ceili(detail.get_minimum_size().y)+5
		detail.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
		detail.offset_left=18
		detail.offset_right=w-16
		detail.offset_top=-extra-7
		detail.offset_bottom=-7
	for key in ["normal","hover","pressed"]:
		var style:=b.get_theme_stylebox(key)
		style.content_margin_left=18
		style.content_margin_right=amount+16
		style.content_margin_top=10
		style.content_margin_bottom=extra+10

func _footer(g,ui,m:Dictionary)->void:
	for item in [["journal","旧事",111],["stats","资源",309],["saves","保存与读取",507]]:
		_button(ui,item[1],item[2],772,187,_turn.bind(g,item[0]),_pane==item[0])
	if _pane!="today":
		_button(ui,"回到正文" if not m.ending else "回到卷尾",RIGHT,772,WIDTH,_turn.bind(g,"today"))
	elif m.ending:
		_button(ui,"合上《未定稿》",RIGHT,772,WIDTH,back.bind(g),true)
	elif m.get("offer"):
		_button(ui,"另写一句",RIGHT,772,247,_turn.bind(g,"ask"))
		_button(ui,"查看提议",1062,772,267,_turn.bind(g,"offer"),true)
	else:
		var method:="本机找线索或请 SubQ 推演" if m.available else "本机免费找线索"
		_button(ui,"另写一句    ·    "+method,RIGHT,772,WIDTH,_turn.bind(g,"ask"))

func _today(g,ui,m:Dictionary)->void:
	var rows:=_scroll(ui,RIGHT,TOP,WIDTH,BOTTOM-TOP,11)
	if g.month_error:
		_words(ui,rows,g.month_error,18,ui.GOLD)
		var retry:=_button(ui,"重新读取本页",0,0,WIDTH,_send.bind(g,"open"))
		retry.custom_minimum_size.y=46
		retry.reparent(rows,false)
	elif m.notice:
		_words(ui,rows,m.notice,19,ui.SEA)
	if m.ending:
		for item in m.journal.slice(0,3):
			_words(ui,rows,item,20,ui.PAPER)
			_rule(rows)
		_words(ui,rows,"可翻看旧事，或在「保存与读取」中重读先前的书页。",18,ui.GREY)
		return
	for a in m.actions:_choice(g,ui,rows,a)

func _records(ui,m:Dictionary)->void:
	var rows:=_scroll(ui,RIGHT,TOP,WIDTH,BOTTOM-TOP,14)
	if _pane=="journal":
		if not m.journal:
			_words(ui,rows,"这几页还空着。",21,ui.GREY)
			return
		_words(ui,rows,"最近的事排在前面",17,ui.GREY)
		for item in m.journal:
			_rule(rows)
			_words(ui,rows,item,20,ui.PAPER)
	else:
		for s in m.stats:
			_words(ui,rows,s.label,18,ui.SEA)
			_words(ui,rows,str(s.value),21,ui.PAPER)
			_rule(rows)

func _saves(g,ui,m:Dictionary)->void:
	var saved:="第 %d 日"%int(m.saveDay) if m.saveDay else "尚未手动保存"
	ui.label("手动存档    /    "+saved,RIGHT,199,WIDTH,64,23,ui.GOLD)
	ui.label("当前读到第 %d 日。"%int(m.day),RIGHT,292,WIDTH,56,20,ui.GREY)
	if _pane=="saves":
		_button(ui,"保存此页",RIGHT,420,WIDTH,_turn.bind(g,"save") if m.saveDay else _send.bind(g,"save"),true)
		_button(ui,"读取存档",RIGHT,485,WIDTH,_turn.bind(g,"load")).disabled=not m.canLoad
		_button(ui,"撤回上一步",RIGHT,550,WIDTH,_turn.bind(g,"undo")).disabled=not m.canUndo
		ui.label("可连续撤回。刚才的保存、覆盖或读取也能撤回。",RIGHT,625,WIDTH,78,18,ui.SEA)
		return
	var prompt:String={
		"save":"用当前进度覆盖手动存档？上次手动保存的书页将被替换。",
		"load":"回到存档中的那一页？当前进度会被替换。",
		"undo":"撤回上一步？如果上一步是保存或读取，也会一并还原存档和进度。"
	}[_pane]
	ui.label(prompt,RIGHT,388,WIDTH,108,21,ui.PAPER)
	var yes:String={"save":"确认覆盖","load":"确认读取","undo":"确认撤回"}[_pane]
	_button(ui,yes,RIGHT,668,249,_send.bind(g,_pane))
	_button(ui,"取消",1065,668,264,back.bind(g),true)

func _ask(g,ui,m:Dictionary)->void:
	ui.label("想让维尔再查一桩什么事？",RIGHT,183,WIDTH,60,24,ui.GOLD,true)
	ui.label("最多 120 字。也可以留空，看看还有什么办法。",RIGHT,248,WIDTH,57,18,ui.GREY)
	var line:LineEdit=ui.input(RIGHT,323,WIDTH,"写下问句，请勿填写隐私")
	for key in ["normal","focus"]:
		line.get_theme_stylebox(key).content_margin_left=12
		line.get_theme_stylebox(key).content_margin_right=12
	line.max_length=120
	line.text=_draft
	line.caret_column=_draft.length()
	line.text_changed.connect(func(words:String):_draft=words)
	line.text_submitted.connect(func(words:String):_send(g,"ask",words))
	line.grab_focus()
	_button(ui,"本机提议    ·    免费    Enter",RIGHT,393,WIDTH,func():_send(g,"ask",line.text),true)
	ui.label("提议不会替你行动。看过以后，再决定是否采纳。",RIGHT,451,WIDTH,63,18,ui.SEA)
	if g.month_error:
		_words(ui,_scroll(ui,RIGHT,522,WIDTH,89),g.month_error,18,ui.GOLD)
	ui.rect(RIGHT,622,WIDTH,1,Color("405854"))
	var live:bool=m.available
	var label:="实时推演    ·    查看发送范围与计费提示" if live else "实时推演暂不可用"
	_button(ui,label,RIGHT,644,WIDTH,_preview.bind(g,line)).disabled=not live

func _preview(g,line:LineEdit)->void:
	if _pane!="ask" or g.month_busy or not g.month.get("available",false):return
	_draft=line.text
	_turn(g,"consent")

func _consent(g,ui,m:Dictionary)->void:
	ui.label("允许向 SubQ 发送一次请求？",RIGHT,165,WIDTH,54,24,ui.GOLD)
	ui.label("会发送本局的虚构历史、人物资料、镇档和下方问句。不会发送原始存档或旧聊天。",RIGHT,229,WIDTH,94,20,ui.PAPER)
	var quote:=_scroll(ui,RIGHT,347,WIDTH,149)
	_words(ui,quote,"「"+_draft.strip_edges()+"」" if _draft.strip_edges() else "（本次没有手写问句）",18,ui.SEA)
	ui.label("服务方可能留存请求并计费，失败也可能产生费用。推演可能需要几分钟。",RIGHT,504,WIDTH,85,19,ui.GOLD)
	ui.label("授权仅限这一次。核准后只会新增一份提议，是否行动由你决定。",RIGHT,592,WIDTH,79,19,ui.PAPER)
	_button(ui,"只发送这一次  ·  可能计费",RIGHT,700,294,_send.bind(g,"live",_draft)).disabled=not m.available
	_button(ui,"返回修改",1110,700,219,back.bind(g),true)

func _offer(g,ui,m:Dictionary)->void:
	var rows:=_scroll(ui,RIGHT,TOP,WIDTH,BOTTOM-TOP,16)
	if m.model:_words(ui,rows,m.model,17,ui.GREY)
	if m.notice:_words(ui,rows,m.notice,18,ui.SEA)
	_words(ui,rows,m.offer.title,25,ui.GOLD,true)
	_words(ui,rows,m.offer.text,20,ui.PAPER)
	_rule(rows)
	_words(ui,rows,"选择下方行动才会采纳。",17,ui.GREY)
	_choice(g,ui,rows,m.offer.action)

func page(g,ui)->void:
	var m:Dictionary=g.month
	ui.body.add_child(Folio.new(int(m.get("day",0))))
	if g.month_busy or not m:
		var live:=_pending=="live"
		if m:_left(ui,m)
		else:ui.label("未定稿",111,243,580,103,48,ui.GOLD,true,true)
		if g.month_busy:
			ui.label("正在等 SubQ 的回信……" if live else "正在翻阅案卷……",RIGHT,308,WIDTH,86,24,ui.PAPER,true)
			if live:ui.label("推演可能需要几分钟，无需再次提交。",RIGHT,402,WIDTH,64,18,ui.SEA,true)
		else:
			_words(ui,_scroll(ui,RIGHT,231,WIDTH,260),g.month_error if g.month_error else "暂时打不开这一卷。",21,ui.GOLD)
			_button(ui,"重新打开",RIGHT,553,256,_send.bind(g,"open"),true)
			_button(ui,"合卷   Esc",1073,553,256,back.bind(g))
		return
	_returned(g)
	if (_pane=="offer" and not m.get("offer")) or (m.ending and _pane in ["offer","ask","consent"]):_pane="today"
	_left(ui,m)
	var heading:String="卷尾手记" if m.ending and _pane=="today" else HEADINGS[_pane]
	ui.label(heading,RIGHT,81,352,50,29,ui.GOLD,false,true).add_theme_font_override("font",_print)
	_button(ui,"合卷   Esc" if _pane=="today" else "返回   Esc",1189,82,140,back.bind(g))
	_footer(g,ui,m)
	match _pane:
		"today":_today(g,ui,m)
		"journal","stats":_records(ui,m)
		"saves","save","load","undo":_saves(g,ui,m)
		"ask":_ask(g,ui,m)
		"consent":_consent(g,ui,m)
		"offer":_offer(g,ui,m)
