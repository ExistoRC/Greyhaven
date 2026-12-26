extends RefCounted
# Optional investigation, opened from the actual local encounter, J, or Z.
# Decisions are accepted only by the world. Redrawing or replaying is free.
const Leaf=preload("res://watch09/second_leaf.gd")
const Scene=preload("res://field09/second_scene.gd")
const Pit=preload("res://field09/pit_points.gd")
const Pump=preload("res://field09/pump_points.gd")
const Refuge=preload("res://field09/refuge_points.gd")
const FAR={"south":Pit.STOP,"north":Pump.STOP,"shed":Refuge.STOP}
const TARGETS={"south":Pit.WHEEL,"north":Pump.FACE,"shed":Refuge.FACE}
const COLD=Color("8fcabe")
const DARK=Color("0b1c20f8")
const LINE=Color("4c655f")
var g
var u
var stage:=""
var source:=""
var query:=""
var note:=""
var lining:=false
var art
var opt:Button
var scene
var audio:=preload("res://watch09/second_acoustics.gd").new()
var aim:=""
var preview:=""
var last:=""
var status:Dictionary:
	get:return g.data.get("voice",{})
var state:Dictionary:
	get:return status.get("state",{})
var ops:Array:
	get:return status.get("ops",[])
var rides:Array:
	get:return status.get("rides",[])

func setup(ui)->void:
	u=ui
	g=u.g
	g.add_child(audio)

func leave()->void:
	audio.end()
	if is_instance_valid(scene):scene.stop()
	scene=null
	art=null
	opt=null
	stage=""
	preview=""

func reset()->void:
	leave()
	last=""
	source=""
	query=""
	aim=""
	note=""

func frame(dt:float)->void:
	if is_instance_valid(scene) and g.focused:scene.progress(dt)
	audio.tick(g.focused,g.silent or g.page!="voice")

func _scene(mode:String)->void:
	if is_instance_valid(scene) and scene.mode!=mode:
		scene.stop()
		scene=null
	if mode:
		if not is_instance_valid(scene):
			scene=Scene.new()
			g.field.add_child(scene)
			scene.start(g.field,mode)
		for current in g.field.actors.values():
			if current.visible and current not in scene.paused:scene.paused.append(current)
			current.hide()
		if scene.pose!=stage:
			scene.pose=stage
			scene.time=0.

func spot(key:String)->Dictionary:
	for r in rides:
		if r.key==key:return r
	return {}

func goal(id:String="")->Vector2:
	var key:String="" if id else aim
	if key and not spot(key):return Vector2.INF
	if not key:
		key={"handler":"counter","shelter":"shed" if state.has("call") else status.get("target",""),"doctor":"shed","carbon":"desk" if status.get("family",false) else "counter","conduit":status.get("target","")}.get(id,"")
	if key in FAR:return FAR[key]
	var r:=spot(key)
	return Vector2(r.x,r.z) if r else Vector2.INF

func point()->bool:
	var key:String=aim if aim and spot(aim) else status.get("target","")
	if not status or key not in TARGETS or g.field.feet.distance_to(FAR[key])>2.2:return false
	var v:Vector3=TARGETS[key]
	if key=="south":v=Pit.FACE
	g.field.cam.look_at(v)
	return true

func show_on_map(key:String)->void:
	aim=key
	g.wards.reset_others(g)
	g.wards.pin=""
	g.open("")
	u.notice("按 Q 看向下一个路口。到达后按 Z 察看现场。",4.)

func available()->bool:
	return status.get("accessible",false) and not g.yard.inside(g) and not g.lodgings.inside(g)

func hud()->void:
	if not available():return
	var button:="Z   调查现场"
	if g.data.turn==7:
		if not status.invited:return
		button="Z   回到点名席" if state.has("begin") else "Z   去点名席"
	elif status.family:button="Z   问旧工钱袋"
	elif not state.has("chart") and status.chart:button="Z   两张地号纸"
	elif ops.has("joel"):button="Z   问借条"
	elif ops.has("counter"):button="Z   查公件"
	elif ops.has("child") or ops.has("cade") or ops.has("wait"):button="Z   救生棚"
	elif not status.target and not ops and not state:return
	u.btn(button,1205,132,192,enter.bind(""),not ops.is_empty(),42,16)

