extends "res://watch09/yard_play.gd"

const Mine=preload("res://field09/pit_points.gd")
const Pump=preload("res://field09/pump_points.gd")
const Church=preload("res://field09/parish_points.gd")
const Shed=preload("res://field09/refuge_points.gd")
var preview:=false

func photo(id:String)->void:
	if not preview:return
	await create_timer(.19).timeout
	await RenderingServer.frame_post_draw
	check(root.get_texture().get_image().save_png("res://../outputs/cape-play-"+id+".png")==OK,"Frame "+id)

func focus_site(p:Vector2,id:String)->bool:
	if not await walk_to(p):return false
	key(KEY_Q)
	await create_timer(.27).timeout
	await photo(id)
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
	if "--cape-trial" in args:
		if not check(g.slot=="test_margin_v4_cape","Wrong slot"):return
		if not press("走进鸦嘴岬"):return
		if not await focus_site(Mine.STOP,"opening") or not check(g.data.cape.pit==1,"Start"):return
		key(KEY_ESCAPE)
		if not press("另起新卷") or not press("确认重开") or not await settle():return
		if not check(g.page=="" and g.data.cape.pit==0 and g.cape.pinned,"Trial restart"):return
	else:
		if not press("略过序章") or not await go_to("market"):return
		key(KEY_G)
		if not action("joint") or not await settle() or not await advance_to("chapter3"):return
		key(KEY_G)
		key(KEY_L)
		if not await go_to("mine"):return
	key(KEY_M)
	await photo("map")
	key(KEY_M)
	key(KEY_T)
	if not check(g.page=="overlook","No overview"):return
	await photo("overview")
	key(KEY_T)
	if not check(g.page=="" and g.cape.pinned and g.data.where=="mine" and g.data.cape.active,"Untracked mine"):return
	if not await focus_site(Mine.STOP,"plate") or not check(g.data.cape.pit==1,"Plate"):return
	if not await focus_site(Mine.VALVE,"wheel") or not check(g.data.cape.pit==2,"Valve"):return
	for p in [Vector2(56,-74),Vector2(65,-74),Pump.BEND,Pump.NORTH]:
		if not await walk_to(p):return
	if not await focus_site(Pump.STOP,"pump") or not check(g.data.cape.pump,"Northern door"):return
	print("CAPE PASS - wall, mine, north entrance at ",g.data.time)
	if not await go_to("chapel"):return
	if not await walk_to(g.cape.AISLE):return
	if not await focus_site(Church.STOP,"hook") or not check(g.data.cape.parish==1,"Missing hook"):return
	if not await focus_site(Church.STOP,"tickets") or not check(g.data.cape.parish==2,"Coat check"):return
	if not await go_to("pier"):return
	for p in [Vector2(0,-71),Vector2(-3,-63),Vector2(-2,-52)]:
		if not await walk_to(p):return
	if not await focus_site(Shed.STOP,"entrance") or not check(g.data.cape.refuge==1,"Cloth tag"):return
	for p in [Shed.DOOR,g.cape.WEST,g.cape.RACK,Shed.HIDE]:
		if not await walk_to(p):return
	if not await focus_site(Shed.HIDE,"standing") or not check(g.data.cape.refuge==1,"Standing read"):return
	key(KEY_CTRL)
	await create_timer(.35).timeout
	if not await focus_site(Shed.HIDE,"crouch") or not check(g.page=="cape" and g.data.cape.ready,"Empty ledger"):return
	await photo("book")
	var sister:bool="--sister" in args
	if not press("交奥珀尔" if sister else "只抄号码") or not await settle():return
	if not check(g.data.cape.choice==("sister" if sister else "keeper") and g.data.cape.refuge==3,"Dispatch"):return
	await photo("choice")
	key(KEY_ESCAPE)
	key(KEY_CTRL)
	if not check(not g.cape.pinned,"Pin left over"):return
	if not await advance_to("chapter6"):return
	if g.page=="report":key(KEY_G)
	if not await go_to("gate"):return
	if not check(g.field.feet.distance_to(Vector2(77.3,-43))<.1,"Old gate"):return
	key(KEY_K)
	key(KEY_Q)
	await photo("gate")
	if not await advance_to("marginBell"):return
	if not check(g.data.cape.closed and g.data.margin.history.any(func(r):return r.title.contains("守钟人验封"))==not sister,"Witness"):return
	print("CAPE HTTP PASS - three districts, crouch, single use, handoff ",g.data.cape.choice," at ",g.data.time)
	g.quit_game()

