extends Control

const Letter=preload("res://watch09/letter.gd")
const Chart=preload("res://watch09/chart.gd")
const Pocket=preload("res://watch09/pocket.gd")
const MarginPage=preload("res://watch09/margin.gd")
const INK=Color("0d1b1ef7")
const GOLD=Color("edc889")
const PAPER=Color("f1ebd6")
const SEA=Color("9dd1c3")
const GREY=Color("afbfba")
const RETURN_NOTE="退件簿上那道回执号竟早在昨日便已入账，而那截红线末梢，赫然打着邮局惯用的退件结。"
var g
var watch=preload("res://watch09/first_watch.gd").new()
var sv=preload("res://watch09/second_voice.gd").new()
var font:=SystemFont.new()
var serif:=SystemFont.new()
var body:=Control.new()
var banner:Label
var remaining:=0.
var marker:Label
var tag:Label
var goal:Label
var route:Label
var location:Label
var prompt:Button
var watch_button:Button
var pointer:Label
var watch_face:Control
var letter:SubViewportContainer
var stamp:Label
var examine:Button
var lamp:Button
var flip:Button
var count:Label
var mail_button:Button
var margin_page:=MarginPage.new()
var margin_button:Button
var margin_warning:Button
var mail_id:=""
var echo_id:=""
var reading_echoes:=false
var seen_echoes:={}
var reply:LineEdit
var reply_to:=""
var reply_line:Label
var d:Dictionary:
	get:return g.data

func init(game)->void:
	g=game
	watch.setup(self)
	sv.setup(self)
	size=Vector2(1440,900)
	mouse_filter=MOUSE_FILTER_IGNORE
	font.font_names=PackedStringArray(["Microsoft YaHei UI","Microsoft YaHei","DengXian"])
	serif.font_names=PackedStringArray(["Georgia","FangSong","SimSun"])
	add_child(body)
	body.size=size
	body.mouse_filter=MOUSE_FILTER_IGNORE
	banner=label("",185,697,1070,80,21,PAPER,true)
	body.remove_child(banner)
	add_child(banner)
	banner.add_theme_stylebox_override("normal",box(Color("091518ef")))
	banner.hide()

func box(color:Color,edge:=Color.TRANSPARENT)->StyleBoxFlat:
	var s:=StyleBoxFlat.new()
	s.bg_color=color
	if edge.a>0:
		s.border_color=edge
		s.border_width_left=3
	return s

func rect(x:int,y:int,w:int,h:int,c:Color)->void:
	var a:=ColorRect.new()
	a.position=Vector2(x,y)
	a.size=Vector2(w,h)
	a.color=c
	a.mouse_filter=MOUSE_FILTER_IGNORE
	body.add_child(a)

func label(words:String,x:int,y:int,w:int,h:int,px:=21,color:=PAPER,mid:=false,title:=false)->Label:
	var a:=Label.new()
	a.position=Vector2(x,y)
	a.size=Vector2(w,h)
	a.text=words
	a.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	if mid:a.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	a.add_theme_font_override("font",serif if title else font)
	a.add_theme_font_size_override("font_size",px)
	a.add_theme_color_override("font_color",color)
	a.add_theme_color_override("font_shadow_color",Color("000000bf"))
	a.add_theme_constant_override("shadow_offset_y",2)
	a.add_theme_constant_override("line_spacing",5)
	a.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	a.mouse_filter=MOUSE_FILTER_IGNORE
	a.set_meta("point",px)
	a.set_meta("box_height",h)
	a.set_meta("box_width",w)
	body.add_child(a)
	return a

func btn(txt:String,x:int,y:int,w:int,cb:Callable,accent:=false,h:=50,px:=20)->Button:
	var a:=Button.new()
	a.text=txt
	a.clip_text=true
	a.position=Vector2(x,y)
	a.size=Vector2(w,h)
	a.add_theme_font_override("font",font)
	a.add_theme_font_size_override("font_size",px)
	a.add_theme_color_override("font_color",GOLD if accent else PAPER)
	a.add_theme_color_override("font_hover_color",Color.WHITE)
	a.add_theme_stylebox_override("normal",box(Color("433927eb") if accent else Color("192e30ed"),GOLD if accent else Color("416562")))
	a.add_theme_stylebox_override("hover",box(Color("3c5958"),SEA))
	a.add_theme_stylebox_override("pressed",box(Color("456865"),PAPER))
	a.add_theme_stylebox_override("disabled",box(Color("172628")))
	a.focus_mode=FOCUS_NONE
	a.mouse_default_cursor_shape=CURSOR_POINTING_HAND
	a.pressed.connect(cb)
	a.set_meta("point",px)
	a.set_meta("box_height",h)
	a.set_meta("box_width",w)
	body.add_child(a)
	return a

func input(x:int,y:int,w:int,tip:String)->LineEdit:
	var a:=LineEdit.new()
	a.position=Vector2(x,y)
	a.size=Vector2(w,50)
	a.placeholder_text=tip
	a.max_length=180
	a.add_theme_font_override("font",font)
	a.add_theme_font_size_override("font_size",20)
	a.add_theme_stylebox_override("normal",box(Color("24373a")))
	a.add_theme_stylebox_override("focus",box(Color("32484b"),SEA))
	body.add_child(a)
	return a

func notice(s:String,t:=4.)->void:
	remaining=t if s else 0.
	banner.position.y=811 if g.page in ["talk","agency","ai","margin","book"] else (413 if g.page in ["tide","works","copy","listening","cape"] else 658 if g.tide.local(g) or g.works.active(g) or g.cape.active(g) else 697)
	var shifted:bool=d.has("folio") and not g.page
	var ledger:bool=d.has("folio") and g.page in ["talk","notes","agency","offers","cover","history","chapters","hours","friends"]
	banner.position.x=577 if shifted else 185
	if ledger:banner.position.y=8
	if shifted:banner.position.y=666
	var wide:int=812 if shifted else 1070
	var high:int=53 if ledger else (95 if shifted else 80)
	banner.size=Vector2(wide,high)
	banner.set_meta("box_width",wide)
	banner.set_meta("box_height",high)
	banner.add_theme_font_size_override("font_size",18 if ledger else 20)
	banner.text=s
	banner.visible=remaining>0

func tick_notice(delta:float)->void:
	if remaining<=0:return
	remaining-=delta
	banner.visible=remaining>0

func panel(title:String,section:String,x:=284,w:=872)->void:
	rect(0,0,1440,900,Color("06141680"))
	rect(x,89,w,719,INK)
	rect(x,89,90,3,GOLD)
	label(section,x+42,117,w-220,34,17,SEA)
	label(title,x+42,159,w-165,54,37,GOLD,false,true)
	var back_button:=btn("返回  Esc",x+w-156,121,114,g.back,false,40,16)
	if g.page=="council" and g.shift_locked():back_button.disabled=true
	rect(x+42,235,w-84,1,Color("4f655d"))