func enter(id:String="")->void:
	if not available():
		u.notice("等投递回执到了，再到街上按 Z 调查。")
		return
	source=g.page
	stage=""
	query=id
	lining=false
	note=""
	g.open("voice")
	# Real walking and the desk clock may have changed since the last full
	# packet. Confirm the feet before offering an in-person question.
	if g.field.feet.distance_to(Vector2(g.data.body.x,g.data.body.z))>.075 or absf(g.visual_ms-g.data.nowMs)>500:
		send("sync")
	else:choose_stage()

func begin(choice:int)->void:
	if not available():return
	if state.has("begin"):
		enter()
		return
	source="book"
	query=""
	g.open("voice")
	send("begin","private" if choice==0 else "public")

func choose_stage()->void:
	if not status:
		g.open("")
		return
	if g.data.turn==7:
		if state.has("begin"):change(("wait" if state.recalled else "incident") if state.has("pause") else "identify" if state.has("listen") else "heard")
		else:change("gates" if ops.has("begin") else "route")
	elif query=="handler" and state.has("joel"):change("handler_reply")
	elif query=="handler" and not ops.has("joel"):change("route")
	elif query=="carbon" and state.has("trace"):change("carbon")
	elif query=="carbon" and state.has("counter"):change("copy")
	elif query=="conduit" and state.has("test"):change("correct")
	elif query=="doctor" and state.has("cade"):change("statement")
	elif query=="shelter" and state.has("child"):change("memory")
	elif ops.has("borrow"):change("permission")
	elif ops.has("trace"):change("paper")
	elif ops.has("child"):change("rescue")
	elif ops.has("cade"):change("challenge")
	elif ops.has("wait"):change("boat")
	elif ops.has("test"):change("compare")
	elif ops.has("call"):change("correct")
	elif ops.has("north") or ops.has("south"):change("site")
	elif ops.has("joel"):change("handler")
	elif ops.has("counter") and (not ops.has("chart") or query=="carbon"):change("post")
	elif ops.has("chart"):change("chart")
	else:change("route")

func change(which:String)->void:
	if g.page!="voice":return
	if which!=stage:audio.end()
	stage=which
	u.show_page("voice")

func send(op:String,arg:String="")->void:
	if g.page!="voice" or g.busy and g.sent.get("type","") not in ["pulse","step"]:return
	g.send({"type":"voice","op":op,"arg":arg})

func next()->void:
	query=""
	choose_stage()

func result(m:Dictionary)->void:
	if g.page!="voice":return
	if m.op!="sync":
		query=""
		aim=""
	match m.op:
		"sync":
			choose_stage()
		"walk":
			var dest:=Vector2(g.data.body.x,g.data.body.z)
			g.field.stand(dest)
			if m.arg in TARGETS:
				var at:Vector3=Pit.FACE if m.arg=="south" else TARGETS[m.arg]
				g.field.cam.look_at(at)
				g.field.cam.rotation.y-=.32
			else:g.field.cam.rotation=Vector3(-.18,preload("res://town09/plan.gd").yaw(g.data.where),0.)
			g.field.tick(0.)
			note=m.arg
			change("arrival")
		"borrow":change("paper")
		"trace":change("carbon")
		"counter":change("copy")
		"joel":change("handler_reply")
		"chart":change("route")
		"south","north":
			last=m.op
			change("rail" if last=="north" else "bank")
			replay(last)
		"test":
			change("correct")
			replay("shut")
		"call":change("supply")
		"wait":change("rescue")
		"child":change("child")
		"cade":change("cade")
		"begin":
			change("heard")
			if status.get("interruption",false):audio.sound("wake")
		"listen":change("identify")
		"pause":change("wait" if state.recalled else "incident")

func replay(k:String)->void:
	if not is_instance_valid(art):return
	art.chosen=("shut_"+str(state.get("side","north"))) if k=="shut" else k
	art.live=true
	art.muted=k=="shut"
	art.playing=0.
	audio.sound(art.chosen)

func _card(style:String="map",stamp:String="",private_sheet:bool=false,stack:bool=false)->void:
	art=Leaf.new()
	art.gridfont=u.serif
	art.mode=style
	art.english=g.language.english
	art.wave_source=audio if style=="wave" else null
	art.chosen=("shut_"+str(state.get("side","north"))) if stamp=="shut" else stamp
	art.family=private_sheet
	art.lined=stack
	art.pen=1. if stack else 0.
	art.position=Vector2(86,195)
	u.body.add_child(art)
	if stage in ["paper","post"]:art.changed=sync_button
	else:art.mouse_filter=Control.MOUSE_FILTER_IGNORE

