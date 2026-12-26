extends RefCounted

# The service owns decisions and deadlines. Only the current page, selection
# and unsent confirmation are local. There is no parallel quest log in Godot.
const Plan=preload("res://town09/plan.gd")
const DESKS={"notes":"J","agency":"R","offers":"G"}
const PAGES={"J":"notes","R":"agency","G":"offers"}
const LIST_NAMES={"J":"调查手记","R":"值房公务","G":"民间委托"}
const STATES=["open","done","lost"]
const ROWS=5
const STATES_ZH=["待办","已完成","过期或失败"]
const TYPE_HINT={
	"J":"我追问过的事，以及我答应过的人。",
	"R":"轮值官经手的公事。先查来意，再决定签什么。",
	"G":"街坊正在等答复。答应后记进 J，未接下就不算失约。"
}
const TINT=Color("183133")
const DULL=Color("47645c")
const ROSE=Color("efa891")
var u
var g
var state:=0
var offset:=0
var current:=""
var selected:=""
var focused:=""
var confirm:={}
var learned:=""
var coaching:Control
var note_on:=true
var chart=preload("res://watch09/first_chart.gd").new()
var writing=preload("res://watch09/first_book.gd").new()
var meeting=preload("res://watch09/first_meeting.gd").new()
var friends=preload("res://watch09/old_friends.gd").new()
var timepiece=preload("res://watch09/first_clock.gd").new()

var data:Dictionary:
	get:return g.data.get("folio",{})
var rows:Array:
	get:return data.get("tasks",[])

func setup(ui)->void:
	u=ui
	g=ui.g
	chart.setup(self)
	writing.setup(self)
	meeting.setup(self)
	friends.setup(self)
	timepiece.setup(self)

func reset()->void:
	current=""
	focused=""
	confirm={}
	selected=""
	learned=""
	state=0
	offset=0
	chart.reset()
	friends.reset()
	meeting.reset()
	writing.reset()
	timepiece.reset()

func get_task(id:String="")->Dictionary:
	for r in rows:
		if r.id==(id if id else data.get("id","")):return r
	return {}

func get_person(id:String)->Dictionary:
	for p in data.get("people",[]):
		if p.id==id:return p
	return {}

func count_offers()->int:
	return rows.filter(func(t):return t.list=="G").size()

func enter(which:String,from:String)->void:
	if not data:return
	if DESKS.has(which):
		if current!=DESKS[which] or not from or from in ["report","talk"]:
			current=DESKS[which]
			pick()
		confirm={}
	if which!="talk":meeting.reset()
	if which not in ["book","chapters"]:writing.reset()
	if which not in ["clock","lodgings","hours","cover","room","filed"]:timepiece.reset()
	if which=="map":chart.enter_map(from)
	if which=="overlook":chart.enter_watch(from)

func pick(id:String="")->void:
	selected=id
	state=0
	offset=0
	confirm={}
	var rec:=get_task(id)
	if rec and rec.list==current:
		state=STATES.find(rec.status)
		selected=rec.id
		var list:=filtered()
		offset=maxi(0,list.find(rec))/ROWS*ROWS

func filtered()->Array:
	return rows.filter(func(t):return t.list==current and t.status==STATES[state])

func jump(id:String)->void:
	if not id:return
	var r:=get_task(id)
	if not r:
		u.notice("这项记录目前还不能查阅。")
		return
	g.open(PAGES[r.list])
	if g.page==PAGES[r.list]:
		pick(r.id)
		u.show_page(g.page)

func choose_tab(i:int)->void:
	state=i
	select_row("",0)

func select_row(id:String,n:int)->void:
	selected=id
	offset=n
	confirm={}
	u.show_page(g.page)

func post(op:String,id:String="")->void:
	g.send({"type":"folio","op":op,"id":id})

func result(cmd:Dictionary)->void:
	var op:String=cmd.op
	if op=="cover":
		if g.page in ["cover","lodgings"]:u.show_page(g.page)
		u.notice("接待安排已登记。")
		return
	if op=="track" or op=="accept":
		u.sv.aim=""
		g.wards.reset_others(g)
		g.wards.pin=""
		var r:=get_task(cmd.id)
		if cmd.id and r.get("door","") and g.wards.enabled(g):g.wards.pin=r.door
		if op=="accept":
			jump(cmd.id)
			u.notice("答应了。已记进调查手记，按 Q 为这件事指路。")
		else:
			if DESKS.has(g.page) or g.page=="map":u.show_page(g.page)
			u.notice("按 Q 为这件事指路。" if cmd.id else "已恢复按当前要事指路。")
	elif op=="recover":
		jump("recheck")
		if g.data.events:u.notice(g.data.events.back().text,6.)

