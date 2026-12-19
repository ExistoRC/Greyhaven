extends Node3D

# Both families of models are assembled from geometry. Keep the original
# facial and hand joints intact, including the conditional sealed envelope.
const Lead = preload("res://cast/resident.gd")
const G = preload("res://study/form.gd")
var body: Node3D
var lead := false
var identity: String
var hips: Array[Node3D] = []
var free_hand: Node3D
var bag: Node3D
var stride_blend := 0.
var yaw := 0.
var head: Node3D
var eyes: Node3D
var shut: Node3D
var reading: Node3D
var letter: Node3D
var lip: Node3D
var elbow: Node3D
var chest: Node3D
var hands: Array[Node3D] = []
var legs: Array[Node3D] = []
var arms: Array[Node3D] = []
var hem: Node3D
var working := 0.
var attention := 0.
var phase_shift := 0.
var show_note := false
var stamp: Node3D
var pen: Node3D
var rest: Vector3
var shadow := MeshInstance3D.new()
static var contact: PlaneMesh

func _init(person: Dictionary, angle: float, volume: Dictionary, wardrobe):
	identity = person.id
	name = "Street_" + identity
	lead = identity in Lead.IDS
	yaw = angle
	rotation.y = angle
	body = wardrobe.acquire(person)
	add_child(body)
	if not contact:
		var soft := ShaderMaterial.new()
		soft.shader = preload("res://field09/contact.gdshader")
		contact = PlaneMesh.new()
		contact.size = Vector2(1.15,.91)
		contact.material = soft
	shadow.mesh = contact
	shadow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	shadow.position.y = .013
	add_child(shadow)
	head = body.find_child("Skull",true,false)
	rest = head.rotation
	eyes = body.find_child("EyesOpen",true,false)
	shut = body.find_child("EyesClosed",true,false)
	reading = body.find_child("Reading",true,false)
	lip = body.find_child("Lip",true,false)
	if not lead:
		chest = body.find_child("Chest",true,false)
		hem = body.find_child("Hem",true,false)
		for i in 2:
			hands.append(body.find_child("Elbow%d"%i,true,false))
			legs.append(body.find_child("Leg%d"%i,true,false))
			arms.append(body.find_child("Arm%d"%i,true,false))
	phase_shift = float(body.get_meta("seed",float(hash(identity)%1000)/117.))
	if identity == "noah":
		# The uniform groups boots and trousers by side in floor coordinates.
		# Pivot these existing parts at the hip so the bag, feet and free
		# sleeve can counter-swing independently of the hand holding the mail.
		var uniform: Node3D = body.get_node("Figure/Uniform")
		bag = body.get_node("Figure/Satchel")
		elbow = uniform.get_node("MailArm")
		letter = elbow.find_child("Letter",true,false)
		_evidence()
		hips.append(uniform.get_node("HipL"))
		hips.append(uniform.get_node("HipR"))
		free_hand = uniform.get_node("FreeHand")
	sync(volume)

func sync(volume: Dictionary) -> void:
	if letter:
		var result = volume.get("delivery")
		show_note = int(volume.get("turn",0))<=2 and not (result is Dictionary and result.get("outcome")=="accepted")
		if int(volume.get("turn",0))==0 and volume.get("marks",[1,2,3]).size()<3:show_note = false
		letter.visible = show_note

func _evidence() -> void:
	# Objects are small enough to inspect only when the player closes in.
	# Their local pivot is the thumb on the lower corner of the envelope.
	var brass := G.mat("daaf55",.34,.53)
	var wood := G.mat("462920",.66)
	var lacquer := G.mat("a31415",.33)
	stamp = Node3D.new()
	letter.add_child(stamp)
	stamp.position = Vector3(.065,-.018,.021)
	stamp.rotation.z = .38
	for side in [-1.,1.]:
		var path := [Vector3(side*.013,-.047,0),Vector3(side*.007,.014,0),Vector3(side*.005,.065,0),Vector3(-side*.019,.086,0)]
		G.tube(stamp,brass,path,[.006,.008,.008,.004],10)
		G.oval(stamp,wood,Vector3(side*.011,-.017,0),Vector3(.009,.036,.008))
		G.oval(stamp,brass,Vector3(-side*.021,.087,0),Vector3(.007,.014,.012))
	G.oval(stamp,brass,Vector3(0,.053,.004),Vector3(.011,.011,.008))
	pen = Node3D.new()
	letter.add_child(pen)
	pen.position = Vector3(.068,-.021,.019)
	pen.rotation.z = -.32
	G.loft(pen,lacquer,[[-.042,.005,.005],[-.037,.006,.006],[.091,.006,.006],[.097,.005,.005]],12)
	G.loft(pen,brass,[[.084,.0065,.0065],[.094,.0065,.0065],[.103,.002,.002]],12)
	G.loft(pen,brass,[[-.045,.005,.005],[-.039,.0065,.0065]],12)
	show_evidence(-1)

