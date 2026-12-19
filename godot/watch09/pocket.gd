extends Control

# The face displays authoritative world time. Moving the regulator only
# previews a setting. The host owns all time changes and story decisions.
signal changed(rate: int)
signal skip
signal cancelled

const RATES = [1,5,20,60]
const ANGLES = [-1.15,-.38,.38,1.15]
const CENTER = Vector2(412,461)
const GOLD = Color("edc889")
const IVORY = Color("f1ebd6")
const SEA = Color("9dd1c3")
const DIM = Color("afbfba")
const FACE = Color("ecdaaf")
const DARK = Color("172b2a")
const RED = Color("a33927")
const RULE = Color("52675b")
# These choices lapse if we reach the chapter by waiting. Only the final
# invitation and the hearing need a second click. No clock command is sent
# by the first click, and closing or reopening the watch clears that intent.
const CHAPTER_NOTES={
	"chapter3":["夜班账目将暂时封存","想先核算津贴，可返回档案馆按 B。直接等到明早，仍可找证人或复查旧账。"],
	"chapter4":["将跳过旧账复查","这一时段还能请人核实工钱。若要自己核对誊抄页，请返回街上按 B。"],
	"chapter5":["将等教区按原期开卷","仍可去酒馆向掌柜打听饭票。若想提前解封登记，请先返回街上按 B。"],
	"chapter6":["将不向晚报投稿","等到明早，材料只留给见证者。若要亲自决定是否提供线索，请返回街上按 B。"],
	"chapter7":["将错过发请柬的机会","直接等待会让纪念夜无人应答。按 Esc 返回街上，再按 B 决定要不要送出请柬。"],
	"chapter8":["将错过主持点名","等到明早会直接结卷，点名无法完成。按 Esc 返回街上，去档案馆按 B 主持。"]
}
const FINAL_WAITS={"chapter7":"不发请柬","chapter8":"放弃主持"}
var copies:=false
var skip_cost:=""
var confirming:=false
var sans := SystemFont.new()
var roman := SystemFont.new()
var title := SystemFont.new()
var hands: Control
var digital: Label
var date: Label
var rate_help: Label
var next_title: Label
var cost: Label
var details: Label
var wait_button: Button
var back: Button
var apply: Button
var switches: Array[Button]=[]
var selected := 0
var event := 0
var current := 0
var dragging := false
var closed := false
var last_second := -1
var previous_tenth := -1

func setup(now_ms:int,rate:int,event_ms:int,event_name:String,detail:String,event_kind:="") -> void:
	for child in get_children():child.free()
	switches.clear()
	size = Vector2(1440,900)
	mouse_filter = MOUSE_FILTER_STOP
	sans.font_names = PackedStringArray(["Microsoft YaHei UI","Microsoft YaHei","DengXian"])
	roman.font_names = PackedStringArray(["Georgia","Times New Roman"])
	title.font_names = PackedStringArray(["FangSong","SimSun","Microsoft YaHei"])
	event = event_ms
	confirming=false
	skip_cost=FINAL_WAITS.get(event_kind,"")
	copies=event_kind=="copies"
	if CHAPTER_NOTES.has(event_kind):
		event_name=CHAPTER_NOTES[event_kind][0]
		detail=CHAPTER_NOTES[event_kind][1]
	dragging = false
	closed = false
	last_second = -1
	previous_tenth = -1
	hands = Control.new()
	hands.size = size
	hands.mouse_filter = MOUSE_FILTER_IGNORE
	hands.draw.connect(_moving)
	add_child(hands)
	_write("拖动表盘上的红色三角，或点选倍率",140,746,544,36,18,DIM,true)
	_write("轮值官的怀表",775,112,343,61,38,GOLD,false,title)
	back = _button("返回    Esc",1150,120,125,43,_leave,16)
	date = _write("",778,184,184,53,21,SEA)
	digital = _write("",977,176,296,63,46,IVORY,false,roman)
	digital.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_write("走时倍率",779,263,184,36,18,SEA)
	var keys := _write("←   →     /     1   2   3   4",985,263,286,36,16,DIM)
	keys.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	for i in 4:
		switches.append(_button("×%d"%RATES[i],778+126*i,311,117,55,_select.bind(i),24))
	rate_help = _write("",778,379,498,36,18,IVORY)
	apply = _button("按此速度走时     Enter",778,429,495,58,_apply,21)
	_decorate(apply,not copies)
	next_title = _write("",778,535,495,45,24,GOLD)
	_fit(next_title,event_name if event>0 and not event_name.is_empty() else "暂无待办日程",24)
	cost = _write("",778,581,495,33,18,SEA)
	details = _write("",778,620,495,82,18,DIM)
	_fit(details,detail,18)
	wait_button = _button("",778,719,495,57,_wait,20)
	if copies:_decorate(wait_button,true)
	if skip_cost:next_title.add_theme_color_override("font_color",Color("f4ac85"))
	_select(maxi(0,RATES.find(rate)))
	refresh(now_ms)
	queue_redraw()

