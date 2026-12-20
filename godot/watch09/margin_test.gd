extends SceneTree

# --headless --path godot --script res://watch09/margin_test.gd
# Only the surface is attached. No HTTP, audio, world clock or save slot.
class TestGame:
	extends "res://watch09/game.gd"
	var commands:Array[Dictionary]=[]
	func send(cmd:Dictionary)->void:
		commands.append(cmd)
		sent=cmd
		busy=true

var g:=TestGame.new()
var faults:Array[String]=[]

func _initialize()->void:
	call_deferred("run")

func check(ok:bool,why:String)->void:
	if not ok:faults.append(why)

func key(code:int)->void:
	var event:=InputEventKey.new()
	event.keycode=code
	event.pressed=true
	g._unhandled_input(event)

func button(words:String)->Button:
	for node in g.ui.body.get_children():
		if node is Button and node.visible and node.text.contains(words):return node
	return null

func click(words:String)->void:
	var b:=button(words)
	if not b or b.disabled:
		faults.append("Missing button "+words)
		return
	var p:=b.get_global_rect().get_center()
	var motion:=InputEventMouseMotion.new()
	motion.position=p
	root.push_input(motion,true)
	for down in [true,false]:
		var event:=InputEventMouseButton.new()
		event.button_index=MOUSE_BUTTON_LEFT
		event.pressed=down
		event.position=p
		root.push_input(event,true)

func receive(changes:Dictionary,command:Dictionary={"type":"pulse"},status:int=200)->void:
	g.sent=command
	var response:Dictionary={"nowMs":33240000} if changes.get("pulse",false) else g.data.duplicate(true)
	response.merge(changes,true)
	g._returned(HTTPRequest.RESULT_SUCCESS,status,[],JSON.stringify(response).to_utf8_buffer())

func inspect()->void:
	var boxes:Array[Rect2]=[]
	for node in g.ui.body.get_children():
		if node is not Label and node is not Button:continue
		var rect:Rect2=node.get_rect()
		check(Rect2(0,0,1440,900).encloses(rect),"Offscreen "+node.text)
		for box in boxes:check(not rect.grow(-2.).intersects(box),"Overlap "+node.text)
		boxes.append(rect)
		if node is Label:
			check(node.get_visible_line_count()==node.get_line_count(),"Clipped label "+node.text)
		else:
			var font:Font=node.get_theme_font("font")
			check(font.get_string_size(node.text,HORIZONTAL_ALIGNMENT_LEFT,-1,node.get_theme_font_size("font_size")).x<=rect.size.x-6.,"Clipped button "+node.text)

