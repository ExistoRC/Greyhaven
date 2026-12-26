extends Node3D

const Town = preload("res://town09/town.gd")
const Plan = preload("res://town09/plan.gd")
const Round = preload("res://field09/round.gd")
const Actor = preload("res://field09/actor.gd")
const Pit = preload("res://field09/pit_points.gd")
const Parish = preload("res://field09/parish_points.gd")
const Furnace = preload("res://field09/furnace_points.gd")
const Tide = preload("res://field09/tide_points.gd")
const REACH = 3.25
const DRAW_RADIUS = 27.
const MODEL_LIMIT = 7
const CLEARANCE = .68
const CELL = 14.
const EYE = 1.62
const CROUCH_EYE = 1.03
const CROUCH_TIME = .22
var cam := Camera3D.new()
var town := Town.new()
var courier := Round.new()
var walkers=preload("res://field09/ward_walk.gd").new()
var wardrobe = preload("res://field09/wardrobe.gd").new()
var actors := {}
var people := {}
var positions := {}
var grid := {}
var errands := {}
var state := {}
var feet := Vector2.ZERO
var guard_feet: Vector2 = Vector2.INF
# Thresholds are checked on every substep, including a diagonal slide.
var entry_gate := Callable()
var winded:=false
var crouched := false
var _crouch_blend := 0.
var clock := 0.
var speaker := ""
var target := ""
var near_ids := []
var built := false
var distant_view := false
var knock_scene: Node3D
var saved_camera: Transform3D
var saved_fov := 65.

func _notification(what: int):
	if what!=NOTIFICATION_PREDELETE or built:return
	if is_instance_valid(cam) and not cam.get_parent():cam.free()
	if is_instance_valid(town) and not town.get_parent():
		for obj in [town.sun,town.letter]:
			if is_instance_valid(obj) and not obj.get_parent():obj.free()
		town.free()

func play_knock(outcome: String) -> void:
	if not built or outcome not in ["accepted","refused","absent"] or knocking():return
	saved_camera = cam.transform
	saved_fov = cam.fov
	for person in actors.values():person.visible = false
	target = ""
	knock_scene = load("res://field09/knock.gd").new()
	add_child(knock_scene)
	knock_scene.start(outcome,cam,wardrobe,town.ground(43.,-17.))

func knocking() -> bool:
	return is_instance_valid(knock_scene)

func stop_knock() -> void:
	if not knocking():return
	knock_scene.free()
	knock_scene = null
	cam.transform = saved_camera
	cam.fov = saved_fov
	for person in actors.values():person.visible = true
	_stream()

func build() -> void:
	if built:return
	built = true
	add_child(town)
	town.build()
	add_child(cam)
	cam.near = .045
	cam.far = 265.
	cam.fov = 65.
	cam.current = true
	warp("desk")

func body_position() -> Vector3:
	return Vector3(feet.x,town.floor_at(feet),feet.y)

func zone() -> String:
	return Plan.zone(feet)

func _place_camera() -> void:
	var height := lerpf(EYE,CROUCH_EYE,smoothstep(0.,1.,_crouch_blend))
	cam.position = body_position() + Vector3.UP*height

func set_crouched(value: bool) -> void:
	crouched = value

func stand(p: Vector2) -> void:
	if knocking():return
	if not p.is_finite() or not town.can_walk(p):return
	if feet.distance_squared_to(p)>REACH*REACH:wardrobe.births=0
	feet = p
	_place_camera()
	_stream()

func warp(key: String) -> void:
	if knocking():return
	if not Plan.STOPS.has(key):return
	cam.rotation = Vector3(-.076,Plan.yaw(key),0)
	if key=="desk":cam.rotation = Vector3(-.36,.966,0)
	stand(Plan.STOPS[key])

func look(delta: Vector2) -> void:
	if knocking():return
	cam.rotation = Vector3(clampf(cam.rotation.x-delta.y*.0033,-1.24,1.16),cam.rotation.y-delta.x*.0033,0)

func walk(dt: float, rate:=1) -> void:
	var side := float(Input.is_key_pressed(KEY_D))-float(Input.is_key_pressed(KEY_A))
	var forward := float(Input.is_key_pressed(KEY_S))-float(Input.is_key_pressed(KEY_W))
	var dir := Vector2(side,forward).rotated(-cam.rotation.y)
	move_vector(dir,dt,Input.is_key_pressed(KEY_SHIFT))
	tick(dt,rate)