func _write(words:String,x:int,y:int,w:int,h:int,pt:int,hue:Color,center:=false,face:Font=null) -> Label:
	var a := Label.new()
	a.position = Vector2(x,y)
	a.size = Vector2(w,h)
	a.text = words
	a.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	a.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER if center else HORIZONTAL_ALIGNMENT_LEFT
	a.mouse_filter = MOUSE_FILTER_IGNORE
	a.auto_translate_mode = AUTO_TRANSLATE_MODE_DISABLED
	a.add_theme_font_override("font",face if face else sans)
	a.add_theme_font_size_override("font_size",pt)
	a.add_theme_color_override("font_color",hue)
	add_child(a)
	return a

func _fit(a:Label, words:String, px:int) -> void:
	var area := a.size
	a.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	a.clip_text = true
	a.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	a.text = words
	for pt in range(px,13,-1):
		a.add_theme_font_size_override("font_size",pt)
		var box := sans.get_multiline_string_size(words,HORIZONTAL_ALIGNMENT_LEFT,area.x,pt,-1,TextServer.BREAK_MANDATORY|TextServer.BREAK_WORD_BOUND|TextServer.BREAK_ADAPTIVE)
		if box.y<=area.y-3.:break
	a.size = area

func _style(fill:Color,border:Color) -> StyleBoxFlat:
	var box:=StyleBoxFlat.new()
	box.bg_color = fill
	box.border_color = border
	box.set_border_width_all(1)
	box.set_corner_radius_all(3)
	return box

func _decorate(b:Button,active:bool) -> void:
	b.add_theme_stylebox_override("normal",_style(Color("e8c58a"),Color("ffdfa3")) if active else _style(Color("172f32"),Color("466562")))
	b.add_theme_stylebox_override("hover",_style(Color("f4d8a2"),IVORY) if active else _style(Color("284845"),SEA))
	b.add_theme_stylebox_override("pressed",_style(Color("3a5247"),GOLD))
	b.add_theme_stylebox_override("disabled",_style(Color("142527"),Color("273e3f")))
	b.add_theme_color_override("font_color",DARK if active else IVORY)
	b.add_theme_color_override("font_hover_color",DARK if active else Color.WHITE)
	b.add_theme_color_override("font_pressed_color",IVORY)
	b.add_theme_color_override("font_disabled_color",DIM)

func _button(words:String,x:int,y:int,w:int,h:int,fn:Callable,pt:int) -> Button:
	var b:=Button.new()
	b.position = Vector2(x,y)
	b.size = Vector2(w,h)
	b.focus_mode = FOCUS_NONE
	b.mouse_default_cursor_shape = CURSOR_POINTING_HAND
	b.auto_translate_mode = AUTO_TRANSLATE_MODE_DISABLED
	b.text = words
	b.add_theme_font_override("font",sans)
	b.add_theme_font_size_override("font_size",pt)
	_decorate(b,false)
	b.pressed.connect(fn)
	add_child(b)
	return b

