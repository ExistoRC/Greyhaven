extends RefCounted

const Pit=preload("res://field09/pit_points.gd")
const Pump=preload("res://field09/pump_points.gd")
const Parish=preload("res://field09/parish_points.gd")
const R=preload("res://field09/refuge_points.gd")
const Plan=preload("res://town09/plan.gd")
const Models={
	"pit":preload("res://field09/pit.gd"),
	"parish":preload("res://field09/parish.gd"),
	"refuge":preload("res://field09/refuge.gd")
}
const AT={"plate":Pit.STOP,"wheel":Pit.VALVE,"pump":Pump.STOP,"hook":Parish.STOP,
	"tag":Parish.STOP,"line":R.STOP,"book":R.HIDE}
const FACE={"plate":Pit.FACE,"wheel":Pit.WHEEL,"pump":Pump.FACE,"hook":Parish.FACE,
	"tag":Parish.TABLE,"line":R.FACE,"book":R.BOOK}
const LABEL={"plate":"旧井    /    查交接图","wheel":"井口西侧    /    看手轮旁的管夹",
	"pump":"六号泵站    /    绕墙到北口","hook":"圣维尔堂    /    找交衣廊",
	"tag":"交衣廊    /    比对挂签","line":"北堤救生所    /    查门背",
	"book":"晾帆架后    /    蹲看低柜"}
const ACTION={"plate":"读交接图","wheel":"验管夹","pump":"查看传声管","hook":"数挂钩","tag":"核对挂签","line":"挑起布签","book":"看借还联"}
const AISLE=Vector2(-19.,46.8)
const WEST=Vector2(-8.45,-52)
const RACK=Vector2(-8.45,-48.3)
var pinned:=false
var scenes:={}
var stages:={}
var guide:Label
var manual:=""

func active(g)->bool:
	return g.data.get("cape",{}).get("active",false) and not g.data.cape.choice

func build(g)->void:
	if not g.data.has("cape"):return
	if not scenes:
		for id in Models:
			var node=Models[id].new()
			g.field.add_child(node)
			node.build(g.field.town)
			scenes[id]=node
	manual=""
	pinned=false
	update(g)

func update(g)->void:
	if not scenes or not g.data.has("cape"):return
	var a:Dictionary=g.data.cape
	for key in scenes:
		var stage:=4 if a.closed else int(a[key])
		if stage!=stages.get(key,-1):
			scenes[key].set_stage(stage)
			stages[key]=stage
	if not active(g):pinned=false
	if a.closed and g.page=="cape":
		g.open("")
		g.ui.notice("本班借还联已收走。按 G 翻交接记录。")

func pin(g)->void:
	pinned=true
	g.works.pinned=false
	g.yard.pinned=false
	g.tide.pinned=false

func toggle(g)->void:
	if not active(g):return
	if g.yard.inside(g):
		g.ui.notice("离开侧院后再去查蓝线。")
		return
	manual=""
	if pinned:pinned=false
	else:pin(g)
	if g.page:g.open("")
	g.ui.notice(objective(g)+"    ·    Q 转向，M 看地图" if pinned else "已收起蓝线指引。")

func follow(g,key:String)->void:
	if not active(g):return
	pin(g)
	manual="pump" if key=="pump" else ("line" if not g.data.cape.refuge else "book")
	g.open("")
	g.ui.notice("北口只通步行道。可从旧井出发，沿围墙向东绕行。" if key=="pump" else "救生所门朝东。可以从码头一路向南走。",5.)

func next(g)->String:
	var a:Dictionary=g.data.cape
	if manual:return manual
	if a.pit<2:return "plate" if not a.pit else "wheel"
	if not a.pump:return "pump"
	if a.parish<2:return "hook" if not a.parish else "tag"
	return "line" if not a.refuge else "book"

func objective(g)->String:
	return LABEL[next(g)]

func district(g)->String:
	var p:Vector2=g.field.feet
	if g.data.has("cape") and R.LOT.grow(1.8).has_point(p):return "北堤救生所"
	if p.distance_to(Pump.STOP)<5.:return "六号泵站"
	if p.y< -65. and p.x>43. and g.field.zone()=="street":return "旧井坡"
	return g.NAMES[g.field.zone()]

