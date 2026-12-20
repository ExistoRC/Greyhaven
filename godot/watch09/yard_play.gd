extends "res://watch09/margin_four_play.gd"

# Run against a fresh --watch09 --east-test service per route. Walk through
# field collision & real time. Do not inject possession, memory, or position.
func walk_to(p:Vector2)->bool:
	var start:=Time.get_ticks_msec()
	while g.field.feet.distance_to(p)>.05:
		if not check(Time.get_ticks_msec()-start<10500,"Blocked at "+str(g.field.feet)+" going to "+str(p)):return false
		var dir:Vector2=p-g.field.feet
		g.field.move_vector(dir,minf(g.get_process_delta_time(),dir.length()/(1.95 if g.field.crouched else 3.75)))
		await process_frame
	return true

func hold(down:bool)->void:
	var event:=InputEventKey.new()
	event.keycode=KEY_F
	event.pressed=down
	Input.parse_input_event(event)

func run()->void:
	var args:=OS.get_cmdline_user_args()
	if not "--watch-test" in args or not "--margin-4" in args:
		quit(1)
		return
	var caught:bool="--caught" in args
	var shots:bool="--preview" in args and DisplayServer.get_name()!="headless"
	var sneak:bool="--sneak" in args
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await settle() or not press("略过序章"):return
	key(KEY_F)
	if not press("翻到地址面") or not press("查读市政穿孔号") or not await settle():return
	if not check(g.ui.stamp.text.contains("旧字盘"),"No link to the rack"):return
	key(KEY_ESCAPE)
	key(KEY_G)
	if not press("追查退件"):return
	if not check(g.yard.pinned and g.page=="" and g.data.yard.active,"Yard marker"):return
	if not await go_to("counter"):return
	if caught:
		for p in [Vector2(36.65,31.35),Vector2(36.65,28.7)]:
			if not await walk_to(p):return
		for i in 6:
			g.field.move_vector(Vector2.UP,.21,true)
			await process_frame
		if not check(g.field.feet.y>=28.5 and g.yard.threshold.visible and not g.data.yard.inside and not g.data.yard.logged,"Stopped safely before crossing"):return
		key(KEY_X)
		g.field.set_crouched(false)
		if not await walk_to(Vector2(36.65,22.05)):return
		var end:=Time.get_ticks_msec()+24000
		while not g.data.yard.blocked and Time.get_ticks_msec()<end:await process_frame
		if not check(g.data.yard.blocked and g.data.where=="counter" and g.field.feet.distance_to(g.yard.COUNTER)<.2,"No escort back to the clerk"):return
		print("Escorted back to the counter. Applying for permission.")
	if not sneak:
		var start:int=g.data.nowMs
		key(KEY_F)
		if not await settle():return
		if not check(g.data.yard.permit and g.data.nowMs>=start+360000,"Borrowing slip"):return
	if not await walk_to(Vector2(33.52,31.35)):return
	key(KEY_CTRL)
	if not check(g.field.crouched,"Crouch"):return
	if sneak:
		if not await walk_to(Vector2(33.52,29.2)):return
		if not check(g.yard.threshold.visible,"No warning outside the lane"):return
		key(KEY_X)
		if not check(g.yard.armed(),"No consent timeout"):return
	for p in [Vector2(33.52,27.4),Vector2(33.52,18.9),Vector2(34.95,18.9),Vector2(34.95,17.3)]:
		if not await walk_to(p):return
		if not check(g.data.yard.inside,"Entry "+str(g.data.yard)):return
		if p.y>27.:key(KEY_M)
		if not check(g.page=="" and not g.ui.watch_button.visible,"Map or watch allowed in the yard"):return
	key(KEY_Q)
	hold(true)
	await create_timer(.98).timeout
	if shots:
		await RenderingServer.frame_post_draw
		if not check(root.get_texture().get_image().save_png("res://../outputs/yard-read.png")==OK,"Capture"):return
	await create_timer(1.2).timeout
	hold(false)
	if not await settle():return
	if not check(g.data.yard.item==("trace" if sneak else "receipt"),"No paper "+str(g.data.yard)):return
	print("Read at ",g.field.feet,"  ",g.data.yard.item," · ",g.data.yard.cue)
	for p in [Vector2(34.95,18.9),Vector2(33.52,18.9),Vector2(33.52,29.35)]:
		if not await walk_to(p):return
	await create_timer(.36).timeout
	if not await settle():return
	if not check(not g.data.yard.inside and not g.data.yard.blocked,"No exit"):return
	key(KEY_CTRL)
	if not await go_to("market"):return
	key(KEY_Q)
	await create_timer(.37).timeout
	if not check(g.field.target_id()=="nora","Cannot see Nora from "+str(g.field.feet)+" actors "+str(g.field.actors.keys())+" aim "+g.field.target_id()+" pos "+str(g.field.positions.get("nora"))):return
	key(KEY_F)
	if not await settle():return
	if not check(g.data.yard.delivered and not g.data.yard.active and g.data.margin.history.back().title.contains("诺拉"),"Nora did not reply"):return
	if sneak and not check(g.data.yard.route.contains("给死人的信"),"No reference to the cancelled letter"):return
	print("YARD HTTP PASS ",g.data.time," ",g.data.yard.route)
	await finish_route()

func finish_route()->void:
	g.quit_game()