func show_page(page:String)->void:
	notice("")
	# Keep the editor itself alive while the same person deliberates. This also
	# preserves focus, selection and in-progress IME input across full updates.
	if page!="talk" or reply_to!=g.talking:
		reply=null
		reply_to=""
	reply_line=null
	for n in body.get_children():
		if n==reply:continue
		body.remove_child(n)
		n.queue_free()
	if page=="friends" and d.has("folio"):
		watch.friends.page()
		return
	if page=="voice":
		sv.page()
		return
	if d.has("folio"):
		if watch.timepiece.checking and page in ["book","filed"]:
			watch.timepiece.double_check()
			return
		if page in watch.DESKS:
			watch.ledger()
			return
		match page:
			"primer":
				watch.teaching()
				return
			"cover":
				watch.timepiece.cover()
				return
			"hours":
				watch.timepiece.schedule()
				return
			"chapters":
				watch.writing.page()
				return
			"history":
				journal()
				return
			"travel":
				watch.chart.travel()
				return
	if page in g.wards.PAGES:
		g.wards.page(g,self)
		return
	if page in g.lodgings.BUSINESS:
		g.lodgings.page(g,self)
		return
	match page:
		"boot","offline","menu":start(page)
		"film":return
		"door":
			rect(0,0,1440,64,INK)
			rect(0,830,1440,70,INK)
			label("东街三号    /    "+d.time,52,838,900,54,21,GOLD)
			btn("略过   Esc",1247,844,154,g.back,false,42,18)
		"":hud()
		"clock":
			watch_face=Pocket.new()
			body.add_child(watch_face)
			var target:Dictionary=d.boundary
			watch_face.setup(g.visual_ms,g.pace,int(target.atMs),target.name,target.detail,target.get("kind",""))
			watch_face.changed.connect(g.choose_pace)
			watch_face.skip.connect(g.skip_to_event)
			watch_face.cancelled.connect(g.back)
			if d.has("folio"):watch.timepiece.dial()
		"letter":letter_page()
		"tide":g.tide.page(g,self)
		"cape":g.cape.page(g,self)
		"works","copy","listening":g.works.page(g,self)
		"deduce":deduction()
		"book":book()
		"saves":g.saves.page(g,self)
		"archive":g.archive.page(g,self)
		"margin":margin_page.show(self,d.margin)
		"notes":journal()
		"thread":street_messages()
		"map":map()
		"overlook":
			var bird=preload("res://watch09/overlook.gd").new()
			body.add_child(bird)
			bird.begin(g,font)
			if d.has("folio"):watch.chart.watch(bird)
			rect(39,36,447,83,INK)
			label("书外之眼    /    灰港",62,42,423,39,23,GOLD)
			label("只能看见记下的行迹，隔墙听不见私语。",62,80,417,32,17,GREY)
			rect(39,810,764,55,INK)
			label("WASD 平移      Q / E 旋转      滚轮缩放     ·     青圈所示即维尔所在",53,815,744,45,19,PAPER)
			btn("落回街面    T",1173,810,217,g.back,true)
		"travel":travel()
		"pause","restart":pause(page)
		"ai":ai_options()
		"access":g.access.show_panel(self)
		"agency":mail()
		"council":
			if g.busy and g.sent.get("type")=="shift_read":
				panel("正在核对本机记录","三日会商    /    等待本机回执",200,1040)
				label("实时回执中断，先前的请求可能已计费。",242,335,956,80,26,GOLD,true)
				label("只读取本班进度，不会再次发送卷宗。镇上的钟已暂停。",242,448,956,70,20,SEA,true)
			else:g.council.page(g,self)
		"talk":talk()
		"cases":case_page()
		"report":report()
		"credits":credits()
		"samples":sample_books()
		"continuation":g.continuation.page(g,self)

func start(page:String)->void:
	rect(0,0,1440,900,Color("0c1d21"))
	for i in 19:
		rect(1000+i*16,195+i*8,1,468-i*16,Color("395456"))
	for i in 7:
		rect(945,355+16*i,360,1,Color("996f47"))
	label("G R E Y H A V E N      /      1 8 9 7",145,154,710,43,21,SEA,false,true)
	if page=="menu":btn("中文   /   F2" if g.language.english else "English    /    F2",1080,130,200,g.switch_language,false,46,18).auto_translate_mode=Node.AUTO_TRANSLATE_MODE_DISABLED
	label("灰港 · 第十三声钟",140,210,880,103,72,PAPER,false,true)
	var trial:String={"hall":"市政厅","works":"工厂侧门","cape":"鸦嘴岬"}.get(g.site_trial,"北堤" if g.tide_trial else "")
	if g.shift_id:trial="三日会商 "+g.shift_id
	label(trial+"试走     /     独立存档" if trial else ("0.15.0　旧交" if d.has("folio") else "0.12.1　口信与脚步" if d.has("lamp") else "第四版 · 谁替谁出面" if g.study==4 else "第一卷     /     档案馆轮值官"),146,325,800,57,28,GOLD)
	if page=="menu":
		if g.study==4:btn("Model settings" if g.language.english else "模型与密钥设置",644,718,320,g.access.enter,false,50,19)
		var fresh:bool=int(d.revision)==0 and d.turn==0
		if g.shift_id:
			label("十月三十一日。三个人想请你出面，今天的申复席却只有一个。",147,403,805,75,24)
			btn("打开会商记录    /    "+d.time,145,520,450,g.begin,true,62,22)
			btn("重新演练本案",145,596,450,g.open.bind("restart"))
			btn("读取存档   /   检查点",644,520,320,g.saves.enter.bind(g),false,62,20).disabled=d.saves.is_empty()
			btn("退出",145,660,450,g.quit_game)
			label("U 看会商    ·    R 来函    ·    G 页边    ·    默认离线回放",146,786,975,35,17,GREY)
			return
		label("鸦嘴井停采十三年，昨天却有人在旧井口签了一张借绳单。" if g.site_trial=="cape" else g.works.opening(g) if g.site_trial else "昨日，诺拉把反字寄到了码头。今晨，一条救生艇搁浅了。" if g.tide_trial else "一封寄给亡友的信，比他的死讯迟到了整整十三年。",147,403,780,75,25)
		btn("启封借调令    /    观看序章" if fresh else ("走进"+trial+"    /    " if g.site_trial and not d.revision else "走上北堤    /    " if g.tide_trial and not d.revision else "续查旧卷    /    ")+d.time,145,520,450,g.play_film.bind(0) if fresh else g.begin,true,62,23)
		if fresh:btn("略过序章，径入档案馆",145,596,450,g.begin)
		else:
			btn("重看序章",145,596,212,g.play_film.bind(0))
			btn("另起新卷",383,596,212,g.open.bind("restart"))
		btn(ai_title(),145,657,450,g.open.bind("ai"))
		btn("退出",145,718,450,g.quit_game)
		if d.has("saves"):
			btn("读取存档   /   检查点",644,520,320,g.saves.enter.bind(g),false,62,20).disabled=d.saves.is_empty()
			btn("开启配乐" if g.score.muted else "关闭配乐",644,596,320,toggle_music)
			if not g.tide_trial and g.site_trial=="":
				btn("文字续篇   /   第四日至三十日",644,657,320,g.open.bind("samples"),true,50,19)
		label("简体中文    /    本机保存案卷    /    每次启动默认使用本地模式",146,786,975,35,17,GREY)
	elif page=="offline":
		label("案卷匣暂未接通，眼下还打不开这卷旧档。",145,405,650,60)
		btn("重新连接",145,497,241,g.send.bind({}),true)
		btn("退出",407,497,150,g.quit_game)
	else:label("正在启封旧卷……",145,490,610,60)

