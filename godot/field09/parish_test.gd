extends SceneTree

# Godot 4.5.1 --headless --path godot --script res://field09/parish_test.gd
# Omit --headless and append -- --preview for day and night player views.
const Field=preload("res://field09/field.gd")
const Parish=preload("res://field09/parish.gd")
const P=preload("res://field09/parish_points.gd")
const Plan=preload("res://town09/plan.gd")
const TURN=Vector2(-19.,46.8)
const STREET=Vector2(-19.,34.)
const ENVELOPE=Vector3(-25.09,3.985,48.062)
var field:=Field.new()
var parish:=Parish.new()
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
	var clear:=PackedVector2Array()
	for x in range(-251,-128):
		for z in range(390,487):
			var point:=Vector2(x,z)*.1
			if point.x< -20.3 and point.y>46.25:continue
			if town.can_walk(point):clear.append(point)
	field.add_child(parish)
	parish.set_stage(2)
	parish.build(town)
	var count:=parish.get_child_count()
	parish.build(town)
	check(count==parish.get_child_count(),"Duplicate construction")
	check(parish.checked.visible,"Restoring verified count")
	for p in clear:check(town.can_walk(p),"Pew or doorway obstructed "+str(p))
	check(not town.can_walk(Parish.TABLE),"Walked through desk")
	check(not town.can_walk(Vector2(P.FACE.x,P.FACE.z)),"Walked through coat rail")
	for step in 25:
		var approach:=TURN.lerp(P.STOP,step/24.)
		check(town.can_walk(approach),"Cross-aisle blocked "+str(approach))
		check(not field._valid_position(approach,"chapel",[]),"Passer-by in front of rack")
	check(parish.plates.size()==13 and parish.tags.size()==12,"Coat count")
	for j in parish.plates.size():
		var x:=P.FACE.x+(12-j)*Parish.PITCH
		check(is_equal_approx(parish.plates[j].x,x),"Rail position "+str(j+1))
		if j<12:check(absf(parish.tags[j].x-x)<.1,"Unmatched ticket "+str(j+1))
	for value in [0,1,2,4,1,0]:
		parish.set_stage(value)
		check(parish.reading.visible==(value in [1,2]),"Reading marker "+str(value))
		check(parish.checked.visible==(value==2),"Count "+str(value))
		check(parish.closed.visible==(value==4),"Closed notice "+str(value))
		check(parish.envelope.visible==(value<4),"Envelope "+str(value))
		check(parish.knot.is_visible_in_tree(),"Cord removed")
	field.stand(STREET)
	check(field.zone()=="street","Street start")
	for p in [Plan.STOPS.chapel,TURN,P.STOP]:walk(p)
	check(field.zone()=="chapel","Wrong district")
	check(not town.occludes(P.STOP,Vector2(P.FACE.x,P.FACE.z)),"Hook hidden by wall")
	field.cam.look_at(P.FACE)
	var size:=root.get_visible_rect().size
	for p in [parish.plates[12],parish.tags[11],P.FACE,P.FACE-Vector3.UP*.414]:
		var uv:=field.cam.unproject_position(p)/size
		check(uv.y>.135 and uv.y<.84 and uv.x>.13 and uv.x<.87,"HUD overlap "+str(uv))
	var angle:=field.cam.unproject_position(P.FACE-Vector3.UP*.414).y-field.cam.unproject_position(P.FACE).y
	check(angle>size.y*.19,"Small knot "+str(angle))
	field.cam.look_at(P.TABLE)
	for p in [ENVELOPE,Vector3(-25.012,3.88,47.554)]:
		var uv:=field.cam.unproject_position(p)/size
		check(uv.y>.18 and uv.y<.75 and uv.x>.2 and uv.x<.8,"Desk obscured "+str(uv))
	# The narrow strip outside the western pews still opens onto the
	# cross-aisle. Complete the return walk without warping through a seat.
	for p in [Vector2(-24.35,46.17),Vector2(-25.08,46.17),Vector2(-25.08,41.92),
		Vector2(-19.,41.92),STREET]:walk(p)
	check(field.zone()=="street","Return to street")
	if "--preview" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless":
		await preview()
	print("PARISH ","PASS" if failures==0 else "FAIL"," | ",clear.size()," clear points, ",parish.plates.size()," hooks, ",parish.tags.size()," coats, cord px ",angle)
	quit(1 if failures else 0)

func walk(p:Vector2)->void:
	for step in 300:
		var d:=p-field.feet
		if d.length()<.002:return
		field.move_vector(d,minf(1./60.,d.length()/3.75))
	check(false,"Could not reach "+str(p)+" from "+str(field.feet))

func preview()->void:
	for night in [false,true]:
		field.town.set_night(night)
		for shot in [
			["chapel",Vector2(-19.,40.19),Vector3(-20.74,4.42,48.3),0],
			["aisle",Vector2(-20.22,46.61),Vector3(-22.95,4.23,47.74),0],
			["rack",Vector2(-22.61,46.16),Vector3(-22.61,4.17,48.46),0],
			["hook",P.STOP,P.FACE,1],
			["tags",P.STOP,P.TABLE,2],
			["closed",P.STOP,ENVELOPE,4]
		]:
			field.stand(shot[1])
			check(field.feet==shot[1],"Camera blocked "+str(shot))
			field.cam.look_at(shot[2])
			parish.set_stage(shot[3])
			await process_frame
			await RenderingServer.frame_post_draw
			var file:="res://../outputs/parish-%s-%s.png"%[shot[0],"night" if night else "day"]
			check(root.get_texture().get_image().save_png(file)==OK,"Write "+file)
