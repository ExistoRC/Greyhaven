extends SceneTree

# Run with --headless --path godot --script res://watch09/agency_test.gd.
# Only the surface enters the tree. The game never starts HTTP, audio or saves.
class TestGame:
	extends "res://watch09/game.gd"
	var commands: Array[Dictionary] = []
	func send(cmd: Dictionary) -> void:
		commands.append(cmd)
		sent = cmd
		busy = true
		if cmd.get("free", false):ui.reply_status()

var g := TestGame.new()
var failures: Array[String] = []

func _initialize() -> void:
	call_deferred("run")

func check(ok: bool, why: String) -> void:
	if not ok:failures.append(why)

func button(words: String) -> Button:
	for node in g.ui.body.get_children():
		if node is Button and node.text.contains(words):return node
	return null

func shows(words: String) -> bool:
	for node in g.ui.body.find_children("*","Label",true,false):
		if node.text.contains(words):return true
	return false

func press(words: String) -> void:
	var control := button(words)
	check(control != null and not control.disabled, "missing button "+words)
	if control:control.pressed.emit()

func receive(changes:Dictionary, command:Dictionary={"type":"pulse"}, status:int=200) -> void:
	g.sent = command
	var response: Dictionary = {"nowMs":33240000} if changes.get("pulse",false) else g.data.duplicate(true)
	response.merge(changes,true)
	g._returned(HTTPRequest.RESULT_SUCCESS,status,[],JSON.stringify(response).to_utf8_buffer())

func test_echoes(letters:Array)->void:
	var key:=InputEventKey.new()
	key.keycode=KEY_R
	key.pressed=true
	g.data.merge({"turn":3,"title":"查访","marks":[],"inspected":[],"cases":[]},true)
	check(button("回音")==null,"empty echoes took space")
	g._unhandled_input(key)
	check(g.page=="" and g.ui.mail_button.text=="R   来函 · 1","legacy mail count")
	var old:={"id":"echo-1","title":"积压 · 档案馆昨日旧卷借阅单交接簿","actorId":"clerk","where":"post","actions":[],
		"detail":"上次交班，林送来的旧卷借阅单只留了无名存根，档案馆的接件簿上一直没能补齐卷号。林得自费补抄卷目，补抄费2便士。已损失2便士。主管握着处置权，找抄写员。18 时前可联名，签字人担责。"}
	var recent:={"id":"echo-2","title":"待办 · 锅炉报修单","actorId":"post","where":"","actions":[],
		"detail":"误工每日5便士。先办今日交班。"}
	var before:=g.commands.size()
	receive({"agency":{"items":letters,"echoes":[old]}})
	g.ui.tick()
	check(g.page=="" and g.ui.mail_button.text.contains("来函 · 1") and g.ui.mail_button.text.contains("新回音"),"HUD notification")
	g._unhandled_input(key)
	check(shows("交班 · 名簿") and button("查看回音 · 新")!=null,"unread echo replaced pending letter")
	press("上一封")
	press("查看回音")
	check(shows(old.detail) and button("联名申复")==null,"off-site action exposed")
	receive({"agency":{"items":letters,"echoes":[recent,old]}})
	check(shows(old.title) and g.ui.pending_mail()==1,"arrival replaced echo or inflated count")
	press("上一条")
	check(shows(recent.title) and not shows("已归档") and button("赶往")==null,"unavailable echo offered travel or claimed closure")
	press("下一条")
	press("来函")
	check(shows("托付 · 核号"),"switch lost the selected archived letter")
	press("查看回音")
	press("赶往邮局")
	press("返回来函")
	check(shows(old.title) and g.commands.size()==before,"reading or travel cancellation changed state")
	press("赶往邮局")
	press("即刻启程")
	check(g.sent=={"type":"travel","where":"post"},"travel command")
	old.actions=[{"id":"sponsor","label":"联名申复"}]
	receive({"where":"post","agency":{"items":letters,"echoes":[recent,old]}},g.sent)
	var sponsor:=button("联名申复")
	var toggle:=button("来函")
	check(shows(old.title) and sponsor!=null and sponsor.text.count("1 分钟")==1,"arrival lost echo or cost")
	for node in g.ui.body.get_children():
		if node is Label and node.text in [old.title,old.detail]:
			check(node.get_visible_line_count()==node.get_line_count(),"echo text clipped")
			check(toggle and not node.get_rect().intersects(toggle.get_rect()),"echo overlaps switch")
			check(sponsor and node.get_rect().end.y<sponsor.position.y,"echo overlaps action")
	press("联名申复")
	check(g.sent=={"type":"agency","id":"echo-1","action":"sponsor"},"sponsor command")
	old.merge({"title":"已结 · 旧卷借阅单","detail":"联名申复，垫支到此为止。已损失2便士。","where":"","actions":[]},true)
	receive({"agency":{"items":[],"echoes":[recent,old]}},g.sent)
	check(shows(old.detail) and button("联名申复")==null and button("赶往")==null,"settlement lost the echo or still offered action")
	g._unhandled_input(key)
	check(not g.ui.mail_button.visible,"read history remained on the HUD")
	recent.detail="已损失5便士。18 时前可联名。"
	recent.where="desk"
	receive({"agency":{"items":[],"echoes":[recent,old]}})
	g.ui.tick()
	check(g.ui.mail_button.visible and g.ui.mail_button.text.contains("新回音"),"same-id update missed")
	g._unhandled_input(key)
	check(shows(recent.detail),"R without pending letters did not open updated echo")
	g._unhandled_input(key)
	check(g.ui.mail_button.text.contains("回音可办"),"read opportunity disappeared")

