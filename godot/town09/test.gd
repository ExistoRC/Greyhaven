extends SceneTree
const Town=preload("res://town09/town.gd")
const Plan=preload("res://town09/plan.gd")
var town
var start
var errors:=[]
var cam:=Camera3D.new()

func _initialize():
	call_deferred("run")

func verify(ok:bool,note:String):
	if not ok:errors.append(note)

func run():
	start=Time.get_ticks_msec()
	town=Town.new()
	root.add_child(town)
	town.build()
	root.add_child(cam)
	cam.fov=68.
	cam.current=true
	print("TOWN 09 BUILD ",Time.get_ticks_msec()-start,"ms, ",town.get_child_count()," children")
	for id in Plan.STOPS:
		var p:Vector2=Plan.STOPS[id]
		verify(Plan.zone(p)==id and town.can_walk(p),"invalid stop "+id)
	check_paths()
	if "--capture" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless":
		await pictures()
	print("TOWN 09 ERRORS ",errors)
	quit(0 if errors.is_empty() else 1)

func segment(a:Vector2,b:Vector2):
	var count:=ceili(a.distance_to(b)/.12)
	for i in range(count+1):
		var p=a.lerp(b,float(i)/count)
		if not town.can_walk(p):
			verify(false,"blocked %s / %s at %s"%[a,b,p])
			break

func check_paths():
	verify(town.get_child_count()>250,"incomplete scene")
	var survey_start:=Time.get_ticks_usec()
	var free:={}
	for x in range(-81,100):
		for z in range(-100,74):
			if town.can_walk(Vector2(x,z)):free[Vector2i(x,z)]=true
	print("TOWN 09 FOOTPRINT ",free.size()," walkable 1m samples, ",(Time.get_ticks_usec()-survey_start)/1000.,"ms")
	# Verify every gameplay stop is connected from the archive using
	# only axial steps. A gap between props must never become an island.
	var stack:Array[Vector2i]=[Vector2i(Plan.STOPS.desk.round())]
	var reached:={}
	while not stack.is_empty():
		var p:Vector2i=stack.pop_back()
		if reached.has(p):continue
		reached[p]=true
		for v in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
			var q:Vector2i=p+v
			if free.has(q) and not reached.has(q):stack.append(q)
	print("TOWN 09 REACHABLE FROM DESK ",reached.size(),"/",free.size())
	for p in free:
		verify(reached.has(p),"unreachable grid cell "+str(p))
	for k in Plan.STOPS:verify(reached.has(Vector2i(Plan.STOPS[k].round())),"disconnected "+k)
	for road in Plan.routes():
		for i in range(1,road.size()):segment(road[i-1],road[i])
	var courier:=[Vector2(19,26.3),Vector2(19,34),Vector2(-19,34),Vector2(-19,37.3),Vector2(-19,30.5),Vector2(-19,34),Vector2(19,34),Vector2(19,26.3)]
	for j in range(1,courier.size()):segment(courier[j-1],courier[j])
	print("TOWN 09 PLAN ",Plan.footprints().size()," parcels, ",Plan.routes().size()," routes, ",Plan.STOPS.size()," stops")
	var access={"desk":[19,34],"post":[19,34],"counter":[30,34],"chapel":[-19,34],
		"hall":[-19,34],"inn":[-19,-34],"mine":[56,-74],"market":[19,-34],
		"alley":[76,-17],"east":[38,-17],"pier":[0,-68],"gate":[79,-43]}
	for id in access:
		var a=Vector2(access[id][0],access[id][1])
		var b=Plan.STOPS[id]
		segment(a,b)
		verify(not town.occludes(a,b),"unexpected occlusion "+id)
	verify(town.occludes(Plan.STOPS.east,Plan.STOPS.alley),"see through No.3")
	verify(not town.can_walk(Vector2(43.2,-17.)),"east restricted door")
	verify(not town.can_walk(Vector2(74.8,-43.)),"factory gate")
	verify(not town.can_walk(Vector2(6.,-89.)),"off quay")
	verify(not town.can_walk(Vector2(17.55,43.5)),"archive desk")
	verify(Plan.zone(Vector2(-19,37.3))=="chapel" and Plan.zone(Vector2(-19,30.5))=="hall","messenger stops")
	verify(town.letter.get_child_count()>0,"missing letter")
	town.show_letter(false)
	verify(not town.letter.visible,"letter still on the desk")
	town.show_letter(true)
	verify(town.hands.size()==8,"four working dials")
	town.set_clock(12600000) # 03:30
	for i in town.hands.size():
		var expect:float=3.5/12. if i%2==0 else .5
		verify(absf(angle_difference(town.hands[i].rotation.z,-TAU*expect))<.001,"half past three")
	town.set_clock(24*3600000)
	for hand in town.hands:verify(absf(hand.rotation.z)<.001,"midnight")
	town.set_clock(8*3600000+5*60000)
	town.set_night(true)
	verify(town.night,"night")
	town.set_night(false)

func pictures():
	var list=[
		["letter",Vector3(19,4.36,44.5),Vector3(17.55,3.708,43.5)],
		["chapel",Vector3(-19.,3.91,31.63),Vector3(-19,6.,39.)],
		["civic",Vector3(-4.,9.,36.9),Vector3(-19.,11.,25.)],
		["square",Vector3(3,4.3,32.9),Vector3(20,6.8,29)],
		["street",Vector3(0,4.4,34),Vector3(0,4.,0)],
		["desk",Vector3(19,4.36,44.5),Vector3(17.95,4.,41.2)],
		["post",Vector3(19,3.82,33),Vector3(19,6.,29)],
		["crossing",Vector3(0,7.,34),Vector3(-19,7.8,39)],
		["harbour",Vector3(0,1.64,-81),Vector3(-12,6.,-103)],
		["market",Vector3(14,2.38,-21),Vector3(20,1.65,-17)],
		["overview",Vector3(42,142,105),Vector3(0,0,-11)],
		["plan",Vector3(0,147,-6),Vector3(0,0,-6.01)],
		["mine",Vector3(69,1.91,-74),Vector3(56,5,-66)],
		["orchard",Vector3(-5,5.,32.),Vector3(-19,8.7,40.)],
		["skyline",Vector3(-70.,37.,-84.),Vector3(7.,13.,-8.)],
		["dock",Vector3(0.,1.61,-77.),Vector3(14.,3.61,-94.)],
		["chapel_tower",Vector3(-19.,3.9,30.7),Vector3(-19.,11.,39.)],
		["station",Vector3(81.,2.,-39.),Vector3(75.,5.,-43.)],
		["night",Vector3(3,4.3,32.9),Vector3(20,6.8,29)]
	]
	for view in list:
		town.set_night(view[0]=="night")
		if view[0] in ["plan","overview","skyline"]:town.env.fog_density=.00152
		cam.position=view[1]
		cam.look_at(view[2])
		for i in 6:await process_frame
		await RenderingServer.frame_post_draw
		var file=ProjectSettings.globalize_path("res://town09/"+view[0]+".png")
		verify(root.get_texture().get_image().save_png(file)==OK,"save "+view[0])
