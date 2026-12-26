extends RefCounted

const COLORS={"yellow":"f4ca70","red":"fa8d80","grey":"b1bbc7","none":"91c7b5","unknown":"dac69b","black":"19191c"}
const STATUS={"sealed":"已封笔","write":"可改写","locked":"暂不能改"}
var g
var u
var f:
	get:return u.watch
var chosen:=""
var reading:=false
var offer:={}
var prior:="book"

func setup(shell)->void:
	g=shell.g
	u=shell.u

func reset()->void:
	chosen=""
	reading=false
	offer={}

func cancel()->bool:
	if offer:
		g.open("margin")
		return true
	if reading:
		reading=false
		u.show_page(g.page)
		return true
	if g.page=="chapters":
		if prior=="book":
			g.book()
			return true
		g.open(prior if prior in ["margin","notes","offers","agency","friends",""] else "")
		return true
	return false

func show(id:String="",from_page:String="book")->void:
	chosen=id
	reading=false
	prior=from_page
	if g.page=="chapters":u.show_page("chapters")
	else:g.open("chapters")

func see_warnings()->void:
	reading=not reading
	u.show_page(g.page)

func set_entry(id:String)->void:
	chosen=id
	reading=false
	offer={}
	u.show_page(g.page)

func opener()->bool:
	return not g.data.turn and not g.data.order and g.data.inferred

func summary()->String:
	var open:int=f.data.chapters.filter(func(a):return a.state=="write").size()
	return "B   撰写篇章   ·   %d 处可改      /      "%open+f.data.warning.title

func trace(w:Dictionary,x:int,y:int)->void:
	var color:=Color(COLORS[w.tone])
	u.rect(x,y,294,47,Color("253636"))
	u.rect(x,y,4,47,color)
	u.label(w.title,x+17,y+2,268,43,18,color)
	if w.inner:
		var shade:=Color(COLORS[w.inner])
		u.label("灰雾里有一道红弧" if w.inner=="red" else "灰雾里有一圈黄光",x,y+52,294,37,17,shade)

func page()->void:
	if offer:
		reservation()
		return
	var list:Array=f.data.chapters
	var w:Dictionary=f.data.warning
	if not list:return
	var entry:Dictionary=list[0]
	if not chosen and not opener():
		var fresh:=list.filter(func(a):return a.state=="write")
		if fresh:entry=fresh[0]
		else:entry=list.back()
	for item in list:
		if item.id==chosen:entry=item
	chosen=entry.id
	u.panel("撰写篇章","《未定稿》    /    余墨 %d 滴    ·    %s"%[g.data.ink,g.data.time],124,1192)
	var owner:Dictionary=f.get_task(entry.task)
	if owner:
		u.btn(owner.list+"   "+owner.title,617,160,528,f.jump.bind(owner.id),false,46,18)
	u.rect(488,252,1,515,f.DULL)
	u.label("选一件事，查看能改的那一笔。",166,252,301,55,17,u.SEA)
	for i in list.size():
		var item:Dictionary=list[i]
		u.btn(item.title,166,307+i*(48 if list.size()>5 else 55),298,set_entry.bind(item.id),item.id==chosen and not reading,42 if list.size()>5 else 45,17)
	trace(w,166,603)
	u.btn("回到这一笔" if reading else "辨认预警",166,711,297,see_warnings,false,46,18)
	if reading:
		warnings(w)
		return
	u.label(STATUS[entry.state]+"    /    "+entry.title,526,247,737,45,19,u.SEA)
	u.label(entry.field,526,291,727,64,27,u.GOLD,false,true)
	var group:Array=[["依据",entry.why],["用意",entry.aim],["牵动",entry.impact],["代价",entry.price]]
	for i in group.size():
		var y:=362+i*65
		u.label(group[i][0],526,y,107,57,17,u.GREY)
		u.label(group[i][1],640,y,625,58,19,u.GOLD if i==3 else u.PAPER)
	u.rect(526,623,739,1,f.DULL)
	u.label(entry.echo,526,630,735,66,18,u.SEA)
	if entry.op=="post":
		u.btn("改为上午十点",526,711,359,u.decide.bind(0),true,46,19).disabled=entry.state!="write"
		u.btn("仍留作下午四点",895,711,370,u.decide.bind(1),false,46,19)
	elif entry.op in ["divert","pledge"]:
		var txt:String="请守钟人见证改送" if entry.op=="pledge" else "改送原件"
		u.btn(txt,526,711,359,g.send.bind({"type":"margin","op":entry.op,"stamp":g.data.margin.stamp}),true,46,19)
		u.btn("先看交接办法",895,711,370,g.open.bind("margin"),false,46,19)
	elif entry.op=="table":
		u.btn("提前拆阅副联",526,711,359,f.friends.decision.bind("ink"),true,46,19)
		u.btn("回到夜校借桌",895,711,370,f.friends.enter.bind("case"),false,46,19)
	elif entry.op=="register":
		u.btn("今晚提前开柜",526,711,359,u.decide.bind(0),true,46,19)
		u.btn("回去想想",895,711,370,g.open.bind("book"),false,46,19)
	else:
		var r:Dictionary=f.get_task(entry.task)
		if r:u.btn("去看这件事",526,711,359,f.jump.bind(entry.task),false,46,19)
		elif entry.id.begins_with("ink"):u.btn("查看交接回条",526,711,359,g.open.bind("margin"),false,46,19)
		u.btn("回到本章",895,711,370,g.book,true,46,19)

func warnings(w:Dictionary)->void:
	u.label(w.note,528,257,729,85,22,Color(COLORS[w.tone]))
	u.label(w.detail,528,352,728,73,19,u.PAPER)
	var legend:Array=[
		["黄环","至少有一位超凡者已经察觉偏移，尚无迫近的危险。","yellow"],
		["红弧","有人很可能沿着经手记录找到我。","red"],
		["灰雾","接近神明。预感可能被遮住或替换，研究逆潮纹才能辨清。","grey"],
		["断环","灰里透黑，继续就有性命之忧。能停笔时先停笔。","black"]
	]
	for i in legend.size():
		var y:=441+i*79
		u.rect(527,y,735,1,f.DULL)
		var line:Array=legend[i]
		if i==3:u.rect(527,y+15,93,42,Color("070a0c"))
		u.label(line[0],534,y+5,90,64,18,u.PAPER if i==3 else Color(COLORS[line[2]]))
		u.label(line[1],637,y+3,626,69,18,u.PAPER)

func move(cmd:Dictionary)->void:
	if cmd.op in ["divert","pledge"]:
		for ch in f.data.chapters:
			if ch.op==cmd.op:
				show(ch.id,"margin")
				return
		u.notice("这笔交接已经封好，地点不能再改。")
	elif cmd.op=="joint":
		prior="margin"
		offer=cmd
		g.open("chapters")
	else:g.send(cmd)

func reservation()->void:
	u.panel("请本人签字申请复查","值房公务    /    交接原件")
	u.label(f.data.cash.word,329,267,778,59,26,u.GOLD)
	u.label("我可以去问，签不签由本人决定。对方答应后，姓名留在收件簿，原件留柜，今天没人能再和我共同签名申请复查。",329,347,767,145,21,u.PAPER)
	u.label("当面问一次要六分钟。对方拒绝，名额还在。",329,508,767,75,19,u.SEA)
	u.btn("当面问问    /    6 分钟",329,620,772,g.send.bind(offer),true)
	u.btn("先不问",329,687,772,g.open.bind("margin"))

func refreshed()->void:
	if offer:
		offer={}
		g.open("margin")
	else:u.show_page(g.page)
