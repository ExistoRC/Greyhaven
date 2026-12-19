extends RefCounted
# The measured locations are also read by the world service. The player must
# move to remove parallax. Turning the camera never moves the observer.
const P=preload("res://field09/tide_points.gd")
const Station=preload("res://field09/tide_station.gd")
const PLACE=Vector2(0.,-82.)
const SOURCE={
	"sealed":"这行字封得严实。你替我看看，图上两盏灯，跟海里的位置一样吗？",
	"bearing":"梨市的印工给我描了一笔。你瞧见的是纸上的左右，还是海里的左右？",
	"notice":"等他们盖好换标的章，我们早划出去了。岸上这把尺子倒是一夜没动。",
	"note":"有人塞了张字条给我，说图有毛病。那人连蜡都舍不得，你倒肯替他跑一趟？",
	"none":"船底刮着礁的时候，水都快漫过我的鞋了。他们说我看错了尺。你也这么想？"
}
var scene
var pinned:=false
var guide:Label
var resume_fov:=0.
var resume_angle:=Vector3.ZERO
var last_stage:=-1

func active(g)->bool:
	return g.data.get("tide",{}).get("active",false)

func build(g)->void:
	if not g.data.has("tide"):return
	if not scene:
		scene=Station.new()
		g.field.add_child(scene)
		scene.build(g.field.town)
		g.sounds.buffers["underpier"]=g.sounds.waveform("underpier",3.25)
	pinned=active(g) and g.data.tide.stage in [1.,2.]
	update(g)

func update(g)->void:
	if not scene or not g.data.has("tide"):return
	var t:Dictionary=g.data.tide
	if not t.active:pinned=false
	var stage:=4 if t.closed else int(t.stage)
	if stage!=last_stage:
		scene.set_stage(stage)
		last_stage=stage
	if g.page=="tide" and not t.active:
		g.open("")
		g.ui.notice("测标台收尺了。按 G 看这一班的回执。")

func toggle(g)->void:
	if not active(g):return
	if g.yard.inside(g):
		g.ui.notice("先离开分拣侧院，再查北堤。")
		return
	pinned=not pinned
	if pinned:g.cape.pinned=false
	if pinned:
		g.works.pinned=false
		g.yard.pinned=false
	if g.page=="margin":g.open("")
	g.ui.notice("北堤测标台，下午三点半收尺。按 Q 转向，按 M 看地图。" if pinned else "已收起测标路线。",4.)

func local(g)->bool:
	return active(g) and g.field.zone()=="pier"

func at_front(g)->bool:
	return g.field.feet.distance_to(P.FRONT)<=1.06 and g.field.feet.x<P.FACE.x-.42

func at_bow(g)->bool:
	return g.field.feet.distance_to(P.BOW)<=1.22

func target(g)->Vector2:
	if not local(g):return PLACE
	match int(g.data.tide.stage):
		0:return Vector2(P.FACE.x,P.FACE.z) if at_front(g) else P.FRONT
		1:return Vector2(P.NEAR_MARK.x,P.NEAR_MARK.z) if at_bow(g) else P.BOW
	return P.ADA if g.data.tide.present else Vector2.INF

func instrument(g)->Vector3:
	if not local(g):return Vector3.INF
	if g.data.tide.stage==0 and at_front(g):return P.FACE
	if g.data.tide.stage==1 and at_bow(g):return P.NEAR_MARK
	return Vector3.INF

func aim(g)->bool:
	if not local(g) or not pinned:return false
	var focal:=instrument(g)
	if g.data.tide.stage>=2 and g.data.tide.present:focal=Vector3(P.ADA.x,1.48,P.ADA.y)
	if not focal.is_finite():return false
	g.field.cam.look_at(focal)
	return true

func submit(g,op:String)->void:
	var ray:Vector3=-g.field.cam.basis.z
	g.send({"type":"tide","op":op,"fx":ray.x,"fy":ray.y,"fz":ray.z,"low":g.field.crouched})

func observe(g)->bool:
	if not local(g):return false
	var stage:=int(g.data.tide.stage)
	if stage==3 and pinned:g.open("margin")
	elif stage==0 and at_front(g):submit(g,"front")
	elif stage==1 and at_bow(g):submit(g,"bow")
	elif stage>=2 and g.field.target_id()=="ada":
		if stage==3:g.open("margin")
		else:g.open("tide")
	elif pinned:
		g.ui.notice(["靠近测标台的白色箭头，按 Q 朝向尺面。","到堤头的白箭头处，站直对准铜环。","看向阿黛尔，把实测的结果告诉她。","按 G 查看复测联能交给谁。"][stage])
	else:return false
	return true

func respond(g,op:String)->void:
	var t:Dictionary=g.data.tide
	g.works.pinned=false
	g.cue("paper" if int(t.stage)<3 else "underpier")
	g.cape.pinned=false
	pinned=true
	g.yard.pinned=false
	g.pace=1
	if g.page=="tide" and op in ["compare","mistake"]:
		g.ui.show_page("tide")
	else:g.ui.notice(t.reply,5.5)

func hud(g,ui)->void:
	if not g.data.has("tide"):return
	guide=ui.label("",395,753,650,40,18,ui.PAPER,true)
	guide.add_theme_stylebox_override("normal",ui.box(Color("0c2025e4")))
	guide.hide()