func run() -> void:
	g.test = true
	root.add_child(g.ui)
	g.ui.init(g)
	var ai := {"enabled":false,"available":false,"pending":"","background":false,"notice":""}
	g.data = {"revision":0,"nowMs":33240000,"turn":0,"tail":{"stage":1},"knock":"","route":null,"conflict":false,
		"where":"desk","time":"09:14","deadline":null,"chat":[],"visit":null,"suggestion":null,"agency":{"items":[]},"ai":ai}
	g.field.people = {
		"post":{"id":"post","name":"诺亚","job":"邮差","options":["信送到了吗？"]},
		"clerk":{"id":"clerk","name":"抄写员","job":"值房","options":[]}
	}
	g.open("menu")
	press("本地模式")
	check(g.page=="ai" and button("同意以上")==null,"unavailable service")
	press("继续使用本地")
	check(g.page=="menu" and g.commands.is_empty(),"local mode sent a command")
	ai.available = true
	press("本地模式")
	press("同意以上")
	check(g.commands==[{"type":"ai","enabled":true}],"explicit opt-in")
	ai = ai.merged({"enabled":true},true)
	receive({"ai":ai},g.sent)
	check(g.page=="menu" and button("SubQ 已开启")!=null,"opt-in returned to title")
	g.active = true
	g.talking = "post"
	g.open("talk")
	g.ui.reply.text = "红线从哪里来？"
	press("开口相问")
	check(g.sent.id=="post" and g.sent.free and g.ui.reply_line.text.contains("斟酌"),"free question sent")
	ai.pending = "post"
	receive({"ai":ai},g.sent)
	check(g.ui.reply.text=="" and g.ui.reply_line.text.contains("打断"),"async waiting")
	var editor := g.ui.reply
	editor.text = "还见过谁？"
	editor.grab_focus()
	editor.caret_column = 2
	ai.background = true
	receive({"pulse":true,"ai":ai})
	var remote := {"id":"r","title":"交班 · 名簿","detail":"请当面签字","actorId":"clerk","where":"post","actions":[]}
	receive({"agency":{"items":[remote]}})
	check(g.ui.reply==editor and editor.has_focus() and editor.caret_column==2,"editor focus and caret after mail")
	ai.pending = ""
	var chat := [{"id":"post","a":"在东街见过一回。"}]
	receive({"ai":ai,"chat":chat})
	check(g.page=="talk" and g.ui.reply==editor and editor.text=="还见过谁？","reply replaced draft")
	var offer := {"actorId":"post","token":"test-token","label":"查明去向   /   3 分钟"}
	receive({"suggestion":offer})
	check(not editor.visible and button("就此托付").text.count("3 分钟")==1,"proposal consent and cost")
	press("算了")
	check(g.sent.type=="cancel" and g.sent.id=="post" and g.sent.token=="test-token","cancel proposal")
	receive({"suggestion":null},g.sent)
	check(editor.visible and editor.text=="还见过谁？","proposal discarded draft")
	var register := offer.merged({"label":"同去翻查退件簿   /   5 分钟"},true)
	var visit := {"local":true,"actorId":"post","status":"heard","outcome":"absent","linesSince":1,"id":"visit"}
	receive({"suggestion":register,"visit":visit})
	press("就此托付")
	check(g.sent.type=="confirm" and g.sent.id=="post" and g.sent.token=="test-token","confirm proposal")
	visit.merge({"status":"checked","linesSince":0},true)
	receive({"suggestion":null,"visit":visit},g.sent)
	check(shows("退件簿上") and not shows("在东街见过一回"),"confirmed register hidden behind old chat")
	visit.linesSince = 1
	receive({"visit":visit,"chat":[{"id":"post","a":"是这样。"}]})
	check(shows("是这样。") and not shows("退件簿上"),"register obscured subsequent answer")
	g.talking = "clerk"
	g.open("talk")
	receive({"suggestion":offer})
	check(button("就此托付")==null and g.ui.reply.text=="","another person's proposal or draft shown")
	g.open("pause")
	receive({"suggestion":null,"chat":[]})
	check(g.page=="pause","late answer forced a page change")
	g.data.boundary = {"kind":"seal","atMs":34860000.0,"name":"封袋","detail":"邮袋即将封存。"}
	g.open("clock")
	var face := g.ui.watch_face
	face._select(3)
	receive({"revision":1})
	check(g.page=="clock" and g.ui.watch_face==face and face.selected==3,"late delivery reset the watch setting")
	g.open("pause")
	press("SubQ 已开启")
	press("停用 SubQ")
	check(g.sent=={"type":"ai","enabled":false},"disable command")
	ai.enabled = false
	receive({"ai":ai},g.sent)
	check(g.page=="pause" and button("本地模式")!=null,"disable returned to pause")
	g.open("agency")
	check(g.ui.pending_mail()==1,"off-site letter missing")
	press("赶往邮局")
	check(g.page=="travel" and g.travel=="post","travel needs confirmation")
	press("返回来函")
	check(g.page=="agency" and g.ui.mail_id=="r","back to the same letter")
	var local := {"id":"l","title":"托付 · 核号","detail":"请当面核号","actorId":"post","where":"desk",
		"actions":[{"id":"check","label":"核号"},{"id":"decline","label":"婉拒"}]}
	receive({"agency":{"items":[local,remote]}})
	check(g.ui.mail_id=="r" and g.ui.pending_mail()==2,"incoming mail replaced the selected letter")
	press("上一封")
	check(button("核号").text.contains("1 分钟") and button("婉拒").text.contains("1 分钟"),"in-person time costs")
	press("核号")
	check(g.sent=={"type":"agency","id":"l","action":"check"},"mail action")
	local.where = ""
	local.actions = []
	receive({"agency":{"items":[local,remote]}},g.sent)
	check(g.ui.pending_mail()==1 and button("婉拒")==null,"settled letter still actionable")
	test_echoes([local,remote])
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
	for issue in failures:push_error(issue)
	if failures.is_empty():print("WATCH AGENCY UI PASS")
	quit(0 if failures.is_empty() else 1)
