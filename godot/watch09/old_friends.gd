extends RefCounted

# The notebook never requests a character's internal state. It pairs the
# investigator's own conversations and delivery slips, on the current branch.
const Plan=preload("res://town09/plan.gd")
const BLACK=Color("213233")
const RUBRIC=Color("8e4938")
const TEAL=Color("31605b")
const SHEET=Color("e4d8bd")
const WASH=Color("cfc2a7")
const DUSK=Color("172d2f")
const NIGHT=Color("0b1d20")
const RULE=Color("425c56")
const PAGE_SIZE=5

class Woodcut extends Node2D:
	var stamp:=false
	func _draw()->void:
		# A cut brass mark: one table, two chairs. The little slip uses
		# the same device as a two-colour, angled rubber stamp.
		var ink:=Color("944c40b0") if stamp else Color("e2c593")
		var size:=34.0 if stamp else 29.0
		draw_arc(Vector2.ZERO,size,0,TAU,80,ink,1.5,true)
		draw_arc(Vector2.ZERO,size-4,0,TAU,80,ink,1.0,true)
		draw_line(Vector2(-15,-3),Vector2(15,-3),ink,2.0,true)
		draw_line(Vector2(-6,-3),Vector2(-6,12),ink,1.5,true)
		draw_line(Vector2(6,-3),Vector2(6,12),ink,1.5,true)
		for side in [-1,1]:
			draw_line(Vector2(side*18,-8),Vector2(side*17,12),ink,1.6,true)
			draw_line(Vector2(side*17,5),Vector2(side*10,5),ink,1.6,true)
			draw_line(Vector2(side*10,5),Vector2(side*10,12),ink,1.6,true)
		draw_arc(Vector2(0,-10),6,0,PI,24,ink,1.6,true)
		draw_line(Vector2(-7,-10),Vector2(7,-10),ink,1.2,true)
		draw_line(Vector2(0,-13),Vector2(0,-18),ink,1.5,true)

var f:
	get:return u.watch
var u
var g
var tab:="case"
var actor:=""
var offset:=0
var pair:=0
var recent:=0
var reviewing:=false
var show_front:=false
var confirm:=""
var back_to:=""

var journal:Dictionary:
	get:return f.data.get("friends",{})
var card:Dictionary:
	get:return journal.get("table",{})
var marks:Array:
	get:return card.get("marks",[])
var people:Array:
	get:return journal.get("cards",[])

func setup(shell)->void:
	u=shell.u
	g=shell.g

func reset()->void:
	actor=""
	offset=0
	recent=0
	show_front=false
	pair=0
	confirm=""
	reviewing=false
	back_to=""

func enter(section:String="contacts",id:String="")->void:
	reset()
	tab=section
	actor=id
	back_to=g.page
	g.open("friends")

func cancel()->bool:
	if confirm:
		confirm=""
		u.show_page("friends")
	elif reviewing:
		reviewing=false
		u.show_page("friends")
	elif back_to=="talk" and actor and g.field.people.has(actor) and near_person(actor):
		g.talking=actor
		g.open("talk")
	elif card and tab!="contacts":f.jump("table")
	else:g.open("notes")
	return true

func switch(to:String)->void:
	tab=to
	confirm=""
	reviewing=false
	u.show_page("friends")

func select_person(id:String)->void:
	actor=id
	recent=0
	u.show_page("friends")

func turn(i:int)->void:
	recent=i
	u.show_page("friends")

func select_pair(i:int)->void:
	pair=i
	u.show_page("friends")

func press(op:String)->void:
	g.send({"type":"friends","op":op})

func decision(op:String)->void:
	if g.page!="friends":enter("case")
	confirm=op
	u.show_page("friends")

func paper(front:bool=false)->void:
	show_front=front
	reviewing=true
	u.show_page("friends")

