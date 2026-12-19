extends SceneTree

# --headless --path godot --script res://watch09/continuation_test.gd
# In-memory host. Never loads game.gd, an HTTP client or a player's save.
class Surface extends "res://watch09/surface.gd":
	func show_page(_page:String)->void:
		for child in body.get_children():
			body.remove_child(child)
			child.queue_free()
		g.reader.page(g,self)

var ui:=Surface.new()
var reader=preload("res://watch09/continuation.gd").new()
var page:="continuation"
var month:Dictionary={}
var month_busy:=false
var month_error:=""
var sent:=[]
var exits:=0
var failed:=false
var photos:=false

func month_send(op:String,value:="")->void:
	sent.append([op,value])
	month_busy=true
	ui.show_page(page)

func month_exit()->void:
	exits+=1

func _initialize()->void:
	call_deferred("run")

func check(ok:bool,what:String)->void:
	if ok:return
	failed=true
	push_error(what)

func button(words:String)->Button:
	for b in ui.body.find_children("*","Button",true,false):
		if words in b.text:return b
	return null

func press(words:String)->void:
	var b:=button(words)
	if b and not b.disabled:b.pressed.emit()
	else:check(false,"Missing or disabled button "+words)

func click(at:Vector2)->void:
	var motion:=InputEventMouseMotion.new()
	motion.position=at
	root.push_input(motion,true)
	for down in [true,false]:
		var event:=InputEventMouseButton.new()
		event.button_index=MOUSE_BUTTON_LEFT
		event.pressed=down
		event.position=at
		root.push_input(event,true)

func layout(tag:String)->void:
	for i in 5:await process_frame
	for area in ui.body.find_children("*","ScrollContainer",true,false):
		var rows:VBoxContainer=area.get_child(0)
		var bottom:=0.
		for item in rows.get_children():
			check(item.position.y>=bottom,tag+" overlapping rows")
			check(item.size.x<=area.size.x,tag+" wide row "+str(item.size))
			bottom=item.position.y+item.size.y
		check(bottom<=rows.size.y+1,tag+" truncated column")
	for l in ui.body.find_children("*","Label",true,false):
		check(l.get_minimum_size().y<=l.size.y+1,tag+" truncated label "+l.text)
		if l.get_parent() is Button:
			var b:Button=l.get_parent()
			if l.horizontal_alignment==HORIZONTAL_ALIGNMENT_RIGHT:
				check(l.position.x>b.get_theme_font("font").get_string_size(b.text,HORIZONTAL_ALIGNMENT_LEFT,-1,21).x+18,tag+" cost clips label")
			else:check(l.position.y>=b.get_theme_font("font").get_height(21)+8 and l.position.y+l.size.y<=b.size.y,tag+" overlapping choice "+b.text+" "+str(l.get_rect())+" in "+str(b.get_rect()))
		elif l.get_parent()==ui.body:
			check(Rect2(0,0,1440,900).encloses(l.get_rect()),tag+" outside page "+l.text)
	if photos:
		await RenderingServer.frame_post_draw
		var output:=OS.get_environment("TEMP").path_join("greyhaven-folio-"+tag+".png")
		check(root.get_texture().get_image().save_png(output)==OK,"Screenshot "+tag)

func fixture()->Dictionary:
	var a:={"id":"post","label":"把收据送到白崖港","cost":"2 小时","hint":"回信得等到明早。"}
	var m:={"day":4,"date":"1897 年 11 月 1 日","time":"07:20","route":"private",
		"title":"回邮费","question":"倘若不留下住址，救生所的回信该寄给谁？",
		"scene":"白崖港的回邮袋挂上了窗钩。收件单上有两栏，一栏填伤者的姓名，一栏填寄件人的住址。有人把第二栏齐齐剪掉了。窗台上落着一排小小的纸房子。",
		"actions":[a],"stats":[{"label":"余墨","value":"二滴"}],"journal":[],
		"canLoad":true,"canUndo":true,"saveDay":4,"ending":"","available":false,
		"notice":"","model":"本地比对","sample":"private"}
	for label in ["请当事人自己填好信封","请旅店暂存失物","走访码头上的守潮人","等一等教区送来的衣物","回档案馆核对存根"]:
		var other:=a.duplicate()
		other.label=label
		other.id=label
		m.actions.append(other)
	for i in 72:m.journal.append("往事 %d　今天早上，信封底下又多了一小排针眼。"%i)
	return m

