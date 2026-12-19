extends Node3D

# Witnessed event only. This scene receives a verdict, never a resolver.
# Local +Z is the outward normal of number three's west-facing front door.
const Actor = preload("res://field09/actor.gd")
const Form = preload("res://study/form.gd")
const DURATION = 7.05
var time := 0.
var outcome: String
var camera: Camera3D
var noah
var martha
var door := Node3D.new()
var ring := Node3D.new()
var envelope: Node3D
var original: Transform3D
var grip: Node3D
var light := OmniLight3D.new()
var wood := Form.mat("552d24",.8)
var oak := Form.mat("743c2c",.69)
var brass := Form.mat("dba94f",.35,.64)
var dark := Form.mat("17191a")

func start(result: String, lens: Camera3D, wardrobe, ground: float):
	outcome = result
	camera = lens
	position = Vector3(43.,ground,-17.)
	rotation.y = -PI*.5
	_threshold()
	noah = Actor.new({"id":"noah"},PI,{"turn":1},wardrobe)
	add_child(noah)
	grip = noah.letter.get_parent()
	original = noah.letter.transform
	envelope = noah.letter
	# The paper is a single physical object. Only its attachment changes.
	envelope.reparent(self,false)
	if outcome!="absent":
		martha = Actor.new({"id":"martha"},-1.2,{"turn":1},wardrobe)
		add_child(martha)
	add_child(light)
	light.position = Vector3(.65,2.43,2.45)
	light.light_color = Color("ffdfb8")
	light.omni_range = 3.94
	light.light_energy = 1.35
	advance(0.)

func _box(host: Node3D, at: Vector3, size: Vector3, finish: Material):
	var shape := BoxMesh.new()
	shape.size = size
	Form.place(host,finish,shape).position = at

func _threshold():
	# The house is not explorable. A deep reveal, trim and the moving
	# outer panel completely cover the static front of the town mesh.
	_box(self,Vector3(0,1.42,.512),Vector3(1.78,2.84,.047),dark)
	for side in [-1,1]:
		_box(self,Vector3(.91*side,1.43,.44),Vector3(.138,2.86,.35),wood)
	_box(self,Vector3(0,2.84,.44),Vector3(1.92,.14,.35),wood)
	add_child(door)
	door.position = Vector3(.84,.005,.591)
	_box(door,Vector3(-.84,1.39,0),Vector3(1.68,2.78,.093),oak)
	for side in [-1.,1.]:
		for y in [.657,2.11]:
			_box(door,Vector3(-.84+side*.382,y,.053),Vector3(.66,1.04,.035),wood)
			_box(door,Vector3(-.84+side*.382,y,.075),Vector3(.569,.962,.024),oak)
	for y in [.38,2.44]:
		_box(door,Vector3(-.138,y,.066),Vector3(.26,.052,.042),brass)
	Form.oval(door,brass,Vector3(-1.54,1.,.103),Vector3(.054,.054,.066))
	door.add_child(ring)
	ring.position = Vector3(-.92,1.32,.115)
	Form.oval(ring,brass,Vector3.ZERO,Vector3(.06,.052,.028))
	var path := []
	var width := []
	for i in 33:
		var a := TAU*i/32.
		path.append(Vector3(.091*sin(a),.091*(cos(a)-1.),.026))
		width.append(.012)
	Form.tube(ring,brass,path,width,10)

func _shot(from: Vector3, at: Vector3, fov: float):
	camera.global_position = to_global(from)
	camera.look_at(to_global(at),Vector3.UP)
	camera.fov = fov

func advance(dt: float) -> bool:
	time += maxf(dt,0.)
	if time>=DURATION:return true
	var arrival := smoothstep(0.,.63,time)
	var back := smoothstep(2.05,2.88,time)
	var meet := smoothstep(3.45,4.38,time)
	var withdraw := smoothstep(4.94,5.88,time)
	var offered := meet-withdraw
	var absent := outcome=="absent"
	var accept := outcome=="accepted"
	var answered := not absent and time>=2.94
	var strike := 0.
	for t in [.79,1.25,1.71]:
		strike += smoothstep(t-.172,t,time)-smoothstep(t,t+.205,time)
	var lifting := smoothstep(.24,.61,time)-smoothstep(1.9,2.31,time)
	ring.rotation.x = -.31*strike
	door.rotation.y = 1.59*smoothstep(2.42,2.91,time) if not absent else 0.
	var clear_door := smoothstep(1.94,2.46,time)-smoothstep(2.90,3.48,time) if not absent else 0.
	var facing := PI-((1.04 if absent else 1.27)*back)-.38*offered-.58*withdraw
	var stride := 1.16*arrival+.85*back
	noah.perform(time,dt,true,"listen",facing,arrival<1. or (back>0. and back<1.),stride)
	noah.rotation.y = facing
	noah.position = Vector3(-.421-.29*back+.26*offered-.68*clear_door,.092,1.06+1.13*(1.-arrival)+.53*back-.225*offered)
	noah.free_hand.rotation.x = 2.94-1.21*lifting-.48*strike
	noah.head.rotation = Vector3(.09+.27*withdraw,-.09*sin(2.3*time),.027)
	noah.elbow.rotation = Vector3(-.07-.06*offered,-.24*offered,.065)
	if accept:noah.elbow.rotation.x += .75*withdraw
	if martha:
		martha.visible = answered
		martha.position = Vector3(.39+.08*withdraw,.092,1.035+.072*meet)
		martha.perform(time,dt,true,"listen",-1.22,false,0.)
		martha.head.rotation = Vector3(.075+.3*meet-.21*withdraw,.13 if accept else .48*sin(12.*time)*offered,.055)
		martha.rotation.y = -1.19 + (.27 if accept else .74)*withdraw
		martha.body.rotation.x = (.12 if accept else -.055)*offered
	envelope.transform = global_transform.affine_inverse()*grip.global_transform*original
	if answered and accept:
		var held: Transform3D = martha.transform*martha.body.transform*Transform3D(Basis.from_euler(Vector3(-.14,.23,.25)),Vector3(-.065,1.224,.296))
		envelope.transform = envelope.transform.interpolate_with(held,smoothstep(4.39,4.86,time))
	if time<2.24:
		var push := smoothstep(0.,2.24,time)
		_shot(Vector3(1.89-.54*push,1.71,3.89-.94*push),Vector3(-.245,1.38,.92),46.-10.*push)
	elif time<2.94:
		_shot(Vector3(-.22,1.66,2.85),Vector3(noah.position.x,1.44,noah.position.z),38.)
	elif time<4.05:
		_shot(Vector3(-.11,1.55,3.54),Vector3(-.15,1.33,1.1),37.)
	elif time<5.34 and not absent:
		_shot(Vector3(.075,1.41,2.62),Vector3(-.032,1.326,1.15),29.)
	else:
		_shot(Vector3(-.11,1.6,3.52+.36*withdraw),Vector3(-.12,1.34,1.1),40.)
	return false
