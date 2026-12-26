extends RefCounted

const KEY={"goal":"目的地","appointment":"约见","expected":"预计","public":"公开岗位","rumour":"转述","seen":"亲见","old":"旧讯","receipt":"回执"}
const TINT={"goal":"f2cc86","appointment":"f5cf85","expected":"e5b678","public":"a5dfd0","rumour":"d3b4e8","seen":"92dacb","old":"afbab7","receipt":"b8c9c5"}
var g
var u
var f:
	get:return u.watch
var focus_id:=""
var more:=0
var find_text:=""
var related:=""
var person:=""
var idx:=0
var step:=0
var field:LineEdit
var bird
var buttons:Array=[]
var title:Label

func setup(shell)->void:
	g=shell.g
	u=shell.u

func reset()->void:
	focus_id=""
	more=0
	field=null
	related=""
	find_text=""
	person=""
	idx=0
	step=0
	buttons.clear()
	bird=null

func enter_map(from:String)->void:
	if from in ["travel","overlook","streets"]:return
	if from in ["agency","offers","notes"] and f.selected:focus_id=f.selected
	else:focus_id=f.data.id
	more=0

func map_task(id:String)->void:
	focus_id=id if id else f.data.id
	more=0
	if g.page=="map":u.show_page("map")
	else:
		g.open("map")
		if g.page=="map" and id and focus_id!=id:
			focus_id=id
			u.show_page("map")

func list_tasks()->Array:
	var all:Array=f.rows.filter(func(r):return r.status=="open")
	var row:Dictionary=f.get_task(focus_id)
	if row and row not in all:all.append(row)
	return all

func change_task(dir:int)->void:
	var li:=list_tasks()
	if not li:return
	var n:int=li.find(f.get_task(focus_id))
	map_task(li[posmod(n+dir,li.size())].id)

func flip_pins()->void:
	more+=4
	u.show_page("map")

func guide(canvas)->void:
	var r:Dictionary=f.get_task(focus_id)
	if not r:r=f.get_task()
	var all:=list_tasks()
	var pins:Array=r.get("pins",[])
	for p in pins:
		if not canvas.signs.has(p.where):canvas.signs[p.where]=Color(TINT[p.kind])
	if r.get("place","") in g.Plan.STOPS:
		canvas.aim=g.Plan.STOPS[r.place]
		canvas.next_key=r.place
	elif r.get("door","") in g.wards.points:canvas.aim=g.wards.points[r.door]
	if r.get("action","")=="voice" and u.sv.goal(r.id).is_finite():canvas.aim=u.sv.goal(r.id)
	u.label("此刻身处    /    "+g.wards.neighbourhood(g),414,148,498,54,19,u.SEA)
	u.btn("I    "+g.wards.text(g,"common.street"),945,158,221,g.wards.directory.bind(g),false,44,17)
	u.label("任务地点    ·    %d / %d"%[maxi(0,all.find(r)+1),all.size()],947,252,207,36,17,u.SEA)
	u.btn("‹",1166,251,54,change_task.bind(-1),false,39,22).disabled=all.size()<2
	u.btn("›",1229,251,54,change_task.bind(1),false,39,22).disabled=all.size()<2
	u.label(r.get("title","选择地名查看路线。"),947,296,346,65,21,u.GOLD)
	more=more if more<pins.size() else 0
	for i in mini(4,pins.size()-more):
		var p:Dictionary=pins[i+more]
		var y:=365+i*54
		u.rect(947,y+2,3,44,Color(TINT[p.kind]))
		var text:String=KEY[p.kind]+"   "+p.name
		if p.name!=g.NAMES.get(p.where,""):text+="  ·  "+g.NAMES.get(p.where,"")
		var link:Button=u.btn(text,955,y,332,u.choose.bind(p.where),false,45,16)
		link.add_theme_color_override("font_color",Color(TINT[p.kind]))
		link.tooltip_text=p.line
	if not pins:u.label("还不知道去哪儿。先看手记里的来路。",947,364,338,81,19,u.GREY)
	u.btn("再看其他地点" if pins.size()>4 else "查看这件事",947,586,165,flip_pins if pins.size()>4 else f.jump.bind(r.get("id","")),false,42,16).disabled=not r
	if r.get("action","")=="voice":u.btn("Z   调查现场",1123,586,165,u.sv.enter.bind(r.id),true,42,16)
	elif r.get("door",""):u.btn("查看门牌",1123,586,165,g.wards.directory.bind(g,r.door),true,42,16)
	else:u.btn("T   查相关人",1123,586,165,for_task.bind(r.get("id","")),false,42,16).disabled=not r.get("people",[])
	u.label("斜纹是禁区。先去分拣窗登记。点地名看用时，岗位不保证人在场。" if canvas.restricted.has_area() else "点地名看用时。岗位、旧讯和转述都不能保证人在场。",948,642,344,78,17,u.GREY)
	u.btn("T   俯瞰灰港",947,729,166,g.open.bind("overlook"),false,44,17)
	if g.data.turn<7:u.btn("N   住处",1124,729,164,g.open.bind("lodgings"),false,44,17)
	else:u.btn("回档案馆",1124,729,164,u.choose.bind("desk"),true,44,17)

