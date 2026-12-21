extends "res://watch09/margin_play.gd"

# Requires the in-memory service on 47929. Invoke with
# --script res://watch09/margin_four_play.gd -- --watch-test --margin-4.
func go_to(place:String)->bool:
	key(KEY_M)
	for chart in g.ui.body.get_children():
		if not chart.has_method("label_point"):continue
		var at:Vector2=chart.global_position+chart.label_point(place)
		for down in [true,false]:
			var event:=InputEventMouseButton.new()
			event.button_index=MOUSE_BUTTON_LEFT
			event.pressed=down
			event.position=at
			root.push_input(event,true)
		break
	if not check(g.page=="travel" and g.travel==place,"Selecting "+place+" on map"):return false
	if not await settle():return false
	var go:="即刻启程"
	if g.data.has("folio"):
		var route:Dictionary=g.data.folio.routes[place]
		if route.conflict:go="仍然前往"
		elif not route.minutes:go="已在附近"
	if not press(go) or not await settle():return false
	return check(g.data.where==place,"Travel to "+place)

func advance_to(stop:String)->bool:
	for step in 20:
		var target:Dictionary=g.data.boundary
		if g.page!="clock":g.open("clock")
		if not await settle():return false
		if not check(not g.ui.watch_face.wait_button.disabled,"Watch disabled"):return false
		g.ui.watch_face.wait_button.pressed.emit()
		if g.page=="clock" and g.ui.watch_face.confirming and not g.busy:g.ui.watch_face.wait_button.pressed.emit()
		if not await settle():return false
		if not check(g.data.nowMs>=target.atMs,"Missed "+target.kind):return false
		if target.kind==stop:return true
	return check(false,"Could not reach "+stop)

func run()->void:
	var args:=OS.get_cmdline_user_args()
	if not "--watch-test" in args or not "--margin-4" in args:
		quit(1)
		return
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await settle():return
	if not check(g.page=="menu" and g.slot=="test_margin_v4" and g.data.margin.edition==4 and not g.data.ai.enabled,"Isolated V4 slot"):return
	if not press("略过序章"):return
	key(KEY_R)
	if not check(g.page=="agency" and g.data.agency.items[0].actorId=="lin","Lin's docket"):return
	var now:int=g.data.nowMs
	if not press("当面核号") or not await settle():return
	if not check(g.data.nowMs>=now+60000 and g.data.agency.items[0].actions.is_empty(),"Lin did not receive the check"):return
	key(KEY_G)
	if not check(g.page=="margin" and g.data.margin.voice.contains("来条") and not g.data.margin.actions.any(func(a):return a.id=="strip"),"Remote request"):return
	if not await go_to("market"):return
	key(KEY_G)
	if not check(g.data.margin.voice.contains("当面") and g.data.margin.actions.any(func(a):return a.id=="joint"),"Nora's alternatives"):return
	var ink:int=g.data.ink
	now=g.data.nowMs
	if not action("strip") or not await settle():return
	if not check(g.data.nowMs>=now+240000 and g.data.ink==ink and not g.data.margin.actions.any(func(a):return a.id in ["joint","strip"]),"Double use of the type sample"):return
	if not press("新回执"):return
	if not check(g.ui.margin_page.selected.title.contains("不署名") and g.ui.margin_page.selected.text.contains("我爹"),"Missing private receipt"):return
	print("Checked Lin's docket, map travel, Nora's exclusive consent and receipt at ",g.data.time)
	if not await advance_to("marginBell"):return
	if not press("页边"):return
	if not check(g.data.margin.history.any(func(row):return row.title.contains("诺拉自己交了封件") and row.text.contains("阿黛尔")),"No actual handoff"):return
	# Chapter 3 opens at the same 08:10 bell as the first handoff.
	if not await advance_to("chapter3"):return
	key(KEY_G)
	if not check(g.data.margin.get("line","").contains("左舷印反"),"Ada hasn't received the type sample at "+g.data.time):return
	key(KEY_R)
	if not check(g.page=="agency","Agency on day two"):return
	var clerk:Array=g.data.agency.items.filter(func(item):return item.actorId=="howe")
	if not check(clerk.size()==1,"No day-two handoff for Lin"):return
	if g.ui.mail_id!=clerk[0].id and not press("下一封"):return
	if not press("赶往") or not press("即刻启程") or not await settle():return
	if not press("签领回条") or not await settle():return
	if not check(g.data.agency.items.any(func(item):return item.actorId=="howe" and item.detail.contains("已签领")),"No day-two receipt"):return
	print("Checked next-day delivery and Lin's countersigned receipt at ",g.data.time)
	key(KEY_G)
	if not await go_to("pier"):return
	key(KEY_G)
	if not action("strip") or not await settle():return
	if not check(g.data.margin.history.back().text.contains("锅炉房"),"No consent to forward the sounding"):return
	if not await advance_to("marginBell"):return
	if not check(g.data.margin.history.any(func(row):return row.title.contains("阿黛尔自己交了封件") and row.text.contains("奥托")),"No sounding delivered"):return
	if not await advance_to("chapter6"):return
	key(KEY_G)
	if not check(g.data.margin.get("line","").contains("码头把钟点捎来"),"Otto did not receive the sounding"):return
	if not await go_to("gate"):return
	key(KEY_G)
	if not action("strip") or not await settle():return
	if not check(g.data.margin.history.back().text.contains("爱德华"),"No alarm authorized"):return
	if not await advance_to("marginBell"):return
	if not press("页边"):return
	if not check(g.data.margin.closed and g.ui.margin_page.selected.text.contains("锅炉房的停炉条") and g.data.ink==ink,"Expected the engineer's actual reply, with no ink used"):return
	print("Checked Ada's note, Otto's alarm and Edward's reply at ",g.data.time)
	print("WATCH MARGIN HTTP PASS v4 ",g.slot," ",g.data.time)
	g.quit_game()