func hud()->void:
	rect(36,32,442,106,Color("09181acc"))
	rect(36,32,3,106,GOLD)
	location=label("",55,40,414,35,18,SEA)
	goal=label("",55,75,416,49,21,PAPER)
	route=label("",44,145,680,42,18,GOLD)

	marker=label("◇",0,0,46,46,34,GOLD,true)
	tag=label("",0,0,356,46,20,GOLD,true)
	tag.add_theme_stylebox_override("normal",box(Color("0d1b1ee1")))
	rect(717,448,6,4,Color("ffedbec0"))
	watch_button=btn("C   怀表",1206,32,191,g.open.bind("clock"),false,48,18)
	pointer=label("",1107,82,289,38,16,PAPER,true)
	prompt=btn("F   观察",44,814,293,g.observe,true,47,19)
	btn("E   交谈",347,814,118,g.contact,false,47,18)
	mail_button=btn("",474,814,156,g.open.bind("agency"),true,47,18)
	if d.has("lamp") and d.turn<7:btn("N   住处",638,814,116,g.open.bind("lodgings"),false,47,18)
	if d.has("margin"):
		margin_button=btn("",762,814,165,g.open.bind("offers" if d.has("folio") else "margin"),false,47,18)
		refresh_margin()
	btn("B   撰写篇章" if d.has("folio") else "B   未定稿",935,814,145,g.book,false,47,18)
	btn("J   手记",1088,814,110,g.open.bind("notes"),false,47,18)
	btn("M   地图",1206,814,110,g.open.bind("map"),false,47,18)
	btn("Ⅱ",1324,814,73,g.open.bind("pause"),false,47,18)
	g.yard.hud(g,self)
	g.tide.hud(g,self)
	g.works.hud(g,self)
	g.cape.hud(g,self)
	sv.hud()
	if d.has("folio") and not g.yard.inside(g) and not g.yard.pinned and not g.tide.pinned and not g.works.pinned and not g.cape.pinned and not g.wards.pin:watch.lesson()
	tick()

func task()->String:
	if sv.aim and sv.goal().is_finite():return "Z   "+sv.spot(sv.aim).get("name","调查现场")
	if d.get("folio",{}).get("tracked","")=="table":return watch.friends.objective()
	if d.get("folio",{}).get("tracked",""):return watch.get_task(d.folio.tracked).get("title","")
	if d.has("council") and d.turn==6:
		if d.council.open:return "U    查看三人的会商提议"
		if d.council.active and d.council.eligible:return "U 接济单    /    B 寄出请柬"
	if d.get("lamp",{}).get("plan") and d.turn>=2 and d.turn<7:return "Q    "+d.lamp.plan.title
	if not d.turn:
		if d.marks.size()<3:return "验看案头来信    ·    %d / 3"%d.marks.size()
		if d.tail.stage<4:return "C 立即等副联    /    也可跟随诺亚"
		if not d.inferred:return "B    翻开未定稿，比对交接记录"
		if not d.order:return "B    翻开未定稿，斟酌投递时刻"
		return "B 等邮局封袋    /    可去东街旁观"
	if d.turn==1 and d.deadline.kind!="receipt" and d.where=="east" and g.field.people.get("noah",{}).get("story",false):
		return "Q 找诺亚  ·  E 商量送信  /  B 等候"
	if d.turn==1:return "B    候邮局送来投递回执" if d.deadline.kind=="receipt" else "B 等至 "+d.expectedDelivery+"    /    可去东街旁观"
	if g.has_appointment():
		var who:String="诺亚" if d.visit.actorId=="noah" else "玛莎"
		return "%s前   ·   %s在%s等你"%[d.visitDeadline,who,g.NAMES[d.visit.place]]
	if d.has("lamp") and d.lamp.filed:
		if d.turn==6:return "B  等到点名前    /    仍可调查"
		return "N  去住处休息    /    仍可调查"
	var lead:Dictionary=d.get("guide",{})
	if lead.get("id",""):
		return ("Q 对准 · E " if d.where==lead.place else "M "+g.NAMES[lead.place]+" · ")+lead.action
	if d.turn==2:
		if d.visit and d.visit.status not in ["checked","heard"]:return "%s有人相约，E 当面一谈"%g.NAMES[d.visit.place]
		return "回档案馆案头，B 核算夜班津贴"
	if d.turn==7:return "回档案馆案头，B 主持纪念点名"
	return "B    "+d.title

func tick()->void:
	var field=g.field
	var ms:int=g.visual_ms
	refresh_mail_button()
	watch_button.text="C   怀表    ×%d"%g.pace
	pointer.text="Tab  显示指针" if g.looking else "Tab  恢复转向"
	if field.winded and Input.is_key_pressed(KEY_SHIFT):pointer.text="疲惫    N 休息"
	location.text="%s     /     %s     ·     %02d:%02d:%02d"%[g.wards.neighbourhood(g),"10 月 %d 日"%(29+int(ms/86400000)) if ms<259200000 else "11 月 1 日",int(ms/3600000)%24,int(ms/60000)%60,int(ms/1000)%60]
	goal.text=task()
	var p:Vector2=g.bearing()
	marker.hide()
	route.text=""
	if p.is_finite():
		var delta:=p-Vector2(field.feet)
		var a:float=wrapf(atan2(-delta.x,-delta.y)-field.cam.rotation.y,-PI,PI)
		var dir:="前方" if absf(a)<.36 else ("身后" if absf(a)>2.48 else ("左侧" if a>0 else "右侧"))
		if delta.length()>3. or (d.marks.size()==3 and d.tail.stage<4 and not field.tail_ready()):
			route.text="%s%s  ·  %d 米      Q 指路    /    WASD 漫步"%["路口  " if p!=g.point_at() else "",dir,roundi(delta.length())]
		var pos:=Vector3(p.x,field.town.floor_at(p)+(1.03 if g.in_reach() else 2.25),p.y)
		if not field.cam.is_position_behind(pos) and delta.length()>.45:
			var xy:Vector2=field.cam.unproject_position(pos)
			marker.position=xy-Vector2(23,23)
			marker.visible=Rect2(30,85,1380,696).has_point(xy)
	var target:Dictionary=field.target_info()
	tag.visible=not target.is_empty()
	if tag.visible:
		tag.text=target.name if target.name==target.job else target.name+"   /   "+target.job
		tag.position=Vector2(clampf(target.screen.x-178,16.,1068.),clampf(target.screen.y-45,145.,654.))
		marker.visible=marker.visible and target.id!="noah"
	prompt.text="F   验看托马斯的信" if g.in_reach() else ("F   此处已勘查" if field.zone() in d.inspected else "F   勘查"+g.cape.district(g))
	if d.marks.size()==3 and d.tail.stage<4 and g.sight_time>0.:prompt.text="正暗中记下诺亚的举动…"
	if d.cases:prompt.text="F   此处另藏眉目"
	g.yard.paint(g,self)
	g.tide.paint(g,self)
	g.works.paint(g,self)
	g.cape.paint(g,self)
	g.wards.display(g,self)

func letter_page()->void:
	panel("致托马斯·里德的退信","市政档案馆     /     只验外封，切勿拆缄",68,1304)
	letter=Letter.new()
	letter.position=Vector2(98,248)
	letter.size=Vector2(798,461)
	body.add_child(letter)
	count=label("",930,270,392,50,22,SEA)
	stamp=label("",930,330,378,210,21,PAPER)
	flip=btn("翻到地址面",930,562,183,flip_paper)
	lamp=btn("压低灯光",1123,562,184,lower_lamp)
	examine=btn("",930,627,377,inspect,true)
	label("轻移鼠标倾侧信封     /     试着压低灯光从侧缘照看火漆",115,717,775,38,18,GREY,true)
	letter_update()

func flip_paper()->void:
	g.cue("paper")
	letter.turn=0. if letter.turn>1. else PI
	letter.grazing=false
	letter_update()

func lower_lamp()->void:
	letter.grazing=not letter.grazing
	letter_update()

func part()->String:
	return "number" if letter.turn>1. else ("tide" if letter.grazing else "wax")

func inspect()->void:
	g.send({"type":"letter","part":part()})

