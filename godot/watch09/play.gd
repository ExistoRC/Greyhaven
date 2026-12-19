extends Node
var g
var failed:=false

func check(ok:bool,reason:String)->void:
	if not ok and not failed:
		failed=true
		push_error(reason+"  "+g.page+"  "+g.ui.banner.text)
		get_tree().quit(2)

func shot(key:String)->void:
	for i in 5:await get_tree().process_frame
	if DisplayServer.get_name()!="headless":
		await RenderingServer.frame_post_draw
		var path:=ProjectSettings.globalize_path("res://../data/watch-"+key+".png")
		check(get_viewport().get_texture().get_image().save_png(path)==OK,"save "+key)
	print(key,"  ",g.page,"  ",g.data.get("time","")," ",g.data.get("where",""))

func settle()->void:
	for i in 2:await get_tree().process_frame
	while g.busy:await get_tree().process_frame
	check(g.page!="offline","network")

func send(cmd:Dictionary)->void:
	g.send(cmd)
	await settle()

func button_at(p:Vector2)->void:
	var hover:=InputEventMouseMotion.new()
	hover.position=p
	hover.global_position=p
	get_viewport().push_input(hover,true)
	for down in [true,false]:
		var ev:=InputEventMouseButton.new()
		ev.button_index=MOUSE_BUTTON_LEFT
		ev.pressed=down
		ev.position=p
		ev.global_position=p
		get_viewport().push_input(ev,true)
	await settle()

func keypress(key:Key)->void:
	var ev:=InputEventKey.new()
	ev.keycode=key
	ev.pressed=true
	get_viewport().push_input(ev,true)
	await get_tree().process_frame
	ev.pressed=false
	get_viewport().push_input(ev,true)
	await settle()

func face(pos:Vector2)->void:
	var dir:Vector2=pos-g.field.feet
	g.field.cam.rotation=Vector3(-.06,atan2(-dir.x,-dir.y),0)
	for i in 6:g.field.tick(0.)

func move_mouse()->void:
	var e:=InputEventMouseMotion.new()
	e.relative=Vector2(39,-21)
	e.position=Vector2(720,450)
	get_viewport().push_input(e,true)
	await get_tree().process_frame

func await_stage(stage:int,seconds:int)->void:
	var start:=Time.get_ticks_msec()
	while g.data.tail.stage<stage and not failed:
		await get_tree().process_frame
		if Time.get_ticks_msec()-start>seconds*1000:
			check(false,"no automatic handoff "+str(stage)+" "+str(g.field.tail_status()))
			return
	await settle()

func walk_to(pos:Vector2)->void:
	var started:=Time.get_ticks_msec()
	face(pos)
	Input.action_press("ui_up")
	while g.field.feet.distance_to(pos)>.25:
		await get_tree().process_frame
		g.field.move_vector(pos-g.field.feet,clampf(get_process_delta_time(),.001,.06))
		if Time.get_ticks_msec()-started>18000:
			check(false,"walk to "+str(pos)+" from "+str(g.field.feet))
			break
	Input.action_release("ui_up")
	await settle()