func objective()->String:
	if not card:return ""
	if "signed" in marks or "covered" in marks or card.closing:return "夜校晚饭   /   30 日 20:30"
	if "correct" in marks or "sent" in marks and "reply" not in marks:return "C   等克莱尔回信"
	if "promise" in marks:
		if has("covered"):return "J   留下收桌   /   12 分钟"
		return "30 日 19:45   /   到酒馆收桌"
	if not "host" in marks:return "北堤酒馆   /   E 问格蕾丝"
	if not "worker" in marks:
		if not has("worker") and g.data.where=="inn":return "C   看克莱尔的班表"
		return "酒馆后柜   /   E 问克莱尔"
	if not card.paper:
		if g.data.where=="desk":return "J   抄公账   /   12 分钟" if has("book") else "J   看夜校还有哪些办法"
		return "J   选查账或收桌"
	if not "back" in marks:return "J   翻看汤钱凭单"
	if card.next.who=="stan":return "旧井   /   E 问斯坦"
	return "E   把凭单给格蕾丝看"

func has(op:String)->bool:
	return card.get("menu",[]).any(func(r):return r.op==op)

func new_result(op:String)->void:
	g.cue("paper")
	if op in ["back","book","ink","covered"]:
		confirm=""
		tab="case"
		show_front=false
		reviewing=op in ["book","ink","back"]
		back_to="notes"
		g.open("friends")
		return
	f.meeting.last_scroll=0
	if g.page=="talk" and g.talking and g.field.people.has(g.talking):
		u.show_page("talk")
	else:enter("case")

func near_person(id:String)->bool:
	if not g.field.positions.has(id) or not g.field.people.has(id):return false
	if not g.field.people[id].get("options",[]):return false
	var at:Vector2=g.field.positions[id]
	var d:float=g.field.feet.distance_to(at)
	if d>g.field.REACH or d<.25 or g.field.town.occludes(g.field.feet,at):return false
	for other in g.field.actors:
		if other==id:continue
		var q:Vector2=g.field.positions[other]
		if g.field.feet.distance_to(q)<d and Geometry2D.get_closest_point_to_segment(q,g.field.feet,at).distance_to(q)<.31:return false
	return true

func meet(id:String)->void:
	if near_person(id):
		g.talking=id
		g.open("talk")
	else:
		g.open("")
		u.notice("按 Q 辨路。走近，面向本人按 E 交谈。",5.)

func print_line(s:String,x:int,y:int,w:int,h:int,px:int,color:Color=BLACK,title:bool=false)->Label:
	var l:Label=u.label(s,x,y,w,h,px,color,false,title)
	l.add_theme_color_override("font_shadow_color",Color.TRANSPARENT)
	return l

func mark(x:int,y:int,stamped:=false)->void:
	var stamp:=Woodcut.new()
	stamp.stamp=stamped
	stamp.position=Vector2(x,y)
	if stamped:stamp.rotation=-.22
	u.body.add_child(stamp)

func page()->void:
	if not card or tab=="pairs" and not card.get("pairs",[]):tab="contacts" if not card else "case"
	u.rect(0,0,1440,900,Color("061416a1"))
	u.rect(87,64,1276,787,Color("00000072"))
	u.rect(82,53,1276,787,NIGHT)
	u.rect(82,53,1276,3,Color("c3a576"))
	u.rect(82,166,1276,1,RULE)
	mark(151,110)
	u.label("人物往来",204,72,357,51,31,u.GOLD,false,true)
	u.label("GREYHAVEN     /     1897",206,119,345,29,15,u.SEA)
	u.btn("见过的人",568,86,173,switch.bind("contacts"),tab=="contacts",48,18)
	if card:
		u.btn("最后一张桌",751,86,194,switch.bind("case"),tab=="case",48,18)
		u.btn("对读旧事",955,86,171,switch.bind("pairs"),tab=="pairs",48,18).disabled=not card.get("pairs",[])
	else:
		u.btn("G   查看民间委托",751,86,266,g.open.bind("offers"),false,48,18)
	u.btn("返回   Esc",1173,86,145,cancel,false,48,17)
	if tab=="contacts":contacts()
	elif tab=="pairs":pairs()
	else:table()

func sheet(x:int,y:int,w:int,h:int)->void:
	u.rect(x+7,y+8,w,h,Color("02070692"))
	u.rect(x+3,y+4,w,h,Color("a39377"))
	u.rect(x,y,w,h,SHEET)
	u.rect(x+12,y+11,w-24,1,WASH)
	u.rect(x+12,y+h-12,w-24,1,WASH)
	u.rect(x+14,y+12,1,h-24,WASH)
	u.rect(x+w-15,y+12,1,h-24,WASH)

