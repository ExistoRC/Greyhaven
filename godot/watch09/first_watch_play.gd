extends "res://watch09/footsteps_play.gd"

func card(id:String)->Dictionary:
	return g.ui.watch.get_task(id)

func route_to(where:String)->bool:
	if not await street():return false
	return await go_to(where)

func wait_here()->bool:
	if not await street():return false
	key(KEY_B)
	if not press("拨动怀表") or not await settle():return false
	if g.ui.watch.timepiece.checking:
		await frame("first-skip")
		if not press("确认等待") or not await settle():return false
	return true

func run()->void:
	if not "--watch-test" in OS.get_cmdline_user_args():quit(2);return
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await settle() or not press("略过序章"):return
	await frame("first-hud")
	if not check(g.data.has("folio"),"Missing register"):return
	key(KEY_R)
	if not check(g.page=="agency" and g.ui.watch.current=="R","R"):return
	await frame("first-r")
	if not press("职责与签字"):return
	await frame("first-directions")
	if not press("回到值房公务") or not press("林要我核哪一栏") or not press("替林核对卷号"):return
	await frame("first-check")
	if not press("再想想") or not check(g.data.folio.cash.free,"Cancel"):return
	if not press("替林核对卷号") or not press("确认办理") or not await settle():return
	if not check(g.ui.watch.state==1 and g.data.folio.cash.free,"Check number without spending appeal"):return
	await frame("first-rdone")
	key(KEY_N)
	if not await settle() or not check(g.page=="lodgings","N"):return
	await frame("first-n")
	if not press("离馆接待") or not press("林 · 接待") or not await settle():return
	if not check(g.data.folio.cover=="lin","Cover"):return
	await frame("first-cover")
	key(KEY_C)
	if not await settle() or not check(g.page=="clock","C"):return
	await frame("first-c")
	if not press("约见与往返"):return
	await frame("first-hours")
	key(KEY_T)
	if not check(g.page=="overlook","T"):return
	await frame("first-people")
	var field:LineEdit=g.ui.watch.chart.field
	field.grab_focus()
	field.text="Nellie" if g.language.english else "奈礼"
	field.text_changed.emit(field.text)
	if not check(g.ui.watch.chart.buttons[0].get_meta("actor")=="nelly","Alias"):return
	if not press("奈莉·沃克"):return
	await frame("first-nelly")
	if not press("返回名册"):return
	key(KEY_M)
	if not check(g.page=="map","M"):return
	await frame("first-map")
	key(KEY_ESCAPE)
	key(KEY_F)
	for text in ["辨认火漆","压低灯光","拓记蜡","翻到地址","查读市政"]:
		if not press(text) or not await settle():return
		if text=="翻到地址":await create_timer(.48).timeout
	if not press("拨表静候") or not await settle():return
	g.ui.watch_face.wait_button.pressed.emit()
	if not await settle() or not check(g.page=="deduce","Copies"):return
	if not press("签上了退回") or not await settle():return
	await frame("first-book")
	if not press("辨认预警"):return
	await frame("first-legend")
	if not press("回到这一笔") or not press("改为上午十点") or not await settle():return
	if not await street():return
	key(KEY_G)
	if not check(g.page=="offers" and card("type").list=="G","G"):return
	await frame("first-g")
	if not press("答应并记入") or not await settle():return
	if not check(g.page=="notes" and g.data.folio.tracked=="type" and card("type").list=="J","G → J"):return
	if not check(card("type").place=="counter" and g.point_at().distance_to(g.yard.COUNTER)<0.15,"J, M and Q lead to the sorting window"):return
	if g.language.english and not check(g.language.render("接下来     /     29 日  17:30     ·     分拣窗").ends_with("Sorting desk"),"Do not translate names as time units"):return
	await frame("first-j")
	if not press("T   相关人") or not check(g.ui.watch.chart.related=="type","Task filter"):return
	await frame("first-linked")
	key(KEY_J)
	if not press("取消指引") or not await settle():return
	if not check(g.data.folio.tracked=="","Stop tracking"):return
	key(KEY_G)
	if not check(not g.ui.watch.count_offers(),"Already accepted"):return
	if not await wait_here():return
	if not await route_to("pier"):return
	if not await wait_here() or not await wait_here():return
	if not check(g.data.visit.actorId=="martha" and not g.data.visit.local,"Visitor waits at office"):return
	key(KEY_R)
	if not await settle():return
	if not await street():return
	key(KEY_C)
	if not await settle() or not press("约见与往返"):return
	await frame("first-warning")
	if not press("回到表盘"):return
	if not await street() or not await advance_to("fileReady"):return
	if not check(card("visitor").status=="lost" and g.data.folio.delivered=="return","Delegated public record"):return
	if not await route_to("desk"):return
	key(KEY_R)
	if not press("过期或失败") or not press("玛莎为什么"):return
	await frame("first-lost")
	if not press("去看补查") or not press("办理补查") or not await settle():return
	if not check(card("recheck").status=="done","Collect"):return
	await frame("first-recover")
	if not await street() or not await face("lin"):return
	if not await topic("归值房管"):return
	if not press("人物与行迹"):return
	await frame("first-bio")
	if not press("继续谈") or not press("翻看谈话"):return
	await frame("first-log")
	if not press("继续谈") or not press("另问一句"):return
	await frame("first-talk")
	key(KEY_ESCAPE)
	if not check(g.page=="talk" and not g.ui.watch.meeting.writing,"Fold composer"):return
	print("FIRST WATCH PASS tasks, all eight desks, coverage, overdue, public record and talk")
	g.quit_game()