func run(game)->void:
	g=game
	await settle()
	await shot("menu")
	check(g.page=="menu","title")
	await button_at(Vector2(389,551))
	check(g.page=="film","mouse starts film")
	if failed:return
	g.film.elapsed=15.
	await shot("past")
	g.film.advance_part()
	g.film.elapsed=52.
	await shot("before")
	g.film.finish()
	await settle()
	await shot("desk")
	check(g.in_reach(),"wax")
	var initial:Vector3=g.field.cam.rotation
	await move_mouse()
	check(g.looking and initial!=g.field.cam.rotation,"direct mouse look")
	await keypress(KEY_TAB)
	var turned:Vector3=g.field.cam.rotation
	await move_mouse()
	print("cursor free ",not g.looking," before ",turned," after ",g.field.cam.rotation)
	check(not g.looking and turned.is_equal_approx(g.field.cam.rotation),"free cursor")
	await keypress(KEY_TAB)
	check(g.looking,"reacquire cursor")
	await keypress(KEY_F)
	check(g.page=="letter" and not g.looking,"F examines wax")
	await shot("letter")
	await button_at(Vector2(1110,650))
	check(g.data.marks.size()==1,"click wax")
	g.ui.lower_lamp()
	await shot("tide")
	g.ui.inspect()
	await settle()
	g.ui.flip_paper()
	await get_tree().create_timer(.6).timeout
	await shot("address")
	g.ui.inspect()
	await settle()
	check(g.data.marks.size()==3,"evidence")
	await shot("debrief")
	g.open("notes")
	await shot("journal")
	g.back()
	await keypress(KEY_T)
	check(g.field.actors.is_empty(),"overlook should release actors")
	await shot("overlook")
	await keypress(KEY_T)
	check(g.field.cam.current,"return from overlook")
	await keypress(KEY_M)
	await shot("chart")
	g.back()
	if "--walk" in OS.get_cmdline_user_args():
		await keypress(KEY_Q)
		await walk_to(Vector2(19,28.05))
		face(Vector2(19,26.3))
		await shot("post")
		for stage in 4:
			if stage:
				var legs=[[],[Vector2(19,34),Vector2(-19,34),Vector2(-19,35.55)],[Vector2(-19,32.2)],[Vector2(-19,34),Vector2(19,34),Vector2(19,28.2)]]
				for pos in legs[stage]:await walk_to(pos)
				while g.field.tail_status().moving:await get_tree().process_frame
			if g.data.tail.stage==stage:
				var s:Dictionary=g.field.tail_status()
				face(Vector2(s.x,s.z))
				await shot("stop"+str(stage))
				await await_stage(stage+1,5)
			check(g.data.traces.size()==stage+1,"did not witness "+str(stage))
			if stage==0:
				await get_tree().create_timer(1.1).timeout
				await shot("walking")
	else:
		await keypress(KEY_C)
		check(g.page=="clock" and not g.looking,"watch releases cursor")
		var paused:int=g.elapsed
		await shot("pocket")
		check(g.elapsed==paused,"dial does not consume time")
		await keypress(KEY_4)
		await keypress(KEY_ENTER)
		check(g.pace==60 and g.looking,"accelerated ground mode")
		await await_stage(4,10)
		check(g.pace==1 and g.data.where=="desk" and g.data.traces.size()==0,"waited at desk")
	check(g.page=="deduce" and g.data.dossier.size()==4,"ready to deduce")
	await shot("puzzle")
	await send({"type":"infer","answer":"void"})
	await shot("rewrite")
	await send({"type":"advance","choice":0})
	check(g.data.order=="early","order")
	await keypress(KEY_C)
	await button_at(Vector2(1000,740))
	check(g.data.turn==1 and not g.looking,"skip to seal")
	await send({"type":"travel","where":"east"})
	await shot("east")
	await keypress(KEY_C)
	await button_at(Vector2(1000,740))
	check(g.data.knock=="accepted","knock")
	check(g.page=="door","physical delivery")
	while g.knock_time<4.85 and g.page=="door":await get_tree().process_frame
	await shot("door")
	while g.page=="door":await get_tree().process_frame
	await shot("witness")
	await send({"type":"wait","until":"receipt"})
	await send({"type":"travel","where":"desk"})
	face(g.field.positions.martha)
	check(g.field.target_id()=="martha","visit")
	g.contact()
	await shot("talk")
	await send({"type":"respond","eventId":g.data.visit.id,"choice":"listen"})
	g.book()
	await shot("ledger")
	await send({"type":"ledger","shares":13})
	check(g.data.turn==3,"ledger")
	await send({"type":"travel","where":"pier"})
	await shot("pier")
	g.open("pause")
	await shot("pause")
	g.back()
	await send({"type":"travel","where":"chapel"})
	face(g.field.positions.hermann)
	check(g.field.target_id()=="hermann","keeper")
	g.contact()
	await send({"type":"talk","id":"hermann","text":"为什么每年都要点名？"})
	check(g.data.hasBell,"bell note")
	g.back()
	for choice in [0,0,1,0]:
		g.book()
		await send({"type":"advance","choice":choice})
	check(g.data.turn==7,"hearing")
	await send({"type":"travel","where":"desk"})
	await send({"type":"advance","choice":0})
	await shot("ending")
	check(g.page=="credits","ending")
	print("WATCH PLAY PASS")
	g.quit_game()

