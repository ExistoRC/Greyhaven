extends "res://watch09/yard_play.gd"

# Use normal street input, the visible books and the isolated --east-test world.
func shot(id:String)->void:
	if DisplayServer.get_name()=="headless":return
	await create_timer(.2).timeout
	await RenderingServer.frame_post_draw
	check(root.get_texture().get_image().save_png("res://../outputs/final-"+id+".png")==OK,"Frame "+id)

func record_view()->void:
	if DisplayServer.get_name()=="headless" or not "--record" in OS.get_cmdline_user_args():return
	key(KEY_T)
	var bird=g.ui.body.get_child(0)
	var folder:=ProjectSettings.globalize_path("res://../outputs/final-walk/")
	DirAccess.make_dir_recursive_absolute(folder)
	for i in range(96):
		var x:float=i/95.
		bird.axis=-.64+.63*smoothstep(0.,1.,x)
		bird.focus=Vector2(2,-7.-26.*x)
		bird.height=110.-15.*x
		bird.place()
		await RenderingServer.frame_post_draw
		if not check(root.get_texture().get_image().save_png(folder+"%04d.png"%(i+1))==OK,"Pan"):return
		await process_frame
	key(KEY_T)
	await settle()

func street()->bool:
	if not await settle():return false
	if g.page=="door":key(KEY_ESCAPE)
	if g.page:key(KEY_ESCAPE)
	return check(g.page=="","Street")

func choose(i:int)->bool:
	if not await street():return false
	key(KEY_B)
	if not check(g.page=="book" and g.data.choices.size()>i,"Choice missing"):return false
	print("Selecting ",g.data.choices[i])
	if g.data.turn==6:await shot("invite")
	if g.data.turn==7:await shot("doors")
	if not press(g.data.choices[i]) or not await settle():return false
	if g.page=="voice" and g.data.turn==7:
		if not check(g.ui.sv.stage=="heard","Hearing must leave the response open"):return false
		if not press("停笔，等他自己说") or not await settle():return false
		if not check(g.ui.sv.stage=="wait","Willing witness corrects the line"):return false
		if not press("按他的意思") or not await settle():return false
	if g.page=="filed" and g.data.turn==5:
		if not await retire():return false
	if g.page=="filed" and g.data.turn==6:
		if not press("原地等到 23:58") or not await settle():return false
		if g.ui.watch.timepiece.checking and (not press("确认等待") or not await settle()):return false
		if not check(g.page=="report" and g.data.turn==7,"Roll call handover"):return false
		if not press("翻看三日人物回条") or not check(g.page=="people","Handover receipts"):return false
		key(KEY_ESCAPE)
	print("Turn ",g.data.turn," ",g.data.score.route," ",g.data.guide.missing)
	return true

func retire()->bool:
	# Walking up to a witness can leave an unsent sub-cell movement. Let the
	# service quote the journey from those feet before choosing the guest room.
	if not press("去住处") or not await settle():return false
	if not check(g.page=="lodgings" and g.wards.ready,"Travel quote"):return false
	if not press("黛尔旅店") or not await settle():return false
	if not check(g.page=="room" and g.data.lamp.overnight,"Cannot retire"):return false
	key(KEY_3)
	if not press("整理后睡到明早") or not press("继续") or not await settle():return false
	if g.page=="dream":
		if not press("让书页翻动") or not await settle():return false
	if not check(g.page=="wake","Not awake"):return false
	return press("离开住处") and await settle()

func contact(id:String)->bool:
	if not await street():return false
	if g.data.where!=g.data.guide.place:
		if not await go_to(g.data.guide.place):return false
	if not check(g.data.guide.id==id,"Unexpected lead "+str(g.data.guide)):return false
	var start:=Time.get_ticks_msec()
	while true:
		key(KEY_Q)
		await process_frame
		if g.field.target_id()==id:break
		var dir:Vector2=g.bearing()-g.field.feet
		g.field.move_vector(dir,g.get_process_delta_time())
		if not check(Time.get_ticks_msec()-start<8500,"Cannot reach "+id+" at "+str(g.field.positions.get(id))+" from "+str(g.field.feet)):return false
	key(KEY_E)
	if not check(g.page=="talk" and g.talking==id,"Talk "+id):return false
	await shot("talk-"+id)
	for opt in g.ui.body.find_children("*","Button",true,false):
		if opt.text.contains(g.data.guide.option) and g.data.guide.option:
			opt.pressed.emit()
			if g.ui.watch.meeting.promise and not press("确认开口"):return false
			if not await settle():return false
			return check(g.data.guide.get("id","")!=id,"No evidence "+id+" "+str(g.data.guide))
	return check(false,"No suggested question")