func _date(ms:int) -> String:
	var day := 29+int(ms/86400000)
	return "10 月 %d 日"%day if day<=31 else "11 月 %d 日"%(day-31)

func _time(ms:int,seconds:bool) -> String:
	var t := int(ms/1000)
	var result := "%02d:%02d"%[int(t/3600)%24,int(t/60)%60]
	return result+(":%02d"%(t%60) if seconds else "")

func refresh(now_ms:int) -> void:
	if closed or not hands:return
	current = maxi(0,now_ms)
	var tenth := int(current/100)
	if tenth!=previous_tenth:
		hands.queue_redraw()
		previous_tenth = tenth
	var second := int(current/1000)
	if second==last_second and wait_button.disabled==(event<=current):return
	last_second = second
	date.text = _date(current)
	digital.text = _time(current,true)
	wait_button.disabled = event<=current
	if wait_button.disabled:
		wait_button.text = "暂无可等待的日程" if event<=0 else "已到预定时刻"
		cost.text = "可以按所选倍率继续走时。" if event<=0 else "请返回街上查看变化。"
		return
	var gap := ceili((event-current)/1000.)
	var hours := int(gap/3600)
	var minutes := int(gap/60)%60
	var duration := "%d 小时 "%hours if hours else ""
	if minutes or hours:duration += "%d 分 "%minutes
	if gap%60 or not duration:duration += "%d 秒"%(gap%60)
	cost.text = "将度过  "+duration.strip_edges()+"     ·     留在原地"
	var day := _date(event)+"  " if _date(event)!=_date(current) else ""
	var target:=day+_time(event,event%60000!=0)
	if confirming:wait_button.text="确认"+skip_cost+"    ·    仍等到 "+target
	elif skip_cost:wait_button.text=skip_cost+"    /    等到 "+target
	elif copies:wait_button.text="原地等副联，立即到  "+target
	else:wait_button.text="直接等到  "+target

func _select(i:int) -> void:
	if closed:return
	if confirming:
		confirming=false
		last_second=-1
		refresh(current)
	selected = clampi(i,0,3)
	for n in 4:_decorate(switches[n],n==selected)
	apply.text="继续正常走时    Enter" if selected==0 else "按此速度走时    Enter"
	rate_help.text = "与现实时间同步" if not selected else "现实 1 秒，镇上过去 "+("1 分钟" if selected==3 else "%d 秒"%RATES[selected])
	if skip_cost and selected:rate_help.text+="    ·    注意截止时刻"
	hands.queue_redraw()

func _apply():
	if closed:return
	closed = true
	changed.emit(RATES[selected])

func _wait():
	if closed or event<=current:return
	if skip_cost and not confirming:
		confirming=true
		last_second=-1
		refresh(current)
		return
	closed = true
	skip.emit()

func _leave():
	if closed:return
	closed = true
	cancelled.emit()

func _dial(p:Vector2):
	var v := p-CENTER
	if v.length()<30.:return
	var angle := atan2(v.x,-v.y)
	var n := clampi(roundi((angle+1.15)/.76667),0,3)
	if n!=selected:_select(n)

func _gui_input(e:InputEvent):
	if closed:return
	if e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT:
		dragging = e.pressed and e.position.distance_to(CENTER)<=260.
		if dragging:_dial(e.position)
	elif e is InputEventMouseMotion:
		if dragging:_dial(e.position)
		mouse_default_cursor_shape = CURSOR_POINTING_HAND if e.position.distance_to(CENTER)<=260. else CURSOR_ARROW

func _input(e:InputEvent):
	if closed or not is_visible_in_tree() or not e is InputEventKey or not e.pressed or e.echo:return
	var key:int=e.keycode
	if key in [KEY_ENTER,KEY_KP_ENTER]:
		get_viewport().set_input_as_handled()
		_apply()
		return
	if key==KEY_LEFT:_select(selected-1)
	elif key==KEY_RIGHT:_select(selected+1)
	elif key>=KEY_1 and key<=KEY_4:_select(key-KEY_1)
	elif key>=KEY_KP_1 and key<=KEY_KP_4:_select(key-KEY_KP_1)
	else:return
	get_viewport().set_input_as_handled()

