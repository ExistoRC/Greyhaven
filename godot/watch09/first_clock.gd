extends RefCounted

const CARDS=["lin","ruth","none"]
const TITLES=["林 · 接待来人","露丝 · 只收封件","等我亲自回来"]
const BRIEF=["听来人要查的公事，记下夜班公账卷号。不会替我作出守密承诺。","收下一封交给我的信。她不拆封，来人愿不愿开口仍由本人决定。","若来人等不及，可以另查公开存根。没有人替我听到私话。"]
var g
var u
var f:
	get:return u.watch
var batch:=0
var prior:=""
var checking:=false
var planned:={}

func setup(shell)->void:
	g=shell.g
	u=shell.u

func reset()->void:
	batch=0
	prior=""
	planned={}
	checking=false

func from_page(page:String,source:String)->void:
	if page in ["hours","cover"]:
		if source not in ["hours","cover"]:prior=source
		batch=0
		checking=false

func cancel()->bool:
	if checking:
		checking=false
		planned={}
		u.show_page(g.page)
		return true
	var source:=prior
	g.open(source if source in ["agency","filed","clock","lodgings","notes","offers","book"] else "")
	return true

func cover_name()->String:
	return TITLES[CARDS.find(f.data.cover)]

func cover()->void:
	u.panel("离馆前，把来人托给谁？","值房公务    /    档案馆来客",175,1090)
	var active:bool=f.data.mayCover
	var brief:String="今天若有家属来档案馆问公账，谁替我留件？私话、签名、查验笔迹都得我本人来。"
	if not active:
		brief={"return":"林已经接待了玛莎。回到案头，去值房公务里取公账卷号。","sealed":"露丝已收下封件。回到案头，去值房公务里取件。"}.get(f.data.delivered,"这班没有待接的家属了。已经错过的约见不能补托。")
	u.label(brief,218,253,998,92,22,u.PAPER)
	for i in 3:
		var key:String=CARDS[i]
		var y:=365+i*100
		var on:bool=key==f.data.cover
		u.btn(("✓   " if on else "")+TITLES[i],218,y,289,f.post.bind("cover",key),on,59,19).disabled=not active
		u.label(BRIEF[i],531,y-4,688,71,19,u.PAPER)
		u.rect(218,y+78,1000,1,f.DULL)
	u.btn("查看值房公务",218,699,482,g.open.bind("agency"),false,50,19)
	u.btn("去选住处",711,699,507,g.open.bind("lodgings"),true,50,19).disabled=g.data.turn>=7

func remaining(n:int)->String:
	if n<0:return "已经赶不及"
	return "余 %d 分钟"%n

func suite()->void:
	var button:String="离馆接待    /    "+cover_name() if f.data.mayCover else "值房交代"
	u.btn(button,727,163,464,g.open.bind("cover"),false,47,18)
	var next:Dictionary={}
	for item in f.data.slots:
		if item.warning:
			next=item
			break
	var text:String="回馆时长按从门前出发计算。住处内看笔记不走时，睡眠和研究会走时。"
	if next:text="折返余量按下一件事估算    /    "+next.stamp+"    "+next.title
	u.label(text,236,625,954,74,18,u.SEA)
	u.btn("约见与往返",236,710,240,g.open.bind("hours"),false,43,18)
	u.label("收到投递回执后才能睡。离馆前可先托人收件。" if g.data.turn<2 else "按 I 可标出旅店外梯，自己走上二楼。",497,701,694,64,18,u.GREY)

func return_note(id:String)->String:
	var room:Dictionary=f.data.rooms[id]
	if g.language.english:
		var back:="Return %d min"%room.back
		if room.spare!=null:back+="   ·   "+("Too late" if room.spare<0 else "%d min spare"%room.spare)
		return back
	var text:String="回馆 %d 分钟"%room.back
	if room.spare!=null:text+="   ·   "+remaining(room.spare)
	return text