func trial(edition:int)->void:
	var m:={"edition":0,"heading":"同一刻，两处有人喊我","clock":"本卷选定后生效","body":"信".repeat(110),
		"actions":[],"hint":"字".repeat(65),"history":[],"stamp":"intro","closed":false,"warning":""}
	for n in [3,2,1]:m.actions.append({"id":"v%d"%n,"label":"版本 %d"%n})
	g.commands.clear()
	g.data={"nowMs":33240000,"turn":3,"title":"查访","tail":{"stage":4},"knock":"","route":null,
		"where":"desk","time":"09:21","marks":[],"cases":[],"inspected":[],"traces":[],"conflict":false,"margin":m.duplicate(true),
		"boundary":{"kind":"marginBell","atMs":63000000,"name":"交接","detail":"留在原地。"}}
	g.open("")
	click("页边")
	await process_frame
	check(g.page=="margin" and g.commands.is_empty(),"Opening committed an edition")
	inspect()
	key(KEY_G)
	key(KEY_G)
	click("版本 %d"%edition)
	check(g.commands==[{"type":"margin","op":"v%d"%edition,"stamp":"intro"}],"Edition command")
	var first:={"time":"10 月 29 日 09:21","title":"第一张","text":"收".repeat(95)}
	m.merge({"edition":edition,"heading":"寄单","clock":"17:30 交接","history":[first],"stamp":"new",
		"actions":[{"id":"divert","label":"改送  ·  一滴墨，2 分钟"}]},true)
	for n in 4:m.actions.append({"id":str(n),"label":"问".repeat(24)})
	receive({"margin":m},g.sent)
	await process_frame
	inspect()
	check(g.page=="margin" and g.ui.margin_page.selected==first,"No first receipt")
	var expired:=m.merged({"stamp":"too-late","actions":[]},true)
	receive({"pulse":true,"margin":expired})
	check(button("改送")==null and g.ui.margin_page.selected==first,"Stale button remained past cutoff")
	receive({"pulse":true,"margin":m})
	click("改送")
	check(g.sent=={"type":"margin","op":"divert","stamp":"new"},"Action lost stamp")
	var second:={"time":first.time,"title":"第二张","text":"改送成功"}
	m.merge({"actions":[],"history":[first,second],"stamp":"sent"},true)
	receive({"margin":m},g.sent)
	check(g.page=="margin" and g.ui.margin_page.selected==second and button("改送")==null,"Stale action or receipt")
	click("上一张")
	key(KEY_G)
	key(KEY_G)
	check(g.ui.margin_page.selected==first,"Lost reading position")
	var third:={"time":"10 月 29 日 17:30","title":"第三张","text":"已交接"}
	m.history.append(third)
	receive({"pulse":true,"margin":m})
	check(g.ui.margin_page.selected==first and button("新回执")!=null,"Pulse interrupted reading")
	click("下一张")
	check(g.ui.margin_page.selected==second,"Old receipt skipped on arrival")
	key(KEY_G)
	check(g.ui.margin_button.text.contains("新"),"No HUD notice")
	key(KEY_G)
	check(g.ui.margin_page.selected==third,"Unread receipt missed")
	key(KEY_C)
	check(g.page=="clock","Watch unavailable")
	key(KEY_ESCAPE)
	key(KEY_G)
	key(KEY_M)
	check(g.page=="map","Map unavailable")
	key(KEY_ESCAPE)
	check(g.commands.size()==2,"Reading sent game commands")
	m.heading="次日寄单"
	receive({"pulse":true,"margin":m})
	check(g.ui.margin_button.text.contains("新"),"New consignment missed without history")
	print("Checked margin v",edition)

func test_editor_and_credits()->void:
	g.field.people={"post":{"id":"post","name":"诺亚","job":"邮差","options":[]}}
	g.talking="post"
	g.data.merge({"chat":[],"visit":null,"suggestion":null},true)
	g.open("talk")
	var reply:=g.ui.reply
	reply.text="G 今天在哪儿？"
	reply.grab_focus()
	key(KEY_G)
	var updated:Dictionary=g.data.margin.duplicate(true)
	updated.stamp="latest"
	receive({"pulse":true,"margin":updated})
	check(g.page=="talk" and g.ui.reply==reply and reply.has_focus() and reply.text=="G 今天在哪儿？","Chat interrupted")
	g.data.merge({"turn":2,"ink":1,"description":"本卷","deadline":{"time":"20:30"},"clues":[]},true)
	g.data.margin.warning="20:30 按 G 查看。"
	g.open("book")
	var editor:LineEdit=g.ui.body.find_children("*","LineEdit",true,false)[0]
	editor.text="13"
	editor.grab_focus()
	key(KEY_G)
	var m:Dictionary=g.data.margin.duplicate(true)
	m.warning="交接有变，按 G 查看。"
	receive({"pulse":true,"margin":m})
	check(g.page=="book" and editor.has_focus() and editor.text=="13" and button("交接有变")!=null,"Ledger disrupted")
	click("交接有变")
	check(g.page=="margin","Warning failed to open page")
	m.stamp="expired"
	receive({"conflict":true,"margin":m},{"type":"margin","op":"divert","stamp":"old"},409)
	check(g.page=="margin" and g.ui.banner.visible and g.ui.banner.position.y>808,"Conflict hid page")
	g.data.route=["卷末","余音"]
	g.data.ending=null
	g.data.margin.closed=true
	g.open("credits")
	click("页边回执")
	key(KEY_C)
	key(KEY_M)
	check(g.frozen() and g.page=="margin" and button("怀表")==null and button("街图")==null,"Credits escaped")
	click("上一张")
	check(g.ui.margin_page.selected.text=="改送成功","Closed history lost")
	key(KEY_ESCAPE)
	check(g.page=="credits","Did not return to credits")