func letter_update()->void:
	if not is_instance_valid(letter):return
	var which:=part()
	var done:bool=which in d.marks
	count.text="已验痕迹    %d  /  3"%d.marks.size()
	stamp.text={"wax":"我在修院的旧书房里见过这种暗红火漆——先凑近瞧清印心吧。","number":"东街三号——那数字「3」收笔的弯钩，像极了托马斯亲手写下的。左下角还打着一排细密的穿孔。","tide":"煤气灯一压低，火漆底下便隐隐浮出一道暗浪，浪尖直直倒卷向海里。"}[which]
	if done:
		for e in d.events:
			if e.text.begins_with({"wax":"封蜡中央","number":"信背有","tide":"侧光下"}[which]):stamp.text=e.text
	examine.text="已记入手记" if done else {"wax":"辨认火漆印心","number":"查读市政穿孔号","tide":"拓记蜡下暗纹"}[which]
	examine.disabled=done
	flip.text="翻到封蜡面" if letter.turn>1. else "翻到地址面"
	lamp.disabled=letter.turn>1.
	lamp.text="抬高灯光" if letter.grazing else "压低灯光"

func deduction()->void:
	panel("这几趟交接里，哪一处破绽最站得住脚？","未定稿    /    四一三号交接核对")
	for i in range(mini(4,d.dossier.size())):
		var record:Dictionary=d.dossier[i]
		var seen:bool=record.source=="sight"
		label("亲见" if seen else "副联",327,248+61*i,69,60,17,GOLD if seen else SEA)
		label(record.text,400,248+61*i,716,60,18,PAPER)
	var i:=0
	for key in ["sender","void","faith"]:
		btn({"sender":"寄出这封信的，正是托马斯本人。","void":"信压根还没送往东街，退件簿里倒先签上了退回。","faith":"邮差诺亚私下里是回声会的信徒。"}[key],329,507+i*59,774,g.send.bind({"type":"infer","answer":key}))
		i+=1

func refresh_margin()->void:
	if g.page=="margin":show_page("margin")
	elif g.page=="" and is_instance_valid(margin_button):
		if d.has("folio"):
			margin_button.text="G   民间委托"
			if d.turn>=2 and watch.count_offers():margin_button.text+="  "+str(watch.count_offers())
			return
		margin_button.visible=not d.margin.closed or d.margin.edition>0
		# The side ledger stays available to curious players. Save its gold
		# notification for the first receipt, when the courier lesson is over.
		var fresh:bool=margin_page.has_news(d.margin) and (not d.has("lamp") or d.turn>=2)
		margin_button.text="G   页边 · 新" if fresh else "G   页边"
		margin_button.add_theme_color_override("font_color",GOLD if fresh else PAPER)
	elif g.page=="book":
		if d.has("folio"):
			if is_instance_valid(margin_warning):margin_warning.text=watch.writing.summary()
			return
		margin_warning.text=d.margin.get("warning","")
		margin_warning.visible=not margin_warning.text.is_empty() and (not d.has("lamp") or d.turn>=2)

func book()->void:
	if d.has("folio") and watch.writing.opener():
		watch.writing.page()
		return
	panel(d.title,"未定稿    /    三日共用余墨  %d 滴     ·     %s"%( [d.ink,d.time] ))
	if d.has("margin"):
		if d.has("folio"):
			margin_warning=btn(watch.writing.summary(),329,748,774,watch.writing.show,false,44,18)
		else:margin_warning=btn("",329,750,774,g.open.bind("margin"),false,42,18)
		refresh_margin()
	if not d.turn and not d.order:
		if not d.inferred:
			label("纸页上的墨迹如今干得像石头。想找出哪一处仍容得下改笔，我得先弄清这封信今早究竟经过了几双眼睛、几只手。",329,270,770,128)
			label(task(),329,445,781,46,24,GOLD)
			if d.marks.size()==3:
				btn("拨动怀表，静候副联送来",329,527,778,g.open.bind("clock"),true)
				btn("重返街面",329,603,778,g.back)
			else:btn("继续查访",329,527,778,g.back,true)
			return
		label("「诺亚将在下午四点，敲响东街三号的门环。」",328,263,780,89,28,GOLD,false,true)
		label("玛莎十一点要赶厂车。提前投递，或许能见到她。可里德家要是应了门，会招来什么？\n\n《未定稿》能改投递的时辰。门后的人肯不肯收信，谁也替她作不了主。",329,362,767,174,22)
		btn("改为上午十点    /    2 分钟 · 耗墨一滴",329,564,774,g.send.bind({"type":"advance","choice":0})).disabled=not d.canRewrite
		btn("仍留作下午四点    /    合书搁笔",329,630,774,g.send.bind({"type":"advance","choice":1}))
		label("邮局 09:41 准时封袋——若要动笔改写，须赶在钟声落下之前。",329,707,752,35,18,GREY)
		return
	if d.turn<=1:
		var kind:String=d.deadline.kind
		var words:String={"seal":"纸上的时辰已经定了。等邮袋封好，诺亚便会动身。","knock":"想亲眼看清投递的情形，还得先走到东街三号门前去——隔着一条巷子，你只能听见门环空响。","receipt":"投递回执还在送来的路上。门开了不等于人肯收信，总得见着回执才算数。"}[kind]
		label(words,329,264,772,121)
		label("静候至  "+d.deadline.time+"    ·    "+{"seal":"邮局封袋","knock":"东街敲门","receipt":"回执送达"}[kind],329,425,780,57,24,GOLD)
		var cmd:={"type":"wait","until":kind}
		var run:Callable=watch.timepiece.leaving.bind(cmd,int(d.deadline.atMs)) if d.has("folio") else g.send.bind(cmd)
		btn("拨动怀表，留在"+g.NAMES[d.where],329,543,773,run,true)
		btn("先展街图看看",329,613,773,g.open.bind("map"))
		return
	label(d.description,329,254,770,128)
	var keep_day:bool=d.has("lamp") and d.turn in [2.,5.,6.]
	label(("交卷后仍可行动    ·    下次交接  " if keep_day else "落笔定案后，时辰将行至  ")+d.deadline.time,329,391,767,42,19,SEA)
	var lead:Dictionary=d.get("guide",{})
	if g.has_appointment():
		btn(task(),329,437,774,g.back if d.visit.local else choose.bind(d.visit.place),false,40,18)
	elif lead.get("id",""):
		var instruction:String=(lead.action+"    ·    Q 指路，走近按 E" if d.where==lead.place else "去"+g.NAMES[lead.place]+"，"+lead.action)
		if d.turn>=6:instruction="点名前最后机会    /    "+instruction
		btn(instruction,329,437,774,follow_lead,true,40,18)
	elif d.turn==6 and d.has("guide"):
		label("在这里就能寄出请柬。寄出后回档案馆主持点名。",329,433,777,46,18,GOLD)
	if d.turn==2:
		if d.where=="desk":
			label("津贴共 39 便士，每人 3 便士。请核算领款份数。",329,478,767,45,19)
			var n:=input(329,527,212,"填入份数")
			n.max_length=3
			btn("提交账目核验",555,527,265 if d.has("guide") else 548,func():decide(0,int(n.text)))
			if d.has("guide"):btn("查看核准回执" if d.official else "查档 · Savant（可选）",834,527,268,g.open.bind("archive"),false,50,18)
		else:btn("返回档案馆核账",329,516,774,g.open.bind("map"),true)
		btn("暂且搁置这笔账",329,591,774,decide.bind(1))
	elif d.turn==7 and d.where!="desk":btn("返回档案馆主持纪念点名",329,530,774,g.open.bind("map"),true)
	else:
		for i in d.choices.size():
			var known:bool=d.turn==4 and d.get("guide",{}).get("nameKnown",false)
			var skip_ink:bool=d.turn==4 and (known or not d.ink)
			var words:String="已知旧名，无须提前解封" if known and i==0 else d.choices[i]
			var view_entry:bool=d.has("folio") and d.turn==4 and i==0 and not skip_ink
			btn(words,329,484+i*64,773,watch.writing.show.bind("register","book") if view_entry else decide.bind(i)).disabled=skip_ink and i==0
	label("  ·  ".join(d.clues),329,662,787,58,18,GREY)

