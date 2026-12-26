extends RefCounted

# Keep the world, the last spoken line and the player's next words in view.
# A transcription and sources can be read without asking the person twice.
var g
var u
var f:
	get:return u.watch
var actor:=""
var aside:=""
var writing:=false
var promise:={}
var last_scroll:=0
var action_list:ScrollContainer
const FIRST_LINES={
	"absent":"先生，我敲到第三下，门里有个女人应了声「到」。门从头到尾都没开，我哪晓得是谁？",
	"accepted":"维尔先生，托马斯十三年前最后那一班的工钱，您能替我算个明白吗？我来这一趟，可不想明儿就上了报。",
	"refused":"我还没进厂门，芬奇就开好了罚单！先生，替班的事我连嘴都没张过，他从哪儿听来的？"
}
const REASONS={
	"wages":"现在只请对方核工资。这一时段只能问一人，对方拒绝也用掉机会。答应了还要等复核回信。今天的正式复查名额不受影响。",
	"promise":"我会替她守住姓名，只把公账交出去。以后若把她的私事送给报社，她会记得我说过的话。",
	"press":"她还要在罐头厂谋生。问她能不能把信给记者看，可能让她觉得我不打算守密。",
	"help":"诺亚会去梨摊找人顶班。消息可能先于信传到车间。玛莎还没答应请假。",
	"quiet":"请邮差只留便条，不托街坊找人。玛莎不一定会在家等。",
	"secret":"三天只能托一个人查钟。这次只请对方私下查，可我不能保证对方一定守口如瓶。",
	"open":"三天只能托一个人查钟。多问几位街坊，或许能找到目击者，也可能传开。",
	"check":"一起查退件簿。能确认存根上写了什么，未必查得出门后是谁。"
}

func setup(shell)->void:
	g=shell.g
	u=shell.u

func reset()->void:
	actor=""
	aside=""
	writing=false
	last_scroll=0
	action_list=null
	promise={}

func cancel()->bool:
	if promise:
		promise={}
	elif aside:aside=""
	elif writing:writing=false
	else:return false
	u.show_page("talk")
	return true

func toggle(which:String)->void:
	if is_instance_valid(action_list):last_scroll=action_list.scroll_vertical
	aside="" if aside==which else which
	promise={}
	writing=false
	u.show_page("talk")

func type_line()->void:
	writing=not writing
	promise={}
	aside=""
	u.show_page("talk")
	if writing:u.reply.grab_focus()

func tone(s:String)->String:
	if "核实工钱" in s:return "wages"
	if "不记您的姓名" in s or "不会写进您的名姓" in s or "只核公账" in s:return "promise"
	if "记者过来" in s:return "press"
	if "找个替班" in s:return "help"
	if "留张条子" in s:return "quiet"
	if "私下查" in s:return "secret"
	if "问问街坊" in s:return "open"
	if "翻查退件簿" in s:return "check"
	return ""

func select(cmd:Dictionary,text:String)->void:
	if is_instance_valid(action_list):last_scroll=action_list.scroll_vertical
	if cmd.type=="second":
		u.sv.enter(cmd.id)
		return
	if cmd.type=="friends":
		var row:Dictionary=friend_op(cmd.op)
		if not row:
			u.show_page("talk")
			return
		if row.risk:
			promise={"what":text,"cmd":cmd,"risk":"friends"}
			aside=""
			writing=false
			u.show_page("talk")
			return
		last_scroll=0
		g.send(cmd)
		return
	var k:=tone(text)
	if k:
		promise={"what":text,"cmd":cmd,"risk":k}
		aside=""
		writing=false
		u.show_page("talk")
		return
	g.send(cmd)

func agree(cmd:Dictionary)->void:
	promise={}
	writing=false
	aside=""
	last_scroll=0
	g.send(cmd)

func friend_op(op:String)->Dictionary:
	for row in f.friends.card.get("menu",[]):
		if row.op==op and row.id==actor:return row
	return {}

func speech(words:String)->void:
	var area:=ScrollContainer.new()
	u.body.add_child(area)
	area.position=Vector2(76,630)
	area.size=Vector2(677,156)
	area.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	var line:Label=u.label(words,0,0,648,0,23,u.PAPER,false,true)
	line.reparent(area,false)
	line.custom_minimum_size=Vector2(644,123)
	line.size_flags_horizontal=Control.SIZE_EXPAND_FILL