func _body_blocks(p: Vector2, q: Vector2) -> bool:
	var d := p.distance_squared_to(q)
	return d < CLEARANCE*CLEARANCE and d < feet.distance_squared_to(q)

func _clear(p: Vector2) -> bool:
	if not town.can_walk(p):return false
	if guard_feet.is_finite() and _body_blocks(p,guard_feet):return false
	for id in near_ids:
		if _body_blocks(p,positions[id]):return false
	# One-use consent is consumed only when a crossing actually succeeds.
	if entry_gate.is_valid() and not entry_gate.call(feet,p):return false
	return true

func move_vector(direction: Vector2, dt: float, running := false) -> void:
	if knocking():return
	if dt <= 0. or direction.is_zero_approx():return
	var origin := zone()
	var speed := 1.95 if crouched else (5.9 if running and not winded else 3.75)
	var distance := speed*minf(dt,.24)
	var steps := ceili(distance/.08)
	var stride := direction.normalized()*distance/steps
	for i in steps:
		if _clear(feet+stride):feet += stride
		elif not is_zero_approx(stride.x) and _clear(feet+Vector2(stride.x,0)):feet.x += stride.x
		elif not is_zero_approx(stride.y) and _clear(feet+Vector2(0,stride.y)):feet.y += stride.y
		else:break
		if zone() != origin:break
	_place_camera()

func _cell(p: Vector2) -> Vector2i:
	return Vector2i((p/CELL).floor())

# The service supplies districts. Put people in those districts only, away
# from the exact warp point, the door axis, and the courier's narrow path.
func _valid_position(p: Vector2, place: String, occupied: Array) -> bool:
	if Plan.zone(p) != place or not town.can_walk(p):return false
	if p.distance_to(Plan.STOPS[place]) < 1.3:return false
	# The same check applies to incidental walks. Reserve Ada's spot even
	# when a higher-ranked resident is assigned to the pier before her.
	if place=="mine":
		# Keep the inspection apron clear, including the turn back to the
		# street from the wheel and the eastbound footpath along the wall.
		if p.x<57.2 and p.y< -70.43 and p!=Pit.FOREMAN:return false
		if p.distance_to(Geometry2D.get_closest_point_to_segment(p,Pit.VALVE,Vector2(74.85,-74.75)))<1.:return false
	if place=="chapel" and p.distance_to(Geometry2D.get_closest_point_to_segment(p,Vector2(-19,46.8),Parish.STOP))<1.:return false
	if place=="gate" and state.get("margin") is Dictionary and state.margin.get("edition")==4:
		if p.distance_to(Furnace.OTTO)<1.42:return false
		if p.distance_to(Geometry2D.get_closest_point_to_segment(p,Furnace.PLATE,Furnace.EAR))<1.:return false
	if place=="pier" and state.get("margin") is Dictionary and state.margin.get("edition")==4:
		# Leave the gangway south to the rescue shed open both ways.
		if p.y>=Plan.STOPS.pier.y and absf(p.x)<1.18:return false
		if p.distance_to(Tide.ADA)<1.42:return false
		if p.distance_to(Geometry2D.get_closest_point_to_segment(p,Plan.STOPS.pier,Tide.FRONT))<1.:return false
		if p.distance_to(Geometry2D.get_closest_point_to_segment(p,Tide.FRONT,Tide.BOW))<1.:return false
	if place == "desk" and p.distance_to(Vector2(17.55,43.5)) < 1.65:return false
	if place in ["post","desk","chapel","hall","inn"] and absf(p.x-Plan.STOPS[place].x)<1.04:return false
	for q in occupied:
		if p.distance_squared_to(q) < 1.42*1.42:return false
	return true

func _assign(person: Dictionary, occupied: Array) -> void:
	var place: String = person.get("place","unknown")
	if not Plan.STOPS.has(place):return
	var home: Vector2 = Plan.STOPS[place]
	var p := home
	if person.id=="noah" and place=="post" and int(state.get("turn",0))==0:
		p = Round.STATIONS[0]
	# Ida takes the right side of the gate. Stan stands north of the wheel
	# path, clear of the inspection apron and visible from the same stop.
	elif person.id=="stan" and place=="mine" and _valid_position(Pit.FOREMAN,place,occupied) and not town.occludes(home,Pit.FOREMAN):
		p=Pit.FOREMAN
	elif person.get("x") is float or person.get("x") is int:
		p = Vector2(person.x,person.get("z",home.y))
		if not p.is_finite() or Plan.zone(p)!=place or not town.can_walk(p):return
	else:
		var found := false
		for i in 60:
			var angle := (-.64 if i == 0 else .64) if i<2 else i*2.39996
			var radius := 2.36 if i < 2 else 1.7+.074*i
			p = home + Vector2(0,-radius).rotated(angle-Plan.yaw(place))
			if _valid_position(p,place,occupied):
				found = true
				break
		if not found:return
	var cell := _cell(p)
	if not grid.has(cell):grid[cell] = []
	grid[cell].append(person.id)
	occupied.append(p)
	positions[person.id] = p
	people[person.id] = person

