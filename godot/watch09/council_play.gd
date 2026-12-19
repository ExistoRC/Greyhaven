extends "res://watch09/yard_play.gd"

# Fresh --watch09 --east-test service per run. This driver never selects live.
# --script res://watch09/council_play.gd -- --watch-test --margin-4 --council-B --preview
var exam:=""
var pictures:=false

func shot(tag:String)->bool:
	if not pictures:return true
	await create_timer(.20).timeout
	await RenderingServer.frame_post_draw
	var file:="res://../outputs/council-"+exam+"-"+tag+".png"
	return check(root.get_texture().get_image().save_png(file)==OK,"Capture "+file)

func on_street()->bool:
	if not await settle():return false
	if g.page:key(KEY_ESCAPE)
	return check(g.page=="","Expected street")

func available(id:String)->Dictionary:
	for p in g.data.council.plans:
		if p.id==id:return p
	return {}

func choose_plan(id:String)->bool:
	if not await settle():return false
	if g.page=="":key(KEY_U)
	if not check(g.page=="council" and g.data.council.open and not g.data.council.available,"Expected local replay desk"):return false
	var p:=available(id)
	if not check(id in g.council.MODES and not p.is_empty(),"Missing saved response "+id):return false
	var rev:int=g.data.revision
	if not press(g.council.NAMES[id]):return false
	if not check(g.council.selected==id and not g.data.council.active and g.data.revision==rev,"Browsing changed the world"):return false
	if not await shot(id) or not await settle():return false
	if exam=="B" and id in ["town","room"]:
		if not press("看出处") or not await shot(id+"-sources") or not await settle():return false
		if not check(g.council._sources and p.evidence.count("")==(1 if id=="town" else 4),"Incorrect source count"):return false
		if not press("收起出处"):return false
		if not press("照单办理") or not await shot(id+"-estimate"):return false
		if not check(g.council._estimate and g.data.revision==rev and int(p.forecast.otto)==(5 if id=="town" else 0),"Incorrect preview or side effect"):return false
		if not press("收起试算"):return false
	if not press("采用这份提议") or not await settle():return false
	var c:Dictionary=g.data.council
	if not check(g.page=="council" and c.active==id and not c.open and not g.data.get("error",""),"Rejected replay "+id+" "+g.data.get("error","")):return false
	if not check((not c.runner.is_empty())==p.relay and not c.done,"Relay differs from verified plan"):return false
	if not check(g.data.saves.any(func(row):return row.id=="risk"),"Missing pre-council checkpoint"):return false
	print("COUNCIL ",exam," / ",id," ",p.choices," | relay ",c.runner)
	return await shot(id+"-active")

func read_mail_and_margin(id:String)->bool:
	if not press("查阅来函"):return false
	var mail:Array=g.data.agency.items
	if not check(g.page=="agency" and mail.size()==2 and mail[0].actorId=="nora" and mail[1].actorId=="carter","Wrong duty pair"):return false
	if not check(g.ui.mail_id==mail[0].id,"Nora's letter missing"):return false
	if not await shot(id+"-nora") or not press("下一封"):return false
	if not check(g.ui.mail_id==mail[1].id,"Carter's handoff missing"):return false
	if not await shot(id+"-carter"):return false
	key(KEY_G)
	if not check(g.page=="margin" and g.data.margin.edition==4,"No third-day margin"):return false
	if not await shot(id+"-margin") or not await on_street():return false
	key(KEY_U)
	return check(g.page=="council" and g.data.council.active==id,"U lost applied plan")

# Simulate a lost response locally. No consent is obtained, no model command
# is sent. The isolated service must return exactly its existing revision.
func lost_reply()->bool:
	if not await settle():return false
	if not check(g.test and g.page=="council" and g.world_port()==47929,"Need isolated service"):return false
	var rev:int=g.data.revision
	var chosen:String=g.data.council.active
	g.sent={"type":"council","mode":"live"}
	g._returned(HTTPRequest.RESULT_CONNECTION_ERROR,0,PackedStringArray(),PackedByteArray())
	if not check(g.shift_locked() and g.sent=={"type":"shift_read"} and not g.shift_grant,"Unsafe retry"):return false
	if not await settle():return false
	if not check(g.data.council.active==chosen and g.data.revision==rev and g.page=="council","Recovery changed the shift"):return false
	print("COUNCIL REREAD PASS ",exam," ",chosen)
	return true

