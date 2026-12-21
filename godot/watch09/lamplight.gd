extends RefCounted

const Interior=preload("res://watch09/lamproom.gd")
const NAMES={"guest":"黛尔旅店二楼","duty":"档案馆值宿室","shelter":"教区收容舍"}
const BUSINESS=["room","study","bed","dusk","dream","wake","room_detail","plans","people","bedtime","lodgings","filed"]
const ICONS=["desk","study","bed","door","chest","books","fire","window"]
const OBJECTS=["书桌","研究圆桌","床铺","房门","旅行箱","书架","壁炉","窗户"]
var scene
var selection:=""
var study_page:=0
var people_page:=0
var bedtime:={}
var alarm_h:=7
var alarm_m:=30
# The camera is fixed. Match the silhouettes in the 1440 × 900 UI canvas,
# leaving the floor and the gaps between objects inert.
const TARGETS=[
	Rect2(595,396,234,133),Rect2(334,523,390,198),Rect2(961,426,401,166),
	Rect2(959,214,216,193),Rect2(876,604,287,183),Rect2(291,204,178,242),
	Rect2(21,425,304,242),Rect2(528,179,248,198)]
var foot:Label
var last_note:=""
var aside:=""
var arrival:=""

func inside(g)->bool:
	return not g.data.get("lamp",{}).get("room","").is_empty()

func reset()->void:
	selection=""
	study_page=0
	people_page=0
	bedtime={}
	last_note=""
	if scene:scene.visible=false

func go(g,key:String,args:={})->void:
	if g.busy and not g.sent.get("type","") in ["pulse","step"]:return
	var cmd:={"type":"lodging","op":key}
	cmd.merge(args)
	g.send(cmd)

func show_room(g)->void:
	g.field.visible=false
	if g.data.lamp.room=="guest":
		if not scene:
			scene=Interior.new()
			g.add_child(scene)
			scene.build()
		scene.visible=true
		scene.cam.current=true
		scene.refresh(g.data)
	elif scene:scene.visible=false

func page_change(g,pg:String)->void:
	if pg!="lodgings":arrival=""
	if inside(g) and g.active and not pg in ["film","restart"]:
		show_room(g)
	else:
		if scene:scene.visible=false
		if g.active and pg!="film" and g.field.built:
			g.field.visible=true
			if pg!="overlook":g.field.cam.current=true

func response(g,cmd:Dictionary)->void:
	var op:String=cmd.op
	g.pace=1
	g.cue("stamp" if op in ["lock","file"] else "paper",-12.)
	match op:
		"file":
			g.open("filed")
		"enter":
			last_note=""
			g.wards.pin=""
			g.tide.pinned=false
			g.works.pinned=false
			g.cape.pinned=false
			g.yard.pinned=false
			g.open("room")
		"leave":
			g.field.warp(g.data.where)
			g.field.stand(Vector2(g.data.body.x,g.data.body.z))
			if g.field.Plan.on_stair(g.field.feet):g.field.cam.rotation=Vector3(-.38,g.field.Plan.STAIR_YAW,0)
			g.field.set_crouched(false)
			g.old_feet=g.field.feet
			g.field.town.set_clock(g.visual_ms)
			g.field.town.set_night(g.data.lamp.afterHours)
			g.open("")
			if g.data.lamp.plan:g.ui.notice("手记已标出下一站。按 Q 转向，M 看街图。",4.)
		"lock":
			last_note="门闩扣好了。现在可以进行私密研究。" if g.data.lamp.locked else "房门已解锁。"
			g.open("room")
		"pin":
			last_note="已标出下一站    /    "+g.data.lamp.plan.title if g.data.lamp.plan else "已收起路标，仍可查阅手记。"
			g.open("room" if inside(g) else "")
			if not inside(g) or g.data.lamp.room!="guest":g.ui.notice(last_note)
		"study":
			selection=cmd.id
			g.open("study")
		"sleep":
			bedtime={}
			last_note=""
			g.open("dream" if g.data.lamp.prompt else "wake")
		"postpone":
			last_note="黄印还在。下次休息前，可以再回应维尔。"
			g.open("room")
		"shelve":
			last_note="拓图封好。神性负荷减轻了一层。"
			g.open("room")
		"dusk":
			g.open("people")
			g.ui.notice("已到晚上九点。看看白天收到的回条。")
		"ward":
			last_note="逆潮印已系好。下一次长睡受它保护。"
			g.open("room")

