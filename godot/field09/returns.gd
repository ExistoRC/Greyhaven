extends Node3D

# The east wall of the post office. The shelf and cover use the exact raw
# footprint of the drawing. Town.block applies the walker's clearance once.
const RACK := Rect2(33.25,16.5,.9,1.6)
const HIGH := Rect2(34.,23.1,1.8,1.3)
const LOW := Rect2(34.75,19.6,1.5,1.1)
const Fabric = preload("res://town09/fabric.gd")
const Local = preload("res://cast/townsfolk.gd")
const Form = preload("res://study/form.gd")
const OAK := "90613c"
const DARK := "412f24"
const IRON := "233237"
const BRASS := "e1ac59"
const RED := "a43125"
const CORD := "ec3822"

var town
var watch:Local
var lamp:Node3D
var desk_light:OmniLight3D
var window_glass:StandardMaterial3D
var pool:MeshInstance3D
var finish:ShaderMaterial
var previous:=Vector2.INF
var metres:=0.
var walk_blend:=0.
var phase:=0.
var lit:=false
var boundary_art:Node3D

# Brass studs and painted slats lie flush with the street. They add no
# invisible collision and leave both cover corridors and the patrol clear.
func mark_bounds(r:Rect2,font:Font)->void:
	if boundary_art:return
	boundary_art=Node3D.new()
	add_child(boundary_art)
	var kit:=Fabric.new(boundary_art)
	var a:=r.position
	var b:=r.end
	for edge in [[a,Vector2(b.x,a.y)],[b,Vector2(a.x,b.y)],[Vector2(b.x,a.y),b]]:
		var u:Vector2=edge[0]
		var v:Vector2=edge[1]
		var length:=v.distance_to(u)
		var count:=ceili(length/.51)
		for i in count:
			var p:=u.lerp(v,(i+.5)/count)
			var t:=Transform3D(Basis(Vector3.UP,PI*.5 if u.x==v.x else 0.),Vector3(p.x,town.ground(p.x,p.y)+.034,p.y))
			kit.box(t,Vector3.ZERO,Vector3(length/count+.001,.014,.21),"55211c",4)
			kit.box(t,Vector3(0,.009,0),Vector3(length/count*.53,.009,.208),"ffe2a2" if i%2==0 else "dd632f",9,Vector3(0,.24,0))
			kit.box(t,Vector3(0,.01,.15),Vector3(length/count,.012,.035),BRASS,7)
	for pos in [Vector3(a.x+1.06,0,b.y-.55),Vector3(a.x+1.06,PI,a.y+.55),Vector3(a.x+.09,PI*.5,21.45)]:
		var t:=Transform3D(Basis(Vector3.UP,pos.y),Vector3(pos.x,town.ground(pos.x,pos.z)+2.12,pos.z))
		if pos.y!=PI*.5:
			kit.box(t,Vector3(0,.478,-.04),Vector3(2.22,.075,.092),IRON,7)
			kit.box(t,Vector3(-.53,.69,-.04),Vector3(1.22,.048,.048),BRASS,7,Vector3(0,0,-.36))
			kit.box(t,Vector3(.53,.69,-.04),Vector3(1.22,.048,.048),BRASS,7,Vector3(0,0,.36))
		kit.box(t,Vector3.ZERO,Vector3(1.62,.76,.07),"3e241a",4)
		kit.box(t,Vector3(0,0,.04),Vector3(1.56,.70,.018),"eab870",7)
		kit.box(t,Vector3(0,0,.053),Vector3(1.51,.65,.014),"81281c",4)
		kit.box(t,Vector3(0,.42,0),Vector3(1.75,.074,.28),IRON,7)
		kit.box(t,Vector3(0,.38,.083),Vector3(.48,.05,.075),"ffca71",9)
		for pair in [["禁止入内",.092,.0046],["分拣侧院  ·  先登记",-.161,.0023]]:
			var caption:=Label3D.new()
			caption.font=font
			caption.font_size=48
			caption.outline_size=4
			caption.text=pair[0]
			caption.modulate=Color("fff2cb")
			caption.pixel_size=pair[2]
			caption.transform=t.translated_local(Vector3(0,pair[1],.066))
			caption.visibility_range_end=38
			boundary_art.add_child(caption)
	kit.commit()