func rewind_council()->bool:
	if not await on_street():return false
	key(KEY_ESCAPE)
	if not press("保存与读档") or not check(g.page=="saves","No saves"):return false
	if not await shot("risk") or not await settle():return false
	# A new in-memory trial has no manual slots. Check the selection before
	# confirming so a mistaken test environment cannot load the wrong page.
	if not press("读取") or not check(g.saves.pending.get("id","")=="risk","Wrong checkpoint"):return false
	if not press("确认读取") or not await settle():return false
	var c:Dictionary=g.data.council
	if not check(c.open and not c.active and not c.done and g.data.agency.items.is_empty(),"Old duties survived rewind"):return false
	if not check(g.data.saves.any(func(row):return row.id=="back"),"No return bookmark"):return false
	print("COUNCIL CHECKPOINT PASS ",exam," at ",g.data.time)
	return true

func help_otto()->bool:
	if not check(g.data.council.eligible and not g.data.council.canHelp and g.data.council.station=="post","Should need postal visit"):return false
	if not await on_street() or not await go_to("post"):return false
	if not check(g.data.council.canHelp and g.data.where=="post","Unable to deliver at post office"):return false
	key(KEY_U)
	if not await shot("post") or not await settle():return false
	var before:int=g.data.nowMs
	if not press("递匿名接济单") or not await settle():return false
	var c:Dictionary=g.data.council
	var elapsed:int=int(g.data.nowMs)-before
	if not check(c.done and not c.canHelp and not c.eligible and elapsed>=180000 and elapsed<190000,"Expected one three-minute delivery"):return false
	if not check(g.data.margin.history.back().text.contains("一便士"),"Missing conditional relief receipt"):return false
	for item in g.ui.body.get_children():
		if item is Button and not item.disabled and item.text.contains("递匿名接济单"):
			return check(false,"Still able to deliver twice")
	if not await shot("delivered"):return false
	print("COUNCIL AID PASS ",exam," ",c.runner," ",elapsed," ms")
	return true

func run()->void:
	var args:=OS.get_cmdline_user_args()
	var cases:=["A","B","C"].filter(func(id):return "--council-"+id in args)
	if "--watch-test" not in args or "--margin-4" not in args or cases.size()!=1:
		quit(1)
		return
	exam=cases[0]
	pictures="--preview" in args and DisplayServer.get_name()!="headless"
	if pictures:DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://../outputs/"))
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await settle():return
	if not check(g.page=="menu" and g.slot=="test_margin_v4_council"+exam and not g.data.ai.enabled,"Isolated trial required"):return
	if not check(g.data.council.case==exam and g.data.saves.is_empty() and g.data.turn==6,"Fresh third morning required"):return
	if not await shot("menu") or not press("打开会商记录"):return
	if not check(g.page=="council" and not g.data.council.available,"No live access allowed"):return
	if exam=="B":
		if not await lost_reply():return
		if not await choose_plan("town") or not await read_mail_and_margin("town") or not await lost_reply():return
		var old:Array=g.data.agency.items.duplicate(true)
		if not check(old[0].detail.contains("遮住") and old[1].title.contains("留卷待查"),"B.town should mask and hold"):return
		if not await rewind_council() or not await choose_plan("room") or not await read_mail_and_margin("room"):return
		var other:Array=g.data.agency.items
		if not check(other[0].detail.contains("对照") and other[1].title.contains("无名索引"),"B.room should check and trace"):return
		if not check(old[0].detail!=other[0].detail and old[1].title!=other[1].title,"Both letters must change"):return
		print("COUNCIL BRANCH PASS B town -> room | ",old[1].title," -> ",other[1].title)
		if not await rewind_council() or not await choose_plan("combined") or not await help_otto():return
	else:
		var selected_id:=""
		for id in ["town","index","atlas","room","solo","separate","combined"]:
			if available(id).get("relay",false):
				selected_id=id
				break
		if not check(not selected_id.is_empty(),"No verified relay in "+exam):return
		if not await choose_plan(selected_id) or not await read_mail_and_margin(selected_id) or not await help_otto():return
	print("COUNCIL HTTP PASS ",exam)
	g.quit_game()
