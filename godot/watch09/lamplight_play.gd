extends "res://watch09/release_play.gd"

# Exercises the public inputs and isolated test service. No scene state injection.
func click_point(pos:Vector2)->void:
	var motion:=InputEventMouseMotion.new()
	motion.position=pos
	root.push_input(motion,true)
	for down in [true,false]:
		var event:=InputEventMouseButton.new()
		event.button_index=MOUSE_BUTTON_LEFT
		event.position=pos
		event.pressed=down
		root.push_input(event,true)

func frame(id:String)->void:
	if DisplayServer.get_name()=="headless":return
	await create_timer(.25).timeout
	await RenderingServer.frame_post_draw
	var lang:="en" if g.language.english else "zh"
	check(root.get_texture().get_image().save_png("res://../outputs/lamplight-check/"+lang+"-"+id+".png")==OK,id)

func run()->void:
	if not "--watch-test" in OS.get_cmdline_user_args():quit(2);return
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await settle() or not press("略过序章"):return
	await frame("street")
	key(KEY_F)
	for label in ["辨认火漆","压低灯光","拓记蜡","翻到地址","查读市政"]:
		if not press(label) or not await settle():return
		if label=="翻到地址":await create_timer(.48).timeout
	if not press("拨表静候"):return
	g.ui.watch_face.wait_button.pressed.emit()
	if not await settle() or not check(g.page=="deduce","Copies"):return
	if not press("签上了退回") or not await settle():return
	if not press("改为上午十点") or not await settle():return
	for _i in 3:
		if not await street():return
		key(KEY_B)
		if not press("拨动怀表") or not await settle():return
		if g.ui.watch.timepiece.checking and (not press("确认等待") or not await settle()):return
	if not check(g.data.turn==2 and g.has_appointment(),"Receipt leads to visitor"):return
	await frame("visit")
	if not await street():return
	key(KEY_B)
	for n in g.ui.body.get_children():
		if n is LineEdit:n.text="13"
	if not press("提交账目") or not await settle():return
	if not check(g.data.turn==2 and g.page=="filed","No automatic skip"):return
	await frame("filed")
	key(KEY_N)
	if not await settle():return
	await frame("lodgings")
	if not press("黛尔旅店") or not await settle():return
	if not check(g.page=="room" and g.lodgings.scene.cam.current,"Room camera"):return
	await process_frame
	await frame("room-day")
	var before:int=g.data.nowMs
	click_point(Vector2(479,613))
	await process_frame
	if not check(g.page=="study","Clickable tabletop, outside its number button"):return
	if not press("残缺的七枝灯") or not press("开始研究") or not await settle():return
	if not check(g.data.nowMs==before+1500000 and g.data.lamp.notes==1,"Time & notes"):return
	await frame("result")
	if not press("逆潮纹的方向") or not press("闩好门") or not await settle():return
	key(KEY_2)
	if not press("逆潮纹的方向") or not press("开始研究") or not await settle():return
	if not check(g.data.lamp.load==1,"Private experiment"):return
	if not press("下一页"):return
	await frame("study")
	key(KEY_ESCAPE)
	key(KEY_7)
	if not press("系上逆潮印") or not await settle():return
	if not check(g.data.lamp.ward,"No ward"):return
	if not press("整理到 21:00") or not press("确认整理") or not await settle():return
	if not check(g.page=="people" and g.data.nowMs==75600000,"Dusk"):return
	await frame("people")
	if not press("选择下一站") or not press("问赫尔曼") or not await settle():return
	if not check(g.page=="room" and g.data.lamp.plan.id=="hermann","Plan"):return
	await frame("room")
	for k in [KEY_5,KEY_6,KEY_8]:
		key(k)
		await frame("object-"+str(k))
		key(KEY_ESCAPE)
	key(KEY_ESCAPE)
	if not press("保存与读档") or not press("保存") or not await settle():return
	key(KEY_ESCAPE)
	key(KEY_ESCAPE)
	if not check(g.page=="room","Closed pause to room"):return
	await process_frame
	click_point(Vector2(1157,555))
	await process_frame
	if not check(g.page=="bed","Clickable bed"):return
	await frame("alarm")
	if not press("整理后睡到明早") or not press("继续") or not await settle():return
	if not check(g.page=="dream" and g.data.nowMs==83400000 and g.data.turn==2,"Wait until 23:10 before the warning"):return
	await frame("warning")
	if not press("让书页翻动") or not await settle():return
	if not check(g.page=="wake" and g.data.turn==3 and g.data.ink==2,"Morning"):return
	await frame("wake")
	key(KEY_ESCAPE)
	key(KEY_ESCAPE)
	if not press("保存与读档"):return
	await frame("saves")
	if not check(g.data.saves.any(func(e):return e.id=="dawn") and g.data.saves.any(func(e):return e.id=="rest"),"No sleep backup"):return
	if not press("读取") or not press("确认读取") or not await settle():return
	if not check(g.page=="room" and g.data.turn==2 and g.data.lamp.ward and g.data.lamp.notes==2,"Room restore"):return
	key(KEY_N)
	if not await settle() or not check(g.page=="" and g.data.where=="market" and g.field.cam.current,"Leave"):return
	key(KEY_M)
	await process_frame
	await frame("map")
	var chart:Control
	for obj in g.ui.body.get_children():
		if obj.has_method("room_tag"):chart=obj
	if not check(chart!=null,"No interactive chart"):return
	click_point(chart.position+chart.room_tag("desk").get_center())
	await process_frame
	if not await settle() or not check(g.page=="lodgings" and g.lodgings.arrival=="duty" and g.wards.ready,"Map to night room"):return
	if not press("档案馆值宿室") or not await settle():return
	if not check(g.data.lamp.room=="duty" and g.page=="room","Duty room"):return
	await frame("duty")
	key(KEY_N)
	if not await settle():return
	key(KEY_N)
	if not await settle() or not check(g.page=="lodgings" and g.wards.ready,"Shelter quote"):return
	if not press("教区收容舍") or not await settle():return
	if not check(g.data.lamp.room=="shelter","Shelter"):return
	await frame("shelter")
	key(KEY_N)
	if not await settle():return
	if not await go_to("counter"):return
	if not await walk_to(Vector2(35.98,31.28)):return
	g.field.cam.rotation=Vector3(-.13,0.,0.)
	await frame("border")
	if not await walk_to(Vector2(35.98,28.9)):return
	g.field.move_vector(Vector2.UP,.24,true)
	await process_frame
	if not check(g.field.feet.y>=28.5 and g.yard.threshold.visible,"Unexpected trespass"):return
	g.field.move_vector(Vector2(.6,-1),.24,true)
	await process_frame
	if not check(g.field.feet.y>=28.5 and not g.yard.armed(),"Diagonal sprint crossed the line"):return
	if not check(g.yard.crosses(Vector2(36,30),Vector2(36,14)) and not g.yard.crosses(Vector2(39,30),Vector2(39,14)),"Route safety"):return
	await frame("edge")
	key(KEY_Y)
	if not check(g.page=="travel" and g.travel=="counter" and not g.yard.armed(),"Safe sign-in route"):return
	key(KEY_ESCAPE)
	key(KEY_ESCAPE)
	if not check(g.page=="","Return from the registration map"):return
	await process_frame
	key(KEY_X)
	if not check(g.yard.armed(),"Explicit crossing confirmation"):return
	key(KEY_ESCAPE)
	key(KEY_ESCAPE)
	if not check(not g.yard.armed(),"Pause must reset intent"):return
	print("LAMPLIGHT PASS")
	g.quit_game()