# Short incidental walks do not change anyone's district, appointments or
# knowledge. They are confined to unoccupied, navigable strips in that block.
func _errands() -> void:
	var previous := errands
	errands = {}
	var strips := {}
	for id in people:
		var person: Dictionary = people[id]
		if id in Actor.Lead.IDS or person.has("x"):continue
		if int(person.get("rank",1))>0 and person.get("pose","")!="walk":continue
		var place: String = person.place
		if strips.get(place,0)>=2:continue
		var p: Vector2 = positions[id]
		var start := absf(hash(id)%100)*.0628
		for i in 8:
			var stride := Vector2.from_angle(start+i*PI*.25)*.245
			var free := true
			for j in range(1,9):
				var q := p+stride*j
				if not _valid_position(q,place,[]):
					free=false
					break
				for other in positions:
					if other==id:continue
					var test: Vector2 = positions[other]
					if errands.has(other):test=Geometry2D.get_closest_point_to_segment(q,test,errands[other].end)
					if q.distance_squared_to(test)<1.44:
						free=false
						break
				if not free:break
			if not free:continue
			var destination := p+stride*8
			var old: Dictionary = previous.get(id,{})
			if old.get("start")==p and old.get("end")==destination:
				errands[id] = old
			else:
				errands[id] = {"start":p,"end":destination,"distance":0.,"out":true,"dwell":start*.64,"moving":false,"point":p}
			strips[place] = strips.get(place,0)+1
			break
	for id in errands:positions[id] = errands[id].point

func _step_locals(dt: float) -> void:
	for id in errands:
		var leg: Dictionary = errands[id]
		leg.moving = false
		if id==speaker or feet.distance_to(positions[id])<3.35:continue
		if leg.dwell>0.:
			leg.dwell -= dt
			continue
		var goal: Vector2 = leg.end if leg.out else leg.start
		var point: Vector2 = leg.point.move_toward(goal,minf(.24,dt)*1.08)
		leg.distance += point.distance_to(leg.point)
		leg.point = point
		positions[id] = point
		if point.is_equal_approx(goal):
			leg.out = not leg.out
			leg.dwell = 3.8+absf(hash(id)%31)*.1
		else:leg.moving = true

func update_state(data: Dictionary, changing_street:=false) -> void:
	state = data
	var hour := int(state.get("nowMs",9*3600000)/3600000)%24
	if data.has("nowMs"):town.set_clock(int(data.nowMs))
	if town.night != (hour >= 18 or hour < 6):town.set_night(hour >= 18 or hour < 6)
	var progress: Dictionary = data.get("tail",{}) if data.get("tail") is Dictionary else {}
	courier.sync(int(progress.get("stage",4)),float(progress.get("seconds",-1.)))
	grid.clear()
	people.clear()
	positions.clear()
	var occupied := []
	var locals := []
	for p in data.get("people",[]):
		if p.has("journey"):continue
		if p.id == "noah" and courier.active():
			people.noah = p
		elif Plan.STOPS.has(p.get("place","")):
			locals.append(p)
	if courier.active():
		if not people.has("noah"):people.noah = {"id":"noah","name":tr("诺亚"),"job":tr("邮差"),"rank":2}
		positions.noah = courier.position
		# A changing progress timestamp must not reseat the other residents.
		occupied.append_array(Round.STATIONS)
	locals.sort_custom(func(a,b):
		var delta := int(a.get("rank",0))-int(b.get("rank",0))
		return delta>0 if delta else a.id<b.id)
	for p in locals:_assign(p,occupied)
	_errands()
	walkers.attach(self,data)
	for id in actors:actors[id].sync(state)
	if not changing_street:_stream()