func sync_button(yes:bool)->void:
	lining=yes
	if is_instance_valid(opt):opt.text=overlap_label()

func overlap_label()->String:
	if lining:return "看清缺口，归还两张纸  ·  1 分钟" if stage=="paper" else "对照印点与登记次序  ·  4 分钟"
	return "把右边的纸移到窗光里"

func move_paper()->void:
	if lining:
		if is_instance_valid(art):art.pen=1.
		send("trace" if stage=="paper" else "counter")
		return
	if is_instance_valid(art):art.lined=true
	sync_button(true)

func _choice(n:int,title:String,cb:Callable,main:bool=false)->Button:
	return u.btn(title,838,516+n*63,504,cb,main,53,18)

func _text(chapter:String,title:String,description:String,remark:String)->void:
	u.label(chapter,839,152,506,37,17,COLD)
	u.label(title,838,201,514,77,31,u.GOLD,false,true)
	u.label(description,839,288,509,135,21,u.PAPER)
	u.label(remark,839,425,505,77,17,u.SEA)

func _legend(text:String)->void:
	u.label(text,96,657,648,91,19,u.PAPER,true)

func _side(k:String)->String:
	return "六号泵站 · 北口" if k=="north" else "鸦嘴井 · 墙南"

func _ride(r:Dictionary,n:int)->void:
	var label:String=r.name
	if r.here:
		label+="   /   "+"已到"
		_choice(n,label,here.bind(r.key),r.target)
	elif r.allowed:
		_choice(n,"%s   ·   %d 米    /    %d 分钟"%[label,int(r.meters),int(r.minutes)],journey.bind(r.key),r.target)
	else:_choice(n,label+"   /   "+"赶不上交班",g.back,false).disabled=true

func here(k:String)->void:
	if k=="desk" and ops.has("begin"):change("gates")
	elif k=="desk" and ops.has("borrow"):change("permission")
	elif k=="desk" and ops.has("trace"):change("paper")
	elif k=="counter" and ops.has("joel"):change("handler")
	elif k=="counter" and ops.has("counter"):change("post")
	elif k=="south" and ops.has("south") or k=="north" and ops.has("north"):change("site")
	elif k=="shed":next()
	elif ops.has("test"):change("compare")
	elif ops.has("call"):change("correct")
	elif state.has(k) and k in ["south","north"]:
		last=k
		change("rail" if k=="north" else "bank")
		replay(k)
	else:u.notice("此处的手续已办完，或所剩时间不足。")

func journey(k:String)->void:
	preview=k
	change("travel")

func action()->void:
	if stage in ["paper","post"]:move_paper()
	elif stage=="arrival":here(note)
	elif stage in ["bank","rail"]:replay(last)
	elif stage=="hearing":change("heard")


func page()->void:
	art=null
	opt=null
	var cast:=""
	if stage in ["child","tomorrow","challenge","cade"]:cast="shed"
	if stage in ["heard","identify","wait"]:cast="roll"
	_scene(cast)
	var window:bool=cast!="" or stage in ["arrival","site","rescue","boat"]
	if not window:
		u.rect(0,0,1440,900,Color("051114aa"))
		u.rect(54,65,735,762,DARK)
	else:
		u.rect(0,636,793,139,Color("071315d9"))
	u.rect(791,65,598,762,DARK)
	u.rect(791,65,101,3,u.GOLD)
	u.rect(839,137,503,1,LINE)
	u.label(g.data.time+"    /    "+"调查停表",838,85,365,37,17,u.GREY)
	u.btn("返回  Esc",1222,83,119,g.back,false,42,16)
	if not window:
		u.label("GREYHAVEN     /     1897",86,98,356,31,17,u.SEA).auto_translate_mode=Node.AUTO_TRANSLATE_MODE_DISABLED
		u.label("维尔的现场手记",411,91,333,49,23,u.GOLD,false,true)
		u.rect(86,151,662,1,LINE)
		u.rect(86,757,662,1,LINE)
		u.btn("J   看调查手记",86,768,191,g.open.bind("notes"),false,42,17)
		if stage not in ["gates","hearing","incident"] and rides.size() and stage!="route":
			u.btn("换个地方调查",289,768,199,change.bind("route"),false,42,17)
		u.btn("回到街上",570,768,181,g.open.bind(""),false,42,17)
	else:u.btn("离开现场",64,61,171,g.back,false,42,17)
	if stage in ["permission","paper","carbon","post","copy","handler","handler_reply"]:paper_page()
	elif stage in ["arrival","chart","site","bank","rail","compare","correct","supply","route","travel"]:field_page()
	elif stage in ["boat","rescue","child","tomorrow","challenge","cade","memory","statement"]:shed_page()
	elif stage in ["gates","heard","identify","wait","hearing","incident"]:roll_page()
	else:
		_text("维尔的手记","正在核对时刻","看看我站在哪里，眼前还有谁。","")
		_card()

