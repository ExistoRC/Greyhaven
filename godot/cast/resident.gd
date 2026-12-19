extends Node3D

# One instance per identity in a harbour. A new world snapshot moves the same
# model between locations. The game remains the sole authority for mail and place.
const Noah = preload("res://study/noah.gd")
const Portraits = preload("res://cast/portraits.gd")
const Martha = preload("res://cast/martha.gd")
const Professions = preload("res://cast/professions.gd")
const IDS = ["noah","martha","elaine","lucia"]
const HEIGHT = [1.0,.94,.985,.965]
const REST = [Vector3(5,-4,3.5),Vector3(1,7,-3.2),Vector3(-4,-6,1.8),Vector3(3,5,2)]
const BEAT = [3.64,5.17,4.64,3.92]

var identity: String
var order: int
var model: Node3D
var head: Node3D
var eyes: Node3D
var shut: Node3D
var reading: Node3D
var letter: Node3D
var elbow: Node3D
var tag: Label3D
var near_player := 0.
var carrying := false
var show_note := false
var manner:=Vector3.ZERO
var submitted := 0
var original := 0

func _init(id: String):
	identity=id
	order=IDS.find(id)
	name="Cast_"+id
	if id=="noah":
		model=Noah.new()
		head=model.get_node("Head")
		elbow=model.get_node("Uniform/MailArm")
		letter=elbow.get_node("Grip/SealedLetter")
	else:
		model=Node3D.new()
		model.name="Figure"
		var outfit:=Node3D.new()
		outfit.name="Clothing"
		model.add_child(outfit)
		if id=="martha":
			Martha.new().dress(outfit)
		else:
			Professions.new().dress(outfit,id)
		head=Node3D.new()
		head.name="Head"
		model.add_child(head)
		head.position=Vector3(0,1.54,.018)
		var portrait:=Node3D.new()
		portrait.name="Portrait"
		head.add_child(portrait)
		portrait.position=-head.position
		Portraits.new().sculpt_for(portrait,id)
	add_child(model)
	model.scale=Vector3.ONE*HEIGHT[order]
	eyes=head.get_node("Portrait/Open")
	shut=head.get_node("Portrait/Closed")
	reading=head.get_node_or_null("Portrait/Reading")
	head.rotation_degrees=REST[order]
	# Never merge across pose joints, visibility groups, or textured surfaces.
	_coalesce(model)
	pose(0.,false,0.)

# Collapse static sibling locks, beads, seams and freckles with shared materials.
# Only local vertex positions are baked so individual joints can still move.
func _coalesce(branch:Node3D) -> void:
	var batches:={}
	for child in branch.get_children():
		if not child is Node3D:continue
		if child.get_child_count()>0:
			_coalesce(child)
		if not child is MeshInstance3D:continue
		original+=1
		submitted+=1
		var part:MeshInstance3D=child
		var mat=part.material_override
		if part.get_child_count() or not part.visible or not mat is StandardMaterial3D or part.mesh.get_surface_count()!=1:continue
		if not part.mesh is ArrayMesh or part.transform!=Transform3D.IDENTITY:continue
		var key:String=str(mat.get_instance_id())+"_"+str(part.mesh.surface_get_format(0))
		if not batches.has(key):batches[key]=[]
		batches[key].append(part)
	for pieces in batches.values():
		if pieces.size()<3:continue
		var tool:=SurfaceTool.new()
		tool.begin(Mesh.PRIMITIVE_TRIANGLES)
		for piece in pieces:
			tool.append_from(piece.mesh,0,Transform3D.IDENTITY)
		var merged:=tool.commit()
		pieces[0].mesh=merged
		for i in range(1,pieces.size()):
			pieces[i].free()
			submitted-=1

func set_scene(state:Dictionary) -> void:
	near_player=0.
	if identity!="noah":return
	var delivery=state.get("delivery")
	carrying=not (delivery is Dictionary and delivery.get("outcome")=="accepted")
	show_note=carrying and int(state.turn)<=2
	letter.visible=show_note
	pose(0.,false,0.)

func pose(t:float, watching:bool, dt:float, activity:String="wait") -> void:
	near_player=move_toward(near_player,1.0 if watching else 0.0,dt*2.5)
	var tick:=t+order*2.399
	var breath:=sin(tick*(1.61+.11*order))
	var glance:=smoothstep(.70,.95,sin(.81*tick-.9))*(1.-near_player)
	var scanning:bool=identity=="noah" and show_note and glance>.65
	var blink:=fposmod(t+order*.93+1.32,BEAT[order])<.112
	eyes.visible=not blink and not scanning
	shut.visible=blink
	if reading:reading.visible=not blink and scanning
	var pose_rest:Vector3=REST[order]
	var turn:=Vector3(1.0*breath,6.3*sin(.87*tick),1.9*sin(.52*tick))
	var look:=Vector3(-2,0,pose_rest.z*.5)
	var bend:=Vector3(5.,-4.,0.)
	if identity=="noah":
		bend=Vector3(19,21,-4) if show_note else Vector3(4,-7,0)
		elbow.rotation_degrees=Vector3(-2.*breath,0.,0.)+(Vector3(-4,-3,0)*glance if show_note else Vector3(-19,-41,5))
	var tilt:Vector3=(pose_rest+turn).lerp(look,near_player)+bend*glance
	var motion=Vector3.ZERO
	match activity:
		"listen": motion=Vector3(4.0+2.*sin(tick*2.48),6.,7.)
		"talk": motion=Vector3(2.6*sin(5.5*tick),9.8*sin(1.98*tick),-2.)
		"shelter": motion=Vector3(8.,-6.,-4.)
		"work": motion=Vector3(6.4,9.5,1.) if identity!="noah" else Vector3.ZERO
		"watch": motion=Vector3(-4.,16.*sin(.76*tick),.5)
	manner=manner.lerp(motion*(1.-near_player),1.-exp(-dt*4.))
	head.rotation_degrees=tilt+manner
	head.position.y=1.54+.0019*breath
	model.rotation.y=deg_to_rad(1.45*sin(tick*.59))
