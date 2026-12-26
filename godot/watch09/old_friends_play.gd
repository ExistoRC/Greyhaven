extends "res://watch09/first_watch_play.gd"

# Real buttons, local walkers and the public clock. No jump to a fabricated
# snapshot, debug-only action, or access to a player's game or model.
func street()->bool:
	if not await settle():return false
	for n in 4:
		if not g.page:return true
		key(KEY_ESCAPE)
		if not await settle():return false
	return check(not g.page,"Street")

func click15(label:String)->bool:
	return press(label) and await settle()

func meet_foreman()->bool:
	# Approach on the mine's street side. The apron in front of the pump
	# is also used by the inspector. Do not walk through the person in front.
	if not check(g.field.positions.has("stan"),"Foreman on site"):return false
	var delta:Vector2=g.field.positions.stan-g.field.feet
	if delta.length()>2.9 and not await walk_to(g.field.feet+delta.normalized()*(delta.length()-2.7)):return false
	delta=g.field.positions.stan-g.field.feet
	g.field.cam.rotation=Vector3(-.1,atan2(-delta.x,-delta.y),0.)
	for n in 6:await process_frame
	if g.field.target_id()!="stan":
		await frame("friends-pit")
		for id in g.field.actors:
			if g.field.feet.distance_to(g.field.positions[id])<6:print(id," ",g.field.positions[id])
		return check(false,"At "+str(g.field.feet)+", mine target "+g.field.target_id())
	key(KEY_E)
	return await settle() and check(g.page=="talk" and g.talking=="stan","Interview Stan")

func table15()->bool:
	if not await street():return false
	key(KEY_J)
	if not await settle():return false
	if g.ui.watch.selected!="table":
		if not press("谁来收最后一张桌"):return false
	return await click15("翻开人物往来") and check(g.page=="friends","Journal")

func run()->void:
	if not "--watch-test" in OS.get_cmdline_user_args():quit(2);return
	var pit:bool="--foreman" in OS.get_cmdline_user_args()
	var manual:bool="--promise" in OS.get_cmdline_user_args()
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await settle() or not press("略过序章"):return
	key(KEY_J)
	if not press("人物往来"):return
	await frame("friends-blank")
	if not await street():return
	key(KEY_F)
	for text in ["辨认火漆","压低灯光","拓记蜡","翻到地址","查读市政"]:
		if not await click15(text):return
		if text=="翻到地址":await create_timer(.48).timeout
	if not press("拨表静候"):return
	g.ui.watch_face.wait_button.pressed.emit()
	if not await settle() or not check(g.page=="deduce","Copies"):return
	if not await click15("签上了退回") or not await click15("改为上午十点"):return
	for j in 3:
		if not await wait_here():return
	if not await street() or not await face("martha"):return
	if not await topic("先听") or not await topic("只核公账"):return
	if not await street():return
	key(KEY_G)
	if not press("谁来收最后一张桌"):return
	await frame("friends-offer")
	if not await click15("答应并记入"):return
	if not check(g.data.folio.tracked=="table","Missing assignment"):return
	if not await click15("翻开人物往来"):return
	await frame("friends-case")
	if not await street() or not await face("martha") or not await topic("围裙"):return
	if not await route_to("inn") or not await advance_to("shiftStart"):return
	if not await street() or not await face("grace") or not await topic("夜校借到桌"):return
	await frame("friends-grace")
	if not await topic("两条围裙") or not await topic("小掌柜"):return
	if not await click15("人物往来"):return
	await frame("friends-contacts")
	if not await click15("对读旧事") or not await click15("围裙和第二桶水"):return
	await frame("friends-1856")
	if not await click15("夜渡晚点"):return
	await frame("friends-1847")
	if not await street() or not await advance_to("tableWorker"):return
	if not await street() or not await face("r139"):return
	if not await topic("退回排班纸"):return
	await frame("friends-claire")
	if not press("另问一句"):return
	g.ui.reply.text="Why do you still work here?" if g.language.english else "为什么还在这家酒馆干活？"
	g.ui.reply.text_submitted.emit(g.ui.reply.text)
	if not await settle() or not check(g.data.chat.back().source=="table","Offline follow-up"):return
	await frame("friends-follow")
	key(KEY_ESCAPE)
	if not await table15() or not await click15("对读旧事"):return
	await frame("friends-1871")
	if not check(g.ui.watch.friends.card.pairs[0].sides.size()==2,"Two sides recorded"):return
	if manual:
		if not await street() or not await face("grace") or not await topic("我亲自收"):return
		if not await street() or not await advance_to("tableSupper"):return
		if not await table15() or not await click15("收桌  /"):return
		await frame("friends-promise")
		if not await click15("确定这样做"):return
		if not check("covered" in g.ui.watch.friends.marks,"Not covered"):return
	else:
		var ink:int=g.data.ink
		if g.language.english:
			if not await click15("最后一张桌") or not await click15("B   酒馆副联"):return
			await frame("friends-seal")
			if not await click15("提前拆阅副联"):return
		else:
			if not await route_to("desk") or not await table15() or not await click15("抄公账"):return
		await frame("friends-confirm")
		if not await click15("确定这样做"):return
		if not check(g.page=="friends" and g.data.ink==ink-int(g.language.english),"Ink price"):return
		await frame("friends-front")
		if not await click15("把凭单翻过来"):return
		await frame("friends-back")
		if not check("back" in g.ui.watch.friends.marks,"Missing reverse"):return
		if not await click15("再看正面") or not await click15("再看背面"):return
		if not await click15("回到夜校借桌"):return
		if g.data.where!="inn" and not await route_to("inn"):return
		if pit:
			if not await street() or not await advance_to("chapter3"):return
			if not await street() or not await face("grace") or not await topic("矿难那晚"):return
			if not await route_to("mine") or not await meet_foreman() or not await topic("交上去时翻过面"):return
			if not await topic("十二份炖肉"):return
			if not await table15() or not await click15("对读旧事") or not await click15("另一张写满的纸"):return
			await frame("friends-1884")
			if not await route_to("inn"):return
		else:
			if not await street() or not await face("grace") or not await topic("补钱的收据"):return
			if not await street() or not await advance_to("tableReply"):return
			if not await table15():return
			await frame("friends-refusal")
			if not check("reply" in g.ui.watch.friends.marks and not "signed" in g.ui.watch.friends.marks,"First refusal"):return
		if not await street() or not await face("grace") or not await topic("扣错钱的是您"):return
		await frame("friends-admission")
		if not await topic("怎样向那两家店解释"):return
		if not check(g.data.saves.any(func(s):return s.id=="risk"),"Checkpoint before writing"):return
		if not await street() or not await advance_to("tableReply"):return
		if not check("signed" in g.ui.watch.friends.marks and not g.data.guide.nameKnown,"No forced roll-call evidence"):return
	if not await street() or not await advance_to("tableEnd"):return
	if not check(card("table").status=="done" and g.ui.watch.friends.card.result==("helped" if manual else "paid"),"Supper"):return
	if not await street():return
	key(KEY_J)
	if not press("已完成") or not press("谁来收最后一张桌") or not press("翻开人物往来"):return
	await frame("friends-supper")
	print("OLD FRIENDS PASS ",g.ui.watch.friends.card.result," / ",g.data.time)
	g.quit_game()
