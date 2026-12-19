extends SceneTree

# Offline. Add -- --preview with a rendering device to export player views.
const Field = preload("res://field09/field.gd")
const Board = preload("res://field09/hall_board.gd")
const P = preload("res://field09/hall_points.gd")
var field:=Field.new()
var board:=Board.new()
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
	field.add_child(board)
	board.set_stage(2)
	board.build(field.town)
	var count:=board.get_child_count()
	board.build(field.town)
	check(count==board.get_child_count(),"Duplicate construction")
	check(board.receipt.visible,"Restoring completed copy")
	for stage in [0,1,2,4,0]:
		board.set_stage(stage)
		check(board.receipt.visible==(stage==2),"Counterfoil seal "+str(stage))
		check(board.closed.visible==(stage==4),"Counterfoil closed "+str(stage))
		check(board.card.text=={0:"待查阅",1:"已查阅",2:"抄件已办",4:"本班已结"}[stage],"Card "+str(stage))
		check(board.lamps.size()==2 and (board.lamps[0].light_energy<.3)==(stage==4),"Task lamps "+str(stage))
	check(not field.town.can_walk(Vector2(P.FACE.x,P.FACE.z)),"Missing cabinet collision")
	check(field.town.can_walk(P.STOP),"Reading position blocked")
	check(not field.town.occludes(P.STOP,Vector2(P.FACE.x,P.FACE.z)),"Notice behind wall")
	for lane in [-.72,0.,.72]:
		field.stand(Vector2(P.STOP.x+lane,34.))
		for i in 220:
			var left:float=field.feet.y-P.STOP.y
			if left<.0001:break
			field.move_vector(Vector2.UP,minf(1./60.,left/3.75))
		check(field.feet.distance_to(P.STOP+Vector2(lane,0))<.001,"Door-to-board walk "+str(field.feet))
		check(field.zone()=="hall","Outside town hall")
		for i in 32:field.move_vector(Vector2.UP,1./60.)
		check(field.feet.y>P.FACE.z+1.14,"Walked through ledge")
		check(field.feet.distance_to(P.STOP)<.87,"Stopped outside interaction range")
		field.cam.look_at(P.FACE)
		for side in [-1.,1.]:
			for y in [-.56,.56]:
				check(field.cam.is_position_in_frustum(P.FACE+Vector3(side*.64,y,0)),"Cropped notice at shelf")
	aim(P.STOP,P.FACE)
	check(field.cam.position.distance_to(P.FACE)<1.45,"Too far from sheet")
	check(board.notice.global_position.is_equal_approx(P.FACE),"Moved paper")
	var seen:={}
	for node in board.get_children():
		if node is Label3D:
			seen[node.text]=true
			if node.text in [Board.HEADLINE,Board.REMARK]:
				var projected:=field.cam.unproject_position(node.position)/root.get_visible_rect().size
				check(projected.y>.17 and projected.y<.8,"HUD overlaps "+node.text)
	for phrase in ["雾航换标告示","盖印时，救生艇已出航。","左　红横纹","右　绿三角"]:
		check(seen.has(phrase),"Missing "+phrase)
	if DisplayServer.get_name()!="headless":
		var sheet:Image=board.notice.mesh.material.albedo_texture.get_image()
		var red:=sheet.get_pixel(324,481)
		var green:=sheet.get_pixel(956,550)
		check(red.r>red.g*2. and green.g>green.r*2.,"Printed bearings")
		if "--preview" in OS.get_cmdline_user_args():await preview()
	print("HALL BOARD ", "PASS" if failures==0 else "FAIL", " | 3 paths, 4 stages, ",seen.size()," labels")
	quit(1 if failures else 0)

func aim(p:Vector2,focus:Vector3)->void:
	field.stand(p)
	check(field.feet==p,"Blocked camera "+str(p))
	field.cam.look_at(focus)

func preview()->void:
	for night in [false,true]:
		field.town.set_night(night)
		for shot in [
			["chamber",Vector2(-19,28.45),P.FACE,0],
			["notice",P.STOP,P.FACE,0],
			["copy",P.STOP+Vector2(.53,.11),P.FACE+Vector3(.45,0,0),2],
		]:
			board.set_stage(shot[3])
			aim(shot[1],shot[2])
			await process_frame
			await RenderingServer.frame_post_draw
			var file:="res://../outputs/hall-%s-%s.png"%[shot[0],"night" if night else "day"]
			check(root.get_texture().get_image().save_png(file)==OK,"Screenshot "+file)