func _engrave(word:String,at:Vector2,pt:int,color:Color):
	var extent := roman.get_string_size(word,HORIZONTAL_ALIGNMENT_CENTER,-1,pt)
	draw_string(roman,at+Vector2(-extent.x*.5,(roman.get_ascent(pt)-roman.get_descent(pt))*.5),word,HORIZONTAL_ALIGNMENT_LEFT,-1,pt,color)

func _circle(r:float,h:Color,w:=1.):
	draw_arc(CENTER,r,0,TAU,240,h,w,true)

func _link(p:Vector2,angle:float,r:float):
	draw_set_transform(p,angle)
	for row in [[3.,Color("070f10"),7.],[0.,Color("714424"),6.],[-1.,GOLD,2.],[-2.,IVORY,.65]]:
		var arc := PackedVector2Array()
		for i in 33:
			var a := i*TAU/32.
			arc.append(Vector2(cos(a)*r,sin(a)*r*.71+row[0]))
		draw_polyline(arc,row[1],row[2],true)
	draw_set_transform(Vector2.ZERO)

func _draw():
	draw_rect(Rect2(0,0,1440,900),Color("051214bf"))
	draw_rect(Rect2(96,72,1248,756),Color("0c1d20fc"))
	draw_rect(Rect2(105,81,1230,738),Color("84795d"),false,1.)
	for y in [247,514]:draw_line(Vector2(778,y),Vector2(1273,y),RULE)
	draw_line(Vector2(719,132),Vector2(719,767),RULE,1.)
	for y in [132,767]:
		draw_colored_polygon(PackedVector2Array([Vector2(719,y-6),Vector2(723,y),Vector2(719,y+6),Vector2(715,y)]),GOLD)
	for corner in [Vector2(105,81),Vector2(1335,81),Vector2(105,819),Vector2(1335,819)]:
		for axis in [Vector2.RIGHT,Vector2.DOWN]:
			draw_line(corner,corner+axis*signf((Vector2(720,450)-corner).dot(axis))*45.,GOLD,2.)
	for i in 14:
		var f:=i/13.
		_link(Vector2(137+247*f,101+55*sin(PI*f*.82)),.53-.9*f,13. if i%2==0 else 9.)
	_link(Vector2(412,151),0.,39.)
	draw_rect(Rect2(401,177,22,43),Color("ae743c"))
	for i in 13:
		var x:float=(i-6)*4.
		var y:=sqrt(1.-x*x/750.)
		draw_line(Vector2(412+x,190-12*y),Vector2(412+x,190+12*y),Color("704126"),4.,true)
		draw_line(Vector2(411+x,190-12*y),Vector2(411+x,190+12*y),GOLD.darkened(absf(x)*.015),2.1,true)
	for y in [180,201,205]:draw_line(Vector2(392,y),Vector2(432,y),Color("fbd596"),2.)
	for i in 12:draw_circle(CENTER+Vector2(1,11),253+i,Color("01060715"))
	draw_circle(CENTER,254,Color("80532e"))
	for row in [[253,"f3ce90",2],[249,"61361c",6],[245,"bb8249",6],[241,"ffdfa0",3],[238,"745025",3],[235,"d39e57",4]]:
		_circle(row[0],Color(row[1]),row[2])
	for i in 156:
		var a:=Vector2.from_angle(i*TAU/156.)
		draw_line(CENTER+a*242.,CENTER+a.rotated(.014)*248.,Color("f1ca8588"),1.4,true)
	for start in [-2.99,-.66,1.82]:
		for r in [239.,245.,252.]:
			draw_arc(CENTER,r,start,start+.54,36,Color("ffe7aac0"),2.1,true)
	draw_circle(CENTER,233,Color("142e30"))
	_circle(229,GOLD)
	for i in 89:
		var a:=Vector2.UP.rotated(1.36+i*.0405)
		draw_line(CENTER+a*211,CENTER+a*(219 if i%4==0 else 215),Color("aa8f60"),1.3,true)
	_circle(194,Color("efc588"),4.)
	draw_circle(CENTER,191,FACE)
	for i in 24:
		_circle(190.-i,Color(0.44,0.22,0.12,.19*(1.-i/24.)),1.1)
	for i in 60:
		var a:=Vector2.UP.rotated(i*TAU/60.)
		draw_line(CENTER+a*186.,CENTER+a*(171 if i%5==0 else 177),DARK,3. if i%5==0 else 1.3,true)
	for r in [187.,174.,131.,123.,104.]:_circle(r,Color("967550"),.85)
	var hours := ["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"]
	for i in 12:
		var a:=Vector2.UP.rotated(i*TAU/12.)
		_engrave(hours[i],CENTER+a*151.,24,DARK)
		draw_circle(CENTER+a*127,2.,RED)
	for i in 120:
		var v:=Vector2.from_angle(i*TAU/120.)
		draw_line(CENTER+v*105.,CENTER+v.rotated(.19)*122.,Color("ae8f5eaa"),.7,true)
	_engrave("G R E Y H A V E N",CENTER+Vector2(0,-61),12,DARK)
	_engrave("1897",CENTER+Vector2(0,62),18,DARK)
	for row in 3:
		var line:=PackedVector2Array()
		for i in 41:
			line.append(CENTER+Vector2(i-20.,-48.+2.9*row+1.3*sin(i*.39)))
		draw_polyline(line,Color("896235"),.9,true)
	for side in [-1.,1.]:
		draw_line(CENTER+Vector2(31*side,62),CENTER+Vector2(64*side,62),Color("9d723b"))
		draw_circle(CENTER+Vector2(66*side,62),2.,Color("9d723b"))