func key(g,k:int)->bool:
	if not g.data.has("lamp"):return false
	if k==KEY_N and g.page in ["","notes","book","filed","report","map"] and not g.yard.inside(g):
		g.open("lodgings")
		return true
	if g.page=="room":
		if k>=KEY_1 and k<=KEY_8:item(g,ICONS[k-KEY_1])
		elif k==KEY_J:item(g,"desk")
		elif k==KEY_B and g.data.lamp.room!="shelter":item(g,"study")
		elif k==KEY_N:go(g,"leave")
		elif k==KEY_P:g.open("pause")
		else:return false
		return true
	return false

func back(g)->bool:
	if not g.page in BUSINESS:return false
	if g.page=="people" and g.data.get("route"):
		g.open("credits")
		return true
	if g.page=="room":g.open("pause")
	elif g.page=="dream":go(g,"postpone")
	elif g.page=="bedtime":g.open("bed")
	elif g.page=="plans":g.open("people")
	elif g.page=="lodgings" and g.data.lamp.filed:g.open("")
	else:g.open("room" if inside(g) else "")
	return true

func page(g,ui)->void:
	match g.page:
		"lodgings":lodgings(g,ui)
		"filed":filed(g,ui)
		"room":room(g,ui)
		"study":study(g,ui)
		"room_detail":detail(g,ui)
		"bed":sleep_menu(g,ui)
		"bedtime","dusk":confirm_sleep(g,ui)
		"dream":dream(g,ui)
		"wake":wake(g,ui)
		"people":people(g,ui)
		"plans":plans(g,ui)

func mapped(g,place:String)->void:
	arrival={"market":"guest","desk":"duty","chapel":"shelter"}.get(place,"")
	g.open("lodgings")

func lodgings(g,ui)->void:
	var d:Dictionary=g.data
	ui.panel("今夜，在哪儿落脚？","维尔的住处    /    "+d.time,190,1060)
	if d.turn>=7:
		ui.label("点名已经开始。先回档案馆决定谁能听见那个名字。",235,295,923,142,25)
		ui.btn("返回街面",235,560,923,g.back)
		return
	var facts:Array=[
		["guest","梨市楼上，维尔租下的客房。可闩门、做实验，也能安稳睡觉。"],
		["duty","守夜人会进出。可比对纸面证物，不能举行仪式。"],
		["shelter","教区提供通铺。可以小睡或过夜，不能摊开私人材料。"]]
	for i in 3:
		var id:String=facts[i][0]
		var y:int=277+i*116
		var b:Button=ui.btn(NAMES[id],236,y,298,go.bind(g,"enter",{"room":id}),arrival==id,71,23)
		if d.has("ward"):
			var q:Dictionary=d.ward.doors[id]
			b.disabled=not g.wards.ready or not q.allowed
			ui.label(facts[i][1],572,y-5,615,49,18)
			var label:String=(g.wards.price(g,id) if q.allowed else g.wards.text(g,"common.declare")) if g.wards.ready else "…"
			if d.has("folio") and g.wards.ready and q.allowed:label+="   /   "+ui.watch.timepiece.return_note(id)
			ui.label(label,572,y+43,615,36,16,ui.SEA)
		else:ui.label(facts[i][1],572,y,615,74,21)
		ui.rect(236,y+91,953,1,Color("354e4c"))
	if d.has("folio"):
		ui.watch.timepiece.suite()
		return
	ui.label("按路程计时。也可按 I 标出旅店外梯，自己走上二楼。" if d.has("ward") else "赶路用一分钟。进屋后，整理笔记不走时，研究和睡眠会消耗时间。",236,633,946,53,19,ui.SEA)
	var note:String=d.lamp.due
	if d.turn<2:note="退信还没投妥。可以查资料，等收到回执才能休息。"
	if not note:note="离开客房回到二楼平台，沿木梯下楼。整理笔记不走时。" if d.has("ward") else "离开客房回梨市。离开另两处，分别回档案馆和圣维尔堂。"
	ui.label(note,236,689,946,64,19,ui.GOLD)