func decide(index:int,shares:=-1)->void:
	if d.turn==7 and d.get("voice",{}).get("invited",false):
		sv.begin(index)
		return
	if d.has("lamp") and d.turn in [2.,5.,6.]:
		var request:={"turn":int(d.turn),"choice":index}
		if shares>=0:request.shares=shares
		g.lodgings.go(g,"file",request)
	elif shares>=0:g.send({"type":"ledger","shares":shares})
	else:g.send({"type":"advance","choice":index})

func follow_lead()->void:
	g.works.pinned=false
	g.cape.pinned=false
	g.tide.pinned=false
	g.yard.pinned=false
	if d.where!=d.guide.place:choose(d.guide.place)
	else:
		g.open("")
		g.ui.notice("按 Q 指路，走近后按 E。"+d.guide.action+"。")

func map()->void:
	panel("灰港地图" if d.has("folio") else "灰港街图","轮值官测绘本    /    上北下南",78,1284)
	var chart:=Chart.new()
	chart.position=Vector2(116,196)
	chart.size=Vector2(828,621)
	chart.feet=g.field.feet
	chart.aim=g.point_at()
	chart.heading=g.field.cam.rotation.y
	chart.names=g.NAMES.duplicate()
	if d.has("lamp") and d.turn<7:
		chart.lodging_labels={"market":"◇  黛尔旅店","desk":"◇  值宿室","chapel":"◇  收容舍"}
		chart.rest_at.connect(func(key:String):g.lodgings.mapped(g,key))
	if d.get("yard",{}).get("active",false) and not d.yard.permit:
		chart.restricted=g.yard.bounds
	if d.has("cape"):
		chart.names.merge(Chart.WALK_NAMES)
		if g.cape.active(g) and g.cape.pinned:
			var step:String=g.cape.next(g)
			chart.aim=g.cape.AT[step]
			chart.next_key="pump" if step=="pump" else "mine" if step in ["plate","wheel"] else "chapel" if step in ["hook","tag"] else "rescue"
	chart.font=font
	chart.history=d.traces
	chart.chose.connect(choose)
	body.add_child(chart)
	if d.has("folio"):
		watch.chart.guide(chart)
		return
	if g.wards.enabled(g):
		btn("I    "+g.wards.text(g,"common.street"),979,245,303,g.wards.directory.bind(g),true,44,18)
	label("此刻身处    /    "+g.wards.neighbourhood(g),979,296,326,40,20,SEA)
	label(g.wards.text(g,g.wards.pin) if g.wards.pin else g.cape.objective(g) if g.cape.active(g) and g.cape.pinned else g.works.objective(g) if g.works.active(g) and g.works.pinned else g.tide.objective(g) if g.tide.pinned and g.tide.active(g) else task(),979,340,334,96,23,GOLD)
	if chart.restricted.has_area():
		label("斜纹区有看守。可去分拣窗登记，借阅用六分钟。\n\n点地名确认赶路。跨街用一分钟。",979,450,319,163,19,GREY)
		btn("去分拣窗登记",979,631,303,choose.bind("counter"),false,47,18)
	else:
		label("金圈是目的地。选地名可赶路。\n\n六号泵站和救生所只标步行路线。按 L 追查蓝线，Q 转向。" if g.cape.active(g) else "青针是你面朝的方向，金圈是要去的地方，虚线是你见过的行迹。\n\n点选地名，再确认赶路。跨区用一分钟。步行时，钟表照走。",979,451,314,230,19,GREY)
	if d.has("lamp") and d.turn<7:
		btn("住处与休息    N",979,690,303,g.open.bind("lodgings"),false,41,18)
		btn("登高俯瞰灰港    T",979,740,303,g.open.bind("overlook"),false,41,18)
	else:btn("登高俯瞰灰港    T",979,706,303,g.open.bind("overlook"),true)

func choose(key:String)->void:
	if key in ["pump","rescue"]:
		if g.cape.active(g):g.cape.follow(g,key)
		else:notice("这处只能步行抵达。")
		return
	g.travel=key
	g.travel_from_mail=g.page=="agency"
	g.open("travel")

func travel()->void:
	panel("前往"+g.NAMES[g.travel],"灰港街图    /    跨街赶路")
	var same:bool=d.where==g.travel
	label("折回这片街区的路口，重新辨一辨方位。" if same else "抄近路赶过去大约要一分钟——只是埋头赶路的时候，沿途错身而过的动静可无暇亲眼作证。",328,282,760,87)
	if d.deadline and not same and d.nowMs+60000>=d.deadline.atMs:label("沿途会越过要紧时辰  "+d.deadline.time,329,400,766,50,20,GOLD)
	btn("折回街口" if same else "即刻启程    /    约 1 分钟",329,517,775,g.send.bind({"type":"travel","where":g.travel}),true)
	btn("返回来函" if g.travel_from_mail else "另择他处",329,582,775,g.back)

func journal()->void:
	panel("维尔的手记","埃德蒙·维尔    /    神秘学者 · 市政档案馆借调轮值官",194,1052)
	label(task(),239,251,683 if d.has("lamp") else 951,49,23,GOLD)
	if d.has("lamp"):
		var mail:bool=d.has("bell") or d.has("courier")
		btn("人物与计划",945,251,120 if mail else 248,g.open.bind("people"),false,45,17)
		if mail:
			var unread:bool=d.has("bell") and d.bell.delivered and not d.bell.read
			btn("口信 · 新" if unread else "口信",1074,251,119,g.open.bind("thread"),unread,45,18)
	var last:int=maxi(0,int((d.events.size()-1)/5))
	g.notes_page=clampi(g.notes_page,0,last)
	for i in 5:
		var n:int=d.events.size()-1-i-g.notes_page*5
		if n<0:break
		var row:Dictionary=d.events[n]
		label(row.time,240,310+i*74,163,70,18,SEA)
		label(row.text,399,306+i*74,790,74,19,PAPER)
	btn("前页旧记",240,717,174,turn_note.bind(1)).disabled=g.notes_page>=last
	btn("后页新记",427,717,174,turn_note.bind(-1)).disabled=g.notes_page==0
	btn("值房来函   R",615,717,193,g.open.bind("agency"))
	if g.wards.enabled(g):
		if d.ward.asked:btn(g.wards.text(g,"common.journal"),819,717,175,g.wards.book.bind(g),true,50,16)
		else:btn("I   "+g.wards.text(g,"common.street"),819,717,175,g.wards.directory.bind(g),false,50,16)
	btn("未定稿   B",1004,717,195,g.book,true)