func tracked_goal()->Vector2:
	if not data.get("tracked",""):return Vector2.INF
	var r:=get_task(data.tracked)
	if r.get("action","")=="friends" and r.get("who","") and g.data.where==r.place:
		return g.field.positions.get(r.who,Plan.STOPS.get(r.place,Vector2.INF))
	if r.get("action","")=="voice" and u.sv.goal(r.id).is_finite():return u.sv.goal(r.id)
	if r.get("door","") and g.wards.enabled(g) and g.wards.points.has(r.door):return g.wards.points[r.door]
	if r.id=="type" and r.get("place","")=="counter" and g.data.get("yard",{}).get("active",false):
		return g.yard.goal(g)
	if r.id=="type" and r.get("place","")=="market" and g.data.get("yard",{}).get("item","") and not g.data.yard.delivered:
		return g.yard.goal(g)
	if r.id=="visitor" and g.data.visit and g.data.visit.get("local",false):
		return g.field.positions.get(g.data.visit.actorId,Plan.STOPS[r.place])
	if r.id=="letter" and g.data.turn==0:
		if g.data.marks.size()<3:return g.SEAL
		return Vector2.INF
	return Plan.STOPS.get(r.get("place",""),Vector2.INF)

func cancel()->bool:
	if not data:return false
	if confirm and DESKS.has(g.page):
		confirm={}
		u.show_page(g.page)
		return true
	if g.page=="friends":return friends.cancel()
	if g.page=="talk" and meeting.cancel():return true
	if g.page=="overlook" and chart.cancel():return true
	if g.page in ["hours","cover"] or timepiece.checking:
		return timepiece.cancel()
	if g.page in ["book","chapters"] and writing.cancel():return true
	if g.page=="history":
		g.open("notes")
		return true
	return false

func link(k:String)->void:
	g.open(PAGES[k])

func header()->void:
	u.rect(0,0,1440,900,Color("06141685"))
	u.rect(102,66,1236,765,u.INK)
	u.rect(102,66,120,3,u.GOLD)
	u.label("市政档案馆    /    "+g.data.time,149,96,430,31,17,u.SEA)
	u.label(LIST_NAMES[current],148,127,405,71,40,u.GOLD,false,true)
	for i in 3:
		var k:String=["J","R","G"][i]
		u.btn(k+"   "+LIST_NAMES[k],590+i*186,113,174,link.bind(k),k==current,49,18)
	u.btn("返回  Esc",1168,113,122,g.back,false,49,16)
	u.rect(149,202,1140,1,DULL)
	u.rect(552,223,1,465,DULL)
	u.label(TYPE_HINT[current],150,218,381,57,17,u.GREY)
	if current!="G":
		for i in 3:
			var n:int=rows.filter(func(t):return t.list==current and t.status==STATES[i]).size()
			u.btn(STATES_ZH[i]+"  "+str(n),[149,251,366][i],290,[94,107,164][i],choose_tab.bind(i),i==state,40,16)
	else:
		u.label("仍在等答复    ·    %d"%count_offers(),149,290,380,40,20,u.SEA)
	u.rect(149,709,1140,1,DULL)

func ledger()->void:
	if not current:current=DESKS.get(g.page,"J")
	header()
	var list:=filtered()
	if list:
		offset=clampi(offset,0,int((list.size()-1)/ROWS)*ROWS)
		var group:=list.slice(offset,offset+ROWS)
		var r:Dictionary=group[0]
		for item in group:
			if selected==item.id:r=item
		if selected!=r.id:confirm={}
		selected=r.id
		for i in group.size():
			var t:Dictionary=group[i]
			var active:bool=t.id==r.id
			var button:Button=u.btn(("◆  " if t.id==data.tracked else "")+t.title,149,345+i*58,381,select_row.bind(t.id,offset),active,49,18)
			button.alignment=HORIZONTAL_ALIGNMENT_LEFT
			for key in ["normal","hover","pressed"]:
				button.get_theme_stylebox(key).content_margin_left=13
		if list.size()>ROWS:
			u.btn("上页",149,646,107,select_row.bind("",offset-ROWS),false,41,16).disabled=offset==0
			u.label("%d   /   %d"%[1+int(offset/ROWS),ceili(float(list.size())/ROWS)],265,646,148,41,17,u.SEA,true)
			u.btn("下页",423,646,107,select_row.bind("",offset+ROWS),false,41,16).disabled=offset+ROWS>=list.size()
		if confirm:confirm_choice(r)
		else:detail(r)
	else:
		var blank:String="这一栏还没有记录。"
		if state==0:
			blank={"J":"我还没有要追查的事。先验看桌上的信，或当面向人打听。","R":"眼下没有待办的公事。","G":"眼下没有新的求助。答应过的事，去 J 调查手记里看。"}[current]
		u.label(blank,593,299,647,142,25,u.PAPER)
		var lead:=get_task()
		if lead and lead.list!=current:u.btn("去看  "+lead.title,593,494,650,jump.bind(lead.id),true)
		elif current=="G":u.btn("翻开调查手记",593,494,650,g.open.bind("notes"),true)
		else:u.btn("回到街上",593,494,650,g.back)
	footer()

