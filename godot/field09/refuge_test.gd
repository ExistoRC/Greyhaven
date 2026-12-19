extends SceneTree

# --headless --path godot --script res://field09/refuge_test.gd
# Add -- --preview on a rendering device to save the player's views.
const Field=preload("res://field09/field.gd")
const Plan=preload("res://town09/plan.gd")
const P=preload("res://field09/refuge_points.gd")
const Refuge=preload("res://field09/refuge.gd")
var field:=Field.new()
var shed:=Refuge.new()
var failures:=0

func _initialize()->void:
	call_deferred("run")

func check(ok:bool,why:String)->void:
	if ok:return
	failures+=1
	if failures<15:push_error(why)

func _walk(p:Vector2)->void:
	for j in 135:
		var d:=p-field.feet
		if d.length()<.001:return
		field.move_vector(d,minf(.05,d.length()/3.75))
		if field.feet.distance_to(p)>=d.length():break
	check(false,"No path from "+str(field.feet)+" to "+str(p))

func _aim(p:Vector2,point:Vector3,low:bool)->void:
	field.stand(p)
	field.set_crouched(low)
	for i in 6:field.tick(.05)
	check(field.feet.distance_to(p)<.001,"Camera blocked "+str(p))
	field.cam.look_at(point)
	check(field.cam.is_position_in_frustum(point),"Look target cropped")
	check(absf(field.cam.rotation.x)<1.24,"Beyond player look range")

func _occluded(g:Refuge.Fabric,a:Vector3,b:Vector3)->bool:
	# Transform the actual player ray into each unit box before MultiMesh
	# upload. This works with the headless renderer as well as the GPU.
	var box:=AABB(-Vector3.ONE*.5,Vector3.ONE)
	for key in g.buckets:
		if key.z%8!=0:continue
		for item in g.buckets[key]:
			var inv:Transform3D=item[0].affine_inverse()
			if box.intersects_segment(inv*a,inv*b)!=null:return true
	return false

func _sight_lines()->void:
	var probe:=Refuge.new()
	var kit:=Refuge.Fabric.new(probe)
	probe._shell(kit)
	probe._rack(kit)
	probe._locker(kit)
	_aim(P.STOP,P.FACE,false)
	check(not _occluded(kit,field.cam.position,P.FACE),"Tag behind jamb")
	check(not field.town.occludes(P.STOP,Vector2(P.FACE.x,P.FACE.z)),"Jamb blocked tag interaction")
	check(_occluded(kit,field.cam.position,P.BOOK),"Cupboard exposed from street")
	_aim(Vector2(-7.24,-52.),P.BOOK,true)
	check(_occluded(kit,field.cam.position,P.BOOK),"See through drying rack")
	check(field.town.occludes(field.feet,P.HIDE),"Drying rack does not screen actors")
	_aim(P.HIDE,P.BOOK,false)
	check(_occluded(kit,field.cam.position,P.BOOK),"Standing eye sees over lip")
	var high:=field.cam.position
	_aim(P.HIDE,P.BOOK,true)
	check(not _occluded(kit,field.cam.position,P.BOOK),"Crouched eye blocked")
	check(not field.town.occludes(P.HIDE,Vector2(P.BOOK.x,P.BOOK.z)),"Locker blocked book interaction")
	var words:=PackedStringArray()
	for sign in shed.register.get_children():
		if sign is Label3D:
			words.append(sign.text)
			check(not _occluded(kit,field.cam.position,sign.global_position),"Hidden title "+sign.text)
			check(_occluded(kit,high,sign.global_position),"Visible without crouching "+sign.text)
	check(words==PackedStringArray(["借还联","借绳 · VI","还衣 · XIII","姓　名"]),"Ledger entries")
	probe.free()

func run()->void:
	root.add_child(field)
	field.build()
	var town:=field.town
	var saved:=PackedVector2Array()
	for route in Plan.routes():
		for i in range(1,route.size()):
			var start:Vector2=route[i-1]
			var end:Vector2=route[i]
			var n:=ceili(start.distance_to(end)*4.)
			for step in n:
				var p:=start.lerp(end,float(step)/n)
				if town.can_walk(p):saved.append(p)
	field.add_child(shed)
	shed.set_stage(2)
	shed.build(town)
	check(shed.register.visible,"Stage not restored")
	var count:=shed.get_child_count()
	shed.build(town)
	check(shed.get_child_count()==count,"Duplicate shed")
	for p in saved:check(town.can_walk(p),"Blocked road "+str(p))
	for p in Plan.STOPS.values():check(town.can_walk(p),"Blocked stop "+str(p))
	for r:Rect2 in P.WALLS+P.FURNITURE:
		check(not town.can_walk(r.get_center()),"Missing collision "+str(r))
	for stage in [0,1,2,3,4,2,0]:
		shed.set_stage(stage)
		var opened:bool=stage in [2,3]
		check((shed.ticket.rotation.z>0.)==(stage in [1,2,3]),"Hook tag")
		check(shed.register.visible==opened and (shed.shutter.position.x>.5)==opened,"Locker")
		check(shed.reading_light.visible==opened,"Reading light")
		check(shed.ribbon.visible==(stage==3),"Ribbon")
	# Follow the main road from the pier. Enter, turn behind the canvas,
	# come out the same way and walk around the outside on all four sides.
	field.stand(Plan.STOPS.pier)
	for p in [Vector2(0,-71),Vector2(-3,-63),Vector2(-2,-52),P.STOP,P.DOOR,
			Vector2(-8.45,-52),Vector2(-8.45,-48.3),P.HIDE,
			Vector2(-8.45,-48.3),Vector2(-8.45,-52),P.DOOR,P.STOP,
			Vector2(-4.3,-45.8),Vector2(-9.9,-45.8),Vector2(-9.9,-54.91),
			Vector2(-4.3,-54.91),P.STOP]:
		_walk(p)
	_sight_lines()
	if "--preview" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless":
		await preview()
	print("REFUGE ","PASS" if failures==0 else "FAIL"," | ",saved.size()," road samples, 5 stages, ",failures," failures")
	quit(1 if failures else 0)

func preview()->void:
	for night in [false,true]:
		field.town.set_night(night)
		for shot in [
			["quay",Vector2(.32,-51.31),Vector3(-5.6,1.77,-50.4),false,0],
			["hook",P.STOP,P.FACE,false,1],
			["bench",Vector2(-7.64,-51.53),Vector3(-7.68,1.194,-53.95),false,1],
			["rack",Vector2(-7.45,-53.09),Vector3(-7.54,1.32,-49.94),false,1],
			["locker",P.HIDE,P.BOOK,false,2],
			["book",P.HIDE,P.BOOK,true,3],
			["closed",P.HIDE,P.BOOK,true,4]
		]:
			shed.set_stage(shot[4])
			_aim(shot[1],shot[2],shot[3])
			await process_frame
			await RenderingServer.frame_post_draw
			var file:="res://../outputs/refuge-%s-%s.png"%[shot[0],"night" if night else "day"]
			check(root.get_texture().get_image().save_png(file)==OK,"Could not save "+file)