func build(street)->void:
	if town:return
	town=street
	var kit:=Fabric.new(self)
	finish=kit.material
	for shape:Rect2 in [RACK,HIGH,LOW]:
		town.block(shape.get_center(),shape.size)
	var rack:=_anchor(RACK,PI*.5)
	_returns_window(kit,rack)
	var tall:=_anchor(HIGH)
	_crate(kit,tall,HIGH.size,1.04,"d4533c")
	for side in [-1.,1.]:
		_crate(kit,tall.translated_local(Vector3(side*.45,1.04,0)),Vector2(.896,HIGH.size.y),1.06,"d4533c")
	_crate(kit,_anchor(LOW),LOW.size,1.35,"42b1a7")
	kit.commit()
	_watchman()
	set_open(true)
	update_watch(Vector2(37.6,17.5),Vector2.DOWN,town.night)

func _anchor(shape:Rect2,yaw:=0.)->Transform3D:
	var p:=shape.get_center()
	return Transform3D(Basis(Vector3.UP,yaw),Vector3(p.x,town.ground(p.x,p.y),p.y))

func _crate(g:Fabric,t:Transform3D,size:Vector2,h:float,paint:String)->void:
	# Boards, edge battens and inspection paint form one stationary batch.
	g.box(t,Vector3(0,(h-.04)*.5,0),Vector3(size.x-.08,h-.04,size.y-.08),"68422b",10)
	g.box(t,Vector3(0,h-.022,0),Vector3(size.x-.01,.044,size.y-.01),OAK,10)
	for face in 4:
		var w:=size.x if face%2==0 else size.y
		var depth:=size.y if face%2==0 else size.x
		var f:=t.rotated_local(Vector3.UP,face*PI*.5).translated_local(Vector3(0,0,depth*.5))
		g.box(f,Vector3(0,h*.66,-.038),Vector3(w-.08,.14,.012),paint,4)
		g.beam(f,Vector3(.13-w*.5,.117,-.024),Vector3(w*.5-.13,h-.117,-.024),.109,OAK,4,.029)
		for side in [-1.,1.]:
			var x:float=side*(w*.5-.092)
			g.box(f,Vector3(x,h*.5,-.021),Vector3(.121,h-.18,.037),OAK,4)
			g.box(f,Vector3(0,h*.5+side*(h*.5-.052),-.021),Vector3(w-.05,.099,.039),OAK,4)
			g.box(f,Vector3(x,h*.5,-.01),Vector3(.05,h,.017),IRON,7)
			for y in [.052,h*.66,h-.052]:
				g.ball(f,Vector3(x,y,-.007),Vector3(.029,.029,.014),BRASS,7)
		if face<2:
			g.box(f,Vector3(-.15,h*.78,-.025),Vector3(.224,.139,.011),"ede0be")
			for i in 3:
				g.box(f,Vector3(-.15,h*.81-i*.026,-.017),Vector3(.16-.021*i,.009,.006),DARK)

