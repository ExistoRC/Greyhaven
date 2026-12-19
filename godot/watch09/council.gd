extends RefCounted

# Browsing a recorded proposal never touches the world. Only _send can
# submit a choice, and the live button exists solely on the consent page.
const MODES=["solo","room","atlas","town","index","separate","combined"]
const NAMES={
	"solo":"各自读个人卷","room":"合读三人卷","atlas":"各自读全镇卷",
	"town":"合读全镇卷","index":"合读索引选页","separate":"裁判与三人分卷",
	"combined":"拼接回放","live":"实时合读全镇卷"
}
const ROLES=["请托","交班","页边"]
const SITE={"post":"邮局门前"}
const HISTORY={
	"A":"早送，玛莎签收。锅炉报修单已核炉号。",
	"B":"晚送，无人应门。锅炉报修单遮名留根。",
	"C":"早送，托人找替班后玛莎拒收。炉单只封存了封套。"
}
var selected:="town"
var _case:=""
var _pending:=""
var _confirming:=false
var _estimate:=false
var _sources:=false

func _cite(g)->void:
	if g.page!="council" or g.busy:return
	_sources=not _sources
	g.ui.show_page("council")

func _preview(g)->void:
	if g.page!="council" or g.busy:return
	_estimate=not _estimate
	g.ui.show_page("council")

func _choose(g,id:String)->void:
	if g.page!="council":return
	selected=id
	g.ui.show_page("council")

func _ask(g)->void:
	if g.page!="council" or g.busy:return
	# A redraw or leaving and re-entering U always returns to the overview.
	_confirming=true
	g.ui.show_page("council")
	_confirming=false

func _send(g,mode:String)->void:
	if g.page!="council" or g.busy:return
	var c:Dictionary=g.data.get("council",{})
	if mode=="help":
		if not c.get("active","") or not c.get("runner","") or c.get("done",false) or not c.get("canHelp",false):return
	elif c.get("active","") or not c.get("open",false):return
	elif mode=="live":
		if not c.get("available",false):return
	elif mode not in MODES or not c.get("plans",[]).any(func(p):return p.id==mode):return
	_pending=mode
	g.send({"type":"council","mode":mode})
	if g.busy and g.page=="council":g.ui.show_page("council")

func _consent(g,ui)->void:
	ui.label("请 Savant 重新推演这一次会商？",242,267,956,60,26,ui.GOLD)
	ui.label("本机会把固定的三日虚构案情、200 名居民的资料和三张工作卡发送给 SubQ。不会发送玩家对话或个人存档。",242,351,952,98,22)
	ui.label("服务方可能留存请求并计费，失败也可能产生费用。完整推演可能需要几分钟。核验通过后，本班将采用这次实时提议。",242,466,952,105,20,ui.GREY)
	ui.label("也可以留在本机，免费重放已经录好的模型答卷。",242,592,956,50,19,ui.SEA)
	# A second click where the live preview was must never authorize a charge.
	ui.btn("同意发送一次并采用    ·    可能计费",242,706,473,_send.bind(g,"live"),false,55,19)
	ui.btn("返回本地回放",732,706,466,_choose.bind(g,selected),true,55)

func _compare(ui,p:Dictionary)->void:
	# Neither an unsupported answer nor a missing source counts as evidence.
	if _sources and p.get("evidence",[]).size()==4:
		var names:=["东街回执","炉单签注","积案损失","递单熟人"]
		for j in 4:
			var ref:String=p.evidence[j]
			ui.label(names[j],949,389+j*39,145,38,17,ui.GREY)
			ui.label(ref if ref else "未核实",1106,389+j*39,92,38,17,ui.SEA if ref else ui.GREY)
	var checks:=[["letter","东街回执"],["loss","积案损失"],["relay","匿名传递路线"]]
	for i in 3:
		var y:int=387+54*i
		var ok:bool=p.get(checks[i][0],false)
		ui.label(ROLES[i],242,y,60,46,18,ui.GREY)
		ui.label(p.choices[i],312,y,595,46,20)
		if _sources and p.get("evidence",[]).size()==4:continue
		ui.label(checks[i][1],949,y,147,46,18,ui.GREY)
		ui.label("核实" if ok else "未核实",1106,y,92,46,18,ui.SEA if ok else ui.GREY)
	ui.rect(921,389,1,146,Color("405752"))

func _after(g,ui,c:Dictionary)->void:
	var station:String=c.get("station","")
	var site:String=SITE.get(station,"邮局门前")
	var runner:String=c.get("runner","")
	var travel:bool=not runner.is_empty() and c.get("eligible",false) and not c.get("done",false) and not c.get("canHelp",false) and g.data.get("where","")!=station
	var error:String=g.data.get("error","")
	var hint:String=c.get("notice","")
	if c.get("settled") is Dictionary:
		var t:Dictionary=c.settled
		hint="本局已收班    /    今日新增损失    林 %d 便士    ·    奥托 %d 便士"%[int(t.lin),int(t.otto)]
		if c.get("done",false):
			hint+="    /    匿名接济实付 %d 便士"%int(t.paid)
	elif c.get("done",false):
		hint="匿名接济单已递出。十八时炉单若仍未结清，奥托可少付 1 便士。"
	elif not runner:
		hint="没有核实可用的熟人路线，这一班无法递送匿名接济单。"
	elif c.get("canHelp",false):
		hint=runner+"在"+site+"。递单不占申复席，十八时炉单若仍未结清，奥托少付 1 便士。"
	elif travel:
		hint="按 M 去"+site+"找"+runner+"，再按 U 递单。用时 3 分钟，不占席。十八时炉单若仍未结清，奥托少付 1 便士。"
	elif not hint:hint="这一班已经无法递单。按 R 查看炉单的办理情况。"
	ui.label(error if error else hint,242,553,956,81,20,ui.GOLD if error else ui.SEA)
	ui.label("提议已入卷。签收与具名仍须到场。    ·    U 随时回看",242,637,956,48,18,ui.GREY)
	ui.btn("R    查阅来函",242,706,254,g.open.bind("agency"),false,55)
	ui.btn("G    翻看页边",513,706,254,g.open.bind("margin"),false,55)
	if runner and not c.get("done",false) and c.get("canHelp",false):
		ui.btn("递匿名接济单    ·    3 分钟",784,706,414,_send.bind(g,"help"),true,55)
	elif travel:
		ui.btn("M    展开街图，找"+site,784,706,414,g.open.bind("map"),true,55)
	else:ui.btn("回到街面",784,706,414,g.back,true,55)