func street_messages()->void:
	panel("他们把话带到了吗？","调查手记    /    只记我亲眼见过、亲耳听过的事",202,1036)
	var y:int=248
	if d.has("courier"):
		var r:Dictionary=d.courier
		var end:String={"accepted":"签收","refused":"拒收","absent":"无人应门"}.get(r.outcome,"等回执")
		label("东街三号    /    "+r.stamp+"    ·    "+end,246,y,936,34,21,GOLD)
		label(r.first,246,y+37,938,53,19,PAPER)
		label(r.last,246,y+92,938,55,19,SEA)
		y+=161
	if d.has("bell"):
		var b:Dictionary=d.bell
		label("缠红线的小钟    /    "+b.origin+"    ·    "+b.stamp,246,y,924,35,21,GOLD)
		var origin:="梨市。奈莉的外甥把纸结压在秤盘下。他只说有人诱人替死者应声。" if b.source=="knot" else "圣维尔堂。守钟人亲眼见到祭台上的小铜钟，没看见是谁放的。"
		label(origin,246,y+36,936,58,18,GREY)
		label(b.who+"    ·    "+b.detail,246,y+96,936,91,21,PAPER)
		var next:String="约在 "+b.expected+" 送到档案馆。也可以去问本人。"
		if b.read:
			next="维尔记下    /    这段话只能提醒我防备代答。查夜班还得找工钱账和证人。"
			if b.result in ["declined","missed"]:next="维尔记下    /    没人愿意作证。去圣维尔堂问点名的规矩，账目仍可另查。"
		elif b.delivered:next="便条放在档案馆案头。拆开以前，我还不知道里面写了什么。"
		label(next,246,y+191,930,74,18,SEA)
		if b.canRead:btn("拆开小钟便条",697,709,489,g.send.bind({"type":"readBell"}),true)
		elif not b.read and not g.lodgings.inside(g):
			btn("回档案馆" if b.delivered else "去问委托进展",697,709,489,choose.bind(b.target),true)
	btn("回到手记",246,709,427,g.open.bind("notes"))

func turn_note(dir:int)->void:
	g.notes_page+=dir
	journal_refresh()

func journal_refresh()->void:
	show_page("history" if d.has("folio") else "notes")

func pause(page:String)->void:
	if page=="restart":
		panel("封存这一卷，重头查起？","另起新卷    /    可在「重开前的旧卷」找回最近一次进度" if d.has("saves") else "另起新卷    /    将替换本版当前进度")
		if g.shift_id:
			label("回到三十一日上午十点，重新选择本班的提议。完整三日调查和其他演练的存档保留。",328,320,772,92)
			btn("确认重开本卷",328,528,772,g.send.bind({"type":"restart"}),true)
			btn("且慢，仍续此卷",328,596,772,g.back)
			return
		label("只替换本次试走的进度。完整调查和其余试走存档保留。" if g.site_trial else "只替换北堤试走进度，回到十月三十日上午。第四版完整调查的存档保留。" if g.tide_trial else "本版这一轮的查访进度会被替换。旧版存档不变。要从十月二十九日清晨重新开始吗？",328,320,772,90)
		btn("确认重开本卷",328,528,772,g.send.bind({"type":"restart"}),true)
		btn("且慢，仍续此卷",328,596,772,g.back)
		return
	panel("怀表停摆","暂歇    /    案卷进度已存于本机")
	var controls:="WASD 漫步　 Shift 疾行　 鼠标环顾　 Q 指路　 Tab 显隐指针\nF 验看　 E 搭话　 J 手记　 M 街图　 T 俯瞰　 B 未定稿\nC 怀表　 G 页边　 R 来函　 L 蓝线　 Ctrl 蹲行"
	var help:="可跟随诺亚，也可拨表静候副联。阅读时正常走时。暂停、拨表与序章放映期间怀表停摆。"
	if d.has("lamp"):help="N 选择住处，回房后可点家具或按 1–8。整理手记停表，研究与睡眠计时。\n侧院先在分拣窗登记。警戒线前按 Y 去登记，按 X 确认潜入。"
	if d.has("folio"):
		controls="WASD 漫步　 Shift 疾行　 鼠标环顾　 Q 指路　 Tab 显隐指针"+"\n"+"F 验看　 E 搭话　 J 调查手记　 R 值房公务　 G 民间委托"+"\n"+"B 撰写篇章　 M 灰港地图　 I 街区图　 T 俯瞰　 C 怀表　 N 住处　 Z 现场"
	label(controls+"\n\n"+help,328,253,777,211,19,GREY)
	btn("继续查访",328,488,379 if d.has("saves") else 777,g.back,true)
	if d.has("saves"):btn("保存与读档",722,488,383,g.saves.enter.bind(g),true)
	btn("重温序章 · 少了一声的长铃",328,550,379,g.play_film.bind(0))
	btn("重温序章 · 一纸借调令",722,550,383,g.play_film.bind(1))
	btn("另起新卷",328,613,379,g.open.bind("restart"))
	btn("暂离灰港",722,613,383,g.quit_game)
	btn("恢复环境音" if g.silent else "关闭环境音",328,680,184 if d.has("saves") else 379,toggle_audio)
	if d.has("saves"):btn("开启配乐" if g.score.muted else "关闭配乐",523,680,184,toggle_music)
	btn(ai_title(),722,680,383,g.open.bind("ai"))
	btn("中文   /   F2" if g.language.english else "English    /    F2",328,742,184,g.switch_language,false,40,17).auto_translate_mode=Node.AUTO_TRANSLATE_MODE_DISABLED
	btn(g.visual_title(),523,742,184,g.cycle_visual,false,40,17).auto_translate_mode=Node.AUTO_TRANSLATE_MODE_DISABLED
	if g.study==4:btn("Model settings" if g.language.english else "模型与密钥设置",722,742,383,g.access.enter,false,40,17)

func toggle_audio()->void:
	g.silent=not g.silent
	show_page("pause")

func toggle_music()->void:
	g.score.muted=not g.score.muted
	show_page(g.page)

func ai_title()->String:
	return "交谈与推演    /    "+(("兼容服务已开启" if d.ai.get("profile") else "SubQ 已开启") if d.get("ai",{}).get("enabled",false) else "本地模式")

func ai_options()->void:
	var ai:Dictionary=d.get("ai",{})
	var enabled:bool=ai.get("enabled",false)
	var available:bool=ai.get("available",false)
	var alt:bool=ai.get("profile") is Dictionary
	var service:String=str(ai.profile.host)+"  ·  "+str(ai.profile.model) if alt else "SubQ Savant"
	panel("交谈与推演","隐私与联网    /    "+service)
	if g.study==4:btn("Model settings" if g.language.english else "模型与密钥设置",328,728,777,g.access.enter,false,46,18)
	label("启用后，所选服务将参与人物自由交谈、主动请托、复杂委托判断和组织交班。" if alt else "启用后，SubQ Savant 将参与人物自由交谈、主动请托、复杂委托判断和组织交班。",328,253,775,78,22,GOLD)
	label("请核对上方服务。对方会收到你的提问、与此人的近期对话，以及相关角色所知、日程、虚构事件、可选行动和交班记录。请勿输入个人隐私或机密。" if alt else "本机会向 SubQ 发送你的提问、与同一人的近期对话，以及相关角色的认知、日程、虚构事件、候选行动和组织工作记录。请勿输入个人隐私或机密信息。",328,345,775,118,20,PAPER)
	label("调用可能计费。密钥仅保存在服务端。授权只在本次启动期间有效，可从暂停菜单随时停用。停用后停止新请求，已发出的内容无法撤回。",328,461,775,104,19,GREY)
	if enabled:
		btn("停用兼容服务，切回本地模式" if alt else "停用 SubQ，切回本地模式",328,599,777,g.send.bind({"type":"ai","enabled":false}),true)
		btn("保留本次授权",328,665,777,g.back)
	else:
		if available:
			btn("同意以上数据发送并在本次启用兼容服务" if alt else "同意以上数据发送并在本次启用 SubQ",328,599,777,g.send.bind({"type":"ai","enabled":true}))
		else:
			label("当前服务未提供 SubQ。仍可在本地继续查访。",328,599,777,50,19,SEA,true)
		btn("继续使用本地模式",328,665,777,g.back,true)

func refresh_service()->void:
	match g.page:
		"talk":reply_status()
		"ai","pause","menu","agency":show_page(g.page)

func mail_items()->Array:
	return d.get("agency",{}).get("items",[])

func echoes()->Array:
	return d.get("agency",{}).get("echoes",[])

func unread_echo(item:Dictionary)->bool:
	return seen_echoes.get(item.id)!=item.detail

