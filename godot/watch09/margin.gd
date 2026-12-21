extends RefCounted

# Reading stays local. Match the entire receipt because several entries may
# share a time or title and new responses replace the history array.
var selected:Dictionary={}
var last_seen:Dictionary={}
var last_heading:=""
var receipts_open:=false

# These explanations describe the request, never a decision taken by the NPC.
const TRADEOFFS={
	"joint":"受理后原联留柜，今天不能再替别人联名。",
	"strip":"若本人答应，原件就不能再用来保工钱。",
	"sound":"最多抵两便士，便条送到还要另核炉号。",
	"divert":"与主案共用墨。无净线时改送会沾盐。",
	"ask":"林若答应，本卷唯一的保函就寄出了。",
	"peek":"只见压痕，还得查实物。无净线会沾盐。",
	"send":"寄给本人作凭据，是否申诉由本人决定。",
	"ward":"烧掉唯一的保函。净线只能挡下一次。",
	"yield":"压住代答，本卷不能再改送或拓读。",
	"pledge":"仍会留下代答声，工程师可能不肯作证。"
}

func unread(m:Dictionary)->bool:
	return not m.history.is_empty() and m.history.back()!=last_seen

func has_news(m:Dictionary)->bool:
	# A new consignment can become available without adding a receipt.
	return unread(m) or (m.edition>0 and not m.closed and m.heading!=last_heading)

func enter(m:Dictionary)->void:
	receipts_open=false
	if unread(m):selected={}

func read(ui,row:Dictionary)->void:
	selected=row
	ui.g.cue("paper",-12.)
	ui.show_page("margin")

func actions(ui,m:Dictionary,x:int,y:int,w:int,gap:int,px:=20,preview:Label=null)->void:
	for i in m.actions.size():
		var item:Dictionary=m.actions[i]
		# Bind the stamp visible when the choice was offered, even if the
		# player happens to click while a pulse is in flight.
		var command:={"type":"margin","op":item.id,"stamp":m.stamp}
		var choice:Button=ui.btn(item.label,x,y+gap*i,w,ui.watch.writing.move.bind(command) if ui.d.has("folio") else ui.g.send.bind(command),item.id=="v3",gap-9,px)
		if preview and TRADEOFFS.has(item.id):
			choice.mouse_entered.connect(preview.set_text.bind(TRADEOFFS[item.id]))
			choice.mouse_exited.connect(preview.set_text.bind(preview.text))

func show(ui,m:Dictionary)->void:
	last_heading=m.heading
	if m.edition==4:
		request(ui,m)
		return
	if not m.edition:
		ui.panel(m.heading,"《未定稿》    /    页边",248,944)
		ui.label(m.body,292,253,856,147,22)
		ui.label(m.clock,292,407,856,46,19,ui.SEA)
		if not m.closed:actions(ui,m,292,473,856,65)
		ui.label(m.hint,292,683,856,91,19,ui.GREY)
		return
	var edition:String=["","第一版","第二版","第三版"][int(m.edition)]
	ui.panel(m.heading,"《未定稿》    /    页边    ·    "+edition+"        "+m.clock,100,1240)
	var gap:=55 if m.actions.size()>4 else 64
	var top:=251+int((275-gap*m.actions.size())*.35)
	ui.label(m.body,142,top,650,159,21)
	if not ui.d.route and not m.closed:actions(ui,m,142,top+171,650,gap)
	ui.rect(848,254,469,447,Color("14282a"))
	ui.rect(848,254,54,2,ui.SEA)
	receipt(ui,m)
	ui.rect(142,707,1156,1,Color("4f655d"))
	ui.label(m.hint,142,718,855,78,19,ui.SEA)
	if not ui.d.route:
		ui.btn("怀表   C",1021,734,130,ui.g.open.bind("clock"),false,45,18)
		ui.btn("街图   M",1164,734,134,ui.g.open.bind("map"),false,45,18)

func turn_over(ui)->void:
	receipts_open=not receipts_open
	ui.g.cue("paper",-12.)
	ui.show_page("margin")

# Returning to the case only opens a page or returns to the street.
# In particular this must never queue a wait, a signature or travel.
func case_step(g)->Array:
	var d:Dictionary=g.data
	var here:String=d.get("where","")
	var guide:Dictionary=d.get("guide",{})
	var job:String=guide.get("job","")
	if job in ["witness","bell","name"] and guide.get("place","") and guide.get("action",""):
		if here==guide.place:return ["回街，按 E "+guide.action,""]
		var place:String="北堤酒馆" if guide.place=="inn" else g.NAMES.get(guide.place,"地图标记处")
		return ["到"+place+"，"+guide.action,"map"]
	if job=="desk" and here!="desk":return ["回档案馆办理主案","map"]
	match int(d.turn):
		0:
			if d.get("order",""):return ["查看东街投递安排","book"]
			if d.get("marks",[]).size()<3:
				return ["回案头按 F 验信，先留一滴墨",""] if here=="desk" else ["回档案馆验信，先留一滴墨","map"]
			if d.tail.stage<4:return ["可拨表等副联，不必紧跟邮差","clock"]
			return ["查看投递时间，09:41 封袋" if d.get("inferred",false) else "比对四份交接记录","book"]
		1:
			if not d.get("knock","") and here!="east":return ["去东街三号看投递","map"]
			return ["查看投递与回执安排","book"]
		2:
			return ["核算津贴，交账将到次日","book"] if here=="desk" else ["回档案馆核算夜班津贴","map"]
		3:return ["核对旧账，留意工资单联署","book"]
		4:return ["查旧饭票，还能问酒馆掌柜","book"]
		5:return ["决定要不要让晚报追查","book"]
		6:return ["决定是否发请柬，再等到夜里","book"]
		7:return ["主持点名，再等到明早","book"] if here=="desk" else ["回档案馆主持点名","map"]
	return ["回街查看下一步",""]