func filed(g,ui)->void:
	var d:Dictionary=g.data
	ui.panel("这一天还没有结束","已交卷    /    "+d.time)
	ui.label(d.lamp.filing,329,252,772,85,25,ui.PAPER)
	var words:String=d.lamp.due
	if not words:words="街上的人照常换班。趁天色还早，可以再查一件事。" if d.turn==2 else "夜里仍有人当班。现在回房也可以静下来理一理线索。"
	ui.label(words,329,339,772,71,20,ui.SEA)
	ui.btn("留在街上，继续调查",329,439,775,g.open.bind(""))
	ui.btn("去住处    /    研究、整理或睡眠    N",329,503,775,g.open.bind("lodgings"))
	if d.turn==6:
		ui.label("等待会错过沿途的见闻与晚间试铃。点名时须在档案馆。",329,638,772,89,19,ui.GOLD)
		var cmd:={"type":"wait","until":"next"}
		ui.btn("原地等到 23:58    /    纪念点名",329,568,775,ui.watch.timepiece.leaving.bind(cmd,int(d.deadline.atMs)) if d.has("folio") else g.send.bind(cmd))
	else:
		ui.btn("在手记里选下一站",329,568,775,g.open.bind("plans"))
		ui.label("回房后选床铺，可直接整理到睡前，次晨再出门。",329,638,772,89,19,ui.GOLD)

func item(g,id:String)->void:
	last_note=""
	var s:Dictionary=g.data.lamp
	if id=="desk":
		people_page=0
		g.open("people")
	elif id=="bed":
		g.open("bed")
	elif id in ["study","books"] and s.room!="shelter":
		selection=""
		study_page=0
		if id=="books":
			for j in s.studies.size():
				if s.studies[j].done:
					selection=s.studies[j].id
					study_page=int(j/6)
					break
		g.open("study")
	elif id=="door" and s.room=="guest":go(g,"lock")
	elif s.room=="guest":
		aside=id
		g.open("room_detail")
	else:g.ui.notice("这间屋里没有这件家具。")

func _band(ui,x:int,y:int,w:int,h:int,c:=Color("081518df"))->void:
	ui.rect(x,y,w,h,c)
	ui.rect(x,y,3,h,ui.GOLD)

func _ready_studies(s:Dictionary)->int:
	return s.studies.filter(func(r):return not r.done and not r.reason).size()

func shared_room(g,ui)->void:
	var d:Dictionary=g.data
	var s:Dictionary=d.lamp
	var rest:bool=s.room=="shelter"
	ui.panel(NAMES[s.room],"歇脚处    /    "+d.time)
	ui.label("灯已熄了一半。邻床的人在梦里数着潮声，维尔把箱子推到床底。" if rest else "门外值班人在交接钥匙。维尔把纸摊在灯下，没碰那卷红线。",329,265,772,104,23)
	ui.btn("翻手记，安排下一站",329,385,775,item.bind(g,"desk"))
	if not rest:ui.btn("书桌    /    纸面研究",329,448,775,item.bind(g,"study"))
	else:ui.label("通铺没有足够的隐私，不能研究。",329,443,775,63,19,ui.GREY)
	ui.btn("床铺    /    小睡或过夜",329,511,775,item.bind(g,"bed"))
	ui.btn("离开住处    N",329,574,775,go.bind(g,"leave",{}))
	ui.label(status(s),329,651,775,84,19,ui.SEA)

func status(s:Dictionary)->String:
	return "身体疲劳 %d    ·    精神疲劳 %d    ·    神性负荷 %d / 4"%[int(s.body),int(s.mind),int(s.load)]

