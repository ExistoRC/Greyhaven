extends Node3D

const Plan=preload("res://town09/plan.gd")
# Spatially index the furniture and street lamps. The map's A* bake
# checks every square metre, so it must not scan hundreds of props per tile.
var solids:={}
var screens:Array[Rect2]=[]
var sun:=DirectionalLight3D.new()
var env:=Environment.new()
var lamps:Array[OmniLight3D]=[]
var built:=false
var night:=false
var material:ShaderMaterial
var letter:=Node3D.new()
var hands:Array[Node3D]=[]
var clock_ms:=29100000

func set_clock(now_ms:int)->void:
	clock_ms=now_ms
	var hour:float=fposmod(float(now_ms),43200000.)/43200000.
	var minute:float=fposmod(float(now_ms),3600000.)/3600000.
	for i in hands.size():
		hands[i].rotation.z=-TAU*(hour if i%2==0 else minute)

func clock_face(t:Transform3D)->void:
	var face:=Node3D.new()
	add_child(face)
	face.transform=t
	for hour in [true,false]:
		var pivot:=Node3D.new()
		face.add_child(pivot)
		hands.append(pivot)
		var pointer:=MeshInstance3D.new()
		var mesh:=BoxMesh.new()
		var length:=1.36 if hour else 1.796
		mesh.size=Vector3(.172 if hour else .115,length,.075)
		pointer.mesh=mesh
		var iron:=StandardMaterial3D.new()
		iron.albedo_color=Color("1b2327")
		pointer.material_override=iron
		pointer.position=Vector3(0,length*.5-.22,.106 if hour else .206)
		pivot.add_child(pointer)

func show_letter(value:bool)->void:
	letter.visible=value

# Streets climb the slope from the quay in three short ramps. Each block
# has a level threshold throughout, including the five ground floor rooms.
func ground(_x:float,z:float)->float:
	return .65*smoothstep(-38.6,-29.4,z)+1.15*smoothstep(-4.6,4.6,z)+.95*smoothstep(29.4,38.6,z)

var boundary:=Plan.shore()
var edges:=PackedVector2Array()
var houses:={}
var visible_lots:={}

func _index_lots():
	var rings:=Plan.footprints()
	for i in rings.size():
		var lot=Plan.LOTS[i]
		var r:=Rect2(rings[i][0],Vector2.ZERO)
		for p in rings[i]:r=r.expand(p)
		var transform:=Transform2D(-deg_to_rad(lot[4]),Vector2(lot[0],lot[1])).affine_inverse()
		var record=[transform,Vector2(lot[2],lot[3])*.5,lot[6]]
		r=r.grow(.5)
		for x in range(floori(r.position.x*.0625),floori(r.end.x*.0625)+1):
			for z in range(floori(r.position.y*.0625),floori(r.end.y*.0625)+1):
				var cell=Vector2i(x,z)
				if not houses.has(cell):houses[cell]=[]
				houses[cell].append(record)
	var offset:=Geometry2D.offset_polygon(boundary,-.55,Geometry2D.JOIN_MITER)
	edges=offset[0] if offset.size()==1 else boundary

func _footprint(p:Vector2,pad:float)->bool:
	if not Geometry2D.is_point_in_polygon(p,edges if pad>0. else boundary):return false
	var cell:=Vector2i(floori(p.x*.0625),floori(p.y*.0625))
	if not houses.has(cell):return true
	for entry in houses[cell]:
		var v:Vector2=entry[0]*p
		var extent:Vector2=entry[1]
		if absf(v.x)>extent.x+pad or absf(v.y)>extent.y+pad:continue
		var id:String=entry[2]
		if not Plan.PORTALS.has(id) or absf(v.x)>=6.5-pad:return false
		var depth:=extent.y+(v.y if id in ["desk","chapel"] else -v.y)
		if depth>=10.-pad:return false
		if depth<=.34+pad:
			if absf(v.x)>=1.45-pad:return false
		elif depth<=1.73+pad and absf(absf(v.x)-1.38)<=.08+pad:return false
	return true

