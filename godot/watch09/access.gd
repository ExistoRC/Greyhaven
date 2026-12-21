extends Node

# The field lives only on this page. Never copy its value into gameplay commands,
# saved state, translation tables, console output, or the world's retry queue.
var g
var prior:="menu"
var request:=HTTPRequest.new()
var editor:LineEdit
var custom:=false
var address:LineEdit
var model_name:LineEdit
var message:Label
var source:Label
var actions:Dictionary={}
var waiting:=""
var verified:=false
var present:=false
var confirm_clear:=false
var token:=OS.get_environment("GH_LOCAL_SESSION")
var info:Dictionary={}

func headers()->PackedStringArray:
	var h:=PackedStringArray(["Content-Type: application/json"])
	if token.length()==64:h.append("X-Greyhaven-Client: "+("client:"+token).sha256_text())
	return h

func _ready()->void:
	g=get_parent()
	OS.unset_environment("GH_LOCAL_SESSION")
	request.timeout=32
	request.max_redirects=0
	add_child(request)
	request.request_completed.connect(receive)

func lang(cn:String,en:String)->String:
	return en if g.language.english else cn

func enter()->void:
	custom=false
	prior=g.page
	verified=false
	confirm_clear=false
	info={}
	present=false
	g.open("access")
	if token.length()!=64:
		report("untrusted")
		return
	call_local("status")

func leave()->void:
	if is_instance_valid(editor):editor.clear()
	if is_instance_valid(address):address.clear()
	if is_instance_valid(model_name):model_name.clear()
	request.cancel_request()
	waiting=""
	verified=false
	actions.clear()

func switch_tab()->void:
	if waiting!="":return
	leave()
	info={}
	present=false
	confirm_clear=false
	custom=not custom
	g.ui.show_page("access")
	if token.length()==64:call_local("status")
	else:report("untrusted")

func show_compatible(ui)->void:
	ui.panel(lang("OpenAI 兼容服务","OpenAI compatible"),"GREYHAVEN     /     CHAT COMPLETIONS",235,970)
	actions.tab=ui.btn(lang("SubQ 设置","SubQ settings"),871,165,291,switch_tab,false,44,18)
	source=ui.label("",278,245,884,42,18,ui.SEA)
	ui.label(lang("服务地址","Base URL"),278,293,144,48,18,ui.GREY)
	address=ui.input(434,293,728,"https://…/v1")
	address.max_length=512
	ui.label(lang("模型名","Model"),278,352,144,48,18,ui.GREY)
	model_name=ui.input(434,352,728,lang("服务商提供的完整模型名","Exact model ID"))
	model_name.max_length=120
	ui.label(lang("独立密钥","API key"),278,411,144,48,18,ui.GREY)
	editor=ui.input(434,411,728,lang("仅在本次运行使用。本机服务可留空","Session only. Optional on localhost."))
	editor.max_length=512
	editor.secret=true
	editor.virtual_keyboard_type=LineEdit.KEYBOARD_TYPE_PASSWORD
	editor.context_menu_enabled=false
	for box in [address,model_name,editor]:box.text_changed.connect(edited)
	actions.test=ui.btn(lang("测试连接","Test connection"),278,476,251,call_local.bind("test"),false,48,18)
	actions.use=ui.btn(lang("测试并使用","Test and use"),539,476,274,call_local.bind("use"),true,48,18)
	actions.clear=ui.btn(lang("停用并切回 SubQ","Clear and return to SubQ"),823,476,339,call_local.bind("default"),false,48,18)
	message=ui.label("",278,530,884,67,18,ui.GOLD)
	ui.label(lang("每次测试发送一条固定的 JSON 问候，可能计费。请核对服务地址，仅信任的服务可接收密钥。联网授权后，仅人物交谈、请托与交班使用此服务。完整查档与续篇仍单独使用 SubQ。","Each test sends a fixed JSON greeting and may incur a charge. Check the host before sending a key. After consent, only conversations, requests and handovers use this service. Archives and later chapters still use SubQ separately."),278,602,884,94,17,ui.PAPER)
	actions.review=ui.btn(lang("查看联网授权","Review online play"),278,709,501,g.open.bind("ai"),true,50,18)
	actions.back=ui.btn(lang("返回","Back"),790,709,372,g.back,false,50,18)
	report("status")