func room(g,ui)->void:
	var d:Dictionary=g.data
	var s:Dictionary=d.lamp
	if s.room!="guest":
		shared_room(g,ui)
		return
	_band(ui,36,32,471,91)
	ui.label("黛尔旅店  ·  二楼客房",58,40,395,42,26,ui.PAPER,false,true)
	ui.label(d.time+"    /    "+("已闩门" if s.locked else "门未闩")+"    ·    "+("逆潮印" if s.ward else "室内停表"),58,79,445,33,18,ui.SEA)
	ui.btn("离开住处   N",1181,33,178,go.bind(g,"leave",{}),false,46,18)
	ui.btn("Ⅱ",1363,33,52,g.open.bind("pause"),false,46,18)
	# A small numbered brass pin on each actual world object. Keep the
	# sightline clear and expose the full description only on hover.
	var labels:=["手记","研究","休息","开锁" if s.locked else "闩门","证物","笔记","门印","看海"]
	for i in ICONS.size():
		var area:Rect2=TARGETS[i]
		var target:=Button.new()
		target.position=area.position
		target.size=area.size
		target.focus_mode=Control.FOCUS_NONE
		target.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
		for key in ["normal","hover","pressed","focus","disabled"]:
			target.add_theme_stylebox_override(key,StyleBoxEmpty.new())
		target.mouse_entered.connect(describe.bind(g,i))
		target.mouse_exited.connect(describe.bind(g,-1))
		target.pressed.connect(item.bind(g,ICONS[i]))
		ui.body.add_child(target)
	for i in 8:
		var id:String=ICONS[i]
		var p:Vector2=scene.cam.unproject_position(scene.to_global(scene.markers[id]))
		var point:=Vector2(clampf(p.x-51,30,1300),clampf(p.y-14,148,724))
		var c:Button=ui.btn("%d   %s"%[i+1,labels[i]],roundi(point.x),roundi(point.y),112,item.bind(g,id),false,38,16)
		c.add_theme_stylebox_override("normal",ui.box(Color("11191dda"),Color("eebf79")))
		c.mouse_entered.connect(describe.bind(g,i))
		c.mouse_exited.connect(describe.bind(g,-1))
	_band(ui,36,792,1105,78)
	foot=ui.label("",60,795,1051,39,20,ui.PAPER)
	ui.label(status(s),60,833,1009,33,17,ui.SEA)
	if d.turn==2 and s.filed and d.nowMs<75600000:
		ui.btn("整理到 21:00",1159,792,246,g.open.bind("dusk"),false,78,20)
	else:ui.btn("设闹钟，休息",1159,792,246,item.bind(g,"bed"),false,78,20)
	describe(g,-1)

func describe(g,i:int)->void:
	if not is_instance_valid(foot) or g.page!="room":return
	var s:Dictionary=g.data.lamp
	if i<0:
		foot.text="点家具或按数字键。先翻手记，或去圆桌比对今天带回的证物。"
		if s.overnight:foot.text="已经交卷。可先研究，或在床边选择「睡到明早」。"
		elif g.data.turn==6:foot.text="今晚 23:58 要到档案馆主持点名。留意回程时间。"
		if last_note:foot.text=last_note
		return
	var info:=["查看收到的回条，把想追的事记进明天的计划。",
		"摊开材料。眼下可以完成 %d 项研究。"%_ready_studies(s),
		"小睡、设闹钟，或在交卷后休息到明早。","闩好门才能进行涉及神性的研究。",
		"查看已取得的实物和回执。","回看已完成的研究笔记。","读懂逆潮纹，再给房间布置一道门印。","看北堤的灯，核对下一次交接时间。"]
	foot.text=OBJECTS[i]+"    /    "+info[i]

