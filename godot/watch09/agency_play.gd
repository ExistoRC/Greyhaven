extends SceneTree

# The fixture runner mounts the production /world route over an in-memory
# database and injects recorded responses. Do not connect to a player's slot.
var g
func _initialize()->void:
	call_deferred("run")

func until_ready(check:Callable)->bool:
	var start:=Time.get_ticks_msec()
	while g.busy or not check.call():
		if Time.get_ticks_msec()-start>16000:
			printerr("Timed out on ",g.page," after ",g.sent.get("type","boot"))
			quit(1)
			return false
		await process_frame
	return true

func click(words:String)->bool:
	for node in g.ui.body.get_children():
		if node is Button and node.text.contains(words) and not node.disabled:
			node.pressed.emit()
			return true
	printerr("Button missing on ",g.page," ",words)
	quit(1)
	return false

func run()->void:
	if not "--watch-test" in OS.get_cmdline_user_args():
		quit(1)
		return
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await until_ready(func():return g.page=="menu"):return
	if not click("本地模式") or not click("同意以上"):return
	if not await until_ready(func():return g.data.ai.enabled):return
	g.begin()
	g.talking="lin"
	g.open("talk")
	g.ui.reply.text="你对红线怎么看？在回声会里它有什么用？"
	if not click("开口相问"):return
	if not await until_ready(func():return g.data.ai.pending=="lin"):return
	g.ui.reply.text="那纸背呢？"
	if not await until_ready(func():return g.data.chat and g.data.chat.back().a.contains("针眼")):return
	if g.ui.reply.text!="那纸背呢？":
		printerr("Typed question lost")
		quit(1)
		return
	if not await until_ready(func():return g.data.agency.items.size()==2):return
	g.open("agency")
	if not click("遮名留根"):return
	if not await until_ready(func():return g.data.agency.items[0].actions.is_empty()):return
	g.open("pause")
	if not click("SubQ 已开启") or not click("停用 SubQ"):return
	if not await until_ready(func():return not g.data.ai.enabled):return
	# Let yesterday's masked slip go unanswered. Check both stops and use
	# the real R page to co-sign on the following morning, still offline.
	var stops:Array[String]=[]
	for step in range(16):
		var boundary:String=g.data.boundary.kind
		stops.append(boundary)
		g.open("clock")
		g.skip_to_event()
		if not await until_ready(func():return g.data.boundary.kind!=boundary):return
		if boundary=="deskOpening":break
	if not stops.has("deskClosing") or not stops.has("deskOpening") or g.data.agency.echoes.size()!=1:
		printerr("Missing desk bell or receipt ",stops)
		quit(1)
		return
	g.open("agency")
	if not g.ui.reading_echoes or not g.data.agency.echoes[0].detail.contains("已损失2便士"):
		printerr("Missing prior charge")
		quit(1)
		return
	if not click("联名申复"):return
	if not await until_ready(func():return g.data.agency.echoes[0].title.contains("已结")):return
	print("WATCH AGENCY HTTP PASS")
	g.quit_game()