func floor_at(p:Vector2)->float:
	var lift:=0.
	if Plan.on_stair(p):lift=clampf((Plan.stair_local(p).y+4.9)/5.4,0.,1.)*3.6
	return ground(p.x,p.y)+lift

func can_walk(p:Vector2)->bool:
	if Plan.rail(p) or not _footprint(p,.32):return false
	var cell:=Vector2i(floori(p.x*.125),floori(p.y*.125))
	if solids.has(cell):
		for r in solids[cell]:
			if r.has_point(p):return false
	return true

func wall(r:Rect2)->void:
	block(r.get_center(),r.size)
	screens.append(r)

func occludes(a:Vector2,b:Vector2)->bool:
	for screen in screens:
		var prism:=AABB(Vector3(screen.position.x,-1.,screen.position.y),Vector3(screen.size.x,2.,screen.size.y))
		if prism.intersects_segment(Vector3(a.x,0.,a.y),Vector3(b.x,0.,b.y))!=null:return true
	var n:=ceili(a.distance_to(b)/.22)
	for i in range(1,n):
		var p:=a.lerp(b,float(i)/n)
		if not _footprint(p,0.):return true
	return false

func block(center:Vector2,size:Vector2)->void:
	var rect:=Rect2(center-size*.5,size).grow(.29)
	for x in range(floori(rect.position.x*.125),floori(rect.end.x*.125)+1):
		for z in range(floori(rect.position.y*.125),floori(rect.end.y*.125)+1):
			var cell:=Vector2i(x,z)
			if not solids.has(cell):solids[cell]=[]
			solids[cell].append(rect)

func light(pos:Vector3,energy:float=2.,reach:float=6.)->void:
	var lamp:=OmniLight3D.new()
	lamp.position=pos
	lamp.light_color=Color("ffc77f")
	lamp.omni_range=reach
	lamp.light_energy=energy
	lamp.distance_fade_enabled=true
	lamp.distance_fade_begin=24.
	lamp.distance_fade_length=6.
	add_child(lamp)
	lamps.append(lamp)

func set_night(value:bool)->void:
	night=value
	if not built:return
	sun.light_color=Color("aac9ff" if night else "ffe4bf")
	sun.light_energy=.35 if night else 1.12
	env.ambient_light_energy=.32 if night else .68
	env.fog_light_color=Color("344763" if night else "9eaeb8")
	env.fog_density=.009 if night else .0044
	env.sky.sky_material.sky_top_color=Color("0c1327" if night else "547696")
	env.sky.sky_material.sky_horizon_color=env.fog_light_color
	if material:material.set_shader_parameter("night",1. if night else 0.)

func build()->void:
	if built:return
	built=true
	_index_lots()
	var world:=WorldEnvironment.new()
	world.environment=env
	env.background_mode=Environment.BG_SKY
	env.sky=Sky.new()
	env.sky.sky_material=ProceduralSkyMaterial.new()
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("c2d8ef")
	env.fog_enabled=true
	env.tonemap_mode=Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure=1.03
	env.tonemap_white=3.35
	add_child(world)
	sun.rotation_degrees=Vector3(-43.,-27.,0.)
	sun.shadow_enabled=true
	sun.directional_shadow_max_distance=78.
	sun.shadow_bias=.07
	add_child(sun)
	add_child(letter)
	var kit=preload("res://town09/fabric.gd").new(self)
	preload("res://town09/roads.gd").new().build(kit)
	preload("res://town09/architecture.gd").new().build(kit)
	preload("res://town09/rooms.gd").new().build(kit)
	preload("res://town09/bay.gd").new().build(kit)
	preload("res://town09/life.gd").new().build(kit)
	preload("res://town09/pumphouse.gd").new().build(kit)
	preload("res://town09/wards.gd").new().build(kit)
	kit.commit()
	set_clock(clock_ms)
	set_night(night)