func show_panel(ui)->void:
	if custom:
		show_compatible(ui)
		return
	ui.panel(lang("SubQ 密钥","SubQ API key"),"GREYHAVEN     /     SUBQ SAVANT     ·     api.subq.ai",235,970)
	actions.tab=ui.btn(lang("OpenAI 兼容服务","OpenAI compatible"),816,165,346,switch_tab,false,44,18)
	source=ui.label("",278,252,884,41,21,ui.SEA)
	editor=ui.input(278,308,884,lang("在此粘贴密钥，输入内容将隐藏","Paste a key here. The characters stay hidden."))
	editor.max_length=512
	editor.secret=true
	editor.virtual_keyboard_type=LineEdit.KEYBOARD_TYPE_PASSWORD
	editor.context_menu_enabled=false
	editor.text_changed.connect(edited)
	editor.text_submitted.connect(submitted)
	actions.test=ui.btn(lang("测试连接","Test connection"),278,379,244,call_local.bind("test"),false,52,19)
	actions.use=ui.btn(lang("仅本次使用","Use for this session"),534,379,297,call_local.bind("use"),true,52,19)
	actions.save=ui.btn(lang("用 Windows 加密保存","Save with Windows encryption"),843,379,319,call_local.bind("save"),false,52,18)
	message=ui.label("",278,445,884,67,19,ui.GOLD)
	ui.rect(278,529,884,1,Color("4f655d"))
	ui.label(lang("测试和应用密钥时只向 SubQ 查询模型列表，不发送案卷。保存仅限当前 Windows 账户和这份游戏。临时密钥在本地服务退出后失效。","Testing or applying a key only checks the SubQ model list. Saved keys are tied to this Windows account and installation. Session keys expire when the local service exits."),278,544,884,82,18,ui.PAPER)
	ui.label(lang("配置后仍需单独同意联网。实时推演可能计费。可随时返回离线游玩。","Live play requires separate consent and can incur charges. You can play offline."),278,632,884,53,18,ui.GREY)
	actions.clear=ui.btn(lang("清除密钥","Clear key"),278,708,230,clear_key,false,54,18)
	actions.review=ui.btn(lang("查看联网授权","Review online play"),520,708,324,g.open.bind("ai"),true,54,19)
	actions.back=ui.btn(lang("返回","Back"),856,708,306,g.back,false,54,19)
	report("status")

func edited(_text:String)->void:
	confirm_clear=false
	if waiting=="":report("status")

func submitted(_text:String)->void:
	if not actions.test.disabled:call_local("test")

func clear_key()->void:
	if confirm_clear:
		confirm_clear=false
		call_local("clear")
	else:
		confirm_clear=true
		report("confirm")

func refresh_actions()->void:
	var locked:=not verified or waiting!=""
	var empty:=editor.text.strip_edges().is_empty()
	editor.editable=not locked
	actions.tab.disabled=waiting!=""
	if custom:
		address.editable=not locked
		model_name.editable=not locked
		var missing:=address.text.strip_edges().is_empty() or model_name.text.strip_edges().is_empty()
		actions.use.disabled=locked or missing
		actions.test.disabled=locked or missing
		actions.clear.disabled=locked or not (info.get("profile") is Dictionary)
		actions.review.disabled=waiting!="" or not (info.get("profile") is Dictionary)
		actions.back.disabled=waiting!=""
		return
	actions.use.disabled=locked or empty
	actions.save.disabled=locked or empty
	actions.test.disabled=locked or (empty and not present)
	actions.clear.disabled=locked or not (present or info.get("saved",false))
	actions.clear.text=lang("确认清除","Confirm removal") if confirm_clear else lang("清除密钥","Clear key")
	actions.review.disabled=waiting!="" or not present
	actions.back.disabled=waiting!=""