func contacts()->void:
	u.label("最近见过",123,188,350,51,21,u.SEA)
	if not people:
		sheet(512,213,796,539)
		print_line("我还没跟镇上的人说过话。",563,270,694,78,31,TEAL,true)
		print_line("去档案馆找林，或靠近街上的人按 E。说过的话记在这里，走散了也能再看。",564,364,657,179,23)
		u.btn("回到街上",564,606,302,g.open.bind(""),true)
		return
	var index:int=people.find_custom(func(r):return r.id==actor)
	if index<0:index=0
	offset=index-index%PAGE_SIZE
	var row:Dictionary=people[index]
	actor=row.id
	for i in range(offset,mini(offset+PAGE_SIZE,people.size())):
		var item:Dictionary=people[i]
		var entry:Dictionary=f.get_person(item.id)
		var y:int=253+86*(i-offset)
		u.btn(entry.get("name",""),124,y,344,select_person.bind(item.id),actor==item.id,48,19)
		u.label(entry.get("job",""),137,y+48,315,32,16,u.SEA)
	if people.size()>PAGE_SIZE:
		u.btn("‹",124,712,76,select_person.bind(people[(offset-PAGE_SIZE) if offset else people.size()-1].id))
		u.label("%d  /  %d"%[index+1,people.size()],204,712,182,49,17,u.SEA,true)
		u.btn("›",392,712,76,select_person.bind(people[offset+PAGE_SIZE if offset+PAGE_SIZE<people.size() else 0].id))
	var p:Dictionary=f.get_person(actor)
	sheet(505,206,806,511)
	print_line(p.name,548,234,490,49,29,BLACK,true)
	print_line(p.job,550,282,531,36,18,TEAL)
	if p.get("last"):
		print_line(g.NAMES.get(p.last.where,""),1053,238,210,39,18,RUBRIC)
		print_line(p.last.stamp,1053,279,210,38,17)
	u.rect(550,330,716,1,Color("a89679"))
	var history:Array=row.history
	recent=clampi(recent,0,maxi(0,history.size()-1))
	if history:
		var exchange:Dictionary=history[history.size()-recent-1]
		print_line(exchange.q,550,341,708,64,19,TEAL)
		var area:=ScrollContainer.new()
		u.body.add_child(area)
		area.position=Vector2(550,415)
		area.size=Vector2(722,144)
		area.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
		var answer:=print_line(exchange.a,0,0,693,0,21)
		answer.reparent(area,false)
		answer.custom_minimum_size=Vector2(688,85)
		answer.size_flags_horizontal=Control.SIZE_EXPAND_FILL
		u.btn("上一句",514,745,137,turn.bind(recent+1),false,46,17).disabled=recent+1>=history.size()
		u.label("%d  /  %d"%[history.size()-recent,history.size()],651,746,118,46,17,u.SEA,true)
		u.btn("下一句",771,745,137,turn.bind(recent-1),false,46,17).disabled=recent==0
	else:print_line(p.bio,550,366,709,160,22)
	u.rect(550,574,716,1,Color("ae9b80"))
	print_line("眼下",550,592,95,76,17,RUBRIC)
	print_line(row.effect if row.effect else p.bio,648,586,616,90,18)
	u.btn("T   看行迹",927,745,171,trace.bind(p.id),false,46,17)
	if near_person(p.id):u.btn("当面再问",1109,745,199,meet.bind(p.id),true,46,17)
	else:u.btn("回到街上",1109,745,199,g.open.bind(""),false,46,17)

func trace(id:String)->void:
	g.open("overlook")
	if g.page=="overlook":
		f.chart.person=id
		u.show_page("overlook")

