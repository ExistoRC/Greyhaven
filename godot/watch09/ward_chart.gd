extends Control

const Plan=preload("res://town09/plan.gd")
const BRASS=Color("f0ce8f")
const SEA=Color("a1ddc6")
const SPANS=[Rect2(31,-39,68,68),Rect2(-34,-46,77,77),Rect2(-59,-98,65,65)]
var ward:=0
var feet:Vector2
var doors:Dictionary
var selected:=""
var ids:Array
var centres:=PackedVector2Array()
var hover:=-1
var type:Font
signal picked(id:String)

func project(p:Vector2)->Vector2:
	var r:Rect2=SPANS[ward]
	return size*.5+(p-r.get_center())*minf(size.x/r.size.x,size.y/r.size.y)

func ink(poly:PackedVector2Array)->PackedVector2Array:
	var out:=PackedVector2Array()
	for p in poly:out.append(project(p))
	return out

func _draw()->void:
	draw_rect(Rect2(Vector2.ZERO,size),Color("0a1c22"))
	for i in range(0,360,14):
		for j in 8:
			var q:=Vector2(j*62+i%33,i)
			draw_line(q,q+Vector2(15,-4),Color("203c44"),.9)
	var bank:=ink(Plan.shore())
	draw_colored_polygon(bank,Color("284442"))
	bank.append(bank[0])
	draw_polyline(bank,Color("86ab99"),2.,true)
	for path in Plan.routes():
		var track:=ink(path)
		draw_polyline(track,Color("465f53"),8.,true)
		draw_polyline(track,Color("759788"),1.2,true)
	for ring in Plan.footprints():
		var q:=ink(ring)
		draw_colored_polygon(q,Color("132b2d"))
		q.append(q[0])
		draw_polyline(q,Color("658477"),1.2,true)
	centres.clear()
	for i in ids.size():
		var id:String=ids[i]
		var p:Vector2=project(doors[id])
		var v:=p
		if ward==0:
			if id=="back":v+=Vector2(-11,-18)
			if id=="pump":v+=Vector2(-2,21)
			if id=="wright":v+=Vector2(18,-16)
		elif ward==1:
			if id=="stairs":v+=Vector2(-18,-12)
			if id=="guest":v+=Vector2(18,2)
		elif ward==2:
			if id=="soup":v+=Vector2(-8,13)
			if id=="slip":v+=Vector2(8,13)
		centres.append(v)
		draw_line(p,v,BRASS,1.4,true)
		draw_circle(p,2.6,BRASS)
		var key:bool=selected==id
		if key:draw_arc(v,18,0,TAU,48,BRASS,1.6,true)
		draw_circle(v,13.,BRASS if key else (SEA if i==hover else Color("122628")))
		draw_arc(v,13.,0,TAU,40,BRASS if key else SEA,1.2,true)
		draw_string(type,v+Vector2(-11,5),str(i+1),HORIZONTAL_ALIGNMENT_CENTER,22,15,Color("122226") if key or i==hover else SEA)
	var me:=project(feet)
	if Rect2(Vector2.ZERO,size).has_point(me):
		draw_arc(me,6.,0,TAU,30,Color("081617"),3.,true)
		draw_circle(me,4.5,Color("ffffff"))
	draw_rect(Rect2(Vector2.ZERO,size),Color("57756b"),false,2.)
	draw_line(Vector2(25,59),Vector2(25,31),BRASS,1.4,true)
	draw_line(Vector2(25,31),Vector2(20,41),BRASS,1.5,true)
	draw_line(Vector2(25,31),Vector2(30,41),BRASS,1.5,true)
	draw_string(type,Vector2(13,25),"N",HORIZONTAL_ALIGNMENT_CENTER,24,15,BRASS)

func _gui_input(e:InputEvent)->void:
	if e is InputEventMouseMotion or e is InputEventMouseButton:
		var next:=-1
		for i in centres.size():
			if e.position.distance_to(centres[i])<17.:
				next=i
				break
		if next!=hover:
			hover=next
			mouse_default_cursor_shape=CURSOR_POINTING_HAND if hover!=-1 else CURSOR_ARROW
			queue_redraw()
		if next>=0 and e is InputEventMouseButton and e.pressed and e.button_index==MOUSE_BUTTON_LEFT:
			picked.emit(ids[next])