func run()->void:
	photos=DisplayServer.get_name()!="headless" and "--preview" in OS.get_cmdline_user_args()
	root.add_child(ui)
	ui.init(self)
	ui.show_page(page)
	press("重新打开")
	reader.back(self)
	check(exits==0 and sent==[["open",""]],"Busy escape")
	month_busy=false
	month=fixture()
	ui.show_page(page)
	await layout("today")
	check(ui.body.get_node("Chapter").get_child(0).get_child(-1).size.y>=120,"No space for the engraving")
	check(button("核对存根").get_global_rect().end.y<=746,"Six regular choices must fit")
	month.scene=(month.scene+"\n").repeat(6)
	month.actions[0].hint="还要去街口核实房客的住址。".repeat(3)
	month.notice="风把纸房子吹出了窗外。".repeat(5)
	ui.show_page(page)
	await layout("long")
	var chapter:ScrollContainer=ui.body.get_node("Chapter")
	chapter.scroll_vertical=130
	check(chapter.scroll_vertical==130,"Long story cannot scroll")
	press("旧事")
	await layout("journal")
	check(ui.body.get_node("Chapter").scroll_vertical==130,"Lost reading position")
	press("资源")
	await layout("stats")
	press("保存与读取")
	press("保存此页")
	reader.back(self)
	press("读取存档")
	press("取消")
	press("撤回上一步")
	press("回到正文")
	check(sent.size()==1,"Opening or cancelling a secondary page made a request")
	press("另写一句")
	await layout("question")
	check(button("实时推演").disabled,"Online control enabled while offline")
	press("本机提议")
	check(sent.back()==["ask",""],"Incorrect empty local question")
	month=fixture()
	month_busy=false
	month.available=true
	month.offer={"id":"extra","title":"柜台底下的旧信","text":month.scene.repeat(2),"action":{"id":"inspect","label":"翻看旧信","cost":"半日","hint":"认一认上面的字。"}}
	ui.show_page(page)
	await layout("offer")
	press("回到正文")
	press("查看提议")
	press("翻看旧信")
	check(sent.back()==["act","inspect"],"Offer not actionable")
	month_busy=false
	month.erase("offer")
	ui.show_page(page)
	press("另写一句")
	await process_frame
	var line:LineEdit=ui.body.find_children("*","LineEdit",true,false)[0]
	var q:="回信会寄到哪里？".repeat(15)
	line.text=q
	line.text_changed.emit(q)
	var preview_rect:=button("实时推演").get_global_rect()
	press("实时推演")
	await layout("consent")
	check(not button("只发送这一次").get_global_rect().intersects(preview_rect),"Double-clicking the preview can send")
	reader.back(self)
	check(sent.size()==3 and ui.body.find_children("*","LineEdit",true,false)[0].text==q,"Consent back lost draft or sent")
	press("实时推演")
	var consent:=button("只发送这一次")
	consent.pressed.emit()
	consent.pressed.emit()
	reader.back(self)
	check(exits==0 and sent.size()==4 and sent.back()==["live",q],"Live dispatch must consume one explicit consent")
	await layout("busy")
	month_busy=false
	month_error="未收到回执。"
	ui.show_page(page)
	await layout("error")
	reader.back(self)
	month_error=""
	for pair in [["保存此页","确认覆盖","save"],["读取存档","确认读取","load"],["撤回上一步","确认撤回","undo"]]:
		press("保存与读取")
		press(pair[0])
		press(pair[1])
		check(month_busy and sent.back()==[pair[2],""],"Wrong save action "+pair[2])
		month_busy=false
		ui.show_page(page)
	await layout("choices")
	var action:=button("把收据")
	click(action.get_global_rect().position+Vector2(35,54))
	check(month_busy and sent.back()==["act","post"],"Clicking the hint failed to select the action")
	month_busy=false
	month.ending="refusal"
	month.day=30
	month.date="1897 年 11 月 27 日"
	ui.show_page(page)
	await layout("ending")
	check(button("另写一句")==null and button("把收据")==null,"Ended book still allows actions")
	reader.back(self)
	check(exits==1,"Ending back did not exit")
	if not failed:print("CONTINUATION UI PASS · mock host only")
	quit(1 if failed else 0)