func page(p:Dictionary)->void:
	var d:Dictionary=g.data
	var entry:Dictionary=f.get_person(p.id)
	if actor!=p.id:
		reset()
		actor=p.id
	var current:Dictionary=d.visit if d.visit and d.visit.local and d.visit.actorId==p.id else {}
	var history:Array=d.chat.filter(func(row):return row.id==p.id)
	for card in f.friends.people:
		if card.id==p.id:
			history=card.history
			break
	var words:String=history.back().a if history else "对方抬眼打量了你一下，静静等着你先开口。"
	var at_door:bool=current.get("status","") in ["pending","deferred"]
	if at_door:words={"accepted":"我就坐一会儿，维尔先生。十一点那班厂车，我得赶上。","absent":"先生，这趟的回执我照规矩填了。可有件事没地方写。","refused":"先生，您看看这张罚单。上头这个时辰，能对吗？"}[current.outcome]
	elif current and not current.get("linesSince",0):
		if current.status=="heard":words=FIRST_LINES[current.outcome]
		elif current.status=="checked":words=u.RETURN_NOTE
	u.rect(811,56,581,795,Color("0a1b1ef6"))
	u.rect(811,56,119,3,u.GOLD)
	var replied:bool=not at_door and not history.is_empty() and words==history.back().a
	var top:=490 if replied else 537
	u.rect(45,top,746,851-top,Color("0b1a1cf2"))
	u.rect(45,top,4,851-top,u.SEA)
	u.label(p.name,74,top+12,469,48,29,u.GOLD,false,true)
	u.label(p.job,76,top+56,245,32,17,u.SEA)
	u.label(g.NAMES[d.where],316,top+56,213,32,17,u.GREY)
	if replied:
		u.btn("人物往来",579,top+21,176,f.friends.enter.bind("contacts",p.id),false,41,17)
		u.label(history.back().q,76,top+88,686,49,18,u.SEA)

	speech(words)
	var last:String=history.back().get("event","") if history else ""
	if not last and history and history.back().get("source","")=="interview":last="这段话我记在手记里了。"
	if last and replied:
		u.rect(75,790,681,1,f.DULL)
		u.label(last,76,794,684,49,17,u.GOLD)
	u.btn("人物与行迹",841,86,168,toggle.bind("person"),aside=="person",43,17)
	u.btn("翻看谈话",1019,86,155,toggle.bind("history"),aside=="history",43,17)
	u.btn("告辞  Esc",1185,86,172,g.back,false,43,17)
	u.rect(842,150,515,1,f.DULL)
	if not u.reply:
		u.reply=u.input(843,769,394,"另问一句")
		u.reply_to=p.id
		u.reply.text_submitted.connect(u.ask)
	else:
		u.body.move_child(u.reply,-1)
		u.reply.position=Vector2(843,769)
	u.reply.hide()
	if aside=="person":
		bio(p,entry,history)
		return
	if aside=="history":
		logbook(history)
		return
	if d.suggestion and d.suggestion.actorId==p.id:
		var ev:Dictionary=d.suggestion
		commit(u.cost(ev.label),tone(ev.label),{"type":"confirm","id":p.id,"token":ev.token},{"type":"cancel","id":p.id,"token":ev.token})
		return
	if promise:
		if promise.cmd.get("type")=="talk" and not promise.cmd.text in p.options:promise={}
		elif promise.cmd.get("type")=="friends" and not friend_op(promise.cmd.op):promise={}
		else:
			commit(promise.what,promise.risk,promise.cmd)
			return
	var intro:String="接着问" if history else "开口之前"
	if at_door:intro="先听来意"
	var around:Array=f.friends.card.get("menu",[]).filter(func(row):return row.id==p.id)
	if at_door:around=[]
	u.label(intro,844,164,232,50,23,u.GOLD)
	if around or f.friends.card and p.id in ["grace","r139","stan"] and not at_door:
		u.btn("夜校借桌    /    手记",1080,166,275,f.friends.enter.bind("case"),false,42,17)
	var actions:Array=[]
	if p.id=="martha" and (u.sv.ops.has("borrow") or u.sv.ops.has("trace")):
		actions.append(["Z   您拿着工钱袋，只比一下门牌，行吗？",{"type":"second","id":"carbon"}])
	if p.id=="joel" and (u.sv.ops.has("counter") or u.sv.ops.has("joel")):
		actions.append(["Z   我想查四一三号用过的字盘。",{"type":"second","id":"handler" if u.sv.ops.has("joel") else "carbon"}])
	if at_door:
		actions.append(["先听他道明来意" if p.gender else "先听她道明来意",{"type":"respond","choice":"listen","eventId":current.id}])
	elif current.get("status","")=="heard" and current.outcome=="absent":
		actions.append(["同去翻查退件簿  /  5 分钟",{"type":"respond","choice":"check","eventId":current.id}])
	var guide:String=d.get("guide",{}).get("option","") if d.get("guide",{}).get("id","")==p.id else ""
	# Keep a main-line prompt and the newest follow-up above previously asked questions.
	var asked_rows:Array=[]
	for text in p.options:
		var row:=[u.cost(text),{"type":"talk","id":p.id,"text":text}]
		if history.any(func(e):return e.get("q")==text or e.get("asked","")==text):asked_rows.append(row)
		elif guide and guide in text:actions.append(row)
	var ordered:Array=["host","worker","correct","foreman","slip","sent","promise","apron","coin","ferry"]
	for op in ordered:
		for a in around:
			if a.op!=op:continue
			actions.append([a.q+"    /    %d 分钟"%a.minutes,{"type":"friends","op":op}])
	for text in p.options:
		if guide and guide in text or history.any(func(e):return e.get("q")==text or e.get("asked","")==text):continue
		actions.append([u.cost(text),{"type":"talk","id":p.id,"text":text}])
	actions.append_array(asked_rows)
	var end:int=658 if writing else 682
	var rows:=list_box(220,end-220)
	for row in actions:
		var cmd:Dictionary=row[1]
		var asked:bool=cmd.type=="talk" and history.any(func(e):return e.get("q")==cmd.text or e.get("asked","")==cmd.text)
		var lit:bool=not asked and (cmd.type in ["respond","second"] or guide and guide in row[0] or cmd.type=="friends" and cmd.op in ["host","worker","correct","foreman","sent"])
		var b:Button=u.btn(("已问    ·    " if asked else "")+row[0],0,0,488,select.bind(cmd,row[0]),lit,55,18)
		if asked:b.add_theme_color_override("font_color",u.GREY)
		b.reparent(rows,false)
		b.alignment=HORIZONTAL_ALIGNMENT_LEFT
		b.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
		b.custom_minimum_size=Vector2(487,55)
		for key in ["normal","hover","pressed"]:
			var style:=b.get_theme_stylebox(key)
			style.content_margin_left=14
			style.content_margin_right=14
			style.content_margin_top=9
			style.content_margin_bottom=9
	if last_scroll:action_list.set_deferred("scroll_vertical",last_scroll)
	u.reply_line=u.label("",843,end+6,511,52,16,u.SEA)
	u.reply_status()
	if writing:
		u.reply.show()
		u.btn("收起",843,722,110,type_line,false,38,16)
		u.label("在线会发送你的问题，请勿输入隐私。" if d.get("ai",{}).get("enabled",false) else "本地只认部分问法，先问上面的线索。",967,713,384,52,16,u.GREY)
		u.btn("问",1249,769,108,func():u.ask(u.reply.text),true)
	else:
		u.btn("另问一句" if d.get("ai",{}).get("enabled",false) else "另问一句    /    本地问法有限",843,763,513,type_line,false,51,18)