func pairs()->void:
	var items:Array=card.pairs
	pair=clampi(pair,0,items.size()-1)
	var row:Dictionary=items[pair]
	u.label("同一件事，各人记得什么？",125,199,322,69,21,u.SEA)
	for i in items.size():
		var other:Dictionary=items[i]
		u.label(other.year,127,284+97*i,310,31,16,u.SEA)
		u.btn(other.title,125,317+97*i,321,select_pair.bind(i),i==pair,47,18)
	u.label("只收录已听见的原话和拿到的纸条。",126,687,319,93,17,u.GREY)
	sheet(485,204,822,579)
	print_line(row.title,526,226,565,54,28,BLACK,true)
	print_line(row.year,1175,229,90,52,24,RUBRIC,true)
	for i in row.sides.size():
		var side:Dictionary=row.sides[i]
		var y:int=297+169*i
		u.rect(528,y-6,734,1,Color("b5a687"))
		print_line(f.get_person(side.id).get("name",""),530,y,471,44,20,TEAL)
		print_line(side.time,1049,y,202,44,16,RUBRIC)
		print_line(side.text,530,y+42,726,111,20)
	if row.sides.size()==1:print_line("另一面还没听到。",530,477,722,90,22,RUBRIC,true)
	u.rect(528,639,732,1,Color("a89679"))
	print_line("维尔手记",530,655,133,75,17,RUBRIC)
	print_line(row.note,672,649,581,89,18)

func table()->void:
	u.label("夜校借桌",127,201,369,42,18,u.SEA)
	u.label("谁来收最后一张桌？",124,243,401,89,29,u.GOLD,false,true)
	u.rect(129,350,369,1,RULE)
	var latest:String=card.status if card.status else "伊夫琳的告示说，掌柜肯借桌。晚班那一栏却空着，克莱尔把排班纸退了回去。"
	u.label(latest,128,367,373,169,21,u.PAPER)
	u.label("晚饭    /    "+card.deadline,128,551,376,54,18,u.SEA)
	if has("apron") and not "apron" in marks:
		u.label("玛莎还在。可以顺口问问她，跟酒馆有没有旧交。",128,601,371,78,17,u.GOLD)
	elif card.waiting:u.label("下一次    /    "+card.waiting,128,601,371,58,18,u.GOLD)
	elif "slip" not in marks and has("slip"):
		u.label("掌柜也记得矿难那晚的事。可以再问一句。",128,601,371,78,17,u.GOLD)
	u.btn("M   地点",128,696,167,f.chart.map_task.bind("table"),false,47,17)
	u.btn("C   怀表",305,696,190,g.open.bind("clock"),false,47,17)
	if confirm:
		request()
	elif reviewing or card.paper and "back" not in marks and not card.result and "promise" not in marks:
		document()
	else:plan()

func plan()->void:
	sheet(541,209,767,416)
	var ready:bool="host" in marks and "worker" in marks
	var result:bool=not card.result.is_empty()
	var done:bool=result or "signed" in marks or "covered" in marks
	print_line("散席以后" if result else "维尔手记",586,236,616,53,26,TEAL,true)
	var line:String=card.next.text if not result else "回条已夹进本页。翻看当时的原话，还能看清他们各自是怎么想的。"
	print_line(line,586,297,670,106,22)
	u.rect(586,416,674,1,Color("af9d83"))
	if done or card.waiting and ("correct" in marks or "sent" in marks):
		print_line("我能替人问清一笔错账。愿不愿再在一张桌上吃饭，得由他们自己说。",588,441,670,108,21,TEAL)
	elif not ready:
		print_line("掌柜    /    格蕾丝·泰勒",588,433,437,46,18)
		print_line("已交谈" if "host" in marks else "11:00 开门",1036,433,218,46,18,RUBRIC)
		print_line("后柜    /    克莱尔·霍金斯",588,487,437,46,18)
		print_line("已交谈" if "worker" in marks else "12:50 上工",1036,487,218,46,18,RUBRIC)
		print_line("夜校告示写着“小掌柜”。见了格蕾丝，可以问问这是谁起的称呼。",588,536,672,65,17,TEAL)
	elif "promise" in marks:
		print_line("我已经答应了。三十日晚，赶回北堤酒馆要算路程，收桌另算十二分钟。",586,439,677,112,21,TEAL)
	else:
		var hint:String="不动笔也能查。公账柜台 18:00 收班。若想帮忙又不想翻旧事，可以当面接下收桌的活。"
		if "back" in marks:hint="我只把凭单给格蕾丝看。克莱尔不愿意将姓名登报。"
		print_line(hint,586,441,668,114,20,TEAL)
	if card.paper:u.btn("查看汤钱凭单",540,651,243,paper,false,48,17)
	elif ready and "promise" not in marks and not done:
		u.btn("B   酒馆副联",540,651,243,f.writing.show.bind("table","friends"),false,48,17)
	if has("book"):u.btn("抄公账  /  12 分钟",796,651,239,decision.bind("book"),true,48,17)
	elif not done and ready and not card.paper and not "promise" in marks and g.data.where!="desk":
		u.btn("去档案馆",796,651,239,u.choose.bind("desk"),false,48,17)
	if has("covered"):u.btn("收桌  /  12 分钟",1047,651,260,decision.bind("covered"),true,48,17)
	elif not done and not card.closing:
		if card.waiting and ("promise" in marks or "correct" in marks or "sent" in marks and not "reply" in marks):
			u.btn("拨表等候",1047,651,260,g.open.bind("clock"),true,48,17)
		elif g.data.where!="inn":u.btn("去北堤酒馆",1047,651,260,u.choose.bind("inn"),true,48,17)
		elif card.next.place=="mine":u.btn("去旧井问斯坦",1047,651,260,u.choose.bind("mine"),true,48,17)
		elif not "promise" in marks:
			var id:String="r139" if "host" in marks and not "worker" in marks else "grace"
			var text:String="问克莱尔" if id=="r139" else "问格蕾丝"
			if not near_person(id):text="走近按 E 交谈"
			u.btn(text,1047,651,260,meet.bind(id),true,48,17)
	if card.pairs:u.btn("对读旧事",541,731,242,switch.bind("pairs"),false,46,17)
	if has("apron"):u.btn("问玛莎",796,731,239,meet.bind("martha"),false,46,17)
	elif has("slip") and done:u.btn("再问格蕾丝",796,731,239,meet.bind("grace"),false,46,17)
	u.btn("回到街上",1047,731,260,g.open.bind(""),false,46,17)