func detail(g,ui)->void:
	var d:Dictionary=g.data
	var s:Dictionary=d.lamp
	ui.panel(OBJECTS[ICONS.find(aside)],"黛尔旅店    /    "+d.time)
	if aside=="chest":
		ui.label("维尔留下的是拓记和回联。原件仍在各自的收件人手里。",329,259,767,76,22,ui.GREY)
		var items:Array=[]
		for id in d.marks:items.append({"wax":"七枝灯印的描图","number":"四一三号的穿孔拓记","tide":"封蜡下的逆潮纹"}[id])
		if d.dossier.size()>=4:items.append("诺亚的四道交接记录")
		if d.turn>=2:items.append("邮局的投递回执")
		if d.yard.item and not d.yard.delivered:items.append("退盘单" if d.yard.item=="receipt" else "反字拓纸")
		if d.hasBell:items.append("守钟人的证词")
		if not items:items.append("箱子是空的。先到档案馆验信。")
		ui.label("\n".join(items),329,326,766,220,20)
		if s.load>0:
			var title:="封存拓图    /    30 分钟，减轻一层负荷"
			if s.shelved:title="今日已经封存过一次拓图"
			elif not s.locked:title="先闩好门，再封存拓图"
			elif not s.canShelve:title="交接在即，来不及封存"
			ui.btn(title,329,582,776,go.bind(g,"shelve",{})).disabled=not s.canShelve
		ui.btn("在研究桌上比对",329,679,776,item.bind(g,"study"))
	elif aside=="fire":
		ui.label("逆潮印",329,264,767,69,27,ui.GOLD)
		var ready:bool=s.studies.any(func(a):return a.id=="wave" and a.done)
		var knot:bool=s.studies.any(func(a):return a.id=="knot" and a.done)
		ui.label("门印只护住下一次长睡。拦不住人的追查，也不会收回已经发出的警告。",329,338,762,116,22)
		var why:="门印已经生效。" if s.ward else "先到研究桌，读懂逆潮纹的方向。" if not ready else "先闩好房门。" if not s.locked else "线头辨认完毕，不增加负荷。" if knot else "布印将增加一层神性负荷。"
		if not s.ward and not knot and s.load>=4:why="负荷过重，先去旅行箱封存拓图"
		ui.label(why,329,478,765,68,20,ui.SEA)
		ui.btn("系上逆潮印    /    15 分钟",329,597,775,go.bind(g,"ward",{})).disabled=s.ward or not ready or not s.locked or s.load>=4 and not knot
	else:
		ui.label("北堤的灯映在水上。今晚，镇上还有人醒着。" if s.afterHours else "梨市散了雾。两条货船在北堤外等着进港。",329,263,767,84,24)
		ui.label("下一次交接    /    "+d.deadline.time,329,377,761,67,24,ui.GOLD)
		ui.label(s.due if s.due else "在这里能分辨灯火。要看清谁在行动，得亲自到场。",329,471,764,102,20,ui.SEA)
		ui.btn("离开住处",329,623,775,go.bind(g,"leave",{}))

func select(g,id:String)->void:
	selection=id
	g.ui.show_page(g.page)

func change_studies(g,n:int)->void:
	study_page=clampi(study_page+n,0,1)
	selection=""
	g.ui.show_page(g.page)

func study(g,ui)->void:
	var s:Dictionary=g.data.lamp
	var list:Array=s.studies
	ui.panel("研究笔记","圆桌    /    "+g.data.time+"    ·    "+("已闩门" if s.locked else "门未闩" if s.room=="guest" else "共用值房"),126,1188)
	var sub:Array=list.slice(6*study_page,6*study_page+6)
	var rows:Array=sub.filter(func(a):return a.id==selection)
	var row:Dictionary=sub.front() if not rows else rows.front()
	for i in sub.size():
		var entry:Dictionary=sub[i]
		var title:String=("✓    " if entry.done else "◇    " if entry.available and not entry.reason else "·    ")+entry.title
		var b:Button=ui.btn(title,168,259+i*63,366,select.bind(g,entry.id),entry.id==row.id,53,19)
		if not entry.available:b.add_theme_color_override("font_color",ui.GREY)
	ui.btn("上一页",168,662,173,change_studies.bind(g,-1),false,47,18).disabled=study_page==0
	ui.btn("下一页",358,662,176,change_studies.bind(g,1),false,47,18).disabled=study_page==1
	ui.label("%d / 2    ·    已记下 %d 项"%[study_page+1,int(s.notes)],170,715,354,51,17,ui.SEA)
	ui.rect(568,261,1,482,Color("49635e"))
	ui.label(row.title,606,257,656,60,28,ui.GOLD,false,true)
	ui.label("所需    /    "+row.need,606,326,646,75,20,ui.GREY)
	if row.done:
		ui.label(row.result,606,416,651,161,23)
		var leads:Array=s.plans.filter(func(p):return p.id=="ask"+row.id)
		ui.label("已记在手记里。可当面追问相关人物。" if leads else "已完成。回看笔记不消耗时间。",606,599,633,80,19,ui.SEA)
		if leads:ui.btn("标记下一站    /    "+leads.front().title,606,689,634,go.bind(g,"pin",{"id":leads.front().id}))
		else:ui.btn("选择下一站",606,689,634,g.open.bind("plans"))
	else:
		var rule:="这是纸面比对。不会消耗余墨。"
		if row.cost>0:rule="需要闩门。完成后增加 %d 层神性负荷。"%int(row.cost)
		elif row.cost<0:rule="需要闩门。完成后消退一层神性负荷。"
		ui.label(rule,606,411,638,98,21)
		ui.label(row.reason if row.reason else ("疲劳让研究更费时。" if s.mind>=68 or s.body>=80 else "完成后可反复查阅。"),606,507,650,70,20,ui.GOLD)
		ui.label(status(s),606,586,646,60,17,ui.SEA)
		if row.reason=="先闩好门":ui.btn("闩好门",606,677,636,go.bind(g,"lock",{}))
		else:ui.btn("开始研究    /    %d 分钟"%int(row.minutes),606,677,636,go.bind(g,"study",{"id":row.id}),false).disabled=not row.reason.is_empty()