func paper_page()->void:
	match stage:
		"permission":
			_text("29 日   /   档案馆","能让我看看那只袋子吗？","「他写三，最后总要往回勾一下。我手里还留着他一只旧工钱袋，你们拿来看笔迹的，就是这样的东西吧？」","她在等我开口。只看外面的门牌，不抄姓名。")
			_card("cover")
			_legend("她已经答应谈公账。要看她带来的私物，我还得再问一次。")
			_choice(0,"请她拿着，只看门牌",send.bind("borrow"),true)
			_choice(1,"不动私物，去分拣窗查公件",change.bind("route"))
			_choice(2,"让她先去赶车",g.back)
		"paper","post":
			var personal:=stage=="paper"
			_text("窗边   /   两处门牌" if personal else "分拣窗   /   两份公件","哪里不该一模一样？" if personal else "字盘到底还了几次？",
				"「我拿着。维尔先生，别往下看。左边这个三底下的毛边，是我撕工钱袋时扯出来的。」" if personal else "乔尔从柜里抽出退盘单和试印纸。「用过的字要拆开，放回字盘。看见这几个墨点了？堵在字缝里，怎么洗都洗不掉。」",
				"玛莎就在我身边。看完马上还给她，不留摹本。" if personal else "只对两张公件。家属的私信、笔迹和姓名都不在这里。")
			_card("trace","",personal,lining)
			_legend("旧工钱袋在左，退件外封在右。拖动右纸，或按回车对齐。" if personal else "退盘单在左，试印纸在右。拖动右纸，或按回车对齐。")
			opt=_choice(0,overlap_label(),move_paper,true)
			_choice(1,"这次先不看",g.back)
		"carbon","copy":
			var personal:=stage=="carbon"
			_text("维尔   /   我记住的细节","连撕破的地方也学去了" if personal else "退过盘，字却还在一起",
				"袋子破了，透得过光。信封上同一处却只是一笔棕墨。玛莎把两张纸往怀里一收。「他总不能知道我后来怎么撕的吧？」" if personal else "十月二十八日签字退盘，二十九日的试印纸上，三个字却还挤在一起，连卡在缝里的斑点都一样。字盘退回去后，又有人用过它。",
				"有人可能照着旧物摹过门牌。还不知道谁寄的，也不能带走原件。" if personal else "我知道了印字的次序。信里写了什么，没人给我看过。")
			_card("fibre" if personal else "trace","",false,true)
			_legend("光能穿过纸洞，却穿不过画出来的缺口。" if personal else "两张单子的墨点重合，签收日期隔了一天。")
			if not state.has("joel") and spot("counter"):
				_choice(0,"问经手人乔尔，谁来借过字盘？",here.bind("counter") if spot("counter").here else journey.bind("counter"),true)
			else:_choice(0,"再看现场路线",change.bind("route"),true)
			_choice(1,"记下，先办别的事",g.back)
		"handler":
			_text("分拣窗   /   乔尔·汤普森","出借那天，是你当的班吗？","「那盒字是我亲手递出去的。您要是写公函，印房按规矩就得收走原样。只问我也行，我能说的还是那句亲眼见的。」","两种问法都只报退件号。公开问询会留下记录，印房收起原件后只能领副本。")
			_card("case")
			_legend("我来查经手人。家属没有委托我替她公开证件。")
			_choice(0,"只听乔尔口述    /    3 分钟",send.bind("joel","quiet"),true)
			_choice(1,"签字向印房问询    /    3 分钟",send.bind("joel","open"))
		"handler_reply":
			_text("乔尔   /   他经手的那一盒字","一张救生所的借条","「来人穿着救生所的油布衣。说要试试隔着墙能不能听清门牌。借条末尾那个名字我认得，阿贝尔·凯德，原来在船上当医生。」",
				"问询递出去了。印房按例要把原样收进柜子。" if state.publication=="open" else "我没往印房递问询。乔尔认的是签字，谁寄的信得另查。")
			_card("case")
			_legend("凯德准许借字，和他亲手把信塞回邮袋，是两件事。")
			_choice(0,"顺着交接图去查" if status.chart else "明早看交接图，先回街上",next if status.chart else g.back,true)
			_choice(1,"J   把这件事放回手记",g.open.bind("notes"))

