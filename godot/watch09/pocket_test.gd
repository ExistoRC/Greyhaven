extends SceneTree

# Run with --headless --path godot --script res://watch09/pocket_test.gd
# Optionally pass -- --capture to a rendered instance for visual inspection.
const Pocket = preload("res://watch09/pocket.gd")
const START=9*3600000+21*60000+16000
var p := Pocket.new()
var signals_seen := []
var faults := []

func _initialize():
	call_deferred("run")

func check(ok:bool,why:String):
	if not ok:faults.append(why)

func _key(code:int, repeated:=false):
	var key:=InputEventKey.new()
	key.keycode=code
	key.pressed=true
	key.echo=repeated
	root.push_input(key,true)

func _pointer(pos:Vector2,down:bool):
	var mouse:=InputEventMouseButton.new()
	mouse.position=pos
	mouse.button_index=MOUSE_BUTTON_LEFT
	mouse.pressed=down
	root.push_input(mouse,true)

func click(b:Button):
	var at:=b.get_global_rect().get_center()
	_pointer(at,true)
	_pointer(at,false)

func capture(tag:String):
	if not "--capture" in OS.get_cmdline_user_args() or DisplayServer.get_name()=="headless":return
	await RenderingServer.frame_post_draw
	var name:=ProjectSettings.globalize_path("res://watch09/pocket-"+tag+".png")
	check(root.get_texture().get_image().save_png(name)==OK,"capture")

func inspect():
	var rows: Array[Rect2]=[]
	for item in p.get_children():
		if not (item is Label or item is Button):continue
		var r:Rect2=item.get_global_rect()
		var msg:String=item.text
		check(Rect2(0,0,1440,900).encloses(r),"screen "+msg)
		for previous in rows:check(not r.grow(-.5).intersects(previous),"overlap "+msg)
		rows.append(r)
		var font:Font=item.get_theme_font("font")
		var pt:int=item.get_theme_font_size("font_size")
		var wrap:bool=item is Label and item.autowrap_mode!=TextServer.AUTOWRAP_OFF
		var size:=font.get_multiline_string_size(msg,HORIZONTAL_ALIGNMENT_LEFT,r.size.x if wrap else -1,pt,-1,TextServer.BREAK_MANDATORY|TextServer.BREAK_WORD_BOUND|TextServer.BREAK_ADAPTIVE)
		check(size.x<=r.size.x+1 and size.y<=r.size.y+1,"clipping "+msg)

func run():
	root.add_child(p)
	p.changed.connect(func(speed):signals_seen.append(speed))
	p.cancelled.connect(func():signals_seen.append("back"))
	p.skip.connect(func():signals_seen.append("skip"))
	var event:=9*3600000+41*60000
	p.setup(START,1,event,"邮局封袋","封袋后，信件的投递顺序就定了。想让诺亚提前去东街，现在还来得及。")
	for i in 3:await process_frame
	inspect()
	check(p.digital.text=="09:21:16" and p.cost.text.contains("19 分 44 秒"),"initial time")
	var first:=Pocket.CENTER+Vector2.UP.rotated(Pocket.ANGLES[0])*210.
	_pointer(first,true)
	var drag:=InputEventMouseMotion.new()
	drag.position=Pocket.CENTER+Vector2.UP.rotated(Pocket.ANGLES[2])*212.
	drag.button_mask=MOUSE_BUTTON_MASK_LEFT
	root.push_input(drag,true)
	_pointer(drag.position,false)
	check(p.selected==2 and signals_seen.is_empty(),"drag preview")
	await process_frame
	await capture("face")
	for i in 4:
		click(p.switches[i])
		check(p.selected==i,"switch "+str(i))
	_key(KEY_LEFT)
	check(p.selected==2,"left")
	_key(KEY_RIGHT)
	check(p.selected==3,"right")
	_key(KEY_1)
	check(p.selected==0,"1x")
	_key(KEY_KP_2)
	_key(KEY_ENTER,true)
	check(p.selected==1 and signals_seen.is_empty(),"numpad and repeated key")
	_key(KEY_ENTER)
	_key(KEY_ENTER)
	click(p.wait_button)
	check(signals_seen==[5],"exactly one confirmation")
	p.setup(START,60,86400000+8*3600000+10*60000,"调查结果 · 工资单上的第十三个名字","直接等候期间，所有人仍照常行动。你留在这里，无法亲眼看到街角发生的事。错过约定后，有些证人可能已经离开。")
	for i in 3:await process_frame
	inspect()
	check(p.wait_button.text.contains("10 月 30 日"),"cross-day target")
	await capture("next")
	click(p.wait_button)
	click(p.wait_button)
	check(signals_seen==[5,"skip"],"one wait")
	p.setup(START,1,event,"封袋","")
	p.refresh(event)
	check(p.digital.text=="09:41:00" and p.wait_button.disabled,"due event")
	click(p.wait_button)
	click(p.back)
	check(signals_seen==[5,"skip","back"],"cancel without committing")
	p.setup(3*86400000,20,0,"","")
	for i in 3:await process_frame
	check(p.wait_button.disabled and p.date.text=="11 月 1 日","no event and rollover")
	inspect()
	click(p.apply)
	check(signals_seen==[5,"skip","back",20],"confirm by mouse")
	for chapter in range(3,9):
		var kind:="chapter%d"%chapter
		var prior:=signals_seen.size()
		p.setup(START,60,86400000*3+7*3600000+20*60000,"下一时段","一般提示",kind)
		await process_frame
		inspect()
		check(p.details.text!="一般提示" and p.next_title.text!="下一时段","Missing consequence "+kind)
		click(p.wait_button)
		if chapter>=7:
			check(p.confirming and signals_seen.size()==prior,"Skipped invitation or hearing "+kind)
			await process_frame
			inspect()
			click(p.switches[0])
			check(not p.confirming and signals_seen.size()==prior,"Changed speed remembered confirmation")
			click(p.wait_button)
			p.refresh(START+1000)
			check(p.wait_button.text.contains("确认"),"Refresh dropped warning")
			click(p.wait_button)
		check(signals_seen.size()==prior+1 and signals_seen.back()=="skip","Expected one wait "+kind)
	p.setup(START,1,event,"下一时段","一般提示","chapter7")
	var count:=signals_seen.size()
	click(p.wait_button)
	click(p.back)
	check(signals_seen.size()==count+1 and signals_seen.back()=="back","Closing after a warning committed wait")
	p.setup(START,1,event,"交接副联送达","留在原地，也可等到副联。","copies")
	await process_frame
	inspect()
	check(p.wait_button.text.contains("原地等副联") and p.apply.text.contains("正常走时"),"First wait must differ from resuming normal time")
	click(p.wait_button)
	check(signals_seen.back()=="skip","Immediate copies action")
	print("POCKET SIGNALS ",signals_seen," ERRORS ",faults)
	quit(0 if faults.is_empty() else 1)