func actionable(item:Dictionary)->bool:
	return item.where!="" or not item.actions.is_empty()

func pending_mail()->int:
	var total:=0
	for item in mail_items():
		if actionable(item):total+=1
	return total

func refresh_mail_button()->void:
	if d.has("folio"):
		mail_button.visible=true
		mail_button.text="R   值房公务"
		return
	var pending:=pending_mail()
	var hint:=""
	if echoes().any(unread_echo):hint="新回音"
	elif echoes().any(actionable):hint="回音可办"
	mail_button.visible=pending>0 or not hint.is_empty()
	mail_button.size.x=228 if pending and hint and not d.has("lamp") else 156
	var title:="R   来函 · %d"%pending if pending else "R"
	mail_button.text=("R   来函与回音" if d.has("lamp") and pending and hint else title+"   "+hint if hint else title)

func start_mail()->void:
	mail_id=""
	echo_id=""
	reading_echoes=pending_mail()==0 and not echoes().is_empty()

func switch_mail()->void:
	reading_echoes=not reading_echoes
	show_page("agency")

func mail()->void:
	var has_echoes:=not echoes().is_empty()
	var fourth:bool=d.get("margin",{}).get("edition",0)==4
	if not has_echoes:reading_echoes=false
	var items:=echoes() if reading_echoes else mail_items()
	var ai:Dictionary=d.get("ai",{})
	var writing:bool=ai.get("background",false)
	if reading_echoes:
		panel("值房回音","档案馆    /    旧日交班"+("    ·    G  返回页边" if fourth else ""))
		var pending:=pending_mail()
		btn("来函 · %d 待办"%pending if pending else "查看来函",919,261,186,switch_mail,false,44,18)
	else:
		panel("值房来函","档案馆    /    请托与交班"+("    ·    G  返回页边" if fourth else "")+("    ·    有人在写信……" if writing else ""))
		if has_echoes:
			var unread:=echoes().any(unread_echo)
			btn("查看回音 · 新" if unread else "查看回音",919,261,186,switch_mail,unread,44,18)
	if items.is_empty():
		label("值房的木格里还没有留给你的字条。",328,333,776,82,24,PAPER,true)
		var hint:="收到待办来函时，街面下方会亮起「R  来函」。"
		if fourth:
			hint="本地模式也能收到请托。来函送达时，街面下方的「R  来函」会亮起。"
		elif not ai.get("enabled",false):
			hint="实时请托与交班可启用对话模型。可在暂停菜单查看「交谈与推演」。"
		label(hint,328,438,776,53,19,GREY,true)
		return
	# Remember each side separately across arrivals, travel and settlement.
	var selected:=echo_id if reading_echoes else mail_id
	var index:=items.find_custom(func(item):return item.id==selected)
	if index<0 and reading_echoes:index=items.find_custom(unread_echo)
	if index<0:index=maxi(0,items.find_custom(actionable))
	var item:Dictionary=items[index]
	if reading_echoes:
		echo_id=item.id
		seen_echoes[item.id]=item.detail
	else:mail_id=item.id
	var where:String=item.get("where","")
	var place:String=g.NAMES.get(where,"")
	label(item.title,328,249,570 if has_echoes else 773,68,25,GOLD)
	if reading_echoes and not place:
		label(item.detail,328,324,773,193,21,PAPER)
	else:
		label("当面办理    /    "+place if place else "已归档",328,318,773,40,18,SEA)
		label(item.detail,328,368,773,149,21,PAPER)
	if place and where!=d.where:
		btn("赶往"+place+"，当面办理",328,587,777,choose.bind(where),true)
	elif item.actions:
		var w:int=777 if item.actions.size()==1 else 381
		if item.actions.any(func(a):return a.id=="sponsor"):
			label("今天只有一个联名申复席。替此人签字后，其他人今天无法再请你联名。",329,516,775,64,18,GOLD)
		for n in item.actions.size():
			var action:Dictionary=item.actions[n]
			btn(action.label+"   /   1 分钟",328+n*396,587,w,g.send.bind({"type":"agency","id":item.id,"action":action.id}),n==0 and action.id!="sponsor")
	rect(328,666,777,1,Color("4f655d"))
	label("%d    /    %d"%[index+1,items.size()],598,696,244,50,20,GREY,true)
	btn("上一条" if reading_echoes else "上一封",328,696,178,read_mail.bind(items[index-1].id)).disabled=index==0
	btn("下一条" if reading_echoes else "下一封",926,696,178,read_mail.bind(items[(index+1)%items.size()].id)).disabled=index==items.size()-1

func read_mail(id:String)->void:
	if reading_echoes:echo_id=id
	else:mail_id=id
	show_page("agency")

func case_page()->void:
	panel(g.NAMES[d.where],"实地走访    /    可顺藤追查的眉目")
	var y:=287
	for item in d.cases:
		btn(item.label+"   /   %d 分钟"%item.minutes,326,y,786,g.send.bind({"type":"case","choice":item.choice}),true,60,18)
		y+=72
	if d.where not in d.inspected:btn("先只细看四周情形",326,y,786,g.send.bind({"type":"search"}))

func talk()->void:
	if not g.field.people.has(g.talking):
		g.open("")
		return
	var p:Dictionary=g.field.people[g.talking]
	if d.has("folio"):
		watch.meeting.page(p)
		return
	panel(p.name,p.job+"    /    "+g.NAMES[d.where],191,1058)
	var words:="对方抬眼打量了你一下，静静等着你先开口。"
	if d.chat and d.chat.back().id==p.id:words=d.chat.back().a
	if d.visit and d.visit.local and d.visit.actorId==p.id and d.visit.status=="heard" and not d.visit.get("linesSince",0):
		words={"absent":"先生，我敲到第三下，门里有个女人应了声「到」。门从头到尾都没开，我哪晓得是谁？","accepted":"维尔先生，托马斯十三年前最后那一班的工钱，您能替我算个明白吗？我来这一趟，可不想明儿就上了报。","refused":"我还没进厂门，芬奇就开好了罚单！先生，替班的事我连嘴都没张过，他从哪儿听来的？"}[d.visit.outcome]
	if d.visit and d.visit.actorId==p.id and d.visit.status=="checked" and not d.visit.get("linesSince",0):
		words=RETURN_NOTE
	var prose:=ScrollContainer.new()
	body.add_child(prose)
	prose.position=Vector2(235,248)
	prose.size=Vector2(969,128)
	var speech:=label(words,0,0,936,115,22,PAPER)
	body.remove_child(speech)
	prose.add_child(speech)
	speech.custom_minimum_size=Vector2(937,108)
	if d.suggestion and d.suggestion.actorId==p.id:
		if reply:reply.hide()
		label("点头后，我才开口托付。对方肯不肯，还得听他怎么说。",234,410,931,57,20,SEA)
		btn("就此托付    /    "+cost(d.suggestion.label),234,479,960,g.send.bind({"type":"confirm","id":p.id,"token":d.suggestion.token}),true)
		btn("算了，且只闲谈",234,541,960,g.send.bind({"type":"cancel","id":p.id,"token":d.suggestion.token}))
		return
	var actions:=[]
	if d.visit and d.visit.local and d.visit.actorId==p.id:
		if d.visit.status in ["pending","deferred"]:actions.append(["先听他道明来意" if p.gender else "先听她道明来意",{"type":"respond","choice":"listen","eventId":d.visit.id}])
		if d.visit.status=="heard" and d.visit.outcome=="absent":actions.append(["同去翻查退件簿  /  5 分钟",{"type":"respond","choice":"check","eventId":d.visit.id}])
	for text in p.options:actions.append([cost(text),{"type":"talk","id":p.id,"text":text}])
	var scroll:=ScrollContainer.new()
	body.add_child(scroll)
	scroll.position=Vector2(235,390)
	scroll.size=Vector2(974,248)
	var rows:=VBoxContainer.new()
	scroll.add_child(rows)
	for row in actions:
		var asked:bool=row[1].type=="talk" and d.chat.any(func(entry):return entry.get("id")==p.id and entry.get("q")==row[1].text)
		var b:=btn(("已问    ·    " if asked else "")+row[0],0,0,944,g.send.bind(row[1]),false,47,19)
		if asked:b.add_theme_color_override("font_color",GREY)
		body.remove_child(b)
		rows.add_child(b)
		b.custom_minimum_size=Vector2(940,47)
	reply_line=label("",235,649,962,43,18,SEA)
	if not reply:
		reply=input(235,704,765,"自由发问    /    键入你想说的话")
		reply_to=p.id
		reply.text_submitted.connect(ask)
	else:
		body.move_child(reply,-1)
		reply.show()
	btn("开口相问",1016,704,179,func():ask(reply.text),true)
	reply_status()