func resume_case(g)->void:
	var target:String=case_step(g)[1]
	for task in [g.cape,g.works,g.tide,g.yard]:task.pinned=false
	if target=="book":g.book()
	else:g.open(target)

# In the fourth edition the witness keeps the left leaf. Receipts replace
# the choices on the right, so reading one never accepts a request.
func request(ui,m:Dictionary)->void:
	var ready:bool=not ui.d.route and not m.closed and not m.actions.is_empty()
	var reading:=not ready or receipts_open
	ui.rect(0,0,1440,900,Color("06141680"))
	ui.rect(100,110,1240,684,ui.INK)
	ui.rect(100,110,90,3,ui.GOLD)
	var compact:bool=ui.d.get("tide",{}).get("active",false)
	ui.label(("页边    ·    " if compact else "《未定稿》    /    页边     ·     ")+m.clock,142,142,338 if compact else 542,44,18,ui.SEA)
	if ui.d.get("tide",{}).get("active",false):
		ui.btn("H   "+("收起测线" if ui.g.tide.pinned else "北堤测标"),481,142,147,ui.g.tide.toggle.bind(ui.g),false,44,17)
		ui.btn("K   "+("收起路线" if ui.g.works.pinned else "查告示"),638,142,132,ui.g.works.toggle.bind(ui.g),false,44,17)
	elif ui.g.works.active(ui.g):
		ui.btn("K   "+("收起路线" if ui.g.works.pinned else "二号炉与发票"),706,142,244,ui.g.works.toggle.bind(ui.g),false,44,18)
	if ui.d.get("yard",{}).get("active",false):
		ui.btn("V   "+("返回主线" if ui.g.yard.pinned else "追查退件 413"),781 if compact else 706,142,169 if compact else 244,ui.g.yard.toggle.bind(ui.g),false,44,17)
	if ready:
		var caption:="收起回执" if reading else ("新回执" if unread(m) else "查看回执")
		var switcher:Button=ui.btn(caption+"   ·   %d"%m.history.size(),971,142,181,turn_over.bind(ui),not reading and unread(m),44,18)
		switcher.disabled=m.history.is_empty()
	ui.btn("返回  Esc",1172,142,126,ui.g.back,false,44,17)
	ui.rect(142,210,1156,1,Color("4f655d"))

	if not ui.d.route:
		ui.btn("主案    ·    "+case_step(ui.g)[0],142,222,503,resume_case.bind(ui.g),false,41,17)
		ui.btn("暂停存读档",657,222,140,ui.g.open.bind("pause"),false,41,17)
	var line:String=m.get("line","")
	if not line.is_empty() and not m.closed:
		ui.label(m.get("voice",""),142,278,620,38,21,ui.GOLD)
		ui.rect(142,333,3,128,Color("65887f"))
		ui.label(line,167,320,610,156,28,ui.PAPER,false,true)
		ui.label(m.heading,142,491,655,56,21,ui.SEA)
		ui.label(m.body,142,554,655,121,19,ui.GREY)
	else:
		ui.label(m.heading,142,286,655,109,31,ui.GOLD,false,true)
		ui.label(m.body,142,403,655,232,21,ui.PAPER)

	if reading:
		ui.rect(848,245,469,447,Color("14282a"))
		ui.rect(848,245,54,2,ui.SEA)
		receipt(ui,m)
	else:
		var gap:=68
		var y:=265+int((6-m.actions.size())*gap*.5)
		var writes:bool=m.actions.any(func(a):return a.id in ["peek","divert"])
		var advice:="无净线时拓读或改送会沾盐。两道盐印会合书。" if writes else "可先查主案。指向选项查看代价。"
		var preview:Label=ui.label(advice,820,y-44,478,39,17,ui.GOLD,true)
		actions(ui,m,820,y,478,gap,18,preview)

	ui.rect(142,704,1156,1,Color("4f655d"))
	var trail:bool=ui.g.cape.active(ui.g) and not ui.d.route
	ui.label(m.hint,142,714,590 if trail else 721,70,18,ui.SEA)
	if trail:ui.btn("L   "+("收起" if ui.g.cape.pinned else "蓝线"),749,727,122,ui.g.cape.toggle.bind(ui.g),false,44,18)
	if not ui.d.route:
		ui.btn("值房   R",885,727,128,ui.g.open.bind("agency"),false,44,18)
		ui.btn("怀表   C",1027,727,128,ui.g.open.bind("clock"),false,44,18)
		ui.btn("街图   M",1169,727,129,ui.g.open.bind("map"),false,44,18)

func receipt(ui,m:Dictionary)->void:
	var rows:Array=m.history
	if rows.is_empty():
		ui.label("尚无回执",867,430,431,52,21,ui.GREY,true)
		return
	var index:int=rows.find(selected)
	var last:=rows.size()-1
	if index<0:index=last
	selected=rows[index]
	if index==last:last_seen=selected
	ui.label("回执     %d   /   %d"%[index+1,rows.size()],867,254,431,42,18,ui.SEA)
	ui.label(selected.time,867,303,431,36,18,ui.GREY)
	ui.label(selected.title,867,344,431,77,25,ui.GOLD)
	ui.label(selected.text,867,425,431,190,19)
	ui.btn("上一张",867,636,132,read.bind(ui,rows[index-1]),false,46,18).disabled=index==0
	ui.btn("下一张",1012,636,132,read.bind(ui,rows[mini(index+1,last)]),false,46,18).disabled=index==last
	ui.btn("新回执" if unread(m) else "最新",1157,636,141,read.bind(ui,rows.back()),unread(m),46,18).disabled=index==last
