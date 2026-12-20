extends SceneTree
# Bake exactly the same walkable surface the player encounters, including
# foreground quest scenery. This script is only run when the map changes.
const Town=preload("res://town09/town.gd")
const Plan=preload("res://town09/plan.gd")
const Shape=[preload("res://field09/furnace.gd"),preload("res://field09/hall_board.gd"),preload("res://field09/inn_bill.gd"),preload("res://field09/pit.gd"),preload("res://field09/parish.gd"),preload("res://field09/refuge.gd"),preload("res://field09/returns.gd"),preload("res://field09/tide_station.gd")]
const DIRS=[Vector2.RIGHT,Vector2.DOWN,Vector2.LEFT,Vector2.UP,Vector2(1,1),Vector2(-1,1),Vector2(-1,-1),Vector2(1,-1)]
const ORIGIN=Vector2(-81,-100)
const WIDTH=363
const HEIGHT=349
const AVOID=Rect2(32.85,15.35,4.75,13.3)
const DEST="res://../world/wards/"
var town:=Town.new()
var flags:=PackedByteArray()
var failures=[]
var points:Dictionary
func _initialize():
	call_deferred("run")
func ok(p:Vector2)->bool:
	return town.can_walk(p) and not AVOID.has_point(p)
func path_ok(p:Vector2,q:Vector2)->bool:
	for i in range(1,10):
		if not ok(p.lerp(q,i*.1)):return false
	return true
func bake():
	flags.resize(WIDTH*HEIGHT)
	var available:=0
	for y in HEIGHT:
		for x in WIDTH:
			var at:=x+y*WIDTH
			var p:=ORIGIN+Vector2(x,y)*.5
			if not ok(p):continue
			for i in [0,1,4,5]:
				var dir:Vector2=DIRS[i]
				var q:=p+dir*.5
				if not ok(q):continue
				if i>=4 and (not ok(Vector2(p.x,q.y)) or not ok(Vector2(q.x,p.y))):continue
				if not path_ok(p,q):continue
				var other:=at+int(dir.x)+WIDTH*int(dir.y)
				flags[at]=flags[at]|(1<<i)
				flags[other]=flags[other]|(1<<(i+2))
			if flags[at]:available+=1
	print("WALKABLE HALF-METRE SAMPLES ",available)
func node(p:Vector2)->int:
	var xy:=(p-ORIGIN)*2
	return roundi(xy.x)+WIDTH*roundi(xy.y)
func run():
	root.add_child(town)
	town.build()
	for type in Shape:
		var prop=type.new()
		town.add_child(prop)
		prop.build(town)
	points=JSON.parse_string(FileAccess.get_file_as_string(DEST+"points.json"))
	bake()
	var from:=node(Vector2(19,44.5))
	var open:=[from]
	var found={from:true}
	while open:
		var n:int=open.pop_back()
		for i in DIRS.size():
			if not (flags[n] & (1<<i)):continue
			var step:Vector2=DIRS[i]
			var next:int=n+int(step.x)+int(step.y)*WIDTH
			if not found.has(next):
				found[next]=true
				open.append(next)
	for key in points:
		var pos:Vector2=Vector2(points[key][0],points[key][1])
		if not ok(pos) or not found.has(node(pos)):
			var choices:=[]
			for d in [1,2,3,4,5,6]:
				for v in DIRS:
					var q:Vector2=pos+v*.5*d
					if found.has(node(q)):choices.append(q)
				if choices.size()>0:break
			failures.append([key,pos,choices])
	for i in 84:
		var local:=Vector2(5.1,-5.4+i*.092)
		var p:=Plan.STAIR_CENTRE+local.rotated(-Plan.STAIR_YAW)
		if not town.can_walk(p):failures.append(["stairs",p])
	var file=DEST+"grid.json"
	if failures.is_empty():
		var value={"x":int(ORIGIN.x),"z":int(ORIGIN.y),"width":WIDTH,"height":HEIGHT,"scale":2,"data":Marshalls.raw_to_base64(flags)}
		if "--bake" in OS.get_cmdline_user_args():
			var handle=FileAccess.open(file,FileAccess.WRITE)
			handle.store_line(JSON.stringify(value))
			handle.close()
		else:
			var check=JSON.parse_string(FileAccess.get_file_as_string(file))
			if not check is Dictionary or check.data!=value.data:failures.append("Stale navigation graph")
	print("CONNECTED ",found.size()," · STATIONS ",points.size()," · ERRORS ",failures)
	quit(1 if failures else 0)