func page(g,ui)->void:
	var c:Dictionary=g.data.get("council",{})
	var id:String=c.get("case","")
	if _case!=id:
		_case=id
		_estimate=false
		selected="town"
	var active:String=c.get("active","")
	var head:String="十月三十一日    /    会商 "+id+"    ·    "+HISTORY.get(id,"")+"    /    SubQ Savant"
	ui.panel("三份主张，一个申复席",head,200,1040)
	if g.shift_locked() and g.sent.get("type")=="shift_read":
		ui.label("正在核对本机进度…",242,335,956,80,28,ui.GOLD,true)
		ui.label("上次请求可能已计费。这里只重读存档，不会再次发送档案。",242,448,956,70,20,ui.SEA,true)
		return
	if g.busy and _pending:
		var live:=_pending=="live"
		ui.label("Savant 正在核读全镇卷宗…" if live else "正在登记…",242,335,956,80,28,ui.GOLD,true)
		ui.label("请求已送出。完整推演可能需要几分钟，无需再次提交。" if live else "稍候，正在核对当班记录。",242,448,956,70,20,ui.SEA,true)
		return
	_pending=""
	if _confirming and not active and c.get("available",false) and c.get("open",false):
		_consent(g,ui)
		return
	var plans:={}
	for p in c.get("plans",[]):
		if p.get("choices",[]).size()==3:plans[p.id]=p
	var tabs:Array=MODES.filter(func(m):return plans.has(m))
	if not tabs.has(selected):selected="town" if "town" in tabs else (tabs[0] if tabs else "")
	var current:String=active if active else selected
	var p:Dictionary=plans.get(current,{})
	if active:
		ui.label("本班已采用    ·    "+NAMES.get(active,active),242,257,956,47,24,ui.GOLD)
	else:
		ui.label("查看 Savant 实测记录。切换卷宗只作比较，采用后才会收到来函。",242,242,956,48,19,ui.GREY)
		var width:=int(966.0/maxi(1,tabs.size()))-10
		for i in tabs.size():
			var m:String=tabs[i]
			ui.btn(NAMES[m],242+i*(width+10),294,width,_choose.bind(g,m),m==selected,46,18)
	if p:
		var mode:="本次实时回执" if active=="live" else "实测答卷 · 本机回放"
		if current=="combined":mode=str(p.get("origin",""))+"核证＋三张个人票 · 拼接回放"
		var amount:="    /    输入合计 %d tokens"%int(p.input) if p.get("input",0) else ""
		ui.label(mode+amount,242,346,670,37,17,ui.SEA)
		if p.get("evidence",[]).size()==4:
			var n:int=p.evidence.size()-p.evidence.count("")
			ui.btn("收起出处" if _sources else "查证 %d / 4   ·   看出处"%n,949,346,249,_cite.bind(g),_sources,37,17)
		else:ui.label("跨卷查证",949,346,249,37,17,ui.SEA)
		_compare(ui,p)
	else:
		ui.label("暂无可用的实测答卷。",242,383,956,60,22,ui.GREY)
	ui.rect(242,547,956,1,Color("405752"))
	if active:
		_after(g,ui,c)
		return
	var error:String=g.data.get("error","")
	var notice:String=c.get("notice","")
	if not notice:
		notice="核出匿名传递路线后，可替奥托递一张接济单。你仍可拒绝任何请托。" if p.get("relay",false) else "此卷未核实匿名传递路线。采用后不能额外递送接济单。"
	if _estimate and p.get("forecast") is Dictionary:
		var f:Dictionary=p.forecast
		notice="从十点照办三人所请，不另接济或作保。推算至 20:30，申复席"+("空着" if f.seat=="free" else "已用")+"。\n林多付 %d 便士，奥托多付 %d 便士，公账垫付 %d 便士。试算不影响本局。"%[int(f.lin),int(f.otto),int(f.paid)]
	if not c.get("open",false) and not c.get("notice",""):notice="本班会商已经结束，仍可对照实测记录。"
	ui.label(error if error else notice,242,553,956,81,20,ui.GOLD if error else ui.SEA)
	ui.label("采用后本班不再改卷。    ·    U 随时回看",242,637,595,48,18,ui.GREY)
	if p.get("forecast") is Dictionary:
		ui.btn("收起试算" if _estimate else "照单办理，谁来付钱？",860,637,338,_preview.bind(g),_estimate,47,18)
	ui.btn("采用这份提议    ·    离线回放",242,706,473,_send.bind(g,selected),true,55).disabled=not p or not c.get("open",false)
	var online:bool=c.get("available",false)
	ui.btn("实时推演全镇    ·    可能计费" if online else "实时推演暂不可用",732,706,466,_ask.bind(g),false,55).disabled=not online or not c.get("open",false)
