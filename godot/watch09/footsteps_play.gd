extends "res://watch09/ward_play.gd"

# Only use visible controls on a fresh in-memory watch. No secret or player slot.
func topic(part:String)->bool:
	for item in g.ui.body.find_children("*","Button",true,false):
		if item.text.contains(part) and not item.disabled:
			item.pressed.emit()
			if g.ui.watch.meeting.promise and not press("确认开口"):return false
			return await settle()
	return check(false,"No dialogue option "+part)

func face(id:String)->bool:
	if not check(g.field.positions.has(id),"Missing "+id):return false
	var dir:Vector2=g.field.positions[id]-g.field.feet
	if dir.length()>2.5:
		if not await walk_to(g.field.feet+dir.normalized()*(dir.length()-2.15)):return false
	dir=g.field.positions[id]-g.field.feet
	g.field.cam.rotation=Vector3(-.11,atan2(-dir.x,-dir.y),0.)
	for i in 6:await process_frame
	if not check(g.field.target_id()==id,"Target "+id+" found "+g.field.target_id()):return false
	await frame("footsteps-meet")
	key(KEY_E)
	return check(g.page=="talk" and g.talking==id,"Contact "+id)

func run()->void:
	if not "--watch-test" in OS.get_cmdline_user_args():quit(2);return
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await settle():return
	await frame("footsteps-start")
	g.access.enter()
	if not check(g.page=="access","Model menu"):return
	g.access.actions.tab.pressed.emit()
	if not check(g.access.custom and g.access.editor.secret,"Compatible page"):return
	await frame("footsteps-config")
	g.back()
	if not press("略过序章"):return
	key(KEY_F)
	for text in ["辨认火漆","压低灯光","拓记蜡","翻到地址","查读市政"]:
		if not press(text) or not await settle():return
		if text=="翻到地址":await create_timer(.48).timeout
	if not press("拨表静候"):return
	g.ui.watch_face.wait_button.pressed.emit()
	if not await settle() or not check(g.page=="deduce","Copies"):return
	if not press("签上了退回") or not await settle():return
	if not press("改为上午十点") or not await settle():return
	if not await east_delivery(false):return
	key(KEY_J)
	if not check(g.page=="notes","Journal") or not press("口信"):return
	await frame("footsteps-relay")
	if not await street() or not await go_to("chapel"):return
	if not await face("hermann"):return
	if not await topic("为什么每年") or not await topic("听说什么怪事"):return
	await frame("footsteps-keeper")
	if not await topic("街坊，谁") or not check(g.data.has("bell"),"Commission"):return
	if not await street() or not await advance_to("bellPost"):return
	if not await street() or not await go_to("desk"):return
	key(KEY_J)
	if not press("口信") or not check(g.data.bell.canRead and not g.data.bell.read,"Sealed"):return
	await frame("footsteps-unread")
	if not press("拆开小钟") or not await settle():return
	if not check(g.data.bell.read and g.data.bell.id!="hermann","Read"):return
	await frame("footsteps-reply")
	print("FOOTSTEPS PASS ",g.data.bell.id," ",g.data.bell.result)
	g.quit_game()
