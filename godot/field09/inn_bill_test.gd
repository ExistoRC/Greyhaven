extends SceneTree

# Offline fixture. Pass -- --preview to capture the normal 65 degree views.
const Field=preload("res://field09/field.gd")
const Inn=preload("res://field09/inn_bill.gd")
const P=preload("res://field09/inn_points.gd")
const Plan=preload("res://town09/plan.gd")
var field:=Field.new()
var bill:=Inn.new()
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
	for j in 51:
		for i in range(-26,27):
			var p:=Vector2(-19.+.25*i,-36.-.25*j)
			if town.can_walk(p):before.append(p)
	field.add_child(bill)
	bill.set_stage(1)
	bill.build(town)
	var count:=bill.get_child_count()
	bill.build(town)
	check(count==bill.get_child_count(),"Double install")
	check(bill.tab.visible and not bill.packet.visible,"Restored reading")
	check(is_instance_valid(bill.page),"Missing engraving")
	check(not town.can_walk(Vector2(P.FACE.x,P.FACE.z)),"Unsupported invoice")
	for p in before:
		check(town.can_walk(p),"Obstructed floor "+str(p))
	for i in [0,1,2,4,1,0]:
		bill.set_stage(i)
		check(bill.tab.visible==(i in [1,2]),"Reading tab "+str(i))
		check(bill.packet.visible==(i==2),"Copy "+str(i))
		check(bill.lamp.visible==(i<4) and bill.lamp.visible==bill.flame.visible,"Oil lamp "+str(i))
		check(bill.page.visible,"Original invoice removed")
	field.stand(Vector2(-19.,-34.))
	check(field.zone()=="street","Street start")
	# Walk up the road and through the existing entrance. The field caps
	# movement at a zone crossing so run the full walk as small steps.
	for step in 300:
		if field.feet.distance_to(P.STOP)<.002:break
		var move:=P.STOP-field.feet
		field.move_vector(move,minf(1./60.,move.length()/3.75))
	check(field.feet.distance_to(P.STOP)<.002,"Stopped short "+str(field.feet))
	check(field.zone()=="inn","Wrong district")
	check(not field._valid_position(P.STOP,"inn",[]),"A resident can occupy the reading spot")
	field.cam.look_at(P.FACE)
	var viewport_height:=root.get_visible_rect().size.y
	var rect:=Rect2()
	if bill.page:
		for x in [-.5,.5]:
			for y in [-.5,.5]:
				var p:=bill.page.global_transform*Vector3(Inn.PAGE_SIZE.x*x,Inn.PAGE_SIZE.y*y,0)
				check(field.cam.is_position_in_frustum(p),"Cropped invoice")
				var pixel:=field.cam.unproject_position(p)
				if x<0 and y<0:rect.position=pixel
				else:rect=rect.expand(pixel)
	check(rect.size.y>viewport_height*.45,"Small invoice "+str(rect.size))
	print("Inn clear points ",before.size(),", counter at ",field.feet,", invoice px ",rect.size)
	if "--preview" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless":
		await preview()
	print("INN BILL ","PASS" if failures==0 else "FAIL")
	quit(1 if failures else 0)

func preview()->void:
	for night in [false,true]:
		field.town.set_night(night)
		for shot in [
			["room",Vector2(-19.,-39.53),P.FACE,0],
			["supper",Vector2(-20.6,-43.139),Vector3(-22.35,1.,-45.1),0],
			["counter",Plan.STOPS.inn,P.FACE,0],
			["bill",P.STOP,P.FACE,0],
			["copy",P.STOP,P.FACE+Vector3(.19,-.069,0),2],
			["closed",P.STOP,P.FACE,4]
		]:
			bill.set_stage(shot[3])
			field.stand(shot[1])
			check(field.feet==shot[1],"Camera blocked "+str(shot))
			field.cam.look_at(shot[2])
			await process_frame
			await RenderingServer.frame_post_draw
			var file:="res://../outputs/inn-%s-%s.png"%[shot[0],"night" if night else "day"]
			check(root.get_texture().get_image().save_png(file)==OK,"Write "+file)

