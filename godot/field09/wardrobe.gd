extends RefCounted

# Keep mesh resources and transforms, never reserve hidden actor instances.
# A bounded cache avoids regenerating hundreds of procedural seams and facial
# features every time the player looks over their shoulder.
const Lead = preload("res://cast/resident.gd")
const Local = preload("res://cast/townsfolk.gd")
const CAPACITY = 12
var stock := {}
var recent := []
var builds := 0

func _prepare(child: Node, root: Node):
	child.owner = root
	child.set_script(null)
	for part in child.get_children():_prepare(part,root)

func _mark(node: Node3D, label: String):
	if node:node.name = label

func _make(person: Dictionary) -> PackedScene:
	builds += 1
	var model: Node3D
	if person.id in Lead.IDS:
		var source := Lead.new(person.id)
		_mark(source.head,"Skull")
		_mark(source.eyes,"EyesOpen")
		_mark(source.shut,"EyesClosed")
		_mark(source.reading,"Reading")
		_mark(source.elbow,"MailArm")
		_mark(source.letter,"Letter")
		_mark(source.model,"Figure")
		if person.id=="noah":
			var uniform := source.model.get_node("Uniform")
			for piece in uniform.get_children():
				if piece is MeshInstance3D:continue
				if is_zero_approx(piece.position.y) and is_equal_approx(absf(piece.position.x),.121):
					var hip := Node3D.new()
					hip.name = "HipL" if piece.position.x<0 else "HipR"
					hip.position = Vector3(piece.position.x,.77,0)
					uniform.add_child(hip)
					uniform.remove_child(piece)
					hip.add_child(piece)
					piece.position -= hip.position
				elif piece.position.x < -.3:
					_mark(piece,"FreeHand")
		model = source
	else:
		var profile := {"gender":1,"age":36,"job":""}
		profile.merge(person,true)
		var source := Local.new(profile)
		_mark(source.head,"Skull")
		_mark(source.open,"EyesOpen")
		_mark(source.closed,"EyesClosed")
		_mark(source.lip,"Lip")
		_mark(source.torso,"Chest")
		for i in source.arms.size():
			_mark(source.arms[i],"Arm%d"%i)
			_mark(source.elbows[i],"Elbow%d"%i)
			_mark(source.legs[i],"Leg%d"%i)
		_mark(source.lower,"Hem")
		model = source
		model.set_meta("hand",source.hand_pose)
		model.set_meta("prop",source.hand_prop!=null)
		model.set_meta("male",source.male)
		model.set_meta("seed",source.phase)
	# The packed tree owns only render nodes. The live animation controller
	# is independent, so deserialisation never invokes a generator twice.
	model.set_script(null)
	for child in model.get_children():_prepare(child,model)
	var scene := PackedScene.new()
	var err := scene.pack(model)
	model.free()
	assert(err==OK)
	return scene

func acquire(person: Dictionary) -> Node3D:
	var id: String = person.id
	if not stock.has(id):stock[id] = _make(person)
	recent.erase(id)
	recent.append(id)
	if recent.size()>CAPACITY:stock.erase(recent.pop_front())
	return stock[id].instantiate()
