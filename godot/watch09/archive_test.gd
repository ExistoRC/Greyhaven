extends SceneTree

# Headless UI exerciser. No real transport and no player slots.
class TestUI:
	extends "res://watch09/surface.gd"
	func show_page(_which:String)->void:
		for item in body.get_children():
			body.remove_child(item)
			item.queue_free()
		g.archive.page(g,self)

class TestGame:
	extends Node
	var test:=true
	var active:=true
	var busy:=false
	var closing:=false
	var page:="archive"
	var archive:=preload("res://watch09/archive.gd").new()
	var ui:=TestUI.new()
	var commands:=[]
	var data:={"turn":2,"where":"desk","route":[],"official":null,"margin":{"edition":4}}
	func back()->void:archive.back(self)
	func cue(_name:String)->void:pass
	func open(target:String)->void:page=target
	func send(cmd:Dictionary)->void:
		busy=true
		commands.append([cmd,archive.take_grant()])

var g:=TestGame.new()
var errors:Array[String]=[]

func _initialize()->void:
	call_deferred("run")

func check(ok:bool,detail:String)->void:
	if not ok:errors.append(detail)

func button(part:String)->Button:
	for b in g.ui.body.get_children():
		if b is Button and b.text.contains(part):return b
	return null

func inspect()->void:
	await process_frame
	var boxes:Array[Rect2]=[]
	for item in g.ui.body.get_children():
		if item is Label or item is Button:
			var r:Rect2=item.get_rect()
			check(Rect2(0,0,1440,900).encloses(r),"Offscreen "+item.text)
			for b in boxes:check(not r.grow(-2.).intersects(b),"Overlap "+item.text)
			boxes.append(r)
			if item is Label:check(item.get_line_count()==item.get_visible_line_count(),"Clipped "+item.text)
			else:
				var font:Font=item.get_theme_font("font")
				check(font.get_string_size(item.text,HORIZONTAL_ALIGNMENT_LEFT,-1,item.get_theme_font_size("font_size")).x<r.size.x-6,"Clipped "+item.text)

func mock_entry(reply:Dictionary,serial:int)->void:
	g.archive._received(HTTPRequest.RESULT_SUCCESS,200,[],JSON.stringify(reply).to_utf8_buffer(),g,serial)

func run()->void:
	root.add_child(g)
	g.add_child(g.ui)
	g.ui.init(g)
	g.ui.show_page("archive")
	await inspect()
	check(button("可能计费")!=null and button("手动核账")!=null,"Need explicit choice")
	button("手动核账").pressed.emit()
	check(g.page=="book" and g.commands.is_empty(),"Local option sent request")
	g.page="archive"
	g.ui.show_page("archive")
	button("可能计费").pressed.emit()
	await inspect()
	check(g.commands.is_empty() and g.archive._error.contains("演练"),"Test session attempted network")
	g.archive._state="probe"
	var old:int=g.archive._serial
	g.ui.show_page("archive")
	await inspect()
	g.back()
	g.page="archive"
	var ok:={"status":"ready","grant":"local-placeholder"}
	mock_entry(ok,old)
	check(g.commands.is_empty(),"Cancelled probe still sent")
	g.archive._state="probe"
	mock_entry({"status":"missing"},g.archive._serial)
	check(g.commands.is_empty() and button("手动核账")!=null,"No fallback")
	g.archive._state="probe"
	g.data.turn=3
	mock_entry(ok,g.archive._serial)
	check(g.commands.is_empty(),"Crossed chapter")
	g.data.turn=2
	g.archive._state="probe"
	mock_entry(ok,g.archive._serial)
	await inspect()
	check(g.commands==[[{"type":"subq"},"local-placeholder"]] and not g.archive.take_grant(),"Not one-time")
	g.busy=false
	g.data.error="档案引用或津贴计算未通过核对，未采纳。"
	g.archive.complete(g,422)
	await inspect()
	check(button("手动核账")!=null and g.commands.size()==1,"Retry or locked manual route")
	g.data.official={"pence":39,"shares":13,"refs":["N-11","R-07","P-08","C-12"],"elapsed":200,"output":null,"input":333,"documents":9,"model":"subq-savant-1.4"}
	g.archive.complete(g,200)
	await inspect()
	check(button("可能计费")==null and button("亲手填写")!=null,"Repeated billing")
	button("亲手填写").pressed.emit()
	check(g.page=="book" and g.commands.size()==1,"Receipt auto-filed")
	g.free()
	for e in errors:push_error(e)
	if errors.is_empty():print("ARCHIVE UI PASS · manual, cancellation, grant, retry, receipt")
	quit(0 if errors.is_empty() else 1)
