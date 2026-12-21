extends "res://watch09/lamplight_play.gd"

# Real input against a dedicated in-memory game. No teleport/state injection.
func button(id:String)->bool:
	return press(g.wards.text(g,id))

func arrive(area:String,id:String,shot_name:="")->bool:
	if not await street():return false
	key(KEY_I)
	if not await settle() or not check(g.page=="streets","Directory"):return false
	if not button("area."+area) or not button(id):return false
	if not check(g.wards.selected==id,"Select "+id):return false
	if shot_name:await frame("wards-"+shot_name+"-map")
	if g.wards.at(g,id) and g.data.ward.doors[id].near:
		return button("common.stood") and await settle()
	if not button("act.fast") or not await settle():return false
	if not check(g.page=="" and g.wards.at(g,id),"Walk to "+id):return false
	await process_frame
	if shot_name:await frame("wards-"+shot_name)
	key(KEY_F)
	if not await settle() or not check(g.page=="threshold" and g.wards.selected==id,"Door "+id):return false
	return true

func ask(verb:String)->bool:
	if not button("act."+verb) or not await settle():return false
	return check(g.page=="neighbour","Reply to "+verb)

func east_delivery(quiet:bool)->bool:
	if not await street():return false
	key(KEY_B)
	if not press("拨动怀表") or not await settle():return false
	if not await street() or not await go_to("east"):return false
	for i in 5:
		key(KEY_Q)
		await process_frame
	if not check(g.field.target_id()=="noah" and g.field.people.noah.story,"Noah sorting at No. 3"):return false
	await frame("wards-postman")
	key(KEY_E)
	if not check(g.page=="talk" and g.talking=="noah","Speak to Noah"):return false
	var opt:="悄悄给她" if quiet else "找个替班"
	var available:=false
	for item in g.ui.body.find_children("*","Button",true,false):
		if item.text.contains(opt):
			available=true
			item.pressed.emit()
			break
	if available and g.data.has("folio") and not press("确认开口"):return false
	if not check(available,"Missing delivery option") or not await settle():return false
	await frame("wards-errand" if not quiet else "wards-quiet")
	for i in 2:
		if not await street():return false
		key(KEY_B)
		if not press("拨动怀表") or not await settle():return false
	var expected:="accepted" if quiet else "refused"
	if not check(g.data.turn==2 and g.data.visit and g.data.visit.outcome==expected,"Delivery "+expected):return false
	print("EAST DELIVERY PASS ",expected)
	return true

func all_addresses()->bool:
	if not await advance_to("shiftStart"):return false
	# Calling cards, shopfronts and refusal. No signature may be invented.
	var seen:={}
	for row in [["north","loft","message"],["north","net","collect"],["north","row","knock"],["north","boat","knock"],
			["north","soup","quick"],["north","slip","work"],["east","front","knock"],["east","back","knock"],
			["east","pump","takeNote"],["east","hearth","knock"],["east","wright","knock"],["east","seam","workshop"],
			["east","tailor","knock"],["market","print","read"],["market","bake","knock"],["market","salt","read"],
			["market","stairs",""],["market","guest",""],["market","watch","bell2"]]:
		if not await arrive(row[0],row[1]):return false
		if row[2] and not await ask(row[2]):return false
		if not check(row[1]!="net" or g.data.ward.reply.key=="case.notyet","Reply before delivery"):return false
		seen[row[1]]=true
	if not await arrive("market","watch"):return false
	if not button("act.proxy") or not check(not g.data.ward.result,"Need confirmation"):return false
	await frame("wards-refusal")
	if not await ask("confirmProxy") or not check(g.data.ward.result=="returned","Unsigned filing"):return false
	if not await street() or not await advance_to("paperReady"):return false
	if not await arrive("north","net") or not await ask("collect"):return false
	if not check(g.data.ward.note=="read","Receive note"):return false
	await frame("wards-reply")
	print("DOORS PASS ",seen.size())
	return true