func travel()->void:
	var id:String=g.travel
	var trip:Dictionary=f.data.routes.get(id,{})
	u.panel("前往"+g.NAMES[id],"灰港地图    /    沿街赶路")
	if not trip or not g.wards.ready:
		u.label("正在核对你所在的路口……",329,318,774,84,24,u.SEA)
		return
	var summary:String="沿街约 %d 米    ·    %d 分钟    ·    抵达 %s"%[trip.meters,trip.minutes,trip.arrival]
	if not trip.allowed:summary="这时不能再往这条路走了。"
	u.label(summary,329,259,774,83,24,u.GOLD)
	u.label("回档案馆还要 %d 分钟。赶路期间不会把沿途的传闻算作亲见。"%trip.returnMinutes,329,356,777,86,20,u.PAPER)
	if trip.conflict:
		u.label("可能赶不上    /    "+trip.conflict,329,451,775,72,19,f.ROSE)
	else:u.label("赶路和交接都按镇上的钟算。",329,451,775,72,19,u.GREY)
	var text:String="即刻启程    /    %d 分钟"%trip.minutes if trip.minutes else "已在附近，走到门前"
	if trip.conflict:text="仍然前往    /    %d 分钟"%trip.minutes
	u.btn(text,329,552,775,g.send.bind({"type":"travel","where":id,"minutes":int(trip.minutes)}),not trip.conflict,51,20).disabled=not trip.allowed
	u.btn("另择他处",329,619,775,g.back)

func for_task(id:String)->void:
	if g.page!="overlook":g.open("overlook")
	if g.page!="overlook":return
	related=id
	find_text=""
	person=""
	step=0
	idx=0
	u.show_page("overlook")

func enter_watch(from:String)->void:
	if from=="overlook":return
	step=0
	idx=0
	find_text=""
	person=""
	related=f.selected if from in ["agency","notes","offers"] else ""

func change_filter()->void:
	var li:Array=f.rows.filter(func(r):return r.people and r.status=="open")
	if not li:return
	var n:int=li.find(f.get_task(related)) if related else -1
	for_task(li[n+1].id if n+1<li.size() else "")

func cancel()->bool:
	if is_instance_valid(field) and field.has_focus():
		field.release_focus()
		return true
	if person:
		unpick()
		return true
	return false

func unpick()->void:
	person=""
	step=0
	u.show_page("overlook")

func matches(p:Dictionary)->bool:
	if related and not p.tasks.has(related):return false
	var text:String=find_text.strip_edges().to_lower().replace(" ","").replace("·","")
	if not text:return true
	var words:Array=[p.name,p.job,p.id]
	words.append_array(p.aliases)
	if g.language.english:words.append_array([g.language.render(p.name),g.language.render(p.job)])
	for word in words:
		if str(word).to_lower().replace(" ","").replace("·","").contains(text):return true
	return false

func offset(dir:int)->void:
	idx=maxi(0,idx+dir)
	repaint()

func update_query(q:String)->void:
	idx=0
	find_text=q
	repaint()

