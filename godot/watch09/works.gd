extends RefCounted

const Hall=preload("res://field09/hall_points.gd")
const Inn=preload("res://field09/inn_points.gd")
const P=preload("res://field09/furnace_points.gd")
const Plan=preload("res://town09/plan.gd")
const Models={
	"board":preload("res://field09/hall_board.gd"),
	"bill":preload("res://field09/inn_bill.gd"),
	"stage":preload("res://field09/furnace.gd")
}
var fixtures:={}
var last:={}
var pinned:=false
var guide:Label
var ear:Label
var start:=-1
var resume_fov:=0.
var resume_angle:=Vector3.ZERO

func opening(g)->String:
	if g.site_trial=="hall":return "诺拉留下了校样。救生艇搁了浅，阿黛尔却没收到那行反字。"
	return "锅炉房收到一张没盖印的时刻条。工人们都听见了，那声响发生在停炉以后。"

func active(g)->bool:
	return g.data.get("works",{}).get("shift",0)>0

func build(g)->void:
	if not g.data.has("works"):return
	if not fixtures:
		for key in Models:
			var node=Models[key].new()
			g.field.add_child(node)
			node.build(g.field.town)
			fixtures[key]=node
		g.sounds.buffers["pipe"]=g.sounds.waveform("pipe",3.25)
	pinned=active(g) and (g.data.works.stage in [1.,2.] or 1. in [g.data.works.board,g.data.works.bill])
	update(g)

func update(g)->void:
	if not fixtures or not g.data.has("works"):return
	var w:Dictionary=g.data.works
	for key in fixtures:
		var value:=int(w[key])
		if last.get(key,-1)!=value:
			fixtures[key].set_stage(value)
			last[key]=value
	if not active(g):
		pinned=false
		if g.page in ["listening","copy","works"]:
			g.open("")
			g.ui.notice("已经收班。按 G 看交接回执。")

func intro(g)->String:
	if g.data.works.stage or g.data.works.reading:return objective(g)+"    ·    M 地图，Q 转向"
	if g.data.works.shift==1:return "沿蓝毯走到公示栏前，按 Q 看向告示，按 F 读盖印联。"
	return "按 Q 朝向炉牌，靠近后再按 Q、F 核炉号。酒馆的发票也能查。"

func toggle(g)->void:
	if not active(g):return
	if g.yard.inside(g):
		g.ui.notice("先离开分拣侧院。")
		return
	pinned=not pinned
	if pinned:
		g.cape.pinned=false
		g.tide.pinned=false
		g.yard.pinned=false
	if g.page=="margin":g.open("")
	g.ui.notice(objective(g)+"    ·    M 查看地图，Q 指路" if pinned else "已收起核查路线。")

func document(g)->String:
	if g.data.works.shift==1 and g.field.zone()=="hall":return "board"
	if g.data.works.shift==2 and g.field.zone()=="inn":return "bill"
	return ""

func destination(g)->String:
	var w:Dictionary=g.data.works
	if w.shift==1:return "hall"
	if not w.verified and (w.needBill or g.field.zone()=="inn"):return "inn"
	return "gate"

func objective(g)->String:
	var w:Dictionary=g.data.works
	if w.shift==1:return "市政厅    /    核对换标告示"
	if destination(g)=="inn":return "北堤酒馆    /    找修理发票"
	return ["工厂侧门    /    查两炉的压力表","工厂侧门    /    隔栅听管","回到奥托身边    /    核听记录","二号炉的停炉条    /    G 交接"][int(w.stage)]

func target(g)->Vector2:
	var where:=destination(g)
	if g.field.zone()!=where:return Plan.STOPS[where]
	if where=="hall":return Hall.STOP
	if where=="inn":return Inn.STOP
	match int(g.data.works.stage):
		0:return P.PLATE
		1:return P.EAR
	return P.OTTO if g.data.works.present else Vector2.INF

func focus(g)->Vector3:
	var p:Vector2=g.field.feet
	var w:Dictionary=g.data.works
	if document(g)=="board" and p.distance_to(Hall.STOP)<=.87:return Hall.FACE
	if document(g)=="bill" and p.distance_to(Inn.STOP)<=.87:return Inn.FACE
	if w.shift==2 and g.field.zone()=="gate":
		if w.stage==0 and p.distance_to(P.PLATE)<=.87:return P.FACE
		if w.stage==1 and p.distance_to(P.EAR)<=.87:return P.PIPE
		if w.stage>=2 and w.present and p.distance_to(P.OTTO)<3.25:return Vector3(P.OTTO.x,1.48,P.OTTO.y)
	return Vector3.INF