func detail(r:Dictionary)->void:
	u.label(r.title,591,216,690,63,27,u.GOLD,false,true)
	var chapter:String=""
	for part in data.chapters:
		if part.task==r.id or part.task==r.get("related",""):
			chapter=part.id
			break
	u.label(r.source,593,281,495 if chapter else 686,44,18,u.SEA)
	if chapter:u.btn("B   对应篇章",1098,281,181,writing.show.bind(chapter,g.page),false,41,16)
	u.label(r.why,593,329,689,85,20,u.PAPER)
	u.rect(593,425,687,1,DULL)
	var heading:String="接下来" if r.status=="open" else "结果与影响"
	var deadline:String=r.get("due","") if r.status!="done" else r.get("completed","")
	var place:String=g.NAMES.get(r.get("place",""),"")
	if deadline:heading+="     /     "+deadline
	if place:heading+="     ·     "+place
	u.label(heading,593,435,689,36,17,ROSE if state==2 else u.SEA)
	u.label(r.next,593,475,689,97,20,u.PAPER)
	var hint:String=r.get("cost","") if r.status=="open" else ""
	if r.status!="open":hint=""
	elif r.list=="R":
		hint=data.cash.word+"    ·    "+data.cash.hour if r.get("official",false) or r.has("actor") else "核对公账不占正式复查名额。"
	elif r.id=="wages":hint="这一时段还能请 %d 人核工资。"%data.cash.asks
	elif r.id=="bell":hint="这三天还能托 %d 人查钟。"%data.cash.bell
	elif r.status=="open" and not hint and r.get("people",[]):hint="T 查相关人最后的行迹。M 只标出有来路的地点。"
	u.label(hint,593,575,687,50,17,u.GOLD)
	if r.status=="open" and r.get("actions",[]):
		var steps:Array=r.actions
		var width:=int(695/steps.size())
		for i in steps.size():
			var ac:Dictionary=steps[i]
			u.btn(ac.label,593+i*width,640,width-9,consider.bind(r.id,ac.id),i==0,48,17)
		return
	var open:bool=r.status=="open" and current!="G"
	var label:String={"friends":"翻开人物往来","voice":"Z   看现场与来路","letter":"回桌边验信","book":"翻开未定稿","business":"办理本章公务","map":"在地图上找人","trail":"查看原始记录","thread":"查看口信","recheck":"去看补查办法","recover":"办理补查  ·  3 分钟","doors":"查看门牌","margin":"查看办理办法","round":"查看交接回条","people":"翻看人物回条","clock":"打开怀表","accept":"答应并记入手记"}.get(r.action,"查看记录")
	if r.action=="recover" and g.data.where!="desk":label="赶回档案馆"
	if r.id=="visitor" and r.status=="open" and g.data.visit and g.data.visit.get("local",false):label="听来人说"
	u.btn(label,593,640,277 if open else 402,act.bind(r),true,48,18)
	if open:u.btn("取消指引" if r.id==data.tracked else "为我指路",881,640,165,post.bind("track","" if r.id==data.tracked else r.id),false,48,17)
	if r.people:u.btn("T   相关人",1059,640,221,chart.for_task.bind(r.id),false,48,18)
	elif not open:u.btn("M   任务地点",1059,640,221,chart.map_task.bind(r.id),false,48,18)

func act(r:Dictionary)->void:
	if r.id=="visitor" and r.status=="open" and g.data.visit and g.data.visit.get("local",false):
		g.talking=g.data.visit.actorId
		g.open("talk")
		return
	match r.action:
		"friends":friends.enter("case")
		"voice":u.sv.enter(r.id)
		"accept":post("accept",r.id)
		"recover":
			if g.data.where!="desk":u.choose("desk")
			else:post("recover",r.id)
		"recheck":jump("recheck")
		"letter":
			g.open("")
			if g.in_reach():g.observe()
			else:u.notice("走到案头，按 F 验看外封。")
		"book","business":g.book()
		"margin","round":
			g.open("margin")
			if r.action=="round" and g.data.margin.history:
				u.margin_page.receipts_open=true
				u.show_page("margin")
		"doors":g.wards.directory(g,r.get("door",""))
		"people","thread","clock":g.open(r.action)
		"map":chart.map_task(r.id)
		_:g.open("history")

func consider(id:String,action:String)->void:
	confirm={"id":id,"action":action}
	u.show_page(g.page)