func _returns_window(g:Fabric,t:Transform3D)->void:
	# Hold the cabinet below the stone sill and spring the canopy from above
	# the lintel. The two wings approach the wall outside the glass.
	g.box(t,Vector3(0,.36,0),Vector3(1.53,.72,.81),"284d46",4)
	g.box(t,Vector3(0,.745,0),Vector3(1.6,.064,.9),DARK,4)
	for s in [-1.,1.]:
		for row in 3:
			var p:=Vector3(.358*s,.166+row*.217,.41)
			g.box(t,p,Vector3(.672,.184,.031),"376459",4)
			g.box(t,p+Vector3(0,.012,.021),Vector3(.161,.047,.014),BRASS,7)
			g.box(t,p+Vector3(0,.014,.029),Vector3(.121,.025,.006),"eed4a6")
		var side:float=s*.761
		g.box(t,Vector3(side,1.624,-.021),Vector3(.058,3.238,.058),IRON,7)
		g.beam(t,Vector3(side,2.56,-.021),Vector3(side,3.18,.47),.057,IRON,7)
		g.beam(t,Vector3(side,3.345,-.627),Vector3(side,3.176,.475),.06,IRON,7)
	for i in 9:
		var x:float=(i-4)*.19
		var paint:=RED if i%2==0 else "e9d6a4"
		g.box(t,Vector3(x,3.267,-.065),Vector3(.19,.061,1.25),paint,4,Vector3(.15,0,0))
		g.box(t,Vector3(x,3.1,.545),Vector3(.19,.181,.038),paint,4)
	g.signboard(t,Vector3(0,2.88,.248),1.41,.354,"RETURNS",IRON)
	# A blade sign in the same colour as the sorting window, readable on
	# the approach from the south, even with the canopy seen edge-on.
	var south:=t.translated_local(Vector3(-.762,2.476,-.014)).rotated_local(Vector3.UP,-PI*.5)
	g.signboard(south,Vector3.ZERO,.883,.36,"POST",RED)
	var socket:=Vector3(0,2.405,.223)
	g.pole(t,socket+Vector3.UP*.24,.034,.24,IRON,7)
	g.pole(t,socket+Vector3.UP*.136,.34,.128,IRON,7,3)
	g.pole(t,socket-Vector3.UP*.125,.265,.048,BRASS,7)
	window_glass=Form.mat("bc9164",.42)
	window_glass.emission=Color("ffd491")
	window_glass.emission_energy_multiplier=2.6
	Form.oval(self,window_glass,t*socket,Vector3(.106,.153,.106))
	desk_light=_light(self,t*(socket+Vector3(0,-.24,.16)),2.38,3.26)
	_tray(g,t.translated_local(Vector3(0,.93,.055)).rotated_local(Vector3.RIGHT,-1.245))

func _tray(g:Fabric,t:Transform3D)->void:
	# The old font is sorted into unequal compartments. A red cord crosses
	# the type blocks and ends in a wax seal on the paper tag.
	g.box(t,Vector3(0,0,-.033),Vector3(1.216,.545,.073),"603427",4)
	g.box(t,Vector3(0,0,.006),Vector3(1.192,.52,.011),"8b562d",7)
	for i in 10:
		g.box(t,Vector3((i-4.5)*.131,0,.035),Vector3(.016,.527,.058),BRASS,7)
	for j in 5:
		g.box(t,Vector3(0,(j-2)*.128,.037),Vector3(1.194,.015,.06),BRASS,7)
	for i in 9:
		for j in 4:
			if (i+2*j)%6==0:continue
			var p:=Vector3((i-4)*.131,(j-1.5)*.128,.04)
			g.box(t,p,Vector3(.095,.101,.065),"544f45",7)
			g.box(t,p+Vector3(0,0,.035),Vector3(.069,.012,.008),"eec174",7,Vector3(0,0,PI*.25*((i+j)%4)))
	g.box(t,Vector3(.318,-.026,.08),Vector3(.256,.338,.013),"ebd2a0",0,Vector3(0,0,-.09))
	g.box(t,Vector3(.321,0,.097),Vector3(.027,.548,.022),CORD)
	g.box(t,Vector3(0,-.061,.116),Vector3(1.223,.029,.021),CORD)
	var knot:=t.translated_local(Vector3(.321,-.061,.131))
	g.ball(knot,Vector3.ZERO,Vector3(.115,.103,.029),RED,7)
	for side in [-1.,1.]:
		g.beam(knot,Vector3(0,0,.017),Vector3(.085*side,.077,.051),.017,CORD,0,0.,true)
		g.beam(knot,Vector3(.085*side,.077,.051),Vector3(.103*side,.027,.049),.017,CORD,0,0.,true)
		g.beam(knot,Vector3(.103*side,.027,.049),Vector3(0,0,.017),.017,CORD,0,0.,true)
		g.beam(knot,Vector3(0,0,.017),Vector3(.07*side,-.127,.029),.019,CORD)

func _light(holder:Node3D,point:Vector3,energy:float,radius:float)->OmniLight3D:
	var light:=OmniLight3D.new()
	light.position=point
	light.omni_range=radius
	light.light_color=Color("ffbd71")
	light.light_energy=energy
	light.distance_fade_enabled=true
	light.distance_fade_begin=24.
	holder.add_child(light)
	return light