func aim(g)->bool:
	if not active(g):return false
	var at:=focus(g)
	if pinned and destination(g)!=g.field.zone():return false
	if not at.is_finite() or not pinned and (g.yard.pinned or g.tide.pinned):return false
	g.field.cam.look_at(at)
	return true

func submit(g,op:String)->void:
	var ray:Vector3=-g.field.cam.basis.z
	g.pace=1
	g.send({"type":"works","op":op,"fx":ray.x,"fy":ray.y,"fz":ray.z,"low":g.field.crouched})

func aligned(g,at:Vector3)->bool:
	return g.field.cam.global_position.direction_to(at).dot(-g.field.cam.basis.z)>.935

func observe(g)->bool:
	if not active(g):return false
	var at:=focus(g)
	if not at.is_finite():return false
	var w:Dictionary=g.data.works
	var key:=document(g)
	if not aligned(g,at):
		if pinned:
			g.ui.notice("先按 Q 转向，或用鼠标对准目标。")
			return true
		return false
	if key:
		if not w[key]:submit(g,key)
		else:g.open("copy")
	elif w.stage==0:submit(g,"plate")
	elif w.stage==1:submit(g,"listen")
	elif g.field.target_id()=="otto":g.open("works")
	else:return false
	return true

func respond(g,op:String)->void:
	var w:Dictionary=g.data.works
	if not w.shift:return
	g.cape.pinned=false
	pinned=true
	g.tide.pinned=false
	g.yard.pinned=false
	g.pace=1
	match op:
		"board","bill":
			g.cue("paper")
			g.open("copy")
		"file":
			g.cue("stamp")
			if w.shift==1:
				pinned=false
				g.tide.pinned=true
			g.open("")
			g.ui.notice("抄件到了。去北堤找阿黛尔。    ·    M 地图" if w.shift==1 else "奥托收到发票抄件。回到工厂侧门。    ·    M 地图",5.)
		"plate":
			g.cue("tap")
			g.ui.notice("一号还在烧。二号的针刚落回零，去栅栏另一头听一听。",4.)
		"listen":
			start=g.elapsed
			g.open("listening")
			g.cue("pipe",-4.)
		"heard":
			g.open("")
			g.ui.notice("和北堤木板下的节奏一样。按 Q 看向奥托，再按 F 核听。" if w.fromPier else "二号已经熄火。按 Q 看向奥托，再按 F 核听。",5.)
		"compare","guess":
			if g.page=="works":g.ui.show_page("works")
			else:g.ui.notice(w.reply)

func release(g)->void:
	start=-1
	for voice in g.sounds.pool:
		if voice.stream==g.sounds.buffers.get("pipe"):voice.stop()

func tick(g)->void:
	if g.page!="listening" or not is_instance_valid(ear) or start<0:return
	var ms:int=g.elapsed-start
	ear.text="隔着铜皮，传来低低的震动。"
	if ms>=440:ear.text="嗒"
	if ms>=860:ear.text="嗒    嗒"
	if ms>=1930:ear.text="嗒    嗒                ……    嗒"
	if ms>=3320 and not g.busy:
		start=-1
		submit(g,"heard")

func hud(g,ui)->void:
	if not g.data.has("works"):return
	guide=ui.label("",395,753,650,40,18,ui.PAPER,true)
	guide.add_theme_stylebox_override("normal",ui.box(Color("0c2025e4")))
	guide.hide()

func paint(g,ui)->void:
	if not is_instance_valid(guide):return
	guide.hide()
	if not active(g):return
	var w:Dictionary=g.data.works
	var local_doc:=document(g)
	var here:bool=local_doc!="" or w.shift==2 and g.field.zone()=="gate"
	if pinned:
		ui.goal.text=objective(g)
		if not here:ui.route.text+="    ·    K 收起"
	if not here or g.tide.pinned and not local_doc or g.yard.inside(g):return
	var at:=focus(g)
	var msg:=""
	if at.is_finite():
		if pinned:
			ui.marker.hide()
			ui.route.text=""
		if local_doc:
			msg="比一比出航联和盖印联的先后。" if local_doc=="board" else "看红圈里的炉号，再核对下方两项检修记录。"
			ui.prompt.text="F   读换标告示" if local_doc=="board" else "F   检查修理发票"
		elif w.stage<2:
			msg="哪一炉的指针先回到零？" if not w.stage else "听清两次敲击中间的间隔。"
			ui.prompt.text="F   读炉牌" if not w.stage else "F   贴耳听管    ·    3.25 秒"
		else:
			msg="G    查看停炉条" if w.stage==3 else "听听奥托怎么说。"
			ui.prompt.text="F   跟奥托核听"
		if not aligned(g,at):
			msg="Q   转向目标" if not (g.yard.pinned or g.tide.pinned) else "K   切换调查路线"
			ui.prompt.text="F   靠近后查看"
		if pinned and destination(g)=="gate" and local_doc=="bill":
			msg="M   返回工厂侧门    ·    K 收起"
			ui.prompt.text="F   重看修理发票"
		if pinned and destination(g)=="inn" and not local_doc:
			msg="M   到北堤酒馆找修理发票    ·    K 收起"
			ui.prompt.text="F   跟奥托核听" if aligned(g,at) else "M   地图"
	elif pinned:
		if local_doc:msg="沿蓝毯走近北墙上的公示栏" if local_doc=="board" else "走到酒馆柜台中央的验票灯前"
		else:msg="Q   朝向下一处    ·    K 收起"
	else:msg="K   追查换标告示" if w.shift==1 else "K   查二号炉与修理发票"
	if is_instance_valid(g.yard.hint):g.yard.hint.hide()
	guide.text=msg
	guide.visible=not msg.is_empty()