func confirm_choice(r:Dictionary)->void:
	var found:Dictionary={}
	for ac in r.get("actions",[]):
		if ac.id==confirm.action:found=ac
	if not found or confirm.id!=r.id:
		confirm={}
		detail(r)
		return
	var urgent:bool=found.id=="sponsor"
	u.label(found.label,593,232,682,60,27,u.GOLD)
	u.label(r.title,593,301,680,62,21,u.SEA)
	var words:String="我只确认这次交接。卷内写了什么，还得另行查证。"
	if urgent:words="我和申请人共同签名，名字留在公簿。今天只有这一次正式复查的机会，其他人就得再等。"
	elif found.id=="decline":words="这次不经手，今天不会再请我办这封来函。"
	elif found.id in ["check","pair","trace","mask","seal"]:words=r.why
	u.label(words,593,379,680,127,22,u.PAPER)
	u.label(data.cash.word+"    ·    "+data.cash.hour if urgent else "这次不占用正式复查名额。",593,524,674,83,19,u.SEA)
	u.btn("确认办理    /    1 分钟",593,640,415,g.send.bind({"type":"agency","id":r.id,"action":found.id}),true,48,19)
	u.btn("再想想",1020,640,258,cancel,false,48,18)

func footer()->void:
	if current=="R":
		u.btn("职责与签字",149,743,240,primer,true,48,18)
		u.btn("离馆前交代",405,743,216,g.open.bind("cover"),false,48,18)
		u.btn("C   看约见",639,743,195,g.open.bind("hours"),false,48,18)
		u.btn("M   任务地点",851,743,213,chart.map_task.bind(selected),false,48,18)
		u.btn("B   撰写篇章",1080,743,207,g.book,false,48,18)
	else:
		if current=="G" and g.data.get("yard",{}).get("active",false):
			u.btn("V   追查退件 413",149,743,247,g.yard.toggle.bind(g),false,48,18)
		else:u.btn("按时间翻页",149,743,247,g.open.bind("history"),false,48,18)
		var unread:bool=g.data.has("bell") and g.data.bell.delivered and not g.data.bell.read
		u.btn("口信 · 新" if unread else "口信",410,743,175,g.open.bind("thread"),unread,48,18)
		if current=="J":
			u.btn("人物往来",600,743,161,friends.enter.bind("contacts"),data.get("friends",{}).has("table"),48,17)
			u.btn("人物与计划",773,743,159,g.open.bind("people"),false,48,17)
			u.btn("交接与回条",944,743,165,g.open.bind("margin"),false,48,17)
			u.btn("M   任务地点",1120,743,167,chart.map_task.bind(selected),false,48,17)
			return
		u.btn("人物与计划",600,743,207,g.open.bind("people"),false,48,18)
		u.btn("交接与回条",821,743,226,g.open.bind("margin"),false,48,18)
		u.btn("M   任务地点",1061,743,226,chart.map_task.bind(selected),false,48,18)

func primer()->void:
	g.open("primer")

func teaching()->void:
	u.panel("林的交班簿","市政档案馆    /    轮值官的权限",180,1080)
	u.label("信是寄给亡友托马斯的。家属可以收，也可以退。我们只验外封，查退件凭据，把谁经手、谁签收记明白。",223,249,985,87,22,u.PAPER)
	var hints=[
		["签字确认","经手人签下自己的姓名，证明交接过。不会替别人作证，也不等于同意信里说的事。"],
		["共同签名",data.cash.word+"。和申请人一起签字，请值房正式复查。今天再有别人来，就没有名额了。"],
		["请人核工资","每次交接前只能问一人，答不答应都用掉这次机会。本人另行复核，不占值房的名额。"],
		["离馆接待","林能接待来查公账的家属。露丝只能收下封好的来件。错过了，可在 R 另查存根。"]
	]
	for i in hints.size():
		u.rect(223,351+i*82,985,1,DULL)
		u.label(hints[i][0],223,355+i*82,199,70,20,u.GOLD)
		u.label(hints[i][1],417,355+i*82,792,70,19,u.PAPER)
	u.btn("回到值房公务",223,716,477,g.open.bind("agency"),true)
	u.btn("离馆接待安排",716,716,491,g.open.bind("cover"))

func lesson()->void:
	if not data or not data.lesson:return
	var a:Array=data.lesson
	if learned!=a[0]:
		learned=a[0]
		note_on=true
	if not note_on:
		u.btn("看交班提示",44,678,193,toggle_note,false,43,16)
		return
	u.rect(44,594,504,167,Color("0b1b1ee6"))
	u.rect(44,594,3,167,u.SEA)
	u.label(a[0],65,605,353,34,19,u.GOLD)
	u.btn("收起",449,605,82,toggle_note,false,33,15)
	u.label(a[1],65,644,461,70,19,u.PAPER)
	u.label(a[2],65,715,463,34,16,u.SEA)

func toggle_note()->void:
	note_on=not note_on
	u.show_page("")