func document()->void:
	var back:bool="back" in marks and not show_front
	sheet(547,205,752,490)
	print_line("北堤酒馆     /     一八七一年",593,233,566,46,20,TEAL)
	print_line("背面" if back else "正面",1175,233,96,46,18,RUBRIC)
	print_line("六号泵站    ·    杂费" if back else "工钱    ·    扣款与补发",590,294,647,68,30,BLACK,true)
	u.rect(591,376,665,2,Color("918367"))
	var rows:Array=[["改班当周的饭钱","另记杂费"],["入账","六号泵站已付"],["经手","格蕾丝·泰勒"]] if back else [["克莱尔·霍金斯","全额扣下"],["改班当周的汤钱",""],["补发","托人退还"]]
	for i in rows.size():
		print_line(rows[i][0],595,384+54*i,395,50,20)
		print_line(rows[i][1],1001,384+54*i,247,50,19,RUBRIC)
		u.rect(591,437+54*i,664,1,Color("b7a88b"))
	mark(646,608,true)
	var note:String="正面记着扣款和补发。纸薄得透光，底下还有一行倒着的字。" if not back else "泵站付过这笔饭钱。格蕾丝却从克莱尔的工钱里扣了全部亏空。谁去告诉当年的两家店？"
	print_line(note,705,565,542,93,18,TEAL)
	if has("back"):
		u.btn("把凭单翻过来",550,724,357,press.bind("back"),true,50,19)
		u.btn("先放回手记",923,724,373,g.open.bind("notes"),false,50,18)
	else:
		if "back" in marks:u.btn("再看正面" if back else "再看背面",550,724,357,paper.bind(back),false,50,18)
		u.btn("回到夜校借桌",923,724,373,switch.bind("case"),true,50,18)

func request()->void:
	var lines:Dictionary={
		"book":["抄下汤钱凭单","去公账架调卷，抄完要十二分钟。不会花墨，也不占今天的共同签名名额。"],
		"covered":["留下收桌","要花十二分钟。我接下今晚的活，旧事不会因此自行了结。"],
		"ink":["改动酒馆封签","只把拆阅日期提前。花一滴墨和两分钟，可能招来注意。若不愿动笔，仍可回馆抄账。"]
	}
	var entry:Array=lines[confirm]
	sheet(542,217,764,395)
	print_line(entry[0],594,276,645,64,29,BLACK,true)
	print_line(entry[1],595,357,653,131,22,TEAL)
	if confirm=="ink":print_line(f.data.warning.title,595,502,661,62,19,RUBRIC)
	u.btn("确定这样做",543,660,366,press.bind(confirm),true,52,19).disabled=not has(confirm)
	u.btn("先不动",922,660,384,cancel,false,52,19)
