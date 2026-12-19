extends RefCounted

# The native client talks only to the local world service. It never assembles
# the model input or reads a credential. A grant lives until one /world POST.
var _grant:=""
var _probe:HTTPRequest
var _state:=""
var _error:=""
var _serial:=0

func take_grant()->String:
	var value:=_grant
	_grant=""
	return value

func eligible(g)->bool:
	return g.page=="archive" and not g.closing and g.data.get("turn") == 2 and g.data.get("where")=="desk" and g.data.get("margin",{}).get("edition")==4 and not g.data.get("official") and not g.data.get("route")

func clear()->void:
	_serial+=1
	if is_instance_valid(_probe):
		_probe.cancel_request()
		_probe.queue_free()
	_probe=null
	_state=""
	_grant=""
	_error=""

func back(g)->void:
	if _state=="sent" and g.busy:
		g.ui.notice("此单已送出，正在等回执。镇上的钟已暂停。",4.)
		return
	clear()
	g.open("book" if g.data.get("turn")==2 else "")

func failed(g,message:String)->void:
	clear()
	_error=message
	if g.page=="archive" and not g.closing:g.ui.show_page("archive")

func complete(g,status:int)->void:
	if status!=200 or g.data.get("conflict") or not g.data.get("official"):
		failed(g,g.data.get("error","案卷有变，本次没有采纳新凭据。请返回手动核账。"))
		return
	clear()
	if g.page=="archive":
		g.cue("stamp")
		g.ui.show_page("archive")

func request(g)->void:
	if _state or not eligible(g):return
	if g.test:
		failed(g,"演练存档不发出联机请求。可返回手动核账。")
		return
	clear()
	_state="probe"
	g.ui.show_page("archive")
	_probe=HTTPRequest.new()
	_probe.timeout=24.
	_probe.max_redirects=0
	g.add_child(_probe)
	_probe.request_completed.connect(_received.bind(g,_serial),CONNECT_ONE_SHOT)
	var body:={"slot":g.slot,"mode":"subq","policy":"greyhaven-preview-1","accepted":true}
	var url:="http://127.0.0.1:%s/entry"%g.world_port()
	if _probe.request(url,["Content-Type: application/json"],HTTPClient.METHOD_POST,JSON.stringify(body))!=OK:
		failed(g,"本地值房暂时无法接单。可返回手动核账。")

func _received(result:int,status:int,_headers:PackedStringArray,body:PackedByteArray,g,serial:int)->void:
	if serial!=_serial or _state!="probe":return
	if is_instance_valid(_probe):_probe.queue_free()
	_probe=null
	var reply=JSON.parse_string(body.get_string_from_utf8()) if result==HTTPRequest.RESULT_SUCCESS and status==200 else null
	if reply is Dictionary and reply.get("status")=="missing":
		failed(g,"本机未配置 SubQ。可手动核账，仍能完成本卷。")
		return
	if not reply is Dictionary or reply.get("status")!="ready" or not reply.get("grant") is String or not reply.grant:
		failed(g,"未能确认 Savant 可用。本次没有发送档案，可返回手动核账。")
		return
	# Do not enqueue paid work behind another command. If the player leaves
	# during the local heartbeat, forget the grant without ever dispatching.
	var until:=Time.get_ticks_msec()+3500
	while g.busy and eligible(g) and serial==_serial and Time.get_ticks_msec()<until:
		await g.ui.get_tree().create_timer(.05).timeout
	if serial!=_serial:return
	if g.busy or not eligible(g):
		failed(g,"本次没有发出核档请求。请确认仍在档案馆核账。")
		return
	_grant=reply.grant
	_state="sent"
	g.ui.show_page("archive")
	g.send({"type":"subq"})

func usage(value)->String:
	return str(int(value)) if value!=null else "未报告"

func page(g,ui)->void:
	ui.panel("鸦嘴井的夜班津贴","档案馆    /    跨卷核账    ·    SubQ Savant",204,1032)
	var receipt=g.data.get("official")
	if receipt:
		ui.label("核准 %d 便士    /    %d 份夜班津贴"%[receipt.pence,receipt.shares],250,247,930,65,27,ui.GOLD)
		ui.label("地名归并  %s        计价行规  %s        支出原件  %s        次晨复核  %s"%receipt.refs,250,330,930,56,19,ui.SEA)
		ui.label("维尔记下了四份原件。饭票、纪念册和领款簿记的人未必相同。把核准份数亲手填回账页，再去请人作证。",250,409,934,104,22)
		ui.label("%s    ·    %d 份档案    ·    %.1f 秒"%[receipt.model,receipt.documents,receipt.elapsed/1000.],250,544,934,43,18,ui.GREY)
		ui.label("输入 %s tokens    /    输出 %s tokens"%[usage(receipt.get("input")),usage(receipt.get("output"))],250,593,934,43,18,ui.GREY)
		ui.btn("返回账页，亲手填写",250,673,934,back.bind(g),true,61,21)
		return
	ui.label("三先令三便士，究竟该按哪一年的行规算？",250,251,934,67,25,ui.GOLD)
	ui.label("可请 Savant 比对地契、旧地名、行规与收支记录。原件编号与金额都通过复核，才在本卷留下凭据。你也可以直接用案头的账本核算。",250,328,934,110,21)
	ui.label("先向 SubQ 查询模型，再发送一道核账题和九份游戏虚构档案。此单不含存档、人物私信或聊天。对方可能留存请求并计费，失败也可能产生费用。",250,451,934,112,18,ui.GREY)
	if _state=="sent":
		ui.label("正在核对原卷，镇上的钟已暂停。等待上限约 95 秒。",250,595,934,90,20,ui.SEA)
		return
	if _state=="probe":
		ui.label("正在查询模型。尚未送出档案。",250,588,934,58,19,ui.SEA)
		ui.btn("取消本次核对，返回账页",250,673,934,back.bind(g),true,61,20)
		return
	ui.label(_error if _error else "只核对这一次。无需开启人物联机，不会自动重试。",250,578,934,79,18,ui.SEA)
	ui.btn("返回手动核账",250,673,359,back.bind(g),true,61,20)
	ui.btn("同意发送一次给 Savant    ·    可能计费",625,673,559,request.bind(g),false,61,19).disabled=not eligible(g)