func _in_view(p: Vector2) -> bool:
	if distant_view:return false
	var center := Vector3(p.x,town.floor_at(p)+1.1,p.y)
	var local := cam.transform.affine_inverse()*center
	if local.z >= 0.:return false
	var fov := -local.z*tan(deg_to_rad(cam.fov*.5))
	var size := get_viewport().get_visible_rect().size
	if absf(local.x)>fov*size.x/maxf(1.,size.y)+.32 or absf(local.y)>fov+.86:return false
	return not town.occludes(feet,p)

func _heading(id: String) -> float:
	if walkers.legs.has(id):return walkers.direction(id,positions[id],feet,id==speaker or id==target)
	if id == "noah" and courier.moving():return courier.heading
	var p: Vector2 = positions[id]
	if errands.has(id) and errands[id].moving:
		var leg: Dictionary = errands[id]
		var step: Vector2 = (leg.end if leg.out else leg.start)-p
		return atan2(step.x,step.y)
	var to: Vector2 = Plan.STOPS[Plan.zone(p)]-p
	if id==speaker or id==target or (id=="noah" and feet.distance_to(p)<5.):to = feet-p
	elif Plan.zone(p)=="post" and id!="noah":
		to = Round.STATIONS[0]-p if id=="elaine" else Vector2(signf(p.x-19.)*.72,-.58)
	else:to = to.rotated(.42*sin(hash(id)*.001))
	return atan2(to.x,to.y)

func _sole(p: Vector2) -> float:
	var h := town.floor_at(p)
	var key := Plan.zone(p)
	if Plan.PORTALS.has(key):
		var portal: Array = Plan.PORTALS[key]
		var depth: float = (portal[1]-p.y)*cos(portal[2])
		if depth>.02:
			return h+(.057 if absf(p.x-portal[0])<1.18 and depth>.825 and depth<9.175 else .031)
	return h

func _stream() -> void:
	if knocking():return
	var candidates := []
	near_ids.clear()
	var base := _cell(feet)
	for dz in range(-2,3):
		for dx in range(-2,3):
			var cell := base+Vector2i(dx,dz)
			if grid.has(cell):near_ids.append_array(grid[cell])
	if courier.active() and positions.has("noah") and "noah" not in near_ids:near_ids.append("noah")
	for id in walkers.legs:
		if positions[id].distance_squared_to(feet)<=DRAW_RADIUS*DRAW_RADIUS and id not in near_ids:near_ids.append(id)
	for id in near_ids:
		var p: Vector2 = positions[id]
		var d := feet.distance_squared_to(p)
		if d<.32*.32 or d>DRAW_RADIUS*DRAW_RADIUS or not _in_view(p):continue
		var bias:=(-2000. if id==speaker else -1000. if d<=REACH*REACH else 0.)
		if people[id].get("priority",false) or id=="noah":bias-=730.
		if actors.has(id):bias-=minf(2.,d*.08)
		candidates.append({"id":id,"score":bias+d})
	candidates.sort_custom(func(a,b):return a.score<b.score)
	var wanted := {}
	for i in mini(candidates.size(),MODEL_LIMIT):wanted[candidates[i].id] = true
	for id in actors.keys():
		if wanted.has(id):continue
		actors[id].free()
		actors.erase(id)
	wardrobe.begin_frame()
	var generated := false
	for id in wanted:
		if not actors.has(id):
			var immediate:bool=id==speaker or feet.distance_squared_to(positions[id])<=REACH*REACH
			if not wardrobe.eligible(id,immediate):continue
			if not wardrobe.stock.has(id) and not wardrobe.catalog.has(id):
				if generated:continue
				generated = true
			var begin_create:=Time.get_ticks_usec()
			var actor := Actor.new(people[id],_heading(id),state,wardrobe)
			add_child(actor)
			actors[id] = actor
			wardrobe.births+=1
			wardrobe.spent+=Time.get_ticks_usec()-begin_create
		var p: Vector2 = positions[id]
		actors[id].position = Vector3(p.x,_sole(p),p.y)
		var slope := atan2(town.ground(p.x,p.y+.32)-town.ground(p.x,p.y-.32),.64)
		actors[id].shadow.basis = actors[id].basis.inverse()*Basis(Vector3.RIGHT,-slope)
	wardrobe.nearby(near_ids,positions,feet)
	target = _aimed()