func field_page()->void:
	match stage:
		"chart":
			_text("30 日   /   档案馆送来的两张纸","北堤六号，到底是哪一处？","十三年前的井口图和今天的泵站图各写着一个六号。交接条只有五个字，「泵站收一童」。孩子从哪里出来的？","我先猜一次。查完一边，还可以绕到另一边，亲自推翻这个猜想。")
			_card()
			_legend("北边是泵站。南边是鸦嘴井。同一个地号，中间隔着一道墙。")
			_choice(0,"我猜是旧井，先去南边",send.bind("chart","mine"),true)
			_choice(1,"我猜是泵站，先去北边",send.bind("chart","pump"))
			_choice(2,"「收」只说接到孩子。两边都要查",send.bind("chart","unsure"))
		"route":
			_card("roll" if g.data.turn==7 else "case" if status.target=="counter" else "cover" if not status.chart and not state.has("chart") else "map","pump" if status.target=="north" else "mine" if status.target=="south" else "")
			var on_road:=not rides.is_empty()
			var copy:=("我签字问过印房，原样已封进柜子。要再看得申请副本。" if status.posted else "两处六号隔着一道墙。去北口得从墙东头绕，救生棚在码头南边。") if status.chart else "四一三号的字盘是分拣窗管的。只报编号就能查，不用交出任何人的私信。"
			if not on_road:
				if g.data.turn==2:copy="今晚轮值交班。明早八点十分，档案馆会把旧井的交接图送来。"
				elif state.has("cade"):copy="凯德认了试声。谁重投了信，得另查。点名那晚，别让回声替人答到。"
				elif state.has("test"):copy="我知道墙会传声。纪念夜听到答声时，先看看人是不是开了口。"
				else:copy="这班人已经走了。去手记翻看我亲自见过的事。"
			if g.data.turn==7:copy="点名册已经铺好。先回档案馆。"
			_text("步行路线   /   先看时辰","下一处去哪儿？" if on_road else "这一页先留在手记里",copy,"可以按 Q 跟路走，或按路程扣时赶到现场。" if on_road else "按 J 查下一件事，按 B 办理本章的交接。")
			_legend("每次确认赶路，怀表照常往前走，镇上其他人照常办事。")
			var k:=0
			if ops.has("chart"):
				_choice(k,"分开两张地号纸，先看交接条",change.bind("chart"),true)
				k+=1
			for r in rides:
				if k>=4:break
				_ride(r,k)
				k+=1
			if not k:_choice(0,"回到街上",g.open.bind(""),true)
		"travel":
			var r:=spot(preview)
			if not r:
				change("route")
				return
			_card("case" if preview=="counter" else "roll" if g.data.turn==7 else "cover" if preview=="desk" else "map","mine" if preview=="south" else "pump" if preview=="north" else "")
			_text("出发之前",r.name,"%d 米，步行约 %d 分钟。预计抵达 %s。"%[int(r.meters),int(r.minutes),r.arrival],"抵达后再决定做什么。这段路上发生的事，不能算我亲眼见过。")
			_legend("也可以只在街上指路。到地点按 Z。")
			_choice(0,"按路程赶到这里",send.bind("walk",preview),true).disabled=not r.allowed
			_choice(1,"我自己走，按 Q 为我指路",show_on_map.bind(preview))
			_choice(2,"换个地方",change.bind("route"))
		"arrival":
			var place:=spot(note)
			_text("已经抵达",place.get("name","现场"),"旧井一侧的铁皮下面垂着绳头。" if note=="south" else "传声管的铜口嵌在北墙上。" if note=="north" else "从救生棚的东门能望见码头。" if note=="shed" else "我走到值班的窗口前。","先看这里有什么，再决定该问谁。")
			_legend("按回车察看。离开这一页后也可按 Z 回来。")
			_choice(0,"到跟前看看",here.bind(note),true)
			_choice(1,"自己在附近走走",g.open.bind(""))

		"site":
			var k:="south" if ops.has("south") else "north"
			_text("北堤六号    /    现场",_side(k),"墙南的铁皮起了一道口子。风一吹，半截旗绳就搭在铁皮上。" if k=="south" else "北口露出一只铜喇叭。仔细看，管子弯进墙里，朝旧井那头去了。","留一分钟。配乐会停下，听见的轻重和先后也会写下来。")
			_legend("留意较轻的第一下，它和凑在耳边的响声，哪个先来？")
			_choice(0,"靠近听一遍    /    1 分钟",send.bind(k),true)
			_choice(1,"先看另一边的路线",change.bind("route"))
		"bank","rail":
			var k:=last
			var other:="north" if k=="south" else "south"
			_card("wave",k)
			_text(_side(k),"同一响声，怎么会有两次？","左边先擦了一声，轻而短。右边那一下迟了一点，响得多，余音还拖着。墙后又来一遍。" if k=="south" else "右边先擦，再从左边的铜口送回一声，响得像有人贴着我的耳朵。绳头还在晃。",
				"听起来离得近，发出声音的地方也一定近吗？" if not state.has(other) else "两处先后一样，方向却换了。可以试试堵住铜口。")
			_legend("上为左耳，下为右耳。亮线越高，声音越响。按回车可以再听。")
			if ops.has("test"):_choice(0,"我想试一试",change.bind("compare"),true)
			elif spot(other):_choice(0,"换到另一边听",journey.bind(other),true)
			else:_choice(0,"看看还有哪里能去",change.bind("route"),true)
			_choice(1,"再听一遍，不耗时",replay.bind(k))
		"compare":
			_card("wave","south" if spot("south").get("here",false) else "north")
			_text("维尔   /   做个小试验","堵住铜口，哪一声会停？","我把手掌悬在管口。风还在吹，旗绳还会碰到墙。如果响声来自管子，挡住它，就该少一声。","选一个猜想，再按住铜口试一分钟。猜错也可以改主意。")
			_legend("我在两头都听过了。可以在这里免费重听。")
			u.btn("墙南",148,597,150,replay.bind("south"),false,37,16)
			u.btn("北口",511,597,150,replay.bind("north"),false,37,16)
			_choice(0,"先响的轻声会停",send.bind("test","wall"))
			_choice(1,"迟来的大声会停",send.bind("test","tube"),true)
			_choice(2,"还拿不准，先试试看",send.bind("test","unsure"))
		"correct":
			_card("wave","shut")
			art.muted=true
			var head:String={"wall":"我猜反了，轻声还在","tube":"果然，贴耳的那声停了","unsure":"只剩旗绳拍铁皮的轻响"}.get(state.get("reading",""),"")
			_text("维尔   /   验证过的事",head,"松开手，迟来的大声又响了。管子把远声送到了近处。「泵站收一童」只能说当年有人在泵站接到孩子，不能证明他从那里爬了出来。",
				"等等。旗绳白布下系着一只小鞋，水手却在声音最响的那边找人。" if ops.has("call") else "这解释了一种误认。东街门里的声音是谁的，我还没法断定。")
			_legend("我当时先认定是旧井，证据还不够。" if state.guess=="mine" else "我把收留当成了出口。纸上从没这样写过。" if state.guess=="pump" else "交接条没写出口。把这处空白留给亲历者。")
			if ops.has("call"):_choice(0,"叫水手循绳去找    /    2 分钟",send.bind("call"),true)
			else:_choice(0,"查看下一处",change.bind("route"),true)
			_choice(1,"再听堵住铜口后的声音",replay.bind("shut"))
			var side:String=state.get("side","north")
			_choice(2,"松开手，再听北口" if side=="north" else "松开手，再听墙南",replay.bind(side))
			if ops.has("call"):_choice(3,"先不叫人，留在现场",g.open.bind(""))
		"supply":
			_card("map")
			_text("水手   /   解缆前","「原来在背风那一边！」","水手顺着白布望了一眼，转身招呼同伴去放小艇。「您要想知道人找着没有，午后上救生棚来。别在这里喊了，底下听得见。」","十三点至十八点，码头往南的救生棚东门。早去可以等船。")
			_legend("我把见到的事告诉了能下水的人。小艇还没回来。")
			_choice(0,"去救生棚东门",journey.bind("shed"),true)
			_choice(1,"稍后再去，先看手记",g.open.bind("notes"))

