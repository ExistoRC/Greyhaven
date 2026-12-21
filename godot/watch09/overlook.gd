extends Control
const Chart=preload("res://watch09/chart.gd")

# Ground actors and their knowledge stay with Vale. In this view reveal
# geography and already recorded visits only.
var view:=Camera3D.new()
var axis:=-.54
var focus:=Vector2(0,-4)
var height:=107.
var font:Font
var g
var eye:Dictionary={}

func begin(game,face:Font)->void:
	g=game
	if g.data.has("cape") and game.field.feet.y < -58.:
		focus=game.field.feet.lerp(Vector2(0,-18),.46)
	font=face
	size=Vector2(1440,900)
	mouse_filter=MOUSE_FILTER_IGNORE
	add_child(view)
	view.current=true
	view.fov=55
	view.far=550.
	g.field.town.env.fog_density=.00092
	place()

func place()->void:
	var arm:=Vector2(0,height*.84).rotated(axis)
	view.position=Vector3(focus.x+arm.x,height,focus.y+arm.y)
	view.look_at(Vector3(focus.x,0.,focus.y))
	queue_redraw()

func _process(dt:float)->void:
	if not g.focused or get_viewport().gui_get_focus_owner() is LineEdit:return
	var before:=focus
	axis+=(float(Input.is_key_pressed(KEY_E))-float(Input.is_key_pressed(KEY_Q)))*dt*.89
	var move:=Vector2(float(Input.is_key_pressed(KEY_D))-float(Input.is_key_pressed(KEY_A)),float(Input.is_key_pressed(KEY_S))-float(Input.is_key_pressed(KEY_W)))
	focus=(focus+move.rotated(axis)*dt*height*.41).clamp(Vector2(-62,-93),Vector2(82,65))
	if before!=focus or Input.is_key_pressed(KEY_E) or Input.is_key_pressed(KEY_Q):place()

func _input(e:InputEvent)->void:
	if e is InputEventMouseButton and e.pressed and e.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
		height=clampf(height+(7. if e.button_index==MOUSE_BUTTON_WHEEL_DOWN else -7.),36.,152.)
		place()
	elif e is InputEventMouseMotion and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		axis-=e.relative.x*.004
		place()

func screen(p:Vector2,up:float)->Vector2:
	var loc:=Vector3(p.x,up+g.field.town.ground(p.x,p.y),p.y)
	if view.is_position_behind(loc):return Vector2(-900,-900)
	return view.unproject_position(loc)

func _draw()->void:
	var seen:=[]
	var last:=Vector2.INF
	for event in g.data.traces if not eye else []:
		if not event.place in g.Plan.STOPS:continue
		var p:=screen(g.Plan.STOPS[event.place],11.)
		if last.is_finite():draw_dashed_line(last,p,Color("e7b877"),2.8,9.,true)
		last=p
		seen.append(event.place)
	if eye:
		for event in eye.events:
			if event.kind!="seen" or not event.where in g.Plan.STOPS:continue
			if event.where in seen:continue
			seen.append(event.where)
			var point:=screen(g.Plan.STOPS[event.where],6.)
			draw_arc(point,14.,0,TAU,32,Color("efcd7b"),2.,true)
	var used:=[]
	var sites:=["desk","post","chapel","hall","pier","east","market","inn","mine","gate"]
	for place in seen:
		if place not in sites:sites.append(place)
	if g.data.has("cape"):sites.append_array(Chart.WALK.keys())
	for id in sites:
		var foot:bool=id in Chart.WALK
		var p:=screen(Chart.WALK[id],5.) if foot else screen(g.Plan.STOPS[id],11. if id not in ["pier","market","gate","mine"] else 3.)
		if not Rect2(60,134,1320,625).has_point(p):continue
		var r:=Rect2(p-Vector2(57,21),Vector2(114,40))
		var i:=0
		while i<used.size():
			if used[i].intersects(r):
				r.position.y+=44.
				i=0
			else:i+=1
		if r.end.y>784.:continue
		used.append(r)
		var tint:=Color("f9ce84") if id in seen else (Color("93d3c6") if foot else Color("efe7d1"))
		draw_line(p+Vector2(0,22),r.get_center(),tint,1.5)
		draw_circle(p+Vector2(0,22),3.,tint)
		draw_rect(r,Color("101e20ec"))
		draw_string(font,r.position+Vector2(0,27),tr(Chart.WALK_NAMES[id] if foot else g.NAMES[id]),HORIZONTAL_ALIGNMENT_CENTER,114,15,tint)
	var body:=screen(g.field.feet,10.)
	draw_arc(body,10.,0,TAU,32,Color("81f5d3"),3.,true)

