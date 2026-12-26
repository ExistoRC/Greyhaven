extends "res://watch09/first_watch_play.gd"

# A complete walk on a fresh service, using only visible controls. No player DB.
func button14(label:String,expected:String="")->bool:
	if not press(label) or not await settle():return false
	if expected and not check(g.page=="voice" and g.ui.sv.stage==expected,"Expected "+expected+" after "+label+", got "+g.ui.sv.stage):return false
	return true

func ride(label:String,site:String,phase:String)->bool:
	if not await button14(label,"travel"):return false
	var cost:int=g.ui.sv.spot(site).minutes
	var now:int=g.data.nowMs
	if not await button14("按路程赶到","arrival"):return false
	if not check(g.field.feet.distance_to(Vector2(g.data.body.x,g.data.body.z))<.05 and float(g.data.nowMs)>=now+cost*60000,"No shortcut to "+site):return false
	await frame("second-"+site)
	return await button14("到跟前看看",phase)

func run()->void:
	if not "--watch-test" in OS.get_cmdline_user_args():quit(2);return
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await settle() or not press("略过序章"):return
	for q in [0,1,2]:
		key(KEY_F8)
		if not check(g.visual_level==q and g.field.town.lens.visible==(q!=0) and root.msaa_3d==q,"Graphics switch"):return
	key(KEY_ESCAPE)
	await frame("second-settings")
	key(KEY_ESCAPE)
	key(KEY_F)
	for text in ["辨认火漆","压低灯光","拓记蜡","翻到地址","查读市政"]:
		if not await button14(text):return
		if text=="翻到地址":await create_timer(.48).timeout
	if not press("拨表静候"):return
	g.ui.watch_face.wait_button.pressed.emit()
	if not await settle() or not check(g.page=="deduce","Copies"):return
	if not await button14("签上了退回") or not await button14("改为上午十点"):return
	for j in 3:
		if not await wait_here():return
	if not await street() or not await face("martha"):return
	if not await topic("先听") or not await topic("只核公账"):return
	await frame("second-consent")
	if not await topic("只比一下门牌"):return
	if not check(g.page=="voice" and g.ui.sv.stage=="permission","No private paper without consent"):return
	await frame("second-cover")
	if not await button14("请她拿着","paper"):return
	await frame("second-paper")
	key(KEY_ENTER)
	await create_timer(.72).timeout
	if not check(g.ui.sv.lining,"Key alignment"):return
	await frame("second-overlay")
	if not await button14("看清缺口","carbon"):return
	await frame("second-fibre")
	if not check(card("carbon").status=="done","Paper recorded"):return
	if not await ride("问经手人","counter","handler"):return
	if not await button14("签字向印房","handler_reply"):return
	await frame("second-joel")
	if not await route_to("desk") or not await contact("lin"):return
	if not await street():return
	key(KEY_B)
	for input in g.ui.body.get_children():
		if input is LineEdit:input.text="13"
	if not await button14("提交账目") or not await retire():return
	if not check(g.data.turn==3 and card("conduit").status=="open" and g.data.voice.posted,"Day two charts"):return
	if not await street():return
	key(KEY_Z)
	if not await settle() or not check(g.ui.sv.stage=="chart","Split the charts"):return
	await frame("second-chart")
	if not await button14("我猜是旧井","route"):return
	if not await ride("南侧管夹","south","site"):return
	if not await button14("靠近听","bank"):return
	var start_ms:int=g.data.nowMs
	if not await button14("再听一遍","bank"):return
	await process_frame
	if not check(g.data.nowMs==start_ms and g.score.levels.max()==0.,"Free replay, music silent"):return
	await frame("second-sound")
	if not await ride("换到另一边","north","site") or not await button14("靠近听","rail"):return
	if not await button14("我想试一试","compare"):return
	if not await button14("先响的轻声","correct"):return
	if not check(g.ui.sv.art.chosen=="shut_north" and g.ui.sv.art.muted,"Keep the microphone at the tested end"):return
	await process_frame
	await process_frame
	if not check(g.score.levels.max()==0.,"No music over the covered comparison"):return
	await frame("second-reversal")
	if not check(g.ui.sv.state.reading=="wall" and g.ui.sv.ops.has("call"),"Wrong guess must not block rescue"):return
	if not await button14("叫水手","supply"):return
	if not await ride("去救生棚","shed","boat") or not await button14("留在门口等","rescue"):return
	if not await button14("进去看看","child"):return
	await frame("second-boat")
	if not await button14("听听来人","tomorrow") or not await button14("问他为何","cade"):return
	await frame("second-physician")
	if not await button14("分开记","statement"):return
	if not check(card("doctor").status=="done","Encounter"):return
	if not await street() or not await contact("hermann") or not await contact("grace"):return
	for i in [0,1,1,0]:
		if not await choose(i):return
	if not await street() or not await go_to("desk"):return
	key(KEY_B)
	if not await button14(g.data.choices[1],"heard"):return
	await frame("second-heard")
	if not await button14("声音的来处","identify"):return
	await create_timer(.75).timeout
	await frame("second-hearing")
	if not await button14("停笔，等他自己说","wait"):return
	await frame("second-witness")
	if not await button14("允许他不回答","incident"):return
	if not await button14("取下这一页"):return
	if not check(g.page=="credits" and g.data.score.route=="echo" and g.data.voiceAfter.review and not g.data.voiceAfter.responds,"A separate review, no forced response"):return
	await frame("second-finish")
	var month_play=preload("res://watch09/month_play.gd").new()
	month_play.host=self
	month_play.g=g
	if not await month_play.click("翻到下一页"):return
	if not check(g.page=="continuation" and g.month.get("day",0)==4 and g.month.get("route","")=="echo","Stage four"):return
	await frame("second-next")
	print("SECOND VOICE PASS consent, handwriting, hearing test, rescue, witness choice and next volume")
	g.quit_game()
