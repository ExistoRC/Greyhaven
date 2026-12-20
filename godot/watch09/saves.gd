extends RefCounted
var origin:="menu"
var tab:=0
var pending:={}
var feedback:=""

func enter(g)->void:
	origin=g.page
	tab=1 if origin=="credits" and not g.data.get("saves",[]).is_empty() else 0
	pending={}
	feedback=""
	g.open("saves")

func back(g)->void:
	if g.busy and g.sent.get("type","") in ["bookmark","rewind"]:return
	if pending:
		pending={}
		g.ui.show_page("saves")
	else:g.open(origin)

func select(g,n:int)->void:
	tab=n
	feedback=""
	g.ui.show_page("saves")

func request(g,op:String,id:String,row:Dictionary)->void:
	if g.busy and g.sent.get("type","") not in ["pulse","step"]:return
	pending={"type":op,"id":id,"token":row.get("token",""),"description":describe(g,row)}
	if op=="bookmark" and not row:submit(g)
	else:g.ui.show_page("saves")

func submit(g)->void:
	if not pending:return
	g.send({"type":pending.type,"id":pending.id,"token":pending.token})

func describe(g,row:Dictionary)->String:
	if not row:return ""
	var room={"guest":"黛尔旅店二楼","shelter":"教区收容舍","duty":"档案馆值宿室"}
	return "%s  ·  %s  ·  %s"%[row.title,row.time,room.get(row.place,g.NAMES.get(row.place,"街面"))]

func received(g,ok:bool)->void:
	pending={}
	feedback="已存好。可以随时回到这一刻。" if ok else g.data.get("error","时间已更新，请重新选取。")
	if ok and g.data.has("backup"):
		feedback="已存好，另有一份本机备份。" if g.data.backup else "本次已保存。独立备份未能更新，请检查磁盘空间。"
	if g.page=="saves":g.ui.show_page("saves")

func page(g,ui)->void:
	ui.panel("保存与读档","本机案卷    /    "+g.data.time+"    ·    怀表已停")
	if pending:
		var saving:bool=pending.type=="bookmark"
		ui.label("覆盖这个手动存档？" if saving else "回到这一刻？",328,292,778,57,27,ui.GOLD)
		ui.label(pending.description,328,364,780,58,22)
		ui.label("其他手动存档与自动留页不受影响。" if saving else "当前进度会保留在「上次读档前」。未确认的提议和在途的回复将取消，在线交谈恢复为本地模式。",328,442,770,111,20,ui.GREY)
		ui.btn("确认覆盖" if saving else "确认读取",328,576,777,submit.bind(g),true)
		ui.btn("取消",328,644,777,back.bind(g))
		return
	ui.btn("手动存档与回退",328,250,378,select.bind(g,0),tab==0,45,19)
	ui.btn("主线检查点",722,250,383,select.bind(g,1),tab==1,45,19)
	var slots:={}
	for row in g.data.get("saves",[]):slots[row.id]=row
	var keys:=["hand1","hand2","hand3","rest","dawn","risk","back","old"] if tab==0 else ["phase7","phase6","phase5","phase4","phase3","phase2","phase1","phase0"]
	var can_save:bool=origin=="pause" and g.active and not g.yard.inside(g) and not g.data.route
	var y:=307
	for id in keys:
		var row:Dictionary=slots.get(id,{})
		var hand:bool=id.begins_with("hand")
		if not hand and not row:continue
		ui.label(describe(g,row) if row else "手动 "+id.right(1)+"    ·    空位",329,y,528,44,18,ui.PAPER if row else ui.GREY)
		if hand and can_save:
			ui.btn("覆盖" if row else "保存",864,y,108,request.bind(g,"bookmark",id,row),not row,42,18)
		if row:
			ui.btn("读取",986,y,116,request.bind(g,"rewind",id,row),false,42,18)
		y+=51
	if y==307:ui.label("第一处留页会在投递时刻确定前出现。",328,366,767,70,21,ui.GREY)
	var hint:="街景按 Esc 可手动保存。每个试玩入口单独保存。"
	if tab:hint="选错可以重查。错过证人或邀约，优先回到「复查旧账前」或「发请柬前」。"
	elif origin=="pause":hint="侧院中只可读档，离开后就能保存。" if not can_save else "行动后会自动续存。留一个手动存档，就能把想重玩的决定保留下来。"
	ui.label(feedback if feedback else hint,328,717,776,77,18,ui.SEA)

