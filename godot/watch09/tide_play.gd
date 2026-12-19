extends "res://watch09/yard_play.gd"

# A fresh --east-test service is required per run. --sneak chains the full
# first-day postal route. --no-note obtains the missing town hall notice.
const P=preload("res://field09/tide_points.gd")
var preview:=false
var without_letter:=false

func shot(id:String)->void:
	if not preview:return
	await create_timer(.34).timeout
	await RenderingServer.frame_post_draw
	check(root.get_texture().get_image().save_png("res://../outputs/tide-play-"+id+".png")==OK,"Frame "+id)

func run()->void:
	var args:=OS.get_cmdline_user_args()
	if not "--watch-test" in args or not "--margin-4" in args:
		quit(1)
		return
	preview="--preview" in args and DisplayServer.get_name()!="headless"
	without_letter="--no-note" in args
	if "--sneak" in args:
		await super.run()
		return
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await settle():return
	if "--tide-trial" in args:
		if not check(g.slot=="test_margin_v4_tide" and g.data.tide.source=="sealed","Trial slot"):return
		if not press("走上北堤") or not check(g.tide.pinned and g.data.where=="pier","Trial entry"):return
		if not await walk_to(P.FRONT):return
		key(KEY_Q)
		key(KEY_F)
		if not await settle() or not check(g.data.tide.stage==1,"Trial advance"):return
		key(KEY_ESCAPE)
		if not press("另起新卷") or not press("确认重开") or not await settle():return
		if not check(g.page=="" and g.data.tide.stage==0 and g.tide.pinned,"Trial restart"):return
		print("Independent slot and restart at ",g.data.time)
		await survey()
		return
	if not press("略过序章"):return
	if not await go_to("market"):return
	key(KEY_G)
	if not action("joint" if without_letter else "strip") or not await settle():return
	await finish_route()

func finish_route()->void:
	if not await advance_to("chapter3"):return
	key(KEY_G)
	if not check(g.data.tide.active and g.data.tide.stage==0,"Incorrect tide window"):return
	if not press("北堤测标"):return
	if not check(g.tide.pinned and not g.yard.pinned,"Conflicting pins"):return
	if not await go_to("pier"):return
	await survey()

func survey()->void:
	if not await walk_to(P.FRONT):return
	key(KEY_Q)
	await shot("gauge")
	key(KEY_F)
	if not await settle() or not check(g.data.tide.stage==1,"Front measurement"):return
	if not await walk_to(P.BOW+Vector2(-.75,0)):return
	key(KEY_Q)
	key(KEY_F)
	if not await settle() or not check(g.data.tide.stage==1,"Turned instead of moving"):return
	if not await walk_to(P.BOW):return
	key(KEY_Q)
	await shot("sight")
	key(KEY_F)
	if not await settle() or not check(g.data.tide.stage==2,"Bow measurement"):return
	print("Measured both tide stations. Source ",g.data.tide.source)
	if not await walk_to(P.FRONT):return
	if not await walk_to(Vector2(0.,-83.25)):return
	key(KEY_Q)
	await create_timer(.35).timeout
	key(KEY_F)
	if not check(g.page=="tide","No Ada, looking at "+g.field.target_id()):return
	await shot("question")
	if not press("看反了") or not await settle():return
	if not check(g.data.tide.stage==2 and g.data.tide.reply.contains("钉子"),"Misreading was not corrected"):return
	if without_letter:
		if not press("请您再量") or not await settle():return
		if not check(g.data.tide.stage==2 and not g.data.tide.ready,"Unexpected verification"):return
		key(KEY_ESCAPE)
		key(KEY_G)
		if not action("peek") or not await settle():return
		if not await go_to("hall"):return
		key(KEY_G)
		if not action("send") or not await settle():return
		if not await go_to("pier"):return
		key(KEY_Q)
		await create_timer(.3).timeout
		key(KEY_F)
		if not check(g.page=="tide" and g.data.tide.source=="notice","Notice did not arrive"):return
	if not press("请您再量") or not await settle():return
	if not check(g.data.tide.stage==3 and g.page=="tide","Could not recheck"):return
	var knock:AudioStreamWAV=g.sounds.buffers.underpier
	if not check(g.sounds.pool[(g.sounds.next+6)%7].stream==knock,"Missing pier knocks"):return
	var pcm:=knock.data
	var peaks:=PackedInt32Array()
	var last:=-20000
	for i in range(0,pcm.size(),2):
		if absi(pcm.decode_s16(i))>3700:
			if i-last>int(knock.mix_rate*.32):peaks.append(i)
			last=i
	if not check(peaks.size()==3,"Expected two short knocks and one delayed knock, got "+str(peaks.size())):return
	await shot("ada")
	key(KEY_G)
	if not check(g.page=="margin","No ledger after recheck"):return
	await shot("leave")
	if not action("sound") or not await settle():return
	if not check(g.data.tide.commit=="sound" and not g.data.margin.actions.any(func(a):return a.id in ["joint","strip","sound"]),"Double assignment"):return
	if not await go_to("mine") or not await advance_to("marginBell"):return
	if not check(g.data.tide.closed and g.data.margin.history.any(func(r):return r.title.contains("船行") and r.text.contains("2 便士")),"No second-day receipt"):return
	if not await advance_to("chapter6"):return
	key(KEY_G)
	if not await go_to("gate"):return
	key(KEY_G)
	if not action("strip") or not await settle():return
	if not check(g.data.margin.history.back().text.contains("炉号"),"Otto accepted an unsealed note"):return
	print("TIDE HTTP PASS - two angles, personal consent, split receipt, Otto requires corroboration at ",g.data.time)
	g.quit_game()