func show_evidence(stage: int) -> void:
	stamp.visible = stage==1
	pen.visible = stage==2

func _expression(t: float, dt: float, watching: bool, activity: String, walking: bool):
	var time := t+phase_shift
	attention = move_toward(attention,1. if watching else 0.,dt*3.)
	working = move_toward(working,1. if activity in ["work","talk"] else 0.,dt*3.5)
	var breath := sin(time*1.62)
	var beat := sin(time*4.7)
	var blink := fposmod(time,3.65+absf(phase_shift)*.11)<.115
	var glance := smoothstep(.72,.95,sin(.88*time))*(1.-attention) if show_note and not walking else 0.
	eyes.visible = not blink and (not reading or glance<.6)
	shut.visible = blink
	if reading:reading.visible = not blink and glance>=.6
	if lip:
		var opening := .006*absf(sin(time*9.5)) if activity=="talk" else 0.
		lip.position.y = move_toward(lip.position.y,-opening,dt*.037)
	var lift := .22 if activity=="work" else (.1 if activity in ["listen","shelter"] else 0.)
	if identity=="elaine" and activity!="talk":lift += .38*(1.-attention)
	var scan := .25 if activity=="watch" else .1
	var rest_pose := rest.lerp(Vector3(-.02,0,rest.z*.4),attention)
	head.rotation = rest_pose+Vector3(.021*breath+.04*working*beat+lift,scan*sin(time*.74)*(1.-attention),.022*sin(time*.53))+glance*Vector3(.32,.35,-.065)
	if chest:
		chest.rotation = Vector3(.015*breath+lift*.08,.034*sin(time*.8),.013*beat)
		for i in hands.size():
			var joint := hands[i]
			if i==1 and body.get_meta("prop",false):
				joint.rotation = body.get_meta("hand",Vector3.ZERO)+Vector3(-.05*breath-.14*working,0,.027*sin(time))
			else:
				joint.rotation.x = -.29-.07*breath-(.37+.25*working+.16*beat if i==0 else 0.)
	if elbow:
		elbow.rotation_degrees = Vector3(-2.*breath,0.,0.)+(Vector3(-4,-3,0)*glance if show_note else Vector3(-19,-41,5))

func perform(t: float, dt: float, watching: bool, activity: String, angle: float, walking: bool, metres: float) -> void:
	yaw = lerp_angle(yaw, angle, 1. - exp(-dt*8.))
	rotation.y = yaw
	_expression(t,dt,watching,activity,walking)
	stride_blend = move_toward(stride_blend,1. if walking else 0.,dt*6.)
	var phase := metres*TAU/1.56
	var step := sin(phase)*stride_blend
	if not lead:
		var swing := step*(.36 if body.get_meta("male",false) else .24)
		for i in legs.size():
			var side := float(2*i-1)
			legs[i].rotation.x = -side*swing
			arms[i].rotation.x = side*swing*(.2 if i==1 and body.get_meta("prop",false) else .7)
		if hem:hem.rotation = Vector3(.043*step,.048*step,.015*step)
		chest.rotation.y += .06*step
		chest.position.y = .98-.017*step*step
		return
	if identity != "noah":return
	# At toe-off lift the trailing boot. At heel strike lower the hips
	# slightly, leaving the supporting foot close to the ground plane.
	var sink := -.044*step*step
	body.position.y = sink
	body.rotation.z = -.028*step
	body.rotation.y = .07*step
	for hip in hips:
		var side := signf(hip.position.x)
		var swing := maxf(0.,side*cos(phase))*stride_blend
		hip.rotation.x = -.44*side*step
		hip.position.y = .77 + .075*swing*swing - .012*absf(step)
	if free_hand:free_hand.rotation.x = 2.94 - .35*step
	bag.rotation.x = .018*step
	bag.position.y = .014*stride_blend*sin(phase*2.)