func turn_people(g,n:int)->void:
	people_page=maxi(0,people_page+n)
	g.ui.show_page("people")

func history(g)->void:
	people_page=0
	g.open("people")

func handover(g,ui)->void:
	ui.panel("点名前的最后几张回条","手记    /    今夜仍需你亲自决定"+"    ·    "+g.data.time,184,1072)
	var people:Array=g.data.lamp.people
	var y:=252
	for key in ["otto","lin","press","ada","nora","hermann","martha"]:
		var ix:=people.find_custom(func(r):return r.id==key)
		if ix<0:continue
		ui.label(people[ix].who,228,y,261,95,19,ui.GOLD)
		ui.label(people[ix].line,502,y,704,95,19,ui.PAPER)
		y+=110
		if y>=582:break
	ui.label(ui.task(),228,595,976,64,21,ui.SEA)
	ui.btn("翻看三日人物回条",228,698,424,history.bind(g))
	if g.data.where=="desk":ui.btn("翻开《未定稿》",667,698,537,g.book)
	else:ui.btn("去档案馆主持点名",667,698,537,ui.choose.bind("desk"))

func people(g,ui)->void:
	var sealed:bool=g.data.has("receipts")
	var s:Dictionary=g.data.get("lamp",{})
	ui.panel("他们后来怎样了","私人手记    /    只记你收到的消息",187,1066)
	var rows:Array=g.data.receipts.duplicate() if sealed else s.people.duplicate()
	rows.reverse()
	people_page=clampi(people_page,0,maxi(0,int((rows.size()-1)/3)))
	if not rows:
		ui.label("还没有回音。先弄清托马斯的退信为什么还在投递。",232,280,929,161,23)
	for i in 3:
		var idx:=i+3*people_page
		if idx>=rows.size():break
		var row:Dictionary=rows[idx]
		ui.label(row.who+"    /    "+row.source,232,250+i*128,941,40,21,ui.GOLD)
		ui.label(row.line,232,290+i*128,952,75,20)
	if not sealed and g.data.turn<7:ui.label("当前计划    /    "+(s.plan.title if s.plan else "尚未选下一站"),232,642,948,48,20,ui.SEA)
	ui.btn("前页",233,706,126,turn_people.bind(g,-1)).disabled=people_page==0
	ui.btn("后页",364,706,126,turn_people.bind(g,1)).disabled=rows.size()<=3*(people_page+1)
	if sealed:
		ui.btn("回到卷尾",521,706,671,g.open.bind("credits"))
		return
	if g.data.turn==7:ui.btn("翻开《未定稿》",521,706,405,g.book)
	else:ui.btn("选择下一站",521,706,405,g.open.bind("plans"))
	if inside(g):ui.btn("去休息",947,706,245,item.bind(g,"bed"))
	else:ui.btn("查看来函   R",947,706,245,g.open.bind("agency"))