func _watchman()->void:
	watch=Local.new({"id":"post_watch","job":"夜巡看守","gender":1,"age":44})
	watch.name="SortingWatch"
	add_child(watch)
	lamp=Node3D.new()
	watch.elbows[1].add_child(lamp)
	watch.hand_prop=lamp
	watch.hand_pose=Vector3(-1.52,.13,.06)
	lamp.position=Vector3(-.008,-.368,.008)
	var iron:=Form.mat(IRON,.38,.57)
	var brass:=Form.mat(BRASS,.3,.68)
	var glass:=Form.mat("ffb864",.3)
	glass.emission_enabled=true
	glass.emission=Color("ffd38b")
	glass.emission_energy_multiplier=3.35
	var handle:=[]
	var widths:=[]
	for i in 13:
		var a:=PI*i/12.
		handle.append(Vector3(.066*cos(a),.09*sin(a)-.09,0))
		widths.append(.006)
	Form.tube(lamp,brass,handle,widths,7)
	Form.loft(lamp,iron,[[-.142,.103,.103],[-.132,.108,.108],[-.099,.069,.069],[-.092,.069,.069]],10)
	Form.loft(lamp,glass,[[-.327,.065,.065],[-.292,.087,.087],[-.192,.076,.076],[-.141,.062,.062]],12)
	Form.loft(lamp,brass,[[-.359,.108,.108],[-.338,.108,.108],[-.32,.079,.079]],10)
	for i in 4:
		var p:=Vector3(.091,0,0).rotated(Vector3.UP,(i+.5)*PI*.5)
		Form.tube(lamp,iron,[p+Vector3.DOWN*.342,p+Vector3.DOWN*.132],[.008,.008],7)
	_light(lamp,Vector3(0,-.24,.027),1.19,2.42)
	# All paving is a single mesh. In Compatibility the street lamps already
	# fill its light slots, so a real spot can vanish in the middle of a turn.
	# Keep a soft pool on this level stretch as a heading cue, not a sight cone.
	var glow:=ShaderMaterial.new()
	glow.shader=Shader.new()
	glow.shader.code="""
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never;
void fragment(){
	float z = UV.y;
	float edge = abs(UV.x * 2.0 - 1.0) / (0.18 + z * 1.04);
	float centre = 1.0 - smoothstep(0.04, 1.0, edge);
	float falloff = smoothstep(0.0, 0.19, z) * (1.0 - smoothstep(0.15, 1.0, z));
	ALBEDO = vec3(1.0, 0.65, 0.32);
	ALPHA = centre * falloff * 0.22;
}
"""
	var patch:=PlaneMesh.new()
	patch.size=Vector2(3.4,4.65)
	patch.material=glow
	pool=MeshInstance3D.new()
	pool.mesh=patch
	pool.position=Vector3(.25,.014,2.54)
	pool.visibility_range_end=30.
	pool.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	watch.add_child(pool)

func set_open(value:bool)->void:
	if not desk_light:return
	desk_light.visible=value
	window_glass.emission_enabled=value

func update_watch(feet:Vector2,facing:Vector2,night:bool)->void:
	if not watch:return
	var dt:=clampf(get_process_delta_time(),0.,.1)
	var step:=0. if not previous.is_finite() else feet.distance_to(previous)
	previous=feet
	phase+=dt
	metres+=step
	walk_blend=move_toward(walk_blend,1. if step>.0001 else 0.,dt*7.)
	var stride:=walk_blend*sin(metres*TAU/1.56)
	# The server supplies the authoritative facing, including a stationary
	# turn. Never ease yaw past it or the lantern could point the wrong way.
	watch.position=Vector3(feet.x,town.ground(feet.x,feet.y),feet.y)
	if not facing.is_zero_approx():watch.rotation.y=atan2(facing.x,facing.y)
	watch.pose(phase,true,dt,stride,"watch")
	lamp.global_basis=watch.global_basis.orthonormalized()*Basis(Vector3.RIGHT,stride*.054)
	if night!=lit or is_zero_approx(phase):
		lit=night
		finish.set_shader_parameter("night",1. if night else 0.)
	pool.visible=night