func _moving():
	var v:=Vector2.UP.rotated(ANGLES[selected])
	var angle:=v.angle()
	hands.draw_arc(CENTER,213.,angle-.139,angle+.139,30,GOLD,33.,true)
	hands.draw_arc(CENTER,213.,angle-.134,angle+.134,30,Color("8b3226"),31.,true)
	for i in 4:
		var word:="×%d"%RATES[i]
		var at:=CENTER+Vector2.UP.rotated(ANGLES[i])*213.
		var w:=roman.get_string_size(word,HORIZONTAL_ALIGNMENT_CENTER,-1,19).x
		var baseline:=Vector2(-w*.5,(roman.get_ascent(19)-roman.get_descent(19))*.5)
		hands.draw_string(roman,at+baseline,word,HORIZONTAL_ALIGNMENT_LEFT,-1,19,IVORY if i==selected else GOLD)
	hands.draw_colored_polygon(PackedVector2Array([CENTER+v*190.,CENTER+v.rotated(-.052)*166.,CENTER+v.rotated(.052)*166.]),RED)
	var sec:=current/1000.
	for arm in [[43200.,112.,5.2],[3600.,158.,3.7]]:
		var a:=Vector2.UP.rotated(TAU*sec/arm[0])
		var tip:Vector2=CENTER+a*arm[1]
		var side:Vector2=a.orthogonal()*arm[2]
		hands.draw_line(CENTER-a*23.,tip-a*18,DARK,arm[2],true)
		hands.draw_colored_polygon(PackedVector2Array([tip,tip-a*29.+side*1.38,tip-a*49.,tip-a*29.-side*1.38]),DARK)
		hands.draw_circle(tip-a*29.,arm[2]*.54,FACE)
	var s:=Vector2.UP.rotated(TAU*sec/60.)
	hands.draw_line(CENTER-s*43.,CENTER+s*178.,RED,1.85,true)
	hands.draw_arc(CENTER-s*39.,7.,0,TAU,30,RED,2.,true)
	hands.draw_circle(CENTER,10.,DARK)
	hands.draw_circle(CENTER,7.,GOLD)
	hands.draw_circle(CENTER,4.,RED)