func goal(g)->Vector2:
	var p:Vector2=g.field.feet
	var op:=next(g)
	if op=="pump" and p.y> -85.7:
		if p.x<73.4:
			if p.y< -76.5:return Vector2(74.85,-77.5)
			if p.y< -68. and p.x>48.:return Pump.BEND
		else:return Pump.NORTH
	if op in ["hook","tag"] and g.field.zone()=="chapel" and p.y<46.25 and p.x> -22.:return AISLE
	if op in ["line","book"] and p.y< -66. and absf(p.x)<6.:return Vector2(-2.94,-63.)
	if op=="book":
		if p.x> -5.6:return R.STOP if p.distance_to(R.STOP)>.72 and absf(p.y+52.)>.35 else WEST
		if p.y< -50.4 and p.x> -8.05:return WEST
		if p.y< -48.86:return RACK
	return AT[op]

func local_op(g)->String:
	if not active(g):return ""
	var a:Dictionary=g.data.cape
	var p:Vector2=g.field.feet
	if p.distance_to(Pit.STOP)<=.8 and not a.pit:return "plate"
	if p.distance_to(Pit.VALVE)<=.8 and a.pit==1:return "wheel"
	if p.distance_to(Pump.STOP)<=.8 and (not a.pump or manual=="pump"):return "pump"
	if p.distance_to(Parish.STOP)<=.8 and a.parish<2:return "hook" if not a.parish else "tag"
	if p.distance_to(R.STOP)<=.8 and not a.refuge:return "line"
	if p.distance_to(R.HIDE)<=.55 and a.refuge:return "book"
	return ""

func aim(g)->bool:
	if not active(g):return false
	var op:=local_op(g)
	if not op:return false
	g.field.cam.look_at(FACE[op])
	return true

func submit(g,op:String)->void:
	var ray:Vector3=-g.field.cam.basis.z
	g.pace=1
	g.send({"type":"cape","op":op,"fx":ray.x,"fy":ray.y,"fz":ray.z,"low":g.field.crouched})

# Both outbuildings share the street travel zone. Keep their local feedback
# separate from searching the town centre, including after the handoff.
func nearby(g)->String:
	if not g.data.has("cape") or g.field.zone()!="street":return ""
	var a:Dictionary=g.data.cape
	var p:Vector2=g.field.feet
	if p.distance_to(Pump.STOP)<5.:
		if a.pump:return "北口的铜牌已经记下。井口和这里共用一本账。"
		if active(g):return "沿北墙走到 VI 标记下面，看一眼接缝里的铜管。"
		return "北门上了锁。风从铜管里吹出来。"
	if R.LOT.grow(1.8).has_point(p):
		if a.choice:return "借还联已送走。按 G 查看回条。"
		if a.closed:return "晾架上的帆布卷起了，这一班的借还联已收走。"
		if not active(g):return "救生圈下搭着两条湿毛巾。借绳的人还没来。"
		if a.refuge:return "绕过帆布架，蹲在低柜前查看。"
		return "先去木棚东门外，看看毛巾下的绳结。"
	return ""

func observe(g)->bool:
	var op:=local_op(g)
	if not op:
		var clue:=nearby(g)
		if not clue or g.data.cases:return false
		g.ui.notice(clue)
		return true
	if op=="book" and not g.field.crouched:
		g.ui.notice("按 Ctrl 蹲下，再按 Q 看低柜。")
		return true
	if not aligned(g,op):
		g.ui.notice("按 Q 转向，再按 F "+ACTION[op]+"。")
		return true
	if op=="book" and g.data.cape.refuge==2:g.open("cape")
	elif op=="pump" and g.data.cape.pump:
		manual=""
		g.ui.notice("北口管道已经查过。"+objective(g))
	else:submit(g,op)
	return true

func respond(g,op:String)->void:
	manual=""
	if not g.data.cape.active:return
	if active(g):pin(g)
	g.cue("answer" if op=="pump" else ("stamp" if g.data.cape.choice else "paper"))
	if op in ["keeper","sister","book"]:
		g.open("cape")
		return
	g.ui.notice(g.data.margin.history.back().text,6.)