func trial_four()->void:
	g.test=false
	check(g.world_port()==47843,"Base port")
	for edition in [1,2,3,4]:
		g.select_study(PackedStringArray(["--margin-%d"%edition]))
		check(g.slot=="margin_v%d"%edition and g.world_port()==(47847 if edition==4 else 47844),"Pinned slot or port")
	g.test=true
	g.select_study(PackedStringArray(["--margin-4"]))
	check(g.slot=="test_margin_v4" and g.world_port()==47929,"Test server isolation")
	g.commands.clear()
	g.ui.margin_page=g.ui.MarginPage.new()
	var first:={"time":"10 月 29 日 09:21","title":"第一张","text":"收".repeat(95)}
	var m:={"edition":4,"heading":"报馆想收那笔重排钱","clock":"17:30 交接","body":"信".repeat(66),
		"voice":"诺拉 · 梨市","line":"话".repeat(55),"hint":"字".repeat(52),"actions":[],
		"history":[first],"stamp":"four","closed":false,"warning":""}
	for i in 6:m.actions.append({"id":"ask%d"%i,"label":"问".repeat(22)+str(i)})
	g.data.merge({"turn":3,"margin":m.duplicate(true),"route":null,"conflict":false,"agency":{},"ai":{}},true)
	g.open("")
	key(KEY_G)
	await process_frame
	inspect()
	check(g.page=="margin" and button("新回执")!=null and button("上一张")==null,"Receipts cover the request")
	click("新回执")
	await process_frame
	inspect()
	check(g.ui.margin_page.selected==first and button(m.actions[0].label)==null,"Reading can submit an action")
	var second:={"time":first.time,"title":"第二张","text":"退件"}
	m.history.append(second)
	receive({"pulse":true,"margin":m})
	check(g.ui.margin_page.selected==first and button("新回执")!=null,"Pulse displaced receipt")
	click("新回执")
	check(g.ui.margin_page.selected==second,"Did not show last receipt")
	click("收起回执")
	var expired:=m.merged({"stamp":"expired","actions":[]},true)
	receive({"pulse":true,"margin":expired})
	check(button(m.actions[5].label)==null,"Missed cutoff")
	m.stamp="changed"
	receive({"pulse":true,"margin":m})
	check(g.commands.is_empty(),"Reading submitted an action")
	click(m.actions[5].label)
	check(g.commands==[{"type":"margin","op":"ask5","stamp":"changed"}],"Action stamp")
	m.history.append({"time":first.time,"title":"第三张","text":"已办妥"})
	m.actions.pop_back()
	receive({"margin":m},g.sent)
	check(g.ui.banner.visible and g.ui.banner.text.contains("第三张") and button("新回执")!=null,"No acknowledgement")
	key(KEY_R)
	check(g.page=="agency","Agency shortcut")
	var labels:=g.ui.body.get_children().filter(func(n):return n is Label)
	check(labels.any(func(n):return n.text.contains("本地模式")),"Local requests not explained")
	key(KEY_G)
	check(g.page=="margin","Agency could not return to the request")
	click("怀表")
	check(g.page=="clock","Watch button")
	key(KEY_ESCAPE)
	key(KEY_G)
	click("街图")
	check(g.page=="map","Map button")
	key(KEY_ESCAPE)
	key(KEY_G)
	m.merge({"heading":"下班了","body":"尚".repeat(125),"actions":[],"closed":true},true)
	m.erase("line")
	m.erase("voice")
	receive({"pulse":true,"margin":m})
	await process_frame
	inspect()
	check(button("上一张")!=null and g.ui.margin_page.selected.title=="第三张","Closed receipts missing")
	g.data.route=["卷末","余音"]
	g.open("credits")
	click("页边回执")
	key(KEY_R)
	check(g.frozen() and g.page=="margin" and button("值房")==null,"Credits reopened agency")
	key(KEY_ESCAPE)
	check(g.page=="credits" and g.commands.size()==1,"Returned from closed ledger")
	print("Checked margin v4")