func list_box(y:int,h:int)->VBoxContainer:
	action_list=ScrollContainer.new()
	action_list.position=Vector2(843,y)
	action_list.size=Vector2(518,h)
	action_list.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	u.body.add_child(action_list)
	var rows:=VBoxContainer.new()
	action_list.add_child(rows)
	rows.add_theme_constant_override("separation",9)
	return rows

func commit(label:String,key:String,cmd:Dictionary,refuse:Dictionary={})->void:
	u.label("说出口以前",843,185,507,60,24,u.GOLD)
	u.label(label,843,255,512,113,22,u.PAPER)
	var meaning:String=REASONS.get(key,"点头后我才开口托付。对方可以拒绝。")
	if key=="friends":meaning=friend_op(cmd.op).get("risk",meaning)
	u.label(meaning,843,385,512,166,20,u.SEA)
	var rest:String=""
	if key=="wages":rest="这一时段还能请 %d 人核工资。"%f.data.cash.asks
	if key in ["secret","open"]:rest="这三天还能托 %d 人查钟。"%f.data.cash.bell
	u.label(rest,843,558,514,67,18,u.GOLD)
	u.btn("确认开口",843,658,513,agree.bind(cmd),true,55,20)
	u.btn("先不说",843,729,513,agree.bind(refuse) if refuse else cancel,false,55,19)

func bio(p:Dictionary,entry:Dictionary,history:Array)->void:
	u.label(p.name+"    /    "+p.job,843,176,514,70,22,u.GOLD)
	u.label(entry.get("bio","我只知道眼前这人的名字和行当。想多知道一点，得问本人。"),843,256,515,130,20,u.PAPER)
	var events:Array=entry.get("events",[])
	u.rect(843,404,512,1,f.DULL)
	u.label("我能核对的行迹",843,412,517,52,18,u.SEA)
	if not events:u.label("正在这里交谈。以前没记下他的行迹。",843,478,512,99,20,u.GREY)
	for i in mini(events.size(),3):
		var ev:Dictionary=events[i]
		u.label(ev.stamp+"    "+g.NAMES.get(ev.where,"")+"    /    "+ev.text,843,472+78*i,514,74,18,u.PAPER)
	u.btn("继续谈",843,745,512,toggle.bind("person"),true)

func logbook(history:Array)->void:
	if not history:u.label("这次还没有问过话。",843,223,520,73,22,u.GREY)
	var rows:=list_box(182,525)
	for i in history.size():
		var line:Dictionary=history[history.size()-i-1]
		for part in [line.q,line.a]:
			var label:Label=u.label(part,0,0,487,0,18,u.SEA if part==line.q else u.PAPER)
			label.reparent(rows,false)
			label.custom_minimum_size=Vector2(481,36)
	u.btn("继续谈",843,745,513,toggle.bind("history"),true)