func portrait(g,on:bool)->void:
	var cam:Camera3D=g.field.cam
	if on:
		resume_fov=cam.fov
		resume_angle=cam.rotation
		var distance:float=g.field.feet.distance_to(P.OTTO)
		cam.fov=clampf(rad_to_deg(2.*atan(.92/distance)),37.,74.)
		cam.look_at(Vector3(P.OTTO.x,1.29,P.OTTO.y))
	elif resume_fov>0.:
		cam.rotation=resume_angle
		cam.fov=resume_fov
		resume_fov=0.

func page(g,ui)->void:
	var w:Dictionary=g.data.works
	if g.page=="listening":
		ui.rect(0,722,1440,178,Color("07191dea"))
		ui.label("二号炉    /    听管",140,757,306,65,21,ui.GOLD)
		ear=ui.label("",455,757,530,65,24,ui.PAPER,true)
		ui.btn("松开    Esc",1118,763,170,g.back,false,47,18)
		return
	ui.rect(0,557,1440,343,Color("07191df4"))
	ui.rect(192,557,84,3,ui.GOLD)
	ui.btn("暂别   Esc",1100,575,147,g.back,false,39,16)
	if g.page=="copy":
		var hall:bool=w.shift==1
		ui.label("市政厅    /    雾航换标告示" if hall else "北堤酒馆    /    锅炉修理发票",192,572,795,43,25,ui.GOLD,false,true)
		ui.label(w.reading,192,623,1056,79,23)
		var who:="阿黛尔" if hall else "奥托"
		if w.sent:
			ui.btn("抄件已经送给"+who+"    /    返回",192,725,1050,g.back,true,52,20)
		else:
			ui.btn("签名领副本，寄给"+who+"    ·    9 分钟",192,710,1050,submit.bind(g,"file"),false,52,20)
			ui.btn("只抄进自己的手记",192,773,1050,g.back,false,50,19)
		ui.label("这次的誊件已有收条，原件仍在这里。" if w.sent else "原件留在这里，具名抄送不沾盐，经手人会记住你的签名。",192,835,1056,38,17,ui.SEA)
		return
	ui.label("奥托    /    锅炉工",192,572,510,43,26,ui.GOLD,false,true)
	var opening_line:="纸上光有个钟点。叫我拿这张没盖印的东西跟工头吵？先说说，你听到了什么？" if w.received and not w.verified else "你贴着铜管听过了？我烧了十年锅炉，最怕的就是火灭了，炉子还在跟人说话。"
	if w.verified and w.sent:opening_line="酒馆的发票我看过了。二号，撤火试铃。咱们再对一遍，你贴着管子听到了什么？"
	ui.label("「"+(w.reply if w.reply else opening_line)+"」",192,617,1052,82,22)
	if w.stage==3:
		ui.btn("翻开停炉条    ·    G",192,723,1050,g.open.bind("margin"),true,54,20)
		ui.label("先前答应的去向不变。" if w.committed else "另封警讯可抵 1 便士核听费。具名申复须在 18:00 前办完。",192,795,1056,45,18,ui.SEA)
	else:
		ui.btn("二号归零了，两声紧挨着，第三声迟了一会儿。    ·    "+("5 分钟" if w.ready else "1 分钟"),192,710,1050,submit.bind(g,"compare"),false,51,19)
		ui.btn("一号还在烧，三声都是它敲的。    ·    1 分钟",192,772,1050,submit.bind(g,"guess"),false,51,19)
		var hint:="停炉凭据已经核实。" if w.verified else "Esc 返回，M 去北堤酒馆查发票，或按 R 看炉号回条。"
		ui.label(hint,192,836,1056,39,17,ui.SEA)