func aligned(g,op:String)->bool:
	var ray:Vector3=g.field.cam.global_position.direction_to(FACE[op])
	return ray.dot(-g.field.cam.basis.z)>.94

func hud(g,ui)->void:
	if not g.data.has("cape"):return
	guide=ui.label("",395,753,650,40,18,ui.PAPER,true)
	guide.add_theme_stylebox_override("normal",ui.box(Color("0c2025e4")))
	guide.hide()

func way(g)->String:
	var p:Vector2=g.field.feet
	match next(g):
		"plate","wheel":return "M   旧井    ·    沿围栏找铆钉旁的铜牌"
		"pump":
			if p.x<73.4 and p.y> -76.5:return "沿墙向东，过墙角再向北    ·    Q 指路"
			return "绕至北门，看 VI 标记下的铜管    ·    Q 指路"
		"hook","tag":
			if g.field.zone()!="chapel":return "M   去圣维尔堂    ·    守钟人把旧衣收在侧廊"
			return "沿中道走过最后一排长椅，在祭台前向右拐"
		"line":return "从北堤码头往南走，找路西挂救生圈的木棚"
		"book":return "进门向西走到底，绕到晾帆架背面，按 Ctrl 蹲下"
	return ""

func paint(g,ui)->void:
	if not is_instance_valid(guide):return
	guide.hide()
	if not g.data.cases and nearby(g):ui.prompt.text="F   查看周围"
	if not active(g) or g.yard.inside(g):return
	var op:=local_op(g)
	var p:Vector2=g.field.feet
	if pinned:
		ui.goal.text=objective(g)
		if is_instance_valid(g.tide.guide):g.tide.guide.hide()
		if is_instance_valid(g.works.guide):g.works.guide.hide()
		if is_instance_valid(g.yard.hint):g.yard.hint.hide()
		guide.text=way(g)
		guide.show()
		if op:
			ui.marker.hide()
			ui.route.text=""
	elif not op:
		if not (g.tide.pinned or g.yard.pinned or g.works.pinned) and (g.field.zone() in ["mine","chapel"] or R.LOT.grow(.75).has_point(p)):
			guide.text="L   追查蓝线    ·    旧井、交衣廊与救生所"
			guide.show()
		return
	if op:
		guide.show()
		guide.text="Ctrl   蹲下看低柜" if op=="book" and not g.field.crouched else ("Q   转向实物" if not aligned(g,op) else "F   "+ACTION[op])
		if pinned:guide.text+="    ·    L 收起"
		ui.prompt.text="F   "+ACTION[op]

func page(g,ui)->void:
	var a:Dictionary=g.data.cape
	ui.rect(0,552,1440,348,Color("07191df5"))
	ui.rect(192,552,84,3,ui.GOLD)
	ui.label("救生所    /    借还联",192,570,803,47,26,ui.GOLD,false,true)
	ui.btn("合上    Esc",1100,575,147,g.back,false,39,16)
	if a.choice:
		ui.label(a.receipt,192,624,1044,107,23)
		ui.btn("查看回执    ·    G",192,757,1048,g.open.bind("margin"),true,52,20)
		return
	ui.label("「借绳 VI。还衣 XIII。」两笔之间留着一行空白，纸背浮出半枚逆潮印。",192,623,1050,72,22)
	if not a.ready:
		ui.label("我还不知道这两个号码指什么。把纸留在原处。",192,704,1008,49,19,ui.SEA)
		ui.btn("回去核查    /    "+objective(g),192,773,1048,g.back,true,54,20)
		return
	ui.btn("只抄号码，请赫尔曼留守教堂验封    ·    7 分钟",192,704,1048,submit.bind(g,"keeper"),false,53,20)
	var b=ui.btn("交奥珀尔封存，换一道净线    ·    4 分钟" if a.canWrap else "此时不能再加净线",192,768,1048,submit.bind(g,"sister"),false,53,20)
	b.disabled=not a.canWrap
	ui.label("只够托付一次。守钟人只能查送到教堂的封套。净线能替下一笔挡盐。",192,835,1050,42,17,ui.SEA)

