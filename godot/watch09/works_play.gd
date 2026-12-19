extends "res://watch09/yard_play.gd"

const H=preload("res://field09/hall_points.gd")
const I=preload("res://field09/inn_points.gd")
const P=preload("res://field09/furnace_points.gd")
const T=preload("res://field09/tide_points.gd")
var preview:=false

func shot(id:String)->void:
	if not preview:return
	await create_timer(.23).timeout
	await RenderingServer.frame_post_draw
	check(root.get_texture().get_image().save_png("res://../outputs/works-play-"+id+".png")==OK,"Frame "+id)

func face(p:Vector2,id:String)->bool:
	if not await walk_to(p):return false
	key(KEY_Q)
	await create_timer(.25).timeout
	await shot(id)
	key(KEY_F)
	return await settle()

func run()->void:
	var args:=OS.get_cmdline_user_args()
	if not "--watch-test" in args or not "--margin-4" in args:
		quit(1)
		return
	preview="--preview" in args and DisplayServer.get_name()!="headless"
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await settle():return
	if "--works-trial" in args or "--hall-trial" in args:
		var factory:bool="--works-trial" in args
		if not check(g.slot=="test_margin_v4_"+("works" if factory else "hall"),"Slot mismatch"):return
		if not press("走进"+("工厂侧门" if factory else "市政厅")):return
		if not await face(P.PLATE if factory else H.STOP,"first"):return
		if factory:
			if not check(g.data.works.stage==1,"Trial did not open at gate"):return
		else:
			if not check(g.page=="copy","Trial did not open at hall"):return
			key(KEY_ESCAPE)
		key(KEY_ESCAPE)
		if not press("另起新卷") or not press("确认重开") or not await settle():return
		if not check(g.page=="" and g.data.works.stage==0 and g.works.pinned,"Trial restart"):return
		if factory:
			await factory_line()
			return
	else:
		if not press("略过序章") or not await go_to("market"):return
		key(KEY_G)
		if not action("joint") or not await settle() or not await advance_to("chapter3"):return
		key(KEY_G)
		await shot("ledger")
		if not press("查告示") or not check(g.works.pinned and not g.tide.pinned,"Hall route"):return
		if not await go_to("hall"):return
	if not await face(H.STOP,"hall") or not check(g.page=="copy" and not g.data.works.sent,"Hall inspection"):return
	await shot("read")
	if not press("只抄进") or not check(g.data.tide.source=="none","Private copy leaked"):return
	key(KEY_F)
	if not press("寄给阿黛尔") or not await settle():return
	if not check(g.data.tide.source=="notice" and g.tide.pinned and not g.works.pinned,"Missing notice"):return
	if not await go_to("pier"):return
	if not await face(T.FRONT,"tide") or not await face(T.BOW,"sight"):return
	if not await walk_to(T.FRONT) or not await face(Vector2(0.,-83.25),"ada"):return
	if not check(g.page=="tide","No tide interview") or not press("请您再量") or not await settle():return
	key(KEY_G)
	if not action("sound") or not await settle() or not await go_to("mine"):return
	if not await advance_to("chapter6"):return
	if not check(g.data.works.received and not g.data.works.verified and g.data.works.fromPier,"Missing ordinary slip"):return
	print("HALL PASS - a private reading, notice, comparison, unsealed note at ",g.data.time)
	key(KEY_G)
	if not press("二号炉与发票") or not await go_to("gate"):return
	await factory_line()

func factory_line()->void:
	if not await face(P.PLATE,"plate") or not check(g.data.works.stage==1,"Plate"):return
	await shot("cold")
	if not await face(P.EAR,"ear") or not check(g.page=="listening","Ear"):return
	key(KEY_ESCAPE)
	if not check(g.data.works.stage==1,"Cancel should not count"):return
	key(KEY_F)
	if not await settle():return
	await create_timer(2.28).timeout
	await shot("listen")
	await create_timer(1.22).timeout
	if not await settle() or not check(g.page=="" and g.data.works.stage==2,"No knock sequence"):return
	key(KEY_Q)
	await create_timer(.4).timeout
	key(KEY_F)
	if not check(g.page=="works","Missing Otto, target "+g.field.target_id()):return
	if not press("一号还在烧") or not await settle() or not check(g.data.works.reply.contains("铭牌"),"No correction"):return
	if not press("二号归零") or not await settle() or not check(g.data.works.reply.contains("发票"),"Unsealed note accepted"):return
	await shot("refusal")
	key(KEY_ESCAPE)
	if not await go_to("inn") or not await face(I.STOP,"inn"):return
	if not check(g.page=="copy" and not g.data.works.verified,"Original leaked"):return
	await shot("invoice")
	if not press("寄给奥托") or not await settle() or not check(g.data.works.ready,"Missing invoice"):return
	if not await go_to("gate") or not await face(P.EAR,"worker"):return
	if not press("二号归零") or not await settle() or not check(g.data.works.stage==3,"Missing joint inspection"):return
	await shot("witness")
	key(KEY_G)
	if not action("strip") or not await settle() or not await go_to("chapel"):return
	if not await advance_to("marginBell"):return
	if not check(g.data.works.stage==4 and g.data.margin.history.any(func(r):return r.title.contains("核听工钱") and r.text.contains("1 便士")),"No separate pay"):return
	if not check(g.data.margin.history.any(func(r):return r.title.contains("奥托自己交了封件") and r.text.contains("爱德华")),"Missing handoff"):return
	print("WORKS HTTP PASS - physical stops, listening, refusal, bill, consent and 1 penny at ",g.data.time)
	g.quit_game()

