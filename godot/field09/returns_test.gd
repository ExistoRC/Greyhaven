extends SceneTree

# Standalone survey of the live town, without world requests or saved state.
const Field = preload("res://field09/field.gd")
const Plan = preload("res://town09/plan.gd")
const SHAPES = [Rect2(33.25,16.5,.9,1.6), Rect2(34.,23.1,1.8,1.3), Rect2(34.75,19.6,1.5,1.1)]
var field := Field.new()
var town := field.town
var failures := 0

func _initialize() -> void:
	call_deferred("run")

func check(ok:bool, why:String) -> void:
	if not ok:
		push_error(why)
		failures += 1

func run() -> void:
	root.add_child(field)
	field.build()
	var kept:Array[Vector2]=[]
	for path in Plan.routes():
		for i in range(1,path.size()):
			var a:Vector2=path[i-1]
			var b:Vector2=path[i]
			var n:=ceili(a.distance_to(b)*4.)
			for step in n:
				var p:=a.lerp(b,float(step)/n)
				if town.can_walk(p):kept.append(p)
	for box in SHAPES:
		check(town.can_walk(box.get_center()),"Yard already blocked at "+str(box))
		for cell in town.solids:
			for prop in town.solids[cell]:
				check(not prop.intersects(box),"Overlap with earlier furniture "+str(prop))
	print("Yard surveyed. Existing clear road centre points: ",kept.size())
	if "--survey" in OS.get_cmdline_user_args():
		quit(1 if failures else 0)
		return
	var script=load("res://field09/returns.gd")
	if not script or not script.can_instantiate():
		quit(1)
		return
	var yard=script.new()
	field.add_child(yard)
	yard.build(town)
	yard.build(town)
	for box in SHAPES:
		check(not town.can_walk(box.get_center()),"No collision at "+str(box))
		var out:Vector2=box.get_center()+Vector2(box.size.x*.5+.3,0)
		check(town.can_walk(out) and not town.can_walk(out-Vector2(.02,0)),"Bad collision padding "+str(box))
	for station in Plan.STOPS.values():
		check(town.can_walk(station),"Blocked station "+str(station))
	for sample in kept:
		check(town.can_walk(sample),"Blocked road "+str(sample))
	for i in 86:
		var p:=Vector2(37.6,17.5+i*.1)
		check(town.can_walk(p),"Blocked patrol at "+str(p))
		var d:=Vector2.DOWN if i<85 else Vector2.UP
		yard.update_watch(p,d,i>40)
		check(is_equal_approx(yard.watch.position.y,town.ground(p.x,p.y)),"Foot height")
		var look:Vector3=yard.watch.basis.z.normalized()
		check(Vector2(look.x,look.z).dot(d)>.999,"Patrol facing")
		check(yard.lamp.global_basis.y.normalized().dot(Vector3.UP)>.99,"Lantern not hanging down")
		check(yard.pool.visible==(i>40),"Lantern daylight state")
		check((yard.pool.global_position-yard.watch.global_position).dot(look)>1.,"Pool behind watch")
	yard.set_open(false)
	check(not yard.desk_light.visible,"Window lamp should be out")
	yard.set_open(true)
	check(yard.desk_light.visible,"Window lamp should relight")
	if "--preview" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless":
		await preview(yard)
	print("RETURNS ", "PASS" if failures==0 else "FAIL")
	quit(1 if failures else 0)

# Optional local screenshots for checking focus, colour and the patrol's heading.
func preview(yard:Node3D)->void:
	var cam:=field.cam
	var shots:=[
		["approach",Vector2(36.48,27.2),Vector3(36.,3.12,20.1)],
		["rack",Vector2(35.54,17.52),Vector3(33.66,3.19,17.3)],
		["watch",Vector2(39.55,23.43),Vector3(37.6,2.95,21.47)],
		["overview",Vector2(38.8,25.85),Vector3(35.98,3.05,21.11)],
	]
	for night in [true,false]:
		town.set_night(night)
		yard.update_watch(Vector2(37.6,21.47),Vector2.DOWN,night)
		for shot in shots:
			field.stand(shot[1])
			check(field.feet==shot[1],"Camera in inaccessible spot")
			cam.look_at(shot[2])
			await process_frame
			await RenderingServer.frame_post_draw
			var name:="returns-%s-%s.png"%[shot[0],"night" if night else "day"]
			if shot[0]=="overview" and night:name="yard-view.png"
			check(root.get_texture().get_image().save_png("res://../outputs/"+name)==OK,"Cannot save "+name)