func shed_page()->void:
	match stage:
		"boat":
			_text("北堤   /   救生棚","船还没回来","门口搭着半幅没补完的帆。救生艇十三点靠岸。我要是留在这儿等，别处的约见也会照常过去。","想去办别的事，十八点前还能回来。")
			_legend("等候会把怀表拨到十三点。先按 C 看今天还有哪些约见。")
			_choice(0,"留在门口等到十三点",send.bind("wait"),true)
			_choice(1,"打开怀表，先看还有什么事",g.open.bind("hours"))
			_choice(2,"晚些再来",g.open.bind(""))
		"rescue":
			_text("北堤   /   救生棚东门","那只鞋在门口","小艇拴在堤下。门槛上的一只湿鞋，和白布下那只刚好是一双。有人在屋里叫我进去。","进去听三分钟。我可以听他们怎么说，不能替他们作决定。")
			_legend("救生棚就在眼前。我还没见到被救的人。")
			_choice(0,"进去看看    /    3 分钟",send.bind("child"),true)
			_choice(1,"先走开",g.open.bind(""))
		"child":
			_text("多萝西娅·派克   /   缝帆工","「先把毯子裹好。」","孩子紧紧揪住毯角。「他们说救了我，我以后就得留在这儿。我能先回家问问吗？」\n派克把鞋挪到炉边。「来，跟我说，『请您明天再问我。』」","有人从门口过来，低下身和孩子说话。")
			_legend("我听见了孩子自己的话。谁也没有答应替他把一生交出去。")
			_choice(0,"听听来人的回答",change.bind("tomorrow"),true)
		"tomorrow","challenge":
			_text("阿贝尔·凯德   /   退役船医","「请您明天再问我。」","医生也跟着念了一遍。孩子没笑。他又念了一遍，故意把「您」念成「你」。这回孩子纠正了他。\n「好，今天先回家。」",
				"乔尔说借条上签的是这个名字。现在，我有一件具体的事可以问。" if ops.has("cade") else "医生的名字我记下了。若想问他和门牌的关系，得先找经手人。")
			_legend("他肯等孩子想好再答。到了另一户人家的门口，他也这么做了吗？" if ops.has("cade") else "我知道了这位医生怎样对待孩子，别的事还得另查。")
			if ops.has("cade"):_choice(0,"问他为何准许拿住户试声    /    2 分钟",send.bind("cade"),true)
			elif spot("counter"):_choice(0,"去分拣窗核对出借人",journey.bind("counter"),true)
			_choice(1,"不当着孩子的面问了",g.open.bind(""))
		"cade":
			_text("阿贝尔·凯德   /   我只报了退件号","「是我签的。门里不能没人。」","「大雾天，艇上听见岸上说『到了』，就会收缆。那一声要是管子送回来的呢？我让他们隔户试。吩咐过，不许叫真名。」\n他看了眼炉边的鞋。「你说谁又把信送出去了？」","他认了试声许可。谁恢复了投递，他换了个问法。")
			_legend("他怕下次有人白白留在水里，却拿一户毫不知情的人试了办法。")
			_choice(0,"把承认的事和避开的问题分开记",change.bind("statement"),true)
		"statement","memory":
			_card("roll")
			_text("救生棚   /   维尔手记","我亲耳听到的话","凯德准许隔户试声。乔尔经手的是字盘，医生签的是借条。信封重新出现在邮袋里，仍缺一个经手人的解释。" if stage=="statement" else "孩子说想先回家问问。派克把湿鞋放在炉边，教他怎么把答复留到明天。凯德照着孩子的话，又说了一次。","点名那晚，我得给答话的人也留出这点工夫。")
			_legend("我没有在这一页写下孩子的姓名。")
			_choice(0,"把手记合上",g.open.bind(""),true)
			_choice(1,"J   看还有谁在等我",g.open.bind("notes"))