func plans(g,ui)->void:
	var s:Dictionary=g.data.lamp
	ui.panel("我想先查哪一件？","手记    /    只标路线，不替你赴约或签字",188,1064)
	var cols:int=2 if s.plans.size()>7 else 1
	for i in s.plans.size():
		var p:Dictionary=s.plans[i]
		var chosen:bool=s.plan!=null and s.plan.id==p.id
		ui.btn(("✓    " if chosen else "")+p.title,232+(i%cols)*486,251+int(i/cols)*54,958 if cols==1 else 472,go.bind(g,"pin",{"id":p.id}),chosen,47,19)
	ui.btn("清除路标，恢复调查建议",232,690,958,go.bind(g,"pin",{"id":"none"}),false,47,19)

func _time(t:int)->String:
	return "%02d:%02d"%[int(t/60)%24,t%60]

func _daytime(ms:int)->String:
	return "%d 日  "%(29+int(ms/86400000))+_time(int(ms/60000))

func adjust(g,amt:int)->void:
	var v:=posmod(alarm_h*60+alarm_m+amt,1440)
	alarm_h=int(v/60)
	alarm_m=v%60
	g.ui.show_page("bed")

func prepare(g,mode:String)->void:
	bedtime={"mode":mode}
	if mode=="alarm":bedtime.wake=alarm_h*60+alarm_m
	g.open("bedtime")

func sleep_menu(g,ui)->void:
	var d:Dictionary=g.data
	var s:Dictionary=d.lamp
	ui.panel("让维尔睡一会儿","床头怀表    /    "+d.time)
	ui.label(status(s),328,250,781,51,20,ui.SEA)
	if not s.canSleep:
		ui.label("先等投递回执，再安排休息。整理手记不会让怀表走动。",329,347,773,145,24)
		ui.btn("离开住处",329,567,776,go.bind(g,"leave",{}))
		return
	ui.label("最迟醒来    /    "+_daytime(s.wake),329,308,777,52,21,ui.GOLD)
	var left:int=int(s.wake)-int(d.nowMs)
	ui.btn("小憩    /    20 分钟",329,375,378,prepare.bind(g,"nap")).disabled=left<1200000
	ui.btn("睡一阵    /    90 分钟",722,375,383,prepare.bind(g,"cycle")).disabled=left<5400000
	for i in 4:
		ui.btn(["− 1 h","− 10 m","+ 10 m","+ 1 h"][i],[329,444,881,996][i],447,109,adjust.bind(g,[-60,-10,10,60][i]),false,48,19)
	ui.label(_time(alarm_h*60+alarm_m),579,439,279,64,31,ui.PAPER,true,true)
	ui.btn("按闹钟起床",329,515,776,prepare.bind(g,"alarm"),false,45,19)
	if s.overnight:
		ui.btn("整理后睡到明早    /    "+_daytime(s.wake),329,581,776,prepare.bind(g,"morning"),true,55)
		ui.label("睡前和醒来各留一页。睡眠无法补墨，也不会清除神性负荷。",329,658,775,93,19,ui.GREY)
	elif d.turn in [2.,5.]:
		ui.label("想睡到第二天，先出门在《未定稿》里决定如何处理账目或证言。",329,580,775,92,19,ui.GOLD)
		ui.btn("离开住处",329,687,776,go.bind(g,"leave",{}))
	else:ui.label("下一次决定尚未办妥。请在截止前醒来。",329,599,775,104,20,ui.GREY)

