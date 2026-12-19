extends SceneTree

# --headless --path godot --script res://field09/field_test.gd
# Uses test records in memory. No HTTP, saved world or local preferences.
const Field = preload("res://field09/field.gd")
const Plan = preload("res://town09/plan.gd")
const Round = preload("res://field09/round.gd")
var field := Field.new()
var failures := 0
var roster := [{"id":"noah","name":"Noah","job":"Postman","place":"post","rank":2}]

func check(ok: bool, note: String):
	if not ok:
		failures += 1
		push_error(note)

func _initialize():
	call_deferred("run")

func snapshot(n: int) -> void:
	field.update_state({"tail":{"stage":n},"nowMs":35000000,"turn":0,"people":roster})

func face(p: Vector2):
	var q := p-field.feet
	field.cam.rotation = Vector3(-.08,atan2(-q.x,-q.y),0)
	field.tick(0.)

func first_station():
	snapshot(0)
	check(not field.actors.has("noah"),"behind camera or distant courier")
	var start := Time.get_ticks_msec()
	field.warp("post")
	field.tick(.02)
	print("First model ms ",Time.get_ticks_msec()-start)
	check(field.zone()=="post" and field.target_id()=="noah" and field.tail_ready(),"initial postal target")
	check(field.target_info().get("name","")=="Noah","identity")
	if field.actors.has("noah"):
		check(field.actors.noah.hips.size()==2,"both boot joints")
		check(field.actors.noah.free_hand!=null,"free sleeve")
		check(field.actors.noah.show_note,"visible letter")
	field.look(Vector2(PI/.0033,0))
	field.tick(.016)
	check(not field.actors.has("noah") and field.target_id()=="","turned away")
	start = Time.get_ticks_msec()
	face(field.courier.position)
	print("Reacquire model ms ",Time.get_ticks_msec()-start)
	check(field.tail_ready(),"reacquired on turn")
	for i in 7:field.move_vector(Vector2.DOWN,.2)
	check(field.feet.distance_to(field.courier.position)>=.679,"player cannot pass body")
	field.warp("post")

func follow():
	for stage in range(1,4):
		snapshot(stage)
		check(field.courier.moving() and not field.tail_ready(),"leave stop "+str(stage))
		field.tick(.3)
		var at := field.courier.position
		snapshot(stage)
		check(field.courier.position==at,"snapshot does not restart courier")
		# Walk out of sight and let him finish his route. No action may
		# complete on the far side of town.
		field.warp("pier")
		for i in 500:
			if not field.courier.moving():break
			field.tick(.1)
			if not field.town.can_walk(field.courier.position):
				check(false,"invalid leg at "+str(field.courier.position))
				break
		var p: Vector2 = Round.STATIONS[stage]
		check(not field.tail_ready() and not field.tail_status().visible,"lost behind blocks")
		check(field.courier.position.is_equal_approx(p),"arrived at stop "+str(stage))
		check(Plan.zone(p)==Round.PLACES[stage],"station district")
		field.warp(Round.PLACES[stage])
		var side := Vector2.UP if stage==1 else Vector2.DOWN
		field.stand(Vector2(19,24) if stage==3 else p+side*2.05)
		face(p)
		check(field.tail_ready() and field.target_id()=="noah","observe at "+str(stage))
		if field.actors.has("noah"):
			check(field.actors.noah.stamp.visible==(stage==1) and field.actors.noah.pen.visible==(stage==2),"objects at observation")
		field.tick(8.)
		check(not field.courier.moving() and field.tail_ready(),"waiting for observation")
	snapshot(4)
	check(not field.tail_ready() and not field.courier.active(),"ordinary schedule restored")
	snapshot(1)
	check(not field.courier.moving() and field.courier.position==Round.STATIONS[1],"open saved checkpoint")
	field.update_state({"people":roster,"tail":{"stage":3,"seconds":3.}})
	check(field.courier.moving() and field.courier.position.is_equal_approx(Vector2(-16.26,34)),"resume three seconds into return trip")
	field.tick(.5)
	var advanced := field.courier.position
	field.update_state({"people":roster,"tail":{"stage":3,"seconds":3.}})
	check(field.courier.position==advanced,"same-stage heartbeats never rewind")
	field.update_state({"people":roster,"tail":{"stage":3,"seconds":60.}})
	check(not field.courier.moving() and field.courier.position==Round.STATIONS[3],"fast journey advances the courier too")

func districts():
	for key in Plan.STOPS:
		field.warp(key)
		check(field.zone()==key and field.town.can_walk(field.feet),"district "+key)
	field.warp("desk")
	field.stand(Vector2(21.6,40.))
	face(Vector2(19.,26.3))
	check(field.town.occludes(field.feet,Vector2(19.,26.3)),"fixture wall")
	check(not field.actors.has("noah"),"no model through solid wall")
	var xz := field.feet
	for i in 10:field.move_vector(Vector2.UP,.22)
	check(field.feet.y>39. and field.feet.y<xz.y,"solid wall stops walking")
	field.warp("desk")
	for i in 38:
		if field.zone()=="post":break
		field.move_vector(Vector2.UP,.17)
		field.tick(.17)
	check(field.zone()=="post","desk to post on foot")

func crowd():
	roster.clear()
	var keys := Plan.STOPS.keys()
	for i in 196:
		var key: String = keys[i%keys.size()]
		roster.append({"id":"r%03d"%i,"place":key,"age":20+i%50,"gender":i%2,"job":"Town worker","rank":i%3})
	roster.append({"id":"offstage","place":"unknown"})
	var start := Time.get_ticks_msec()
	snapshot(4)
	field.warp("desk")
	field.tick(.016)
	print("196 profiles, positioned ",field.positions.size(),", visible ",field.actors.size(),", ms ",Time.get_ticks_msec()-start)
	check(field.actors.size()>0 and field.actors.size()<=Field.MODEL_LIMIT,"crowd budget")
	check(not field.positions.has("offstage"),"unknown location not revealed")
	for id in field.positions:
		var point: Vector2 = field.positions[id]
		check(field.town.can_walk(point) and Plan.zone(point)==field.people[id].place,"correct district and ground")
		for other in field.positions:
			if other!=id:check(point.distance_to(field.positions[other])>1.4,"space between citizens")
	field.warp("post")
	for i in 7:field.tick(.016)
	var talked := false
	for id in field.actors.keys():
		check(not field.town.occludes(field.feet,field.positions[id]),"wall culling")
		check(field.actors[id].position.distance_to(field.body_position())<=Field.DRAW_RADIUS+.5,"radius budget")
		if field.feet.distance_to(field.positions[id])>Field.REACH or field.people[id].place!=field.zone():continue
		face(field.positions[id])
		check(field.target_id()==id,"local talk target")
		field.speaking(id)
		field.tick(.2)
		check(field.actors[id].working>0.,"speech motion")
		talked = true
		break
	check(talked,"resident in range")

func run():
	root.add_child(field)
	field.build()
	await process_frame
	first_station()
	follow()
	snapshot(0)
	districts()
	crowd()
	print("FIELD 0.9 ", "PASS" if failures==0 else "FAIL", " errors ",failures)
	quit(0 if not failures else 1)