func report(code:String)->void:
	if not is_instance_valid(message):return
	if custom:
		var active=info.get("profile")
		source.text=(str(active.host)+"   /   "+str(active.model)) if active is Dictionary else lang("兼容服务未启用。不会自动填入 SubQ 密钥。","No custom service. SubQ keys are never copied here.")
		var replies:={
			"status":lang("仅 HTTPS 或本机 HTTP。请填入包含版本号的地址，如 /v1。","Use HTTPS or local HTTP. Include the version path, such as /v1."),
			"checking":lang("正在核对本地服务……","Checking the local service…"),
			"pending":lang("等待兼容服务返回 JSON……","Waiting for JSON…"),
			"tested":lang("收到有效 JSON。测试没有切换服务。","Received valid JSON. Provider unchanged."),
			"using":lang("当前服务仅本次使用。请再查看联网授权。","Session provider set. Review online play to enable it."),
			"default":lang("已清除临时配置。可回 SubQ 页配置密钥或继续离线。","Custom settings cleared. Open SubQ settings or stay offline."),
			"invalid":lang("检查地址、模型名和独立密钥。请去掉查询参数。","Check the URL, model ID and key. Remove query parameters."),
			"failed":lang("没有收到约定的 JSON。请核对服务、模型和密钥，原设置保留。","No valid JSON reply. Check service, model and key. Settings unchanged."),
			"busy":lang("另一项检查正在进行。","Another check is running.")
		}
		message.text=replies.get(code,lang("请用 Play.cmd 启动本地服务。","Start the local service with Play.cmd."))
		refresh_actions()
		return
	var lines:={
		"none":lang("尚未配置密钥","No key configured"),
		"session":lang("正在使用本次临时密钥","Session key in use"),
		"saved":lang("已读取 Windows 加密保存的密钥","Loaded from Windows encrypted storage"),
		"env":lang("正在使用环境变量 SUBQ_API_KEY","Using the SUBQ_API_KEY environment variable")
	}
	source.text=lines.get(info.get("source","none"),lines.none)
	if info.get("damaged",false):source.text=lang("无法解密保存的密钥，请重新输入或清除。","Saved key unreadable. Replace or clear it.")
	if info.get("profile") is Dictionary:source.text=lang("当前交谈使用兼容服务。应用 SubQ 密钥将切回 Savant。","Custom chat active. Applying a SubQ key switches back to Savant.")
	var messages:={
		"status":lang("粘贴密钥后选择使用方式，或先测试连接。","Paste a key and choose how to use it, or test the connection first."),
		"checking":lang("正在核对本地服务……","Checking the local service…"),
		"pending":lang("正在向 SubQ 查询模型列表……","Checking the SubQ model list…"),
		"tested":lang("连接成功，已找到 Savant。测试不会切换或保存密钥。","Savant found. Testing alone does not switch or save keys."),
		"using":lang("本次密钥可用。之前保存的密钥未更改。","Session key ready. Any previously saved key remains unchanged."),
		"saved":lang("密钥已加密保存。选择「查看联网授权」了解下一步。","Key encrypted and saved. Choose Review online play to continue."),
		"confirm":lang("再次点击将删除已保存的密钥，停用本次联网。不会删除系统环境变量。","Confirm to erase the saved key and disable online play. System variables remain unchanged."),
		"cleared":lang("已清除并停用。若设置了环境变量，下次启动会重新读取。","Cleared and disabled. Any environment key will load again at the next start."),
		"invalid":lang("请输入完整密钥，请勿包含空格或换行。","Enter a complete key without spaces or line breaks."),
		"storage":lang("Windows 未能完成操作。请检查账户权限，或选「仅本次使用」。","Windows storage failed. Check permissions or use the session option."),
		"failed":lang("未能确认 Savant 权限。请检查密钥、网络和账户权限。原设置不变。","Savant unavailable. Check the key, network and account access. Settings unchanged."),
		"busy":lang("另一项操作正在进行，请稍后再试。","Another check is running. Try again shortly."),
		"untrusted":lang("无法确认本地服务。请关闭所有灰港窗口，稍等后用 Play.cmd 重启。","Local service unavailable. Close all copies of Greyhaven, wait a moment and restart with Play.cmd.")
	}
	if code=="status" and present:message.text=lang("留空可测试当前密钥。更换密钥后需重新授权联网。","Leave the field blank to test the current key. Changing keys resets online consent.")
	else:message.text=messages.get(code,messages.untrusted)
	refresh_actions()

func call_local(op:String)->void:
	if waiting!="" or (op!="status" and not verified):return
	confirm_clear=false
	var body:={"slot":g.slot,"window":g.window_id,"op":op}
	if op in ["use","save","test"] and editor.text.strip_edges():body.value=editor.text.strip_edges()
	if custom and op in ["test","use"]:
		body.base=address.text.strip_edges()
		body.model=model_name.text.strip_edges()
	waiting=op
	report("checking" if op in ["status","clear"] else "pending")
	var url:="http://127.0.0.1:%d/access"%g.world_port()
	if custom:url="http://127.0.0.1:%d/compatible"%g.world_port()
	if request.request(url,headers(),HTTPClient.METHOD_POST,JSON.stringify(body))!=OK:
		waiting=""
		verified=false
		report("untrusted")

func receive(result:int,status:int,_headers:PackedStringArray,body:PackedByteArray)->void:
	if not waiting or g.page!="access":return
	waiting=""
	var parsed=JSON.parse_string(body.get_string_from_utf8()) if result==HTTPRequest.RESULT_SUCCESS and status==200 else null
	verified=parsed is Dictionary and parsed.get("proof","")==("server:"+token).sha256_text()
	if not verified or parsed.get("code")=="closed":
		verified=false
		report("untrusted")
		return
	info=parsed
	present=info.get("available",false)
	var code:String=info.get("code","failed")
	if code in ["saved","using","cleared","default"]:
		present=bool(info.get("subq",present))
		editor.clear()
		g.data.ai={"available":present,"enabled":false,"notice":"","pending":"","background":false}
		if info.get("profile") is Dictionary:
			g.data.ai.available=true
			g.data.ai.profile=info.profile
		g.shift_grant=""
		if g.data.get("council") is Dictionary:g.data.council.available=present
		if g.month:g.month.available=present
	report(code)

