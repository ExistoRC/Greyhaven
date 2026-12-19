extends SceneTree

# No service, save or world state required. Pass -- --preview for player views.
const Field = preload("res://field09/field.gd")
const P = preload("res://field09/tide_points.gd")
const Station = preload("res://field09/tide_station.gd")
var field:=Field.new()
var station:=Station.new()
var failures:=0

func _initialize()->void:
	call_deferred("run")

func check(ok:bool,reason:String)->void:
	if ok:return
	push_error(reason)
	failures+=1

func run()->void:
	root.add_child(field)
	field.build()
	var town:=field.town
	var before:=PackedVector2Array()
	for zi in range(105):
		for xi in range(-18,19):
			var p:=Vector2(.25*xi,-73.-.25*zi)
			if town.can_walk(p):before.append(p)
	field.add_child(station)
	station.build(town)
	var count:=station.get_child_count()
	station.build(town)
	check(station.get_child_count()==count,"Duplicate installation")
	check(station.chart!=null,"Nautical chart missing")
	check(not town.can_walk(Vector2(P.FACE.x,P.FACE.z)),"Missing support crate")
	check(town.can_walk(P.FRONT) and town.can_walk(P.BOW),"Inaccessible reading position")
	for pt in before:
		check(town.can_walk(pt),"Pier obstruction "+str(pt))
	for stage in [0,1,2,3,4,0]:
		station.set_stage(stage)
		check(station.work_light.visible==(stage!=4),"Lamp stage "+str(stage))
		for i in 4:check(station.keys[i].visible==(i<stage),"Tally stage "+str(stage))
	var rules:=PackedFloat32Array()
	if DisplayServer.get_name()=="headless":
		# The dummy renderer discards the MultiMesh transforms. Inspect the
		# same geometry in Fabric immediately before its upload instead.
		var kit:=Station.Fabric.new(station)
		station._gauge(kit,Transform3D(Basis(Vector3.UP,-PI*.5),P.FACE))
		for bucket in kit.buckets.values():
			for item in bucket:read_rule(item[0],rules)
	else:
		for node in station.get_children():
			if node is MultiMeshInstance3D and node.multimesh.mesh is BoxMesh:
				var batch:MultiMesh=node.multimesh
				for i in batch.instance_count:read_rule(batch.get_instance_transform(i),rules)
	rules.sort()
	check(rules.size()==2,"Missing one of the two gauge rules "+str(rules))
	if rules.size()==2:
		check(is_equal_approx(rules[0],P.OLD_LINE) and is_equal_approx(rules[1],P.NEW_LINE),"Gauge levels")
		check(is_equal_approx(rules[1]-rules[0],.3048),"Gauge interval")
	aim(P.FRONT,P.FACE)
	check(field.cam.is_position_in_frustum(P.FACE),"Desk out of frame")
	aim(P.BOW,P.NEAR_MARK)
	var centre:=field.cam.unproject_position(P.NEAR_MARK)
	var offset:=centre.distance_to(field.cam.unproject_position(P.FAR_MARK))
	check(offset<.01,"Transit off centre "+str(offset))
	for side in [-1.,1.]:
		var buoy:=P.FAR_MARK+Vector3(side*Station.SPAN,0,0)
		check(field.cam.is_position_in_frustum(buoy),"Lateral marker out of frame")
		check((field.cam.unproject_position(buoy).x-centre.x)*side>0,"Reversed bearing")
	aim(P.BOW+Vector2(-1.,0.),P.NEAR_MARK)
	var miss:=field.cam.unproject_position(P.NEAR_MARK).distance_to(field.cam.unproject_position(P.FAR_MARK))
	check(miss>root.get_visible_rect().size.y*.12,"Insufficient parallax")
	print("Pier clear points ",before.size(),", rules ",rules,", alignment ",offset," px; 1 m west ",miss," px")
	if "--preview" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless":
		await preview()
	print("TIDE STATION ", "PASS" if failures==0 else "FAIL")
	quit(1 if failures else 0)

func read_rule(b:Transform3D,rules:PackedFloat32Array)->void:
	if is_equal_approx(b.basis.x.length(),.26) and is_equal_approx(b.basis.y.length(),.014):
		rules.append(b.origin.y)

func aim(place:Vector2,target:Vector3)->void:
	field.stand(place)
	check(field.feet==place,"Camera blocked "+str(place))
	field.cam.look_at(target)

func preview()->void:
	for night in [false,true]:
		field.town.set_night(night)
		for shot in [
			["pier", Vector2(-.45,-82.52),P.FACE+Vector3(0,-.26,0),0],
			["chart", P.FRONT,P.FACE,0],
			["bow", P.BOW,P.NEAR_MARK,1],
			["off", P.BOW+Vector2(-1.,0),P.NEAR_MARK,1],
			["closed", P.FRONT,P.FACE,4],
		]:
			station.set_stage(shot[3])
			aim(shot[1],shot[2])
			await process_frame
			await RenderingServer.frame_post_draw
			var file:="res://../outputs/tide-%s-%s.png"%[shot[0],"night" if night else "day"]
			check(root.get_texture().get_image().save_png(file)==OK,"Could not save "+file)

