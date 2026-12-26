extends "res://watch09/first_watch_play.gd"

# Public controls, local test service and a normal camera. Warm the two ends
# of the route, then measure the UI, loopback round trip and every frame
# between opening M and the last turn after arrival. No screenshots in sample.
var trace:=[]
var segment:=""
var marker:=0
var rounds:=0
var last_place:=""
var transitions:=0

func take_sample()->void:
	var now:=Time.get_ticks_usec()
	if marker and segment:
		var at:String=g.data.get("where","")
		var moved:=last_place!=at
		if moved:transitions+=1
		trace.append([rounds,segment,g.page,at,(now-marker)*.001,moved,g.field.actors.size(),g.score.current])
		last_place=at
	marker=now

func measure(label:String,durations:Array)->void:
	durations.sort()
	var n:=durations.size()
	if not n:return
	print(label," n ",n," median ",durations[int((n-1)*.5)]," p95 ",durations[int((n-1)*.95)]," worst ",durations.back()," over50 ",durations.filter(func(x):return x>50.).size())

func trip(place:String)->bool:
	if not await street():return false
	segment=place
	key(KEY_M)
	for chart in g.ui.body.get_children():
		if not chart.has_method("label_point"):continue
		click_point(chart.global_position+chart.label_point(place))
		break
	if not check(g.page=="travel" and g.travel==place,"Map to "+place):return false
	if not await settle():return false
	for i in (8 if rounds==0 else 1):await process_frame
	var r:Dictionary=g.data.folio.routes[place]
	var go:="仍然前往" if r.conflict else "即刻启程" if r.minutes else "已在附近"
	if not press(go) or not await settle():return false
	if not check(g.data.where==place,"Arrival at "+place):return false
	if not await street():return false
	for n in 24:
		if n in [3,7,11,15,19,23]:
			var e:=InputEventMouseMotion.new()
			e.relative=Vector2(324,0)
			root.push_input(e,true)
		await process_frame
		if not check(g.field.actors.size()<=g.field.MODEL_LIMIT,"Actor budget"):return false
	if rounds==0 and place in ["inn","pier","hall","market"]:
		await create_timer(1.98).timeout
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
	if not await settle() or not press("签上了退回") or not await settle():return
	if not press("改为上午十点") or not await settle():return
	for j in 3:
		if not await wait_here():return
	if not await street() or not await face("martha"):return
	if not await topic("先听") or not await topic("只核公账") or not await street():return
	await create_timer(.47).timeout
	if not check(g.map_built,"Street navigation must be ready before the first ride"):return
	var closet=g.field.wardrobe
	var generated:int=closet.builds
	var route:=["post","market","gate","chapel","inn","pier","hall","east","desk","mine","post","market","pier","desk"]
	last_place=g.data.where
	process_frame.connect(take_sample)
	for trial in 2:
		rounds=trial
		for place in route:
			if not await trip(place):return
	process_frame.disconnect(take_sample)
	var assets:bool=FileAccess.file_exists("res://cache14/index.json")
	if assets and not check(generated==closet.builds and closet.errors==0 and closet.stock.size()<=closet.CAPACITY,"Model fallback or budget"):return
	if not check(transitions==route.size()*2,"Actual travel count"):return
	var frames:=[]
	var moved:=[]
	var music:={}
	for row in trace:
		frames.append(row[4])
		if row[5]:moved.append(row[4])
		if row[7]:music[row[7]]=true
	measure("TRANSIT frames",frames)
	measure("TRANSIT arrivals",moved)
	print("TRANSIT builds ",closet.builds-generated," catalog ",assets," slots ",closet.stock.size()," beds ",music.keys())
	if assets:print("TRANSIT read-ahead ",closet.imports," cold ",closet.sync_reads)
	var report:=FileAccess.open("res://../outputs/lamplight-check/transit.json",FileAccess.WRITE)
	report.store_string(JSON.stringify(trace))
	report.close()
	print("TRANSIT PASS two laps, 28 street changes")
	g.quit_game()