func repaint()->void:
	var li:Array=f.data.people.filter(matches)
	if idx>=li.size():idx=0
	title.text="找到 %d 人    ·    %d / %d"%[li.size(),mini(idx+1,li.size()),li.size()] if li else "没有符合的记录。"
	for i in 5:
		var button:Button=buttons[i]
		button.visible=i+idx<li.size()
		if not button.visible:continue
		var p:Dictionary=li[i+idx]
		button.set_meta("actor",p.id)
		button.text=p.name+"   /   "+p.job
	buttons[5].disabled=idx<5
	buttons[6].disabled=idx+5>=li.size()

func submit_query(_q:String)->void:
	if buttons[0].visible:inspect(0)

func inspect(i:int)->void:
	person=buttons[i].get_meta("actor","")
	step=0
	u.show_page("overlook")

func event_page(n:int)->void:
	step=n
	u.show_page("overlook")

func look(at:String)->void:
	if at not in g.Plan.STOPS:return
	bird.focus=g.Plan.STOPS[at]+Vector2(11,0).rotated(bird.axis)
	bird.height=68.
	bird.place()

func watch(view)->void:
	bird=view
	u.rect(913,40,478,740,u.INK)
	u.rect(913,40,86,3,u.GOLD)
	u.label("T    /    俯瞰灰港",943,61,355,40,21,u.GOLD)
	var p:Dictionary=f.get_person(person)
	if p:
		bird.eye=p
		bird.queue_redraw()
		dossier(p)
		return
	var r:Dictionary=f.get_task(related) if related else {}
	u.label(r.get("title","所有已知人物"),943,110,406,61,20,u.SEA)
	u.btn("按任务切换",943,181,202,change_filter,false,40,17)
	u.btn("所有已知人物",1155,181,207,for_task.bind(""),not related,40,17)
	field=u.input(943,234,418,"人名、别名或职业")
	field.text=find_text
	field.text_changed.connect(update_query)
	field.text_submitted.connect(submit_query)
	title=u.label("",943,294,419,42,17,u.GREY)
	buttons=[]
	for i in 5:buttons.append(u.btn("",943,344+i*57,418,inspect.bind(i),false,48,18))
	buttons.append(u.btn("上页",943,641,201,offset.bind(-5),false,42,17))
	buttons.append(u.btn("下页",1154,641,207,offset.bind(5),false,42,17))
	u.label("没有记录的时段留白。找人可先去公开的岗位问一问。",943,694,418,65,17,u.GREY)
	repaint()

func dossier(p:Dictionary)->void:
	u.btn("返回名册",1234,60,126,unpick,false,40,16)
	u.label(p.name,943,119,420,45,27,u.PAPER,false,true)
	var post:String=g.NAMES.get(p.post,"")
	u.label(p.job+("    /    "+post if post else ""),943,168,415,45,17,u.SEA)
	u.label(p.bio,943,220,416,87,19,u.PAPER)
	u.rect(943,316,417,1,f.DULL)
	var events:Array=p.events
	var head:String="最后目击    "+p.last.stamp if p.last else "还没有亲眼见过。"
	u.label(head,943,325,416,45,18,u.GOLD)
	if not events:
		u.label("还没有留下目击或回执。",943,396,416,93,20,u.GREY)
		if p.post:u.btn("在图上看公开岗位",943,517,418,look.bind(p.post),false,47,18)
	for i in mini(3,events.size()-step):
		var ev:Dictionary=events[step+i]
		var y:=379+87*i
		var kind:String=KEY[ev.kind] if ev.kind!="seen" or g.data.nowMs-ev.at<1200000 else "旧讯"
		var key:String=g.NAMES.get(ev.where,"")
		u.btn(kind+"    "+ev.stamp+"   ·   "+key,943,y,418,look.bind(ev.where),ev.kind=="seen",39,16).disabled=not key
		u.label(ev.text,945,y+41,417,39,16,u.GREY)
	u.btn("更早",943,647,199,event_page.bind(step+3),false,42,17).disabled=step+3>=events.size()
	u.btn("更近",1154,647,207,event_page.bind(step-3),false,42,17).disabled=step<3
	u.label("点记录回看地点。回执只说明消息送达。空白处不推断去向。",943,695,415,61,16,u.SEA)
	if p.last:look(p.last.where)