func run()->void:
	var args:=OS.get_cmdline_user_args()
	if not "--watch-test" in args or not "--margin-4" in args:
		quit(1)
		return
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await settle():return
	if "--month" in args and "--continue-test" in args:
		if await load("res://watch09/month_play.gd").new().direct(self):g.quit_game()
		return
	if not check(g.data.has("saves") and g.data.saves.is_empty(),"Fresh volume"):return
	await shot("menu")
	if not press("略过序章"):return
	key(KEY_ESCAPE)
	if not press("关闭配乐") or not check(g.score.muted,"Mute"):return
	if not press("开启配乐"):return
	await shot("pause")
	if not press("保存与读档") or not press("保存") or not await settle():return
	if not check(g.data.saves.size()==1,"Hand save"):return
	await shot("saves")
	key(KEY_ESCAPE)
	key(KEY_ESCAPE)
	key(KEY_F)
	if not press("辨认火漆") or not await settle():return
	if not await street():return
	key(KEY_ESCAPE)
	if not press("保存与读档") or not press("读取") or not press("确认读取") or not await settle():return
	if not check(g.page=="" and g.data.marks.is_empty() and g.data.saves.any(func(x):return x.id=="back"),"Manual rewind"):return
	print("MANUAL SAVE + RESTORE PASS")
	await shot("street")
	await record_view()
	key(KEY_F)
	await shot("letter")
	for label in ["辨认火漆","压低灯光","拓记蜡","翻到地址","查读市政"]:
		if not press(label) or not await settle():return
		if label=="拓记蜡":await shot("wave")
		if label=="翻到地址":
			await create_timer(.45).timeout
			await shot("address")
	if not press("拨表静候"):return
	await shot("clock")
	g.ui.watch_face.wait_button.pressed.emit()
	if not await settle() or not check(g.page=="deduce","Copies"):return
	await shot("clues")
	if not press("签上了退回") or not await settle():return
	await shot("rewrite")
	if not press("改为上午十点") or not await settle():return
	for _i in 3:
		if not await street():return
		key(KEY_B)
		if not press("拨动怀表") or not await settle():return
		if g.ui.watch.timepiece.checking and (not press("确认等待") or not await settle()):return
	if not check(g.data.turn==2,"Receipt"):return
	if not await street():return
	key(KEY_B)
	await shot("ledger")
	if not press("查档") or not check(g.page=="archive","Archive permission"):return
	await shot("archive")
	if not press("返回手动") or not check(g.page=="book" and not g.data.official,"Optional archive return"):return
	if g.has_appointment():
		if not await street():return
		var start:=Time.get_ticks_msec()
		while g.field.target_id()!="martha":
			key(KEY_Q)
			await process_frame
			if g.field.target_id()=="martha":break
			g.field.move_vector(g.bearing()-g.field.feet,g.get_process_delta_time())
			if not check(Time.get_ticks_msec()-start<7500,"Priority appointment "+str(g.field.feet)+" -> "+str(g.point_at())+" "+g.field.target_id()):return
		key(KEY_E)
		for option in g.ui.body.find_children("*","Button",true,false):
			if option.text.contains("先听"):
				option.pressed.emit()
				break
		if not await settle() or not check(g.data.visit.status=="heard","Listen"):return
	if not await contact("lin"):return
	if not await street():return
	key(KEY_B)
	for input in g.ui.body.get_children():
		if input is LineEdit:input.text="13"
	if not press("提交账目") or not await settle():return
	if not check(g.data.turn==2 and g.data.lamp.filed,"Ledger must not skip the day"):return
	if not await retire():return
	if not check(g.data.turn==3,"Ledger"):return
	if not await contact("hermann"):return
	if not await contact("grace"):return
	print("LEDGER + OFFLINE + 3 GUIDED WITNESSES PASS")
	for i in [0,1,1,0]:
		if not await choose(i):return
	if not await street() or not await go_to("desk"):return
	if not await choose(0):return
	
	if not check(g.data.score.route=="private","Private roll call"):return
	if not press("翻看三日人物回条") or not check(g.page=="people" and g.data.receipts.size()>=4,"Sealed receipts"):return
	key(KEY_ESCAPE)
	if not check(g.page=="credits","Sealed book is read only"):return
	await shot("ending")
	if "--continue-test" in args and not await load("res://watch09/month_play.gd").new().bridge(self,"private"):return
	if not press("读取检查点"):return
	await shot("checkpoints")
	if not press("读取") or not press("确认读取") or not await settle():return
	if not check(g.data.turn==7 and g.page=="","Roll call checkpoint"):return
	if not await choose(1) or not check(g.data.score.route=="public","Public roll call"):return
	await shot("public")
	if "--continue-test" in args:
		var month_play=load("res://watch09/month_play.gd").new()
		if not await month_play.bridge(self,"public"):return
		if not await month_play.samples(self):return
	print("ENDINGS PASS - private, restore, public.")
	g.quit_game()