func alignment(g)->String:
	if g.field.crouched:return "Ctrl 站直    ·    眼睛与黄铜环同高"
	var p:Vector2=g.field.feet
	var near_slope:float=(P.NEAR_MARK.x-p.x)/(p.y-P.NEAR_MARK.z)
	var far_slope:float=(P.FAR_MARK.x-p.x)/(p.y-P.FAR_MARK.z)
	var miss:float=near_slope-far_slope
	if absf(miss)>.068:return ("D   向右挪" if miss>0. else "A   向左挪")+"一步    ·    让黑菱落进铜环"
	return "黑菱入环    ·    对照图上横纹和三角的位置"

func objective(g)->String:
	return ["北堤    /    查读搁浅当晚的潮尺","堤头    /    对准海上的黑菱","回去问阿黛尔    /    核对方位","阿黛尔的复测联    /    G 查看"][int(g.data.tide.stage)]

func paint(g,ui)->void:
	if not is_instance_valid(guide):return
	guide.hide()
	if not active(g):return
	var here:=local(g)
	var t:Dictionary=g.data.tide
	var stage:=int(t.stage)
	if pinned:
		ui.goal.text=objective(g)
		if not here:ui.route.text+="    ·    H 收起"
	if not here:return
	var text:=""
	var focal:=instrument(g)
	if focal.is_finite():
		var ray:Vector3=g.field.cam.global_position.direction_to(focal)
		var aligned:=ray.dot(-g.field.cam.basis.z)>(.92 if not stage else .985)
		if pinned:
			ui.marker.hide()
			ui.route.text=""
		if not aligned:
			text="Q 转向测标图" if not stage else "Q 转向堤头铜环"
			if not pinned:text="H 开始核查    ·    "+text
		elif stage==0:text="看水痕差几格，记住图上两座航标的左右"
		else:
			text=alignment(g)
			if text.begins_with("黑菱入环") and ui.banner.text.begins_with("站直，左右挪步"):ui.notice("")
		ui.prompt.text="F   抄下水线和航图" if not stage else "F   记下实地方位"
	elif stage>=2 and g.field.target_id()=="ada":
		ui.prompt.text="F   拿记录问阿黛尔" if stage==2 else "F   查看复测联"
		text="把两处记录摊开，听听她怎么说。" if stage==2 else "G    看回执与交接去向"
	elif pinned:
		text=["到测标台前的白箭头处停步","到长堤尽头找白箭头","带上两次记录，回到阿黛尔跟前","G    看复测联与交接去向"][stage]+"    ·    H 收起"
		ui.prompt.text="F   查看测线提示" if stage<3 else "G   页边"
	else:text="H   追查救生艇搁浅    ·    15:30 收尺"
	guide.text=text
	guide.visible=not text.is_empty()

func portrait(g,opening:bool)->void:
	var cam:Camera3D=g.field.cam
	if opening:
		resume_fov=cam.fov
		resume_angle=cam.rotation
		# Keep the speaker visible over the two reply lines.
		var d:float=g.field.feet.distance_to(P.ADA)
		cam.fov=clampf(rad_to_deg(2.*atan(.92/d)),35.,74.)
		cam.look_at(Vector3(P.ADA.x,1.29,P.ADA.y))
	elif resume_fov>0.:
		cam.fov=resume_fov
		cam.rotation=resume_angle
		resume_fov=0.

func page(g,ui)->void:
	var t:Dictionary=g.data.tide
	var done:bool=t.stage==3
	var words:String=t.reply if t.asked else SOURCE[t.source]
	if not done and t.ready and t.asked and (words.contains("换标告示") or words.contains("有印的告示")):
		words=SOURCE[t.source]
	ui.rect(0,557,1440,343,Color("07191df4"))
	ui.rect(192,557,84,3,ui.GOLD)
	ui.label("阿黛尔",192,572,180,40,26,ui.GOLD,false,true)
	if done:ui.label("木板下传来两下轻响，隔了一会儿，又一下。",605,575,475,40,17,ui.SEA)
	ui.label("北堤码头     /     救生艇",334,577,420,35,17,ui.SEA)
	ui.label("「"+words+"」",192,619,1044,77,23)
	ui.btn("暂别   Esc",1100,575,147,g.back,false,39,16)
	if done:
		ui.btn("看她愿意把哪张纸交出去    ·    G",192,726,1048,g.open.bind("margin"),true,54,20)
		ui.label("她已经答应了先前的托付，原联去向不再改变。" if t.commit else "今天 15:30 交接。复测联可以抵一部分船钱。",192,797,1028,46,18,ui.SEA)
	else:
		ui.btn("图印反了，水也确实涨过。请您再量一趟。    ·    "+("6 分钟" if t.ready else "1 分钟"),192,710,1048,submit.bind(g,"compare"),false,51,19)
		ui.btn("既然图错了，那一英尺大概也是看反了。    ·    1 分钟",192,772,1048,submit.bind(g,"mistake"),false,51,19)
		var hint:="尺面    旧线 0 ／ 新痕 1 英尺          图上    横纹 · 三角          海上    三角 · 横纹"
		if t.asked and not t.ready:hint="Esc 后按 K 去市政厅具名抄送换标告示，或让梨市的印工核向。"
		ui.label(hint,192,837,1056,39,17,ui.SEA)

