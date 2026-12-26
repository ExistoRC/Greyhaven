extends Node3D
# A limited stage at the actual shed or desk. Only shown during an encounter
# the service has confirmed. The view is returned to Vale on every exit.
const Actor=preload("res://field09/actor.gd")
const Form=preload("res://study/form.gd")
var cam:Camera3D
var saved:Transform3D
var fov:float
var mode:=""
var paused:=[]
var actors:=[]
var child:Node3D
var time:=0.
var pose:=""
var focus:=0.

func start(field,location:String)->void:
	mode=location
	cam=field.cam
	saved=cam.transform
	fov=cam.fov
	for current in field.actors.values():
		if current.visible:paused.append(current)
		current.hide()
	var light:=OmniLight3D.new()
	add_child(light)
	light.light_color=Color("ffdfb4")
	light.light_energy=1.15
	light.omni_range=4.
	if mode=="shed":
		position=Vector3(-5.51,field.town.floor_at(Vector2(-4.3,-52.)),-52.)
		rotation.y=PI*.5
		_actor(field,{"id":"dor","age":49,"job":"救生所缝帆工","gender":0},-.58,.49,.55)
		_actor(field,{"id":"abel","age":68,"job":"退役船医","gender":1},.58,.48,-.57)
		_bundle()
		light.position=Vector3(-.8,2.14,1.66)
	else:
		position=Vector3(17.05,field.town.floor_at(Vector2(17.,42.))+.006,42.13)
		_actor(field,{"id":"edward","age":27,"job":"工程师","gender":1},0.,0.,.15)
		light.position=Vector3(.68,1.71,1.14)
		light.light_energy=.21
	progress(0.)

func _actor(field,profile:Dictionary,x:float,z:float,angle:float)->void:
	var a:=Actor.new(profile,angle,field.state,field.wardrobe)
	add_child(a)
	a.position=Vector3(x,0.,z)
	actors.append(a)

func _bundle()->void:
	child=Node3D.new()
	add_child(child)
	child.position=Vector3(.02,0.,1.18)
	var cloth:=Form.mat("375456",.98)
	var seam:=Form.mat("9ba792",.83)
	var cap:=Form.mat("883e2b",.87)
	var hair:=Form.mat("3c271d",.94)
	# Seen from behind. Keep the child's face private.
	Form.oval(child,cloth,Vector3(0.,.715,0.),Vector3(.245,.451,.191))
	Form.oval(child,hair,Vector3(0,1.117,-.018),Vector3(.142,.162,.147))
	for i in 9:
		var a:=TAU*i/9.
		Form.oval(child,hair,Vector3(.109*sin(a),1.07,.102*cos(a)-.019),Vector3(.044,.065,.048))
	Form.oval(child,cap,Vector3(-.01,1.212,-.01),Vector3(.165,.115,.173))
	Form.oval(child,cap,Vector3(0.,1.167,-.01),Vector3(.167,.052,.174))
	Form.oval(child,seam,Vector3(0.,.978,-.025),Vector3(.203,.093,.159),Vector3(.02,0,.1))
	for s in [-1,1]:
		Form.oval(child,cloth,Vector3(s*.175,.744,-.037),Vector3(.094,.248,.114),Vector3(.213,0.,s*.17))
		Form.oval(child,hair,Vector3(s*.106,.229,.017),Vector3(.076,.225,.087))
		Form.oval(child,hair,Vector3(s*.106,.059,-.048),Vector3(.077,.056,.123))

func progress(dt:float)->void:
	time+=minf(.073,dt)
	if mode=="shed":
		var question:bool=pose in ["challenge","cade"]
		focus=move_toward(focus,1. if question else 0.,dt*1.4)
		child.rotation.y=.102*sin(time)+.27
		child.rotation.z=.015*sin(time*1.73)
		var answer:=smoothstep(.8,1.68,time)*(1.-smoothstep(3.5,4.1,time)) if not question else 0.
		for i in actors.size():
			var who=actors[i]
			var turn:=.71 if i==0 else -.67+.8*focus
			var speech:bool=(time<3.4 and ((i==1)==(question or time>1.84)))
			who.perform(time,dt,question,"talk" if speech else "listen",turn,false,0.)
			var bend:float=.12 if i==0 else .16*(1.-focus)+.23*answer
			who.chest.rotation.x+=bend
			who.head.rotation.x+=.24*(1.-focus)
			who.hands[0].rotation.x-=.41
		cam.fov=34.-6.*focus
		cam.position=to_global(Vector3(.09+.57*focus,1.48,3.71-.78*focus))
		cam.look_at(to_global(Vector3(.691+.455*focus,1.322+.117*focus,.58)))
	else:
		var a=actors[0]
		a.perform(time,dt,false,"listen",.11,false,0.)
		var lift:=smoothstep(.0,.65,time)
		# Solve the elbow from the actual arm lengths in chest space.
		# No cumulative angular offsets when the player pauses here.
		var arm:Node3D=a.arms[0]
		var fore:Node3D=a.hands[0]
		var axis:=Vector3(.011,.448,.14)-arm.position
		var reach:=axis.length()
		var long:=fore.position.length()
		var along:=(reach*reach+long*long-.376*.376)/(2.*reach)
		var side:=Vector3(-.65,-1.,.9).slide(axis.normalized()).normalized()
		var elbow:=axis.normalized()*along+side*sqrt(maxf(0.,long*long-along*along))
		var upper:=Quaternion(fore.position.normalized(),elbow.normalized())
		arm.quaternion=Quaternion.IDENTITY.slerp(upper,lift)
		fore.quaternion=Quaternion(Vector3.RIGHT,-.72).slerp(upper.inverse()*Quaternion(Vector3.DOWN,(axis-elbow).normalized()),lift)
		a.head.rotation.x+=.19+.05*sin(time)
		cam.fov=35.
		cam.position=to_global(Vector3(.355,1.656,2.59))
		cam.look_at(to_global(Vector3(.57,1.395,.09)))

func stop()->void:
	if is_instance_valid(cam):
		cam.transform=saved
		cam.fov=fov
	for a in paused:
		if is_instance_valid(a):a.show()
	hide()
	queue_free()