func roll_page()->void:
	match stage:
		"gates":
			_card("roll")
			_text("纪念夜   /   档案馆","把门留给谁？","爱德华收下请柬来到了档案馆。他还没有说要不要应到。门外站着一条街的人。","开门，乡亲能听见。闭门，只有见证人留在房里。之后仍可请旁听的人出去。")
			_legend("确认门内有谁，再把笔放在空格上。")
			_choice(0,"闭门，只留下见证者",begin.bind(0),true)
			_choice(1,"开门，请乡亲旁听",begin.bind(1))
		"heard","identify","wait":
			var echo:bool=status.get("interruption",false)
			if stage=="heard":
				_text("点名席   /   灯下","「到。」" if echo else "他没有开口",
					"响声挨着我耳根。我的笔尖已经碰到了纸。可对面那个人嘴唇还抿着，一只手按在喉咙上。「维尔，先别写。」" if echo else "门外的人挤上台阶。爱德华碰了碰自己的喉咙，又看了一眼名册。「容我想一想。」",
					"我在北堤听过这样的远近。得分清声音从哪边来。" if status.learned and echo else "答不答是他的事。笔在我手里。")
			elif stage=="identify":
				_text("点名席   /   停笔辨声","声音从哪一边来？","我按住桌沿的铜口。木头里那点颤动断了。爱德华这才抬头。「前一声，您别算在我头上。」" if echo and status.learned else "我请屋里的人先别说话。隔着桌子，爱德华看着我。「您得等我自己说。」",
					"我分清了回响。它不能替他答到。" if echo else "房里安静下来，他还在斟酌。")
			else:
				_text("点名席   /   给他一点时间","「那一年，是我说的。」","「我说他马上就上来。看守转过去，喊的是『他说他马上就上来』。我追了两步，想让他听清楚。」\n爱德华把一根手指按在「他」字上。「这里，能不能改成『我』？」","只改他愿意纠正的那一句，是否应到仍由本人决定。")
			_legend("门已关上，见证人留下。" if state.gate=="private" else "门开着，镇民仍在旁听。")
			if stage=="wait":
				_choice(0,"按他的意思改成「我」，听他自己说",send.bind("finish","wait"),true)
			else:
				_choice(0,"停笔，等他自己说",pause_here,true)
			if ops.has("listen") and stage!="wait":_choice(1,"先辨一辨声音的来处",send.bind("listen"))
			elif state.gate=="public":_choice(1,"请乡亲先出去，闭门再等",send.bind("finish","private"))
			if state.gate=="public" and ops.has("listen") and stage!="wait":_choice(2,"请乡亲先出去，闭门再等",send.bind("finish","private"))
			_choice(3,"到这里为止，允许他不回答",change.bind("incident"))
		"incident":
			_card("roll")
			_text("点名席   /   收笔之前","这格要怎样留给他？","「我可以不答吗？」\n我把笔搁到一旁。公账仍交回值房。今晚若就此收笔，两口钟的契约会留下来。","两种选择都不会记成应到。只影响这一页的保管。")
			_legend("旧案凭据、本人意愿和井下十三人的处境，要分别记。")
			_choice(0,"留空，收回点名册",send.bind("finish","omit"))
			_choice(1,"取下这一页，交还给他",send.bind("finish","return"))
			if state.has("pause") and not state.recalled:
				_choice(2,"接受他的决定，收笔",send.bind("finish","wait"),true)
			else:_choice(2,"我愿意再等一等",change.bind("heard"),true)

func pause_here()->void:
	if state.has("pause"):change("wait" if state.recalled else "incident")
	else:send("pause")

func after()->String:
	var v:Dictionary=g.data.get("voiceAfter",{})
	if not v:return ""
	var review:="公账足以申请重查。" if v.review else "旧案还缺公账凭据。"
	var line:="那一页交还给了本人。" if v.closing=="return" else "答声一栏留空。" if v.closing=="omit" else "他亲口应了。" if v.responds else "等到最后，他也没有应。"
	return review+line+"\n"+"井下十三人该怎么办，留到明早再查。"
