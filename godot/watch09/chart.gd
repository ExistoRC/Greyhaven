extends Control
const Plan=preload("res://town09/plan.gd")
const Pump=preload("res://field09/pump_points.gd")
const Refuge=preload("res://field09/refuge_points.gd")
const WALK={"pump":Pump.STOP,"rescue":Refuge.DOOR}
const WALK_NAMES={"pump":"六号泵站","rescue":"救生所"}
var feet:Vector2
var aim:Vector2
var heading:float
var font:Font
var names:Dictionary
var next_key:String
var signs:Dictionary={}
var history:Array
var focus:=""
var restricted:=Rect2()
var lodging_labels:Dictionary={}
signal chose(id:String)
signal rest_at(id:String)

func room_tag(key:String)->Rect2:
	return Rect2(label_point(key)+Vector2(-66,-46 if key=="market" else 20),Vector2(132,26))

func plot(p:Vector2)->Vector2:
	return Vector2(406,364)+p*3.13

func coordinate(key:String)->Vector2:
	return WALK[key] if WALK.has(key) else Plan.STOPS[key]

func label_point(key:String)->Vector2:
	var p:=plot(coordinate(key))
	match key:
		"counter":return p+Vector2(167,13)
		"post":return p+Vector2(-73,-20) if restricted.has_area() else p+Vector2(68,-16)
		"desk":return p+Vector2(68,13)
		"hall","chapel":return p+Vector2(-70,-4 if key=="hall" else 13)
		"gate":return p+Vector2(84,-4)
		"alley":return p+Vector2(96,0)
		"east":return p+Vector2(32,32)
		"market":return p+Vector2(-20,-19)
		"inn":return p+Vector2(-71,12)
		"rescue":return p+Vector2(-71,-23)
		"pump":return p+Vector2(88,1)
		"mine":return p+Vector2(95,17)
		"pier":return p+Vector2(75,-9)
	return p+Vector2(0,-13)

func polygon(points:PackedVector2Array,fill:Color,edge:Color,width:float)->void:
	var ink:=PackedVector2Array()
	for p in points:ink.append(plot(p))
	draw_colored_polygon(ink,fill)
	ink.append(ink[0])
	draw_polyline(ink,edge,width,true)

func _draw() -> void:
	var brass:=Color("d4b178")
	for j in range(10):
		for i in range(20):
			var p:=Vector2(134+28*i+j%2*13,67+j*15)
			draw_line(p,p+Vector2(15,-3),Color("234044"),1.2,true)
	polygon(Plan.shore(),Color("223535"),Color("80968a"),1.7)
	for path in Plan.routes():
		var trail:=PackedVector2Array()
		for p in path:trail.append(plot(p))
		draw_polyline(trail,Color("4a6260"),6.,true)
		draw_polyline(trail,Color("849182"),1.,true)
	for lot in Plan.footprints():polygon(lot,Color("132524"),Color("63776d"),1.2)
	if names.has("rescue"):
		draw_rect(Rect2(plot(Refuge.LOT.position),Refuge.LOT.size*3.13),Color("101e20"))
		draw_line(plot(Pump.WALL.position),plot(Pump.WALL.end),Color("cf8e5a"),2.6)
	var last:=Vector2.ZERO
	for event in history:
		if not Plan.STOPS.has(event.place):continue
		var p:=plot(Plan.STOPS[event.place])
		if last!=Vector2.ZERO:draw_dashed_line(last,p,Color("b97952"),2.,7.)
		last=p
	for key in names:
		var p:=plot(coordinate(key))
		var q:=label_point(key)
		var color:=brass if key==next_key else (Color("93d3c6") if key in WALK else Color("dad6bf"))
		if signs.has(key):
			color=signs[key]
			draw_arc(p,8,0,TAU,32,color,2.,true)
			draw_rect(Rect2(q-Vector2(54,19),Vector2(108,38)),color,false,1.5)
		if focus==key:color=Color.WHITE
		draw_line(p,q,color,1.35)
		draw_circle(p,4,color)
		draw_rect(Rect2(q-Vector2(51,16),Vector2(102,32)),Color("385050") if focus==key else Color("112425"))
		draw_string(font,Vector2(q.x-51,q.y+7),tr(names[key]),HORIZONTAL_ALIGNMENT_CENTER,102,14,color)
	for key in lodging_labels:
		var r:=room_tag(key)
		var colour:=Color("ffdf9a") if focus=="room_"+key else Color("95d5c8")
		if key=="market":
			var foot:=plot(Vector2(-3,-20.))
			var edge:=Vector2(foot.x,r.end.y)
			draw_line(foot,edge,colour,1.6)
			draw_circle(foot,5.5,Color("102a28"))
			draw_circle(foot,3.6,colour)
		draw_rect(r,Color("315854") if focus=="room_"+key else Color("123332"))
		draw_rect(Rect2(r.position,Vector2(3,26)),colour)
		draw_string(font,r.position+Vector2(4,18),tr(lodging_labels[key]),HORIZONTAL_ALIGNMENT_CENTER,126,14,colour)
	if restricted.has_area():
		var area:=Rect2(plot(restricted.position),restricted.size*3.13)
		var tint:=Color("ffac6e")
		draw_rect(area,Color("a5362ccc"))
		draw_rect(area,tint,false,1.6)
		for i in 5:
			draw_line(area.position+Vector2(1,i*7+8),area.position+Vector2(area.size.x-1,i*7+2),tint,1.6)
		var pin:=area.get_center()
		draw_line(pin,pin+Vector2(37,-44),tint,1.6)
		draw_rect(Rect2(pin+Vector2(36,-58),Vector2(116,27)),Color("52251e"))
		draw_string(font,pin+Vector2(36,-39),tr("侧院禁区"),HORIZONTAL_ALIGNMENT_CENTER,116,15,tint)
	var me:=plot(feet)
	var dir:=Vector2(0,-1).rotated(-heading)
	draw_circle(me,8.,Color("133438"))
	draw_circle(me,5.,Color("8fe8cd"))
	draw_line(me,me+dir*18,Color("8fe8cd"),3.)
	if aim.is_finite():draw_arc(plot(aim),11.,0,TAU,32,brass,2.,true)
	draw_string(font,Vector2(47,57),"N",HORIZONTAL_ALIGNMENT_CENTER,30,18,brass)
	draw_line(Vector2(62,69),Vector2(62,110),brass,2.)
	draw_line(Vector2(62,69),Vector2(56,86),brass,2.)
	draw_line(Vector2(62,69),Vector2(68,86),brass,2.)

func _gui_input(e:InputEvent)->void:
	if e is InputEventMouseMotion or e is InputEventMouseButton:
		focus=""
		for key in lodging_labels:
			if room_tag(key).has_point(e.position):
				focus="room_"+key
				mouse_default_cursor_shape=CURSOR_POINTING_HAND
				queue_redraw()
				if e is InputEventMouseButton and e.pressed and e.button_index==MOUSE_BUTTON_LEFT:rest_at.emit(key)
				return
		for k in names:
			if Rect2(label_point(k)-Vector2(54,18),Vector2(108,36)).has_point(e.position) or e.position.distance_to(plot(coordinate(k)))<10.:
				focus=k
				break
		mouse_default_cursor_shape=CURSOR_POINTING_HAND if focus else CURSOR_ARROW
		queue_redraw()
		if focus and e is InputEventMouseButton and e.pressed and e.button_index==MOUSE_BUTTON_LEFT:chose.emit(focus)