func _aimed() -> String:
	if knocking():return ""
	var best := ""
	var score := INF
	for id in actors:
		var p: Vector2 = positions[id]
		var d := feet.distance_to(p)
		if d > REACH or d < .25:continue
		if id=="noah" and courier.active():
			if courier.moving():continue
		elif not walkers.legs.has(id) and people[id].get("place","") != zone():continue
		if absf(town.floor_at(feet)-town.floor_at(p))>1.85:continue
		var head: Vector3 = actors[id].position+Vector3.UP*1.48
		var ray := head-cam.position
		var facing := ray.normalized().dot(-cam.basis.z)
		if facing < .94:continue
		# A nearer person's torso can block a conversation as surely as a wall.
		var blocked := false
		for other in actors:
			if other==id:continue
			var q: Vector2 = positions[other]
			if q.distance_to(feet)>=d:continue
			if Geometry2D.get_closest_point_to_segment(q,feet,p).distance_to(q)<.31:
				blocked=true
				break
		var weight := 1.-facing+d*.004
		if not blocked and weight < score:
			best = id
			score = weight
	return best

func _courier_position() -> Vector2:
	var p := courier.position
	if courier.moving():
		var path := Vector2(sin(courier.heading),cos(courier.heading))
		var side := path.orthogonal()
		var lateral := side.dot(feet-p)
		var offset := absf(path.dot(feet-p))
		if absf(lateral)<.76 and offset<1.65:
			var amount := (.76-absf(lateral))*(1.-smoothstep(.41,1.65,offset))
			var next := p + side*amount*(-1. if lateral>0. else 1.)
			if town.can_walk(next):p=next
	if feet.distance_to(p)>=CLEARANCE:return p
	var normal := (p-feet).normalized()
	if normal.is_zero_approx():normal = Vector2.RIGHT
	var shifted := feet + normal*CLEARANCE
	return shifted if town.can_walk(shifted) else p

func tick(dt: float, rate:=1) -> void:
	if knocking():
		if knock_scene.advance(dt):stop_knock()
		return
	# Local posture follows real time even while the town clock is accelerated.
	var posture := 1. if crouched else 0.
	if _crouch_blend != posture:
		_crouch_blend = move_toward(_crouch_blend,posture,maxf(dt,0.)/CROUCH_TIME)
		_place_camera()
	clock += dt
	_step_locals(dt*rate)
	if courier.active():
		courier.step(dt*rate)
		positions.noah = _courier_position()
	_stream()
	for id in actors:
		var leg: Dictionary = walkers.legs.get(id,errands.get(id,{}))
		var walking: bool = courier.moving() if id=="noah" and courier.active() else leg.get("moving",false)
		var activity: String = "talk" if id==speaker else str(people[id].get("pose","wait"))
		if id=="noah":actors[id].show_evidence(courier.stage if not walking else -1)
		actors[id].perform(clock,dt,id==target or id==speaker,activity,_heading(id),walking,leg.get("distance",courier.metres))

func speaking(id: String) -> void:
	speaker = id

func target_id() -> String:
	# A look and a keypress can arrive between two physics/render ticks.
	target = _aimed()
	return target

func target_info() -> Dictionary:
	if target_id().is_empty():return {}
	var p: Dictionary = people[target]
	return {"id":target,"name":p.get("name",target),"job":p.get("job",""),"rank":p.get("rank",0),
		"distance":feet.distance_to(positions[target]),"screen":cam.unproject_position(actors[target].global_position+Vector3.UP*1.98)}

func tail_ready() -> bool:
	return courier.active() and not courier.moving() and target_id()=="noah" and feet.distance_to(courier.position)<=REACH

# Seeing the handoff is independent of the tighter conversation reticle.
func observing_noah()->bool:
	if distant_view or not courier.active() or courier.moving() or not actors.has("noah"):return false
	if feet.distance_to(courier.position)>6. or town.occludes(feet,courier.position):return false
	var ray:Vector3=actors.noah.position+Vector3.UP*1.35-cam.position
	if ray.normalized().dot(-cam.basis.z)<.86:return false
	for id in actors:
		if id=="noah":continue
		var q:Vector2=positions[id]
		if q.distance_to(feet)<feet.distance_to(courier.position) and Geometry2D.get_closest_point_to_segment(q,feet,courier.position).distance_to(q)<.31:return false
	return true

func tail_status() -> Dictionary:
	var p := courier.position
	return {"stage":courier.stage,"moving":courier.moving(),"visible":actors.has("noah") and courier.active(),
		"distance":feet.distance_to(p),"ready":tail_ready(),"place":Round.PLACES[courier.stage] if courier.active() else "",
		"x":p.x,"z":p.y}
