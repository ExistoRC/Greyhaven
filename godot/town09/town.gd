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
var sea:ShaderMaterial
var letter:=Node3D.new()
var hands:Array[Node3D]=[]
var clock_ms:=29100000

func set_clock(now_ms:int)->void:
	clock_ms=now_ms
	_light_clock()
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

var lens:MeshInstance3D
var grade:=ShaderMaterial.new()
var cloud:=ShaderMaterial.new()
var halo:=ShaderMaterial.new()
var beacon:=ShaderMaterial.new()
var lamp_base:=[]
var atmosphere:=2
var light_slot:=-1

func _coast()->void:
	cloud.shader=preload("res://town09/marine_sky.gdshader")
	env.sky.sky_material=cloud
	env.sky.radiance_size=Sky.RADIANCE_SIZE_64
	env.fog_sky_affect=.24
	env.fog_aerial_perspective=.18
	env.fog_sun_scatter=.075
	grade.shader=preload("res://town09/film.gdshader")
	grade.render_priority=-115
	halo.shader=preload("res://town09/gaslight.gdshader")
	var mesh:=QuadMesh.new()
	mesh.size=Vector2(2.,2.)
	mesh.flip_faces=true
	lens=MeshInstance3D.new()
	lens.name="Coastal exposure"
	lens.mesh=mesh
	lens.material_override=grade
	lens.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	lens.extra_cull_margin=400.
	add_child(lens)
	var lampset:=MultiMesh.new()
	lampset.transform_format=MultiMesh.TRANSFORM_3D
	var glass:=QuadMesh.new()
	glass.size=Vector2(3.6,3.6)
	lampset.mesh=glass
	lampset.instance_count=lamps.size()
	for i in lamps.size():
		var light:OmniLight3D=lamps[i]
		lamp_base.append(light.light_energy)
		var pos:=light.position
		pos.y+=.116
		lampset.set_instance_transform(i,Transform3D(Basis.IDENTITY,pos))
	var haze:=MultiMeshInstance3D.new()
	haze.multimesh=lampset
	haze.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	haze.material_override=halo
	add_child(haze)
	set_atmosphere(atmosphere)

func set_atmosphere(level:int)->void:
	atmosphere=clampi(level,0,2)
	if not is_instance_valid(lens):return
	lens.visible=atmosphere>0
	if sea:sea.set_shader_parameter("fine",float(atmosphere!=0))
	if is_inside_tree():
		get_viewport().msaa_3d=[Viewport.MSAA_DISABLED,Viewport.MSAA_2X,Viewport.MSAA_4X][atmosphere]
	grade.set_shader_parameter("shade",float(atmosphere==2))
	sun.directional_shadow_max_distance=55. if atmosphere==0 else 75.
	sun.directional_shadow_blend_splits=atmosphere>0

func _light_clock(force:=false)->void:
	var slot:=int(clock_ms/300000)%288
	if not built or not lens or slot==light_slot and not force:return
	light_slot=slot
	var h:=slot/12.
	var edge:=minf(absf(h-6.),absf(h-18.))
	var low:=1.-smoothstep(.2,3.4,edge)
	var sunset:=smoothstep(14.1,17.3,h)*(1.-smoothstep(17.65,18.95,h))
	var moon:=smoothstep(17.25,19.25,h) if h>=12. else 1.-smoothstep(5.,7.,h)
	# Direct previews can request night without changing the investigation clock.
	if night!=(h>=18. or h<6.):
		moon=1. if night else 0.
		low=0.
		sunset=0.
	var fire:=maxf(sunset,low*.58)*(1.-moon)
	var key:=Color("ffead3").lerp(Color("ffa665"),fire).lerp(Color("b2d1ff"),moon)
	var fog:=Color("b1c5ca").lerp(Color("e1b691"),fire).lerp(Color("284357"),moon)
	var top:=Color("3f6f85").lerp(Color("776578"),fire).lerp(Color("07182c"),moon)
	sun.rotation_degrees=Vector3(lerpf(-47.+29.*low,-36.,moon),lerpf(clampf((h-12.)*14.-16.,-80.,71.),-31.,moon),0.)
	sun.light_color=key
	sun.light_energy=lerpf(.86-.19*low,.31,moon)
	env.ambient_light_color=Color("bdd4df").lerp(Color("a4c9e2"),moon)
	env.ambient_light_energy=lerpf(.57,.39,moon)
	env.fog_light_color=fog
	env.fog_density=.00555+.00265*low+.0048*moon
	env.tonemap_exposure=1.02+.085*moon
	if sea:
		sea.set_shader_parameter("marine_haze",fog)
		sea.set_shader_parameter("vault",top)
		sea.set_shader_parameter("sunlight",sun.basis.z)
		sea.set_shader_parameter("dark",moon)
		sea.set_shader_parameter("dusk",fire)
	cloud.set_shader_parameter("light_axis",sun.basis.z)
	cloud.set_shader_parameter("ceiling",top)
	cloud.set_shader_parameter("haze",fog)
	cloud.set_shader_parameter("dark",moon)
	cloud.set_shader_parameter("copper",fire)
	grade.set_shader_parameter("dark",moon)
	halo.set_shader_parameter("lightness",.145+.746*moon+.07*low)
	beacon.set_shader_parameter("lightness",.075+.925*moon+.08*low)
	if material:material.set_shader_parameter("night",moon)
	for j in lamps.size():
		var lamp:OmniLight3D=lamps[j]
		var outside:=lamp.omni_range>7.45
		lamp.light_color=Color("ffbd78") if outside else Color("ffcb91")
		lamp.light_energy=lamp_base[j]*(lerpf(.07,1.78,moon) if outside else lerpf(.81,1.08,moon))

func set_night(value:bool)->void:
	night=value
	_light_clock(true)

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
	_coast()
	set_clock(clock_ms)
	set_night(night)
