extends SceneTree

# --headless --path godot --script res://field09/pit_test.gd
# With a display, omit --headless and append -- --preview.
const Field=preload("res://field09/field.gd")
const Plan=preload("res://town09/plan.gd")
const Pit=preload("res://field09/pit.gd")
const P=preload("res://field09/pit_points.gd")
const Pump=preload("res://field09/pump_points.gd")
var field:=Field.new()
var pit:=Pit.new()
var failures:=0

func _initialize()->void:
	call_deferred("run")

func check(ok:bool,why:String)->void:
	if ok:return
	push_error(why)
	failures+=1

func walk_to(p:Vector2,inside:=false)->void:
	for i in 120:
		var delta:=p-field.feet
		if delta.length()<.01:return
		var dt:=minf(.05,delta.length()/3.75)
		field.move_vector(delta,dt)
		field.tick(dt)
		check(field.town.can_walk(field.feet),"Walked through scenery")
		if inside:check(field.zone()=="mine","Left the old shaft during inspection")
	check(false,"Blocked en route to "+str(p)+" at "+str(field.feet))

func aim(p:Vector2,focus:Vector3)->void:
	field.stand(p)
	check(field.feet==p,"Camera blocked "+str(p))
	field.cam.look_at(focus)
	field.tick(.05)
	check(field.cam.is_position_in_frustum(focus),"Target off screen "+str(focus))

func run()->void:
	root.add_child(field)
	field.build()
	var town:=field.town
	var kept:=PackedVector2Array()
	for path in Plan.routes():
		for i in range(1,path.size()):
			var a:Vector2=path[i-1]
			var b:Vector2=path[i]
			var n:=ceili(a.distance_to(b)*5.)
			for step in n:
				var p:=a.lerp(b,float(step)/n)
				if town.can_walk(p):kept.append(p)
	field.add_child(pit)
	pit.set_stage(1)
	pit.build(town)
	var count:=pit.get_child_count()
	pit.build(town)
	check(pit.get_child_count()==count,"Duplicate headgear")
	check(pit.stage==1 and pit.chart!=null,"Missing drawing or saved stage")
	for p in kept:check(town.can_walk(p),"Blocked lane "+str(p))
	for p in Plan.STOPS.values():check(town.can_walk(p),"Obstructed stop "+str(p))
	for p in [P.STOP,P.VALVE]:
		check(town.can_walk(p) and Plan.zone(p)=="mine","Blocked "+str(p))
	for p in [P.FACE,P.WHEEL,Vector3(61,1.3,-70)]:
		check(not town.can_walk(Vector2(p.x,p.z)),"Missing solid "+str(p))

	await process_frame
	field.update_state({"margin":{"edition":4},"people":[
		{"id":"ida","name":"艾达","place":"mine","age":35,"rank":1,"job":"制图师"},
		{"id":"stan","name":"斯坦","place":"mine","age":64,"rank":1,"job":"退休领班"}
	]})
	for id in ["ida","stan"]:
		check(field.positions.has(id),"No room for "+id)
	field.warp("mine")
	check(field.feet==P.STOP and field.cam.is_position_in_frustum(P.FACE),"Wrong threshold")
	for p in [P.STOP,P.VALVE,P.STOP]:
		var focus:Vector3=P.FACE if p==P.STOP else P.WHEEL
		walk_to(p,true)
		aim(p,focus)
		check(not town.occludes(p,Vector2(focus.x,focus.z)),"Hidden by a wall")
		for side in [-1.,1.]:
			check(field.cam.is_position_in_frustum(focus+Vector3(0,side*.66,0)),"Reading cut off")
		if p==P.VALVE:
			check(field.cam.is_position_in_frustum(P.WHEEL+Vector3(0,.684,.154)),"North arrow clipped")
			check(field.cam.is_position_in_frustum(P.WHEEL+Vector3(0,-.82,.226)),"Clamp clipped")
	# Check the continuous trip to the other entrance, including the bend
	# past the east end of the wall. There is no passage through the mine.
	check(not town.can_walk(Pump.WALL.get_center()) and town.occludes(P.STOP,Pump.STOP),"Open wall")
	for p in [Vector2(56,-74),Vector2(65,-74),Pump.BEND,Pump.NORTH,Pump.STOP]:
		walk_to(p)
	check(not town.can_walk(Vector2(56,-62)) and not town.can_walk(Vector2(67,-81)),"Open shaft or pump house")
	for value in [0,1,2,4,0,4]:
		pit.set_stage(value)
		check(pit.lamp.visible==(value<4),"Inspection lamp at shift "+str(value))
		if value==0:check(pit.lamp.position.distance_to(P.FACE)<1.4,"Dark drawing")
		if value in [1,2]:
			check(pit.lamp.position.distance_to(P.WHEEL)<.86,"Dark wheel")
			check((pit.lamp.position.y>P.WHEEL.y)==(value==1),"Inspection lamp height")
	if "--preview" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless":
		await preview()
	print("PIT ", "PASS" if failures==0 else "FAIL"," road points ",kept.size()," failures ",failures)
	quit(1 if failures else 0)

func preview()->void:
	field.update_state({"people":[]})
	for night in [false,true]:
		field.town.set_night(night)
		for shot in [
			["headgear",Vector2(47.7,-76.4),Vector3(55,9.18,-65),0],
			["tower",Vector2(60.5,-87.03),Vector3(56,10,-63),0],
			["wall",P.STOP,Vector3(67,2.04,-77.3),2],
			["gate",Vector2(56.3,-75.3),Vector3(56,2.43,-69),0],
			["plate",P.STOP,P.FACE,0],
			["valve",P.VALVE,P.WHEEL,1],
			["rail",Vector2(61.25,-72.14),Vector3(61.35,1.33,-70),2],
			["verified",P.VALVE,P.WHEEL,2],
			["closed",Vector2(51.75,-74),Vector3(55.28,1.71,-69.78),4]
		]:
			pit.set_stage(shot[3])
			aim(shot[1],shot[2])
			await process_frame
			await RenderingServer.frame_post_draw
			var file:="res://../outputs/pit-%s-%s.png"%[shot[0],"night" if night else "day"]
			check(root.get_texture().get_image().save_png(file)==OK,"Could not save "+file)
