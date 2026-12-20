extends SceneTree

func _initialize()->void:
	call_deferred("render_room")

func render_room()->void:
	var scene:=preload("res://watch09/lamproom.gd").new()
	root.add_child(scene)
	scene.build()
	scene.cam.current=true
	for night in [true,false]:
		scene.refresh({"lamp":{"afterHours":night,"locked":night,"ward":false,"notes":3}})
		for i in 6:await process_frame
		if DisplayServer.get_name()!="headless":
			await RenderingServer.frame_post_draw
			var path:="res://../outputs/lamp-"+("night" if night else "day")+".png"
			if root.get_texture().get_image().save_png(path)!=OK:
				quit(2)
				return
	print("ROOM RENDER PASS")
	quit(0)