func run()->void:
	if not "--watch-test" in OS.get_cmdline_user_args():quit(2);return
	g=load("res://watch09/game.gd").new()
	root.add_child(g)
	if not await settle() or not press("略过序章"):return
	key(KEY_F)
	for label in ["辨认火漆","压低灯光","拓记蜡","翻到地址","查读市政"]:
		if not press(label) or not await settle():return
		if label=="翻到地址":await create_timer(.48).timeout
	if not press("拨表静候"):return
	g.ui.watch_face.wait_button.pressed.emit()
	if not await settle() or not check(g.page=="deduce","Copies"):return
	if not press("签上了退回") or not await settle():return
	if not press("改为上午十点") or not await settle():return
	var args:=OS.get_cmdline_user_args()
	if "--quiet" in args or "--errand" in args:
		if await east_delivery("--quiet" in args):g.quit_game()
		return
	for _i in 3:
		if not await street():return
		key(KEY_B)
		if not press("拨动怀表") or not await settle():return
		if g.ui.watch.timepiece.checking and (not press("确认等待") or not await settle()):return
	if not check(g.data.turn==2 and g.has_appointment(),"Receipt leads to visitor"):return
	if "--doors" in args:
		if await all_addresses():g.quit_game()
		return
	if not await arrive("east","pump","pump"):return
	await frame("wards-water")
	if not await ask("takeNote") or not check(g.data.ward.asked,"Take request"):return
	await frame("wards-note")
	if not await arrive("east","seam") or not await ask("ask"):return
	if not check(g.data.ward.marks==1,"Sewing room"):return
	if not await arrive("north","slip","slip") or not await ask("wright"):return
	if not check(g.data.ward.marks==2,"Bench signature"):return
	if not await arrive("north","soup","soup") or not await ask("soup"):return
	if not check(g.data.ward.bowl=="held","Supper"):return
	if not await arrive("market","watch","bells") or not await ask("file"):return
	if not check(g.data.ward.result=="signed","File request"):return
	await frame("wards-filed")
	if not button("act.done"):return
	key(KEY_ESCAPE)
	if not press("保存与读档") or not press("保存") or not await settle():return
	key(KEY_ESCAPE)
	key(KEY_ESCAPE)
	if not await arrive("market","stairs","stairs"):return
	if not button("act.up"):return
	if not await walk_to(g.wards.points.guest) or not await settle():return
	if not check(g.field.town.floor_at(g.field.feet)>3.96,"Landing height"):return
	await frame("wards-landing")
	key(KEY_F)
	if not await settle() or not check(g.page=="threshold" and g.wards.selected=="guest","Upstairs"):return
	if not button("act.guest") or not await settle() or not check(g.page=="room","Enter room"):return
	key(KEY_N)
	if not await settle() or not check(g.page=="" and g.wards.at(g,"guest"),"Room exit"):return
	if not await walk_to(g.wards.points.stairs) or not await settle():return
	if not check(g.field.town.floor_at(g.field.feet)<2.,"Went downstairs"):return
	key(KEY_ESCAPE)
	if not press("保存与读档") or not press("读取") or not press("确认读取") or not await settle():return
	if not check(g.wards.at(g,"watch") and g.data.ward.result=="signed" and g.data.ward.bowl=="held","Save & restore"):return
	if not await street() or not await advance_to("waterFirst"):return
	if not await arrive("east","pump") or not button("act.done"):return
	for pair in [["","b1176"],["waterShip","r105"],["waterLastPail","b1195"]]:
		if pair[0] and not await advance_to(pair[0]):return
		if not await street():return
		var id:String=pair[1]
		if not check(g.field.walkers.legs.has(id),"Missing water carrier "+id):return
		var dir:Vector2=g.field.positions[id]-g.field.feet
		if not check(dir.length()>1. and dir.length()<3.1,"Pump footing"):return
		g.field.cam.rotation=Vector3(-.11,atan2(-dir.x,-dir.y),0.)
		for n in 4:await process_frame
		if not check(g.field.target_id()==id,"Cannot see "+id):return
		await frame("wards-water-"+id)
		key(KEY_E)
		if not await settle() or not check(g.page=="neighbour","Talk to "+id):return
		if not button("act.done"):return
	if not await advance_to("waterDone") or not await street():return
	key(KEY_F)
	if not await settle() or not await ask("result"):return
	if not check(g.data.ward.checked and g.data.ward.reply.key=="case.success","Morning follow-up"):return
	await frame("wards-resolution")
	print("THREE WARDS PASS ",g.data.ward.log.size()," entries / ",g.data.ward.marks," signatures")
	g.quit_game()