func alarms(finish:int,sleeping:bool=false)->Array:
	var due:Array=[]
	for a in f.data.slots:
		if not a.warning:continue
		var travel:int=int(a.ride) if sleeping else 0
		if a.at>finish+(a.minutes+maxi(0,travel))*60000:continue
		if a.id=="knock" and g.data.where=="east" and not sleeping:continue
		if a.id=="roll" and g.data.where=="desk" and not sleeping:continue
		if a.id=="civil" and a.where==g.data.where and not sleeping:continue
		due.append(a)
	return due

func reminders(finish:int)->Array:
	var lines:Array=[]
	for row in alarms(finish,true):
		lines.append(row.stamp+"    "+row.title+"    ·    "+row.why)
	if lines.size()>3:
		var count:int=lines.size()-2
		lines.resize(2)
		lines.append("还有 %d 项将越过时限，想赶上可以另调闹钟。"%count)
	if not lines:lines.append("目前没有会错过的约见。睡前留有可恢复的记录。")
	return lines

func page_at(i:int)->void:
	batch=i
	u.show_page("hours")

func schedule()->void:
	u.panel("约见与往返","轮值官的怀表    /    "+g.data.time,156,1128)
	var slots:Array=f.data.slots
	batch=clampi(batch,0,maxi(0,int((slots.size()-1)/4)))
	if not slots:u.label("眼下没有记下时限的约见。",200,308,921,91,25,u.GOLD)
	var dest:int=0
	for a in slots.slice(batch*4,batch*4+4):
		var y:=251+104*dest
		u.label(a.stamp,199,y,218,43,17,u.SEA)
		u.label(a.title,422,y,501,42,21,u.GOLD)
		if a.where:u.btn(g.NAMES.get(a.where,"灰港地图"),1009,y,225,u.choose.bind(a.where),false,43,17)
		var route:String="路上 %d 分钟   ·   办理 %d 分钟"%[a.ride,a.minutes] if a.ride>=0 else "路不通"
		if not a.where:route="在原处    ·    %d 分钟"%a.minutes
		if a.late:route+="    /    已经赶不及"
		u.label(route,200,y+45,391,49,17,f.ROSE if a.late else u.PAPER)
		u.label(a.why,604,y+44,631,50,17,u.GREY)
		u.rect(200,y+98,1034,1,f.DULL)
		dest+=1
	u.label("这里按现在出发估算。走到柜台还得留时间说话。",200,675,1038,45,17,u.GREY)
	u.btn("上一页",200,728,161,page_at.bind(batch-1),false,43,17).disabled=batch<=0
	u.btn("下一页",374,728,161,page_at.bind(batch+1),false,43,17).disabled=(batch+1)*4>=slots.size()
	u.btn("N   住处与折返",553,728,301,g.open.bind("lodgings"),false,43,17).disabled=g.data.turn>=7
	u.btn("C   回到表盘",868,728,365,g.open.bind("clock"),true,43,18)

func dial()->void:
	u.btn("约见与往返   ·   %d"%f.data.slots.size(),241,795,332,g.open.bind("hours"),false,49,18)
	var due:=alarms(int(g.data.boundary.atMs))
	if due and not u.watch_face.skip_cost:
		u.watch_face.skip_cost="可能错过"
		u.watch_face.last_second=-1
		u.watch_face.refresh(g.visual_ms)
	if due:
		var event:Dictionary=due[0]
		u.watch_face._fit(u.watch_face.details,event.title+"    ·    "+event.why,18)

func leaving(command:Dictionary,finish:int)->void:
	var due:=alarms(finish)
	if not due or not f.data:
		g.send(command)
		return
	planned=command.duplicate()
	checking=true
	u.show_page(g.page)

func double_check()->void:
	u.panel("让时钟走过去？","轮值官的怀表    /    "+g.data.time)
	var due:=alarms(int(g.data.deadline.atMs))
	for i in mini(3,due.size()):
		var slot:Dictionary=due[i]
		u.label(slot.stamp+"    "+slot.title,329,260+i*118,774,50,21,u.GOLD)
		u.label(slot.why,329,311+i*118,778,55,19,u.PAPER)
	u.btn("确认等待",329,642,772,g.send.bind(planned),false)
	u.btn("再想想",329,706,772,cancel,true)
