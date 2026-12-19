extends Node

# The field lives only on this page. Never copy its value into gameplay commands,
# saved state, translation tables, console output, or the world's retry queue.
var g
var prior:="menu"
var request:=HTTPRequest.new()
var editor:LineEdit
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
	request.cancel_request()
	waiting=""
	verified=false
	actions.clear()

func show_panel(ui)->void:
	ui.panel(lang("SubQ 密钥","SubQ API key"),"GREYHAVEN     /     SUBQ SAVANT     ·     api.subq.ai",235,970)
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
	actions.use.disabled=locked or empty
	actions.save.disabled=locked or empty
	actions.test.disabled=locked or (empty and not present)
	actions.clear.disabled=locked or not (present or info.get("saved",false))
	actions.clear.text=lang("确认清除","Confirm removal") if confirm_clear else lang("清除密钥","Clear key")
	actions.review.disabled=waiting!="" or not present
	actions.back.disabled=waiting!=""

func report(code:String)->void:
	if not is_instance_valid(message):return
	var lines:={
		"none":lang("尚未配置密钥","No key configured"),
		"session":lang("正在使用本次临时密钥","Session key in use"),
		"saved":lang("已读取 Windows 加密保存的密钥","Loaded from Windows encrypted storage"),
		"env":lang("正在使用环境变量 SUBQ_API_KEY","Using the SUBQ_API_KEY environment variable")
	}
	source.text=lines.get(info.get("source","none"),lines.none)
	if info.get("damaged",false):source.text=lang("无法解密保存的密钥，请重新输入或清除。","Saved key unreadable. Replace or clear it.")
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
	waiting=op
	report("checking" if op in ["status","clear"] else "pending")
	var url:="http://127.0.0.1:%d/access"%g.world_port()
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
	if code in ["saved","using","cleared"]:
		editor.clear()
		g.data.ai={"available":present,"enabled":false,"notice":"","pending":"","background":false}
		g.shift_grant=""
		if g.data.get("council") is Dictionary:g.data.council.available=present
		if g.month:g.month.available=present
	report(code)