func confirm_sleep(g,ui)->void:
	var d:Dictionary=g.data
	var s:Dictionary=d.lamp
	var now:=int(d.nowMs)
	var finish:=75600000
	var later:bool=g.page=="dusk"
	ui.panel("收拾到晚上？" if later else "熄灯以前","床头怀表    /    "+d.time)
	if not later:
		match bedtime.mode:
			"nap":finish=now+1200000
			"cycle":finish=now+5400000
			"alarm":
				finish=int(now/86400000)*86400000+int(bedtime.wake)*60000
				if finish<=now:finish+=86400000
			"morning":finish=int(s.wake)
	var wait:int=finish-now
	var skip:bool=not later and bedtime.mode=="morning" and wait>32400000
	var invalid:bool=finish>int(s.wake) or wait<60000 or not later and bedtime.mode=="alarm" and wait>36000000
	ui.label(("整理到    " if later else "起床    ")+_daytime(finish),328,264,778,67,28,ui.GOLD)
	var info:="时间继续往前。错过的见闻只能等回条。"
	if skip:info="整理到 "+_daytime(finish-32400000)+"，再睡九小时。其间的交接照常发生。"
	elif not later:info="休息 %d 分钟。镇上仍会换班，已约好的人也会离开。"%int(wait/60000)
	if invalid:info="请把闹钟拨到十小时内，且不要越过下一次决定。"
	ui.label(info,329,336,766,86,22)
	var reminders:Array=[]
	if s.due:reminders.append(s.due)
	if now<63000000 and finish>=63000000:reminders.append("17:30 结算诺拉的工钱。")
	if now<142200000 and finish>=142200000:reminders.append("15:30 结算阿黛尔的船钱。")
	if now<246600000 and finish>=246600000:reminders.append("20:30 结算奥托的试铃工钱。")
	if s.imminent and int(now/86400000)*86400000+64800000<=finish and now%86400000<64800000:reminders.append("值房 18:00 收班，今天的申复席不会保留。")
	if d.has("folio"):reminders=ui.watch.timepiece.reminders(finish)
	if not reminders:reminders.append("没有代写任何新决定。可以从读档菜单回到睡前。")
	ui.label("\n".join(reminders),329,429,762,146,19,ui.SEA)
	if later:ui.btn("确认整理到晚上",329,603,770,go.bind(g,"dusk",{}))
	else:ui.btn("继续",329,603,770,go.bind(g,"sleep",bedtime)).disabled=invalid
	ui.btn("再想想",329,673,770,g.back)

func choose_answer(g,reply:String)->void:
	var pending:Dictionary=g.data.lamp.prompt
	var request:={"mode":pending.mode,"answer":reply}
	if pending.mode=="alarm":request.wake=int(pending.wake)
	go(g,"sleep",request)

func dream(g,ui)->void:
	ui.rect(0,0,1440,900,Color("0913199a"))
	ui.rect(219,234,1002,496,Color("111a1bf5"))
	ui.rect(219,234,1002,3,Color("eec460"))
	ui.label("第一道黄印    /    熄灯以前"+"     ·     "+g.data.time,274,251,880,55,22,ui.GOLD)
	ui.label("两声轻响落在书页上。第三声，来自书底。",274,307,865,57,23)
	ui.label("有人发觉了。那声敲门早了六个钟头。",274,371,890,74,30,Color("ffce67"),false,true)
	ui.label("维尔盯住那行陌生的字。",274,456,873,44,21,ui.GREY)
	ui.label("「你听得见我，是不是？」",274,506,884,58,26,ui.PAPER,false,true)
	for i in 3:ui.btn(["让书页翻动","让灯火微晃","保持沉默"][i],275+299*i,598,282,choose_answer.bind(g,["page","light","still"][i]))
	ui.label("只知道有人察觉了偏移。身份与意图都还不明。",275,662,869,47,17,ui.GREY)
	ui.btn("暂不入睡    Esc",935,669,221,go.bind(g,"postpone",{}),false,38,16)
	g.cue("stamp",-9.)

func wake(g,ui)->void:
	var s:Dictionary=g.data.lamp
	var record:Dictionary=s.prior
	ui.panel("醒来时，门缝里有一页纸" if record.recap else "醒来时","轮值手记    /    "+record.time,184,1072)
	ui.label(record.dream,228,249,977,89,22,ui.PAPER)
	var y:=348
	for r in record.recap:
		ui.label(r.who,228,y,257,80,19,ui.GOLD)
		ui.label(r.line,497,y,714,80,19,ui.PAPER)
		y+=90
	if not record.recap:ui.label("没有新回条。街上的事还得出门去问。",229,368,925,126,22,ui.GREY)
	ui.label(record.note if record.note else status(s),228,619,977,69,18,ui.SEA)
	ui.btn("翻阅手记",229,711,301,item.bind(g,"desk"))
	ui.btn("留在房里",541,711,295,g.open.bind("room"))
	ui.btn("离开住处",847,711,361,go.bind(g,"leave",{}))
