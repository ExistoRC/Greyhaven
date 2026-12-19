extends SceneTree

# Invoke through tests/watch-margin-play.mjs. Each run owns a separate
# in-memory test slot, and all commands come from the normal buttons.
var g

func _initialize()->void:
	call_deferred("run")

func check(ok:bool,why:String)->bool:
	if not ok:
		printerr(why," on ",g.page," ",g.ui.banner.text)
		quit(1)
	return ok

func settle()->bool:
	var start:=Time.get_ticks_msec()
	while g.busy:
		if not check(Time.get_ticks_msec()-start<12000,"Timeout"):return false
		await process_frame
	return check(g.page!="offline","Disconnected")

func press(words:String)->bool:
	for node in g.ui.body.get_children():
		if node is Button and node.text.contains(words) and not node.disabled:
			node.pressed.emit()
			return true
	return check(false,"Missing button "+words)

func action(id:String)->bool:
	for item in g.data.margin.actions:
		if item.id==id:return press(item.label)
	return check(false,"Missing action "+id)

func key(code:int)->void:
	var event:=InputEventKey.new()
	event.keycode=code
	event.pressed=true
	root.push_input(event,true)

func run()->void:
	var args:=OS.get_cmdline_user_args()
	if not "--watch-test" in args or args[-1] not in ["1","2","3"]:
		quit(1)
		return
	var edition:=int(args[-1])
	var pinned:bool=("--margin-%d"%edition) in args
	g=load("res://watch09/game.gd").new()
	g.slot="test_watch_margin_%d"%edition
	root.add_child(g)
	if not await settle():return
	if not check(g.page=="menu" and not g.data.ai.available and g.data.margin.edition==(edition if pinned else 0),"Unexpected test service"):return
	g.begin()
	key(KEY_G)
	if not check(g.page=="margin" and not g.busy,"Opening page"):return
	if not pinned:
		if not action("v%d"%edition) or not await settle():return
	if not check(g.page=="margin" and g.data.margin.edition==edition,"Choosing edition"):return
	var ink:int=g.data.ink
	var ms:int=g.data.nowMs
	if edition>1:
		var cost:=240000 if edition==2 else 60000
		if not action("ask" if edition==2 else "peek") or not await settle():return
		if not check(g.page=="margin" and g.data.ink==ink and g.data.nowMs>=ms+cost,"Additional action cost"):return
		if edition==2 and not check(g.ui.margin_page.selected.title.contains("保函"),"Lin did not send the bond"):return
		ms=g.data.nowMs
	var previous:int=g.data.margin.history.size()
	if not action("divert") or not await settle():return
	if not check(g.page=="margin" and g.data.ink==ink-1 and g.data.nowMs>=ms+120000,"Rewrite cost"):return
	if edition==3:
		var after:Array=g.data.margin.history.slice(previous)
		if not check(after.any(func(row):return (row.title+row.text).contains("合上")),"No response to second intervention"):return
	var prior:int=g.data.margin.history.size()
	if not press("上一张") or not press("下一张"):return
	for step in range(16):
		var target:Dictionary=g.data.boundary
		key(KEY_C)
		if not check(g.page=="clock" and not g.ui.watch_face.wait_button.disabled,"Watch"):return
		g.ui.watch_face.wait_button.pressed.emit()
		if not await settle():return
		if not check(g.data.nowMs>=target.atMs,"Missed boundary"):return
		if target.kind=="marginBell":break
	if not check(g.page=="" and g.ui.banner.text.contains("G") and g.ui.margin_button.text.contains("新"),"No bell feedback"):return
	if not press("页边"):return
	var history:Array=g.data.margin.history
	if not check(history.size()>prior and g.ui.margin_page.selected==history.back(),"Missing latest receipt"):return
	if edition==2 and not check(history.slice(prior).any(func(row):return row.text.contains("保函") and row.text.contains("作废")),"Spent bond unreported"):return
	print("WATCH MARGIN HTTP PASS v",edition," ",g.slot)
	g.quit_game()