func guidance()->void:
	g.commands.clear()
	var m:Dictionary=g.data.margin
	m.closed=false
	m.actions=[{"id":"divert","label":"改送梨市  ·  一滴墨，2 分钟"},{"id":"strip","label":"请她封寄反字，隐去父名 · 4 分"}]
	g.data.merge({"turn":0,"order":"","route":null,"marks":[],"where":"desk","guide":{}},true)
	g.open("margin")
	await process_frame
	inspect()
	check(button("主案")!=null and button("主案").text.contains("验信"),"No path back to letter")
	check(button("暂停存读档")!=null,"Missing pause shortcut")
	var warning:Label=null
	for item in g.ui.body.get_children():
		if item is Label and item.text.contains("两道盐印"):warning=item
	check(warning!=null,"First salt risk hidden")
	if warning:
		button("改送梨市").mouse_entered.emit()
		check(warning.text.contains("共用墨"),"Ink tradeoff missing")
		button("改送梨市").mouse_exited.emit()
		check(warning.text.contains("两道盐印"),"Preview not restored")
		button("封寄反字").mouse_entered.emit()
		check(warning.text.contains("保工钱"),"Forwarding tradeoff missing")
	g.data.marks=["wax","tide","number"]
	g.data.tail.stage=2
	g.open("margin")
	click("主案")
	check(g.page=="clock","Copies did not open watch")
	g.data.turn=3
	g.data.guide={"job":"witness","place":"east","action":"请诺拉核实工钱"}
	g.open("margin")
	check(button("主案").text.contains("东街三号，请诺拉核实工钱"),"Asked for a stale witness")
	g.data.guide={"job":"name","place":"inn","action":"问格蕾丝那碗汤给谁"}
	g.open("margin")
	await process_frame
	inspect()
	check(button("主案").text.contains("北堤酒馆，问格蕾丝"),"Lost the tavern lead")
	g.data.guide={"job":"bell","place":"chapel","action":"问赫尔曼为何点名"}
	g.open("margin")
	click("主案")
	check(g.page=="map","Direction failed to open map")
	g.data.turn=7
	g.data.guide.place="desk"
	g.open("margin")
	check(button("主案").text.contains("按 E 问赫尔曼"),"Missed the keeper's last move")
	g.data.route=["卷末","尾声"]
	g.open("margin")
	check(button("主案")==null and button("暂停存读档")==null,"Case reopened after final")
	check(g.commands.is_empty(),"Reading guidance consumed a choice")

func desk_archive()->void:
	g.data.merge({"turn":2,"ink":2,"where":"desk","official":null,"route":null,
		"guide":{"job":"witness","id":"lin","place":"desk","action":"请林核实工钱"},
		"deadline":{"time":"明早 08:00"},"description":"核对鸦嘴井津贴","clues":["工钱按当年行规算"]},true)
	g.open("book")
	await process_frame
	inspect()
	click("查档")
	check(g.page=="archive" and g.frozen(),"Archive failed to pause the game")
	await process_frame
	inspect()
	click("手动核账")
	check(g.page=="book" and g.commands.is_empty(),"Manual option sent a request")
	click("查档")
	receive({"official":{"pence":39,"shares":13,"refs":["N-11","R-07","P-08","C-12"],
		"elapsed":700,"documents":9,"model":"subq-savant-1.4","input":null,"output":null}},{"type":"subq"})
	await process_frame
	inspect()
	click("亲手填写")
	check(g.page=="book" and button("查看核准回执")!=null,"Archive did not refresh the ledger")
	check(g.commands.is_empty(),"Viewing the receipt posted a command")

func run()->void:
	g.test=true
	g.active=true
	root.add_child(g.ui)
	g.ui.init(g)
	for edition in [1,2,3]:await trial(edition)
	test_editor_and_credits()
	await trial_four()
	await guidance()
	await desk_archive()
	g.ui.free()
	g.sounds.free()
	if not g.score.accent.get_parent():g.score.accent.free()
	g.score.free()
	g.month_req.free()
	g.language.free()
	g.access.request.free()
	g.access.free()
	g.req.free()
	g.field.free()
	g.free()
	await process_frame
	for item in faults:push_error(item)
	if faults.is_empty():print("WATCH MARGIN UI PASS")
	quit(0 if faults.is_empty() else 1)
