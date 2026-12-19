extends SceneTree

const Field = preload("res://field09/field.gd")
var level := Field.new()
var failures := []

func _initialize():
	call_deferred("run")

func check(ok: bool, reason: String):
	if not ok:failures.append(reason)

func run():
	var unopened := Field.new()
	unopened.free()
	root.add_child(level)
	level.build()
	level.warp("east")
	var before := level.cam.transform
	var fov := level.cam.fov
	var count := level.get_child_count()
	level.play_knock("unknown")
	check(not level.knocking(),"invalid outcome")
	for key in ["accepted","refused","absent"]:
		level.play_knock(key)
		var scene = level.knock_scene
		for t in [.79,2.53,3.35,4.52,6.18]:
			level.tick(t-scene.time)
			check(level.knocking() and scene.envelope.visible,"active "+key)
			check((scene.martha!=null)==(key!="absent"),"recipient "+key)
			check(scene.noah.position.z>.95 and scene.envelope.position.z>.63,"door "+key)
			if "--capture" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless" and (key=="accepted" or t>4.):
				for i in 2:await process_frame
				await RenderingServer.frame_post_draw
				var file := ProjectSettings.globalize_path("res://field09/door-"+key+str(int(t*10))+".png")
				check(root.get_texture().get_image().save_png(file)==OK,"save")
		if key=="accepted":check(scene.envelope.position.x>0.,"handoff")
		else:check(scene.envelope.position.x<0.,"return")
		level.tick(1.)
		check(not level.knocking() and not is_instance_valid(scene) and level.get_child_count()==count,"release")
		check(level.cam.transform.is_equal_approx(before) and level.cam.fov==fov,"restore")
	level.play_knock("accepted")
	level.tick(.34)
	level.stop_knock()
	check(not level.knocking() and level.cam.transform.is_equal_approx(before),"skip")
	print("KNOCK 09 ",failures)
	quit(0 if failures.is_empty() else 1)
