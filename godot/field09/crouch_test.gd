extends SceneTree

# --headless --path godot --script res://field09/crouch_test.gd
const Field = preload("res://field09/field.gd")
const START := Vector2(39,26)
const GUARD := Vector2(39,24)
var field := Field.new()
var failures := 0

func _initialize() -> void:
	call_deferred("run")

func check(ok: bool, message: String) -> void:
	if ok:return
	failures += 1
	push_error(message)

func eye() -> float:
	return field.cam.position.y-field.body_position().y

func advance(seconds: int, running: bool) -> void:
	for frame in range(20*seconds):
		field.move_vector(Vector2.UP,.05,running)
		field.tick(.05)

func test_speed(low: bool, running: bool, expected: float) -> void:
	field.stand(START)
	field.set_crouched(low)
	advance(1,running)
	check(field.feet.distance_to(START+Vector2.UP*expected)<.001,"speed %s" % expected)
	check(is_equal_approx(eye(),1.03 if low else 1.62),"eye while moving")

func run() -> void:
	root.add_child(field)
	field.build()
	await process_frame
	field.stand(START)
	check(field.feet==START and field.town.can_walk(GUARD),"east postal lane accessible")
	check(not field.crouched and not field.guard_feet.is_finite(),"defaults")
	check(is_equal_approx(eye(),1.62),"standing eye")
	var aim:=field.cam.rotation
	field.set_crouched(true)
	field.tick(.11,60)
	check(eye()>1.03 and eye()<1.62,"posture smooth at 60x")
	field.tick(.13)
	check(is_equal_approx(eye(),1.03) and field.cam.rotation==aim,"crouch preserves aim")
	field.set_crouched(false)
	field.tick(.25)
	check(is_equal_approx(eye(),1.62) and field.feet==START,"standing up at rest")

	test_speed(false,false,3.75)
	test_speed(true,false,1.95)
	test_speed(true,true,1.95)
	test_speed(false,true,5.9)

	field.guard_feet=GUARD
	for low in [false,true]:
		field.set_crouched(low)
		field.stand(START)
		advance(2,true)
		var gap:=field.feet.y-GUARD.y
		check(gap>=Field.CLEARANCE-.001 and gap<=Field.CLEARANCE+.081,"guard clearance")
	field.guard_feet=field.feet+Vector2.UP*.2
	var overlap:=field.feet
	field.move_vector(Vector2.DOWN,.2)
	check(field.feet.y>overlap.y,"can separate from an approaching guard")
	field.guard_feet=Vector2.INF
	advance(1,false)
	check(field.feet.y<GUARD.y,"guard no longer present")

	field.stand(START)
	for i in 24:field.move_vector(Vector2.LEFT,.2)
	check(field.feet.x>=33.31 and field.feet.x<33.41,"east post office wall")
	field.stand(START)
	field.cam.rotation=Vector3.ZERO
	field.update_state({"people":[{"id":"otto","name":"Otto","job":"Boiler","rank":2,
		"place":"street","x":GUARD.x,"z":GUARD.y}]})
	field.tick(.25)
	check(field.target_id()=="otto","can aim at nearby resident while crouched")
	advance(2,true)
	check(field.feet.y>=GUARD.y+Field.CLEARANCE-.001,"resident clearance")
	print("POSTAL LANE CROUCH ", "PASS" if failures==0 else "FAIL", " errors ",failures)
	quit(0 if not failures else 1)
