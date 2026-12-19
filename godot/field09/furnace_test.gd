extends SceneTree

# --headless --path godot --script res://field09/furnace_test.gd
# A graphics run with -- --preview also records the two stations by day/night.
const Field=preload("res://field09/field.gd")
const P=preload("res://field09/furnace_points.gd")
const Furnace=preload("res://field09/furnace.gd")
const Plan=preload("res://town09/plan.gd")
var field:=Field.new()
var rig:=Furnace.new()
var failures:=0

func _initialize()->void:
	call_deferred("run")

func check(ok:bool,why:String)->void:
	if ok:return
	push_error(why)
	failures+=1

func populate(night:bool)->void:
	field.update_state({"margin":{"edition":5},"people":[{"id":"otto","place":"gate","age":31,"rank":1,
		"job":"锅炉工","name":"奥托","x":P.OTTO.x,"z":P.OTTO.y}],"nowMs":(20 if night else 11)*3600000})
	field.warp("gate")
	for j in 8:field.tick(.05)
	check(field.target_id()=="otto","Otto obstructed at gate")

func walk_to(p:Vector2)->void:
	for i in 80:
		var delta:=p-field.feet
		if delta.length()<.01:return
		var dt:=minf(.05,delta.length()/3.75)
		field.move_vector(delta,dt)
		field.tick(dt)
		check(field.town.can_walk(field.feet) and field.zone()=="gate","Crowded pathway")
		check(field.feet.distance_to(P.OTTO)>=Field.CLEARANCE-.001,"Hit Otto")
	check(false,"Unable to reach "+str(p))

func run()->void:
	root.add_child(field)
	field.build()
	var kept:=PackedVector2Array()
	for path in Plan.routes():
		for i in range(1,path.size()):
			var a:Vector2=path[i-1]
			var b:Vector2=path[i]
			var n:=ceili(a.distance_to(b)*4.)
			for step in n:
				var p:=a.lerp(b,float(step)/n)
				if field.town.can_walk(p):kept.append(p)
	field.add_child(rig)
	rig.build(field.town)
	var nodes:=rig.get_child_count()
	rig.build(field.town)
	check(rig.get_child_count()==nodes,"Duplicate apparatus")
	for p in kept:check(field.town.can_walk(p),"Obstructed road "+str(p))
	for pt in Plan.STOPS.values():check(field.town.can_walk(pt),"Obstructed station "+str(pt))
	for p in [P.PLATE,P.EAR,P.OTTO]:
		check(field.town.can_walk(p) and Plan.zone(p)=="gate","Blocked "+str(p))
	for point in [P.FACE,P.PIPE]:
		check(not field.town.can_walk(Vector2(point.x,point.z)),"Missing apparatus collision")
	await process_frame
	populate(false)
	walk_to(P.PLATE)
	aim(P.PLATE,P.FACE)
	walk_to(P.EAR)
	aim(P.EAR,P.PIPE)
	walk_to(Plan.STOPS.gate)
	var one:Basis=rig.indicators[0].global_basis
	var two:Basis=rig.indicators[1].global_basis
	for value in [0,1,2,3,4,0,4]:
		rig.set_stage(value)
		check(rig.fire.visible==(value==0),"Furnace sight glass")
		check(rig.indicators[0].global_basis.is_equal_approx(one),"First gauge moved")
		check(rig.indicators[1].global_basis.is_equal_approx(two)==(value==0),"Second gauge failed")
		check(rig.hammer.rotation.z<0. if value in [2,3] else rig.hammer.rotation.z>0.,"Bell hammer angle")
		check(rig.tag.visible==(value==3),"Witness mark")
		check(rig.light.visible==(value<4),"Work lamp")
	if "--preview" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless":
		await preview()
	print("FURNACE ", "PASS" if failures==0 else "FAIL"," road points ",kept.size()," failures ",failures)
	quit(1 if failures else 0)

func aim(p:Vector2,focus:Vector3)->void:
	field.stand(p)
	field.cam.look_at(focus)
	for j in 8:field.tick(.05)
	check(field.feet==p,"Camera blocked "+str(p))
	check(field.cam.is_position_in_frustum(focus),"Target off-screen")
	check(not field.town.occludes(p,Vector2(focus.x,focus.z)),"Target behind wall")

func preview()->void:
	for night in [false,true]:
		populate(night)
		for shot in [
			["gate",Vector2(79.38,-42.74),Vector3(75.76,2.07,-43.),0],
			["plate",P.PLATE,P.FACE,0],["cold",P.PLATE,P.FACE,1],
			["pipe",P.EAR,P.PIPE,1],["bell",P.EAR,P.PIPE,3],
		]:
			rig.set_stage(shot[3])
			aim(shot[1],shot[2])
			await process_frame
			await RenderingServer.frame_post_draw
			var file:="res://../outputs/furnace-%s-%s.png"%[shot[0],"night" if night else "day"]
			check(root.get_texture().get_image().save_png(file)==OK,"Could not save "+file)

