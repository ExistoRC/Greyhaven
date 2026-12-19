extends SceneTree

# --headless --path godot --script res://field09/tide_walk_test.gd
const Field = preload("res://field09/field.gd")
const Plan = preload("res://town09/plan.gd")
const Tide = preload("res://field09/tide_points.gd")
var field := Field.new()
var failures := 0

func _initialize() -> void:
	call_deferred("run")

func check(ok: bool, message: String) -> void:
	if ok:return
	failures += 1
	push_error(message)

func populate(edition: int, alternate := false) -> void:
	# Two officers, three regulars and both local residents the watch can show.
	var people := []
	for id in ["austin","edward","ada","wren","miles","r042","r051"]:
		var rank := 2 if id in ["austin","edward"] else (1 if id in ["ada","wren"] else 0)
		var person := {"id":id,"place":"pier","name":id,"job":"Town worker",
			"rank":2-rank if alternate else rank,"pose":"walk" if alternate else "wait"}
		if id=="ada" and edition==4:
			person.x = Tide.ADA.x
			person.z = Tide.ADA.y
		people.append(person)
	field.update_state({"margin":{"edition":edition},"people":people,"nowMs":115800000})
	field.warp("pier")
	for i in 8:field.tick(.05)
	check(field.positions.size()==people.size(),"All pier residents placed")

func walk_to(point: Vector2) -> void:
	for frame in 200:
		var delta := point-field.feet
		if delta.length()<.01:return
		var speed := 1.95 if field.crouched else 3.75
		var dt := minf(.05,delta.length()/speed)
		field.move_vector(delta,dt)
		field.tick(dt)
		check(field.zone()=="pier" and field.town.can_walk(field.feet),"Left the pier at "+str(field.feet))
		for id in field.positions:
			check(field.feet.distance_to(field.positions[id])>=Field.CLEARANCE-.001,"Walked through "+id)
	check(false,"Could not reach "+str(point)+" from "+str(field.feet))

func run() -> void:
	root.add_child(field)
	field.build()
	await process_frame
	populate(3)
	check(field.positions.edward.distance_to(Tide.FRONT)<Field.CLEARANCE,"Previous editions preserve the original layout")
	for alternate in [false,true]:
		populate(4,alternate)
		check(field.positions.ada==Tide.ADA and field.target_id()=="ada","Ada in view on arrival")
		for id in field.positions:
			if id=="ada":continue
			var p:Vector2 = field.positions[id]
			check(p.distance_to(Tide.ADA)>=1.42,"Ada crowded by "+id)
		walk_to(Tide.FRONT)
		walk_to(Tide.BOW)
		for i in 100:field.tick(.1)
		field.set_crouched(true)
		walk_to(Tide.FRONT)
		walk_to(Plan.STOPS.pier)
		field.set_crouched(false)
		for i in 8:field.tick(.05)
		check(field.target_id()=="ada","Ada still visible after the return walk")
	print("PIER WALK ", "PASS" if failures==0 else "FAIL", " errors ",failures)
	quit(1 if failures else 0)
