extends RefCounted

# Keep mesh resources and transforms, never reserve hidden actor instances.
# A bounded cache avoids regenerating hundreds of procedural seams and facial
# features every time the player looks over their shoulder.
const Lead = preload("res://cast/resident.gd")
const Local = preload("res://cast/townsfolk.gd")
const CAPACITY = 52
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

const VAULT="res://cache14/"
const BUDGET_US=2350
const LEAD_METRES=17.
var catalog:={}
var imports:=0
var sync_reads:=0
var errors:=0
var budget_frame:=-1
var spent:=0
var births:=0
var decoded:=0
var pending:=[]
var destination:=Vector2.INF

func _init()->void:
	if FileAccess.file_exists(VAULT+"index.json"):
		var index=JSON.parse_string(FileAccess.get_file_as_string(VAULT+"index.json"))
		if index is Dictionary:catalog=index

func _keep(id:String,skin:PackedScene)->void:
	recent.erase(id)
	recent.append(id)
	stock[id]=skin
	if recent.size()>CAPACITY:stock.erase(recent.pop_front())

func begin_frame()->void:
	var frame:=Engine.get_process_frames()
	if frame!=budget_frame:
		budget_frame=frame
		spent=0
		births=0
		decoded=0

# A loaded PackedScene owns meshes and materials. Keep decoding and frees
# on the rendering thread. No concurrent handoff of driver resources.
func _read(id:String)->PackedScene:
	decoded+=1
	var path:=VAULT+id+".scn"
	var skin:PackedScene
	if FileAccess.file_exists(path):skin=ResourceLoader.load(path,"PackedScene") as PackedScene
	if not skin:
		errors+=1
		catalog.erase(id)
	return skin

# The route confirmation screen warms 16 nearby models without moving an NPC
# or giving the observer knowledge of their presence. Changing route discards
# only the list of pending ids. Normal movement uses the same bounded budget.
func anticipate(point:Vector2,positions:Dictionary)->void:
	if point!=destination:
		pending.clear()
		destination=point
		if point.is_finite() and not catalog.is_empty():
			for id in positions:
				if catalog.has(id) and point.distance_squared_to(positions[id])<27.*27.:pending.append(id)
			pending.sort_custom(func(a,b):return point.distance_squared_to(positions[a])<point.distance_squared_to(positions[b]))
			if pending.size()>16:pending.resize(16)
	if pending.is_empty():return
	begin_frame()
	if decoded or births or spent>=BUDGET_US:return
	while not pending.is_empty():
		var id:String=pending.pop_front()
		if not stock.has(id) and catalog.has(id):
			_prime(id)
			return

func _prime(id:String)->void:
	var start:=Time.get_ticks_usec()
	var skin:=_read(id)
	if skin:
		imports+=1
		_keep(id,skin)
	spent+=Time.get_ticks_usec()-start

func nearby(ids:Array,positions:Dictionary,feet:Vector2)->void:
	if catalog.is_empty() or decoded or births or spent>=BUDGET_US or not pending.is_empty():return
	var best:=""
	var d:=LEAD_METRES*LEAD_METRES
	for id in ids:
		if stock.has(id) or not catalog.has(id):continue
		var dist:float=positions[id].distance_squared_to(feet)
		if dist<d:
			best=id
			d=dist
	if best:_prime(best)

func eligible(id:String,urgent:bool)->bool:
	# The player must be able to address the first person within reach in
	# the same input event. Defer other cold reads until the following frame.
	if births==0 or urgent and stock.has(id):return true
	if spent>=BUDGET_US or births>=3:return false
	return stock.has(id) or not decoded

func acquire(person: Dictionary) -> Node3D:
	var id:String=person.id
	var skin:PackedScene=stock.get(id)
	if not skin and catalog.has(id):
		skin=_read(id)
		sync_reads+=1
	if not skin:skin=_make(person)
	_keep(id,skin)
	return skin.instantiate()