func reply_status()->void:
	if not reply_line:return
	var ai:Dictionary=d.get("ai",{})
	var online:bool=ai.get("enabled",false)
	var pending:String=ai.get("pending","")
	reply.placeholder_text="自由发问    /    "+("由所选服务回应，请勿输入隐私" if online else "本地仅能辨认部分问法，可用上方问句")
	if d.has("folio"):reply.placeholder_text="在这里输入问题"
	if g.busy and g.sent.get("free",false) and g.sent.id==g.talking:
		reply_line.text="对方在斟酌你的话……"
	elif pending==g.talking:
		reply_line.text="对方在斟酌你的话……    再开口会打断这次回答。"
	elif pending:
		reply_line.text="上一位还在考虑。此刻发问会打断那次回答。"
	else:
		reply_line.text=ai.get("notice","")

func accept_question(cmd:Dictionary)->void:
	if reply and reply_to==cmd.id and reply.text==cmd.text:reply.clear()

func cost(text:String)->String:
	return text+("   /   3 分钟" if text in ["里德太太怕误工，能帮她找个替班的吗？","这事别声张，悄悄给她留张条子就好。","愿意替我核实工钱吗？","能私下查查那根红线吗？","帮我问问街坊，谁见过小钟？"] else "")

func ask(text:String)->void:
	if text.strip_edges():g.send({"type":"talk","free":true,"id":g.talking,"text":text,"lang":"zh-Hans"})

func report()->void:
	if d.has("lamp") and d.turn==7 and g.sent.get("type","") in ["wait","chime","pulse","advance"]:
		g.lodgings.handover(g,self)
		return
	var title:String={"letter":"封蜡底下，有人在等他回信","search":g.NAMES[d.where],"advance":"落笔已定 · 墨迹凝干","case":"走访所得","ledger":"账上多出的那一份"}.get(g.sent.get("type",""),"片刻见闻")
	if g.sent.get("type")=="wait":title={"seal":"封袋钟落 · 邮袋已封","knock":"东街三号 · 门环响了三下","receipt":"邮局回执送达"}.get(g.sent.until,title)
	panel(title,"轮值手记    /    "+d.time)
	var words:String=d.events.back().text
	if g.sent.get("until")=="knock" and not d.knock and d.where not in ["alley","gate"]:words="远处的钟声隔着海雾传来。此刻你不在东街三号门前，只得等邮局的回执送来，才晓得那封信究竟落在了谁手里。"
	if str(g.sent.get("choice"))=="check":words=RETURN_NOTE
	if g.sent.get("type")=="letter" and d.marks.size()==3:
		words=d.events[-2].text+"\n"+words
	# The last inspection combines two entries, up to five wrapped lines.
	label(words,328,252,774,184,24,PAPER)
	label(task(),328,452,767,65,23,GOLD)
	btn("重返街面",328,544,777,g.back,true)
	btn("翻阅手记",328,609,378,g.open.bind("notes"))
	if not d.turn and d.marks.size()==3 and d.tail.stage<4:btn("拨表静候副联    C",722,609,383,g.open.bind("clock"))
	else:btn("翻开《未定稿》",722,609,383,g.book)

func sample_books()->void:
	panel("接着谁的那一夜？","未定稿    /    十一月一日   至   二十七日",228,984)
	var can:bool=not d.route.is_empty()
	label("保留首卷裁决，分开记录此后的二十七天。也可以从下面三份独立样卷试读。" if can else "第一次来，可以从一份样卷试读。每份样卷独立保存，不会改变你在前三天的决定。",270,247,900,88,22)
	btn("继续我的结案记录" if can else "办完前三日的调查后，可在此接续自己的记录",270,355,898,g.month_enter,can,60,21).disabled=not can
	var samples:=[["private","闭门点名","书口夹了一把小钥匙。谁肯替你保管那个名字？"],["public","公开点名","他已经在镇上应了到，赔偿栏里却还是空的。"],["echo","余响未止","两口钟还连着。隔壁有人喊，先生，借把剪子。"]]
	for i in 3:
		var s:Array=samples[i]
		var y:=447+85*i
		btn(s[1]+"   ·   样卷",270,y,241,g.month_enter.bind(s[0]),false,62,20)
		label(s[2],541,y,630,62,20,PAPER)
	label("本机可完整游玩。另写一句时，可单次授权 Savant 参与推演。",270,721,641,49,18,SEA)
	btn("Model settings" if g.language.english else "模型与密钥设置",934,721,234,g.access.enter,false,49,18)

func credits()->void:
	panel(d.route[0],"灰港 · 第十三声钟    /    本卷封存")
	label(d.route[1],329,252,755,118,24,GOLD)
	if d.has("saves"):
		var why:Array=d.guide.missing
		if not d.ending:
			var clue:String="可回到点名前，试试另一种见证方式。"
			if d.score.route=="echo":
				clue="尚缺："+"、".join(why) if why else "证据之外，还缺本人愿意开口的信任。试着保护他的姓名。"
			if d.has("voiceAfter"):clue=sv.after()
			label(clue,329,369,772,99,20,SEA)
			if d.has("tableAfter"):label(d.tableAfter,329,519,770,74,17,PAPER)
			if d.has("receipts"):btn("翻看三日人物回条",329,469,765,g.lodgings.history.bind(g))
		if g.site_trial=="" and not g.tide_trial:
			btn("翻到下一页    ·    未定稿     /     第四日至三十日",329,598,765,g.month_enter,true,60,22)
		btn("读取检查点",578,680,245,g.saves.enter.bind(g),true)
		btn("页边回执   G",329,680,236,g.open.bind("margin"))
		btn("合上卷宗，返回卷首",837,680,257,g.back,false,50,18)
	if d.ending:
		var prose:=Label.new()
		prose.text=d.ending.title+"\n"+d.ending.afterword
		prose.custom_minimum_size.x=730
		prose.add_theme_font_override("font",font)
		prose.add_theme_font_size_override("font_size",21)
		prose.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
		var scroll:=ScrollContainer.new()
		scroll.position=Vector2(329,383)
		scroll.size=Vector2(775,200)
		body.add_child(scroll)
		scroll.add_child(prose)
	elif not g.test and (not d.has("saves") or d.get("localEnd",false)):btn("请见证者续写余音尾声（本地模型生成）",329,480,765,g.send.bind({"type":"ending"}),true)
	if d.has("saves"):return
	if d.get("margin",{}).get("edition",0)>0:
		btn("页边回执   G",329,680,236,g.open.bind("margin"))
		btn("合上卷宗，返回卷首",578,680,516,g.back)
	else:btn("合上卷宗，返回卷首",329,680,765,g.back)

