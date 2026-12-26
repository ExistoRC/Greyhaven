extends RefCounted
const TAR="2c3032"
const COPPER="3c625d"
const RUST="854936"
const OAK="76533b"
const WHITE="c8bba5"
const CORD="403934"
var g
var town
var rng:=RandomNumberGenerator.new()

func build(kit):
	g=kit
	town=g.root
	rng.seed=18970925
	_water()
	_hills()
	_dock()
	_boat(g.at(-17,-93,-.42),1.1,false)
	_boat(g.at(13,-89,.72),.719,false)
	_boat(g.at(-21,-118,.27),1.5,true)
	_boat(g.at(51,-96,.15),1.19,true)
	_beacon(g.at(12,-142))
	for p in [Vector2(-60,-77),Vector2(-50,-70),Vector2(34,-76),Vector2(49,-78)]:
		_crane(g.at(p.x,p.y,PI*.72 if p.x>0 else -PI*.57))
	for pos in [[-64,-70],[-59,-72],[-49,-64],[-46,-61],[13,-61],[22,-63],[36,-69],[66,-60],[74,-57]]:
		var p:=Vector3(pos[0],0,pos[1])
		_crate(Transform3D.IDENTITY,p,.88)
		_barrel(Transform3D.IDENTITY,p+Vector3(1.07,0,.25),.91)
		town.block(Vector2(p.x+.45,p.z),Vector2(2.13,1.01))

func _water():
	var sea:=PlaneMesh.new()
	sea.size=Vector2(480.,340.)
	sea.subdivide_width=224
	sea.subdivide_depth=173
	var water:=MeshInstance3D.new()
	var paint:=ShaderMaterial.new()
	paint.shader=preload("res://town09/water.gdshader")
	water.mesh=sea
	water.material_override=paint
	town.sea=paint
	water.position=Vector3(0,-1.57,-170.)
	water.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	town.add_child(water)

func _hills():
	preload("res://town09/moor.gd").new().build(g)
	for i in 82:
		var angle:=rng.randf_range(-1.91,1.89)
		var x:=sin(angle)*rng.randf_range(76.,91.)
		var z:=cos(angle)*rng.randf_range(77.,90.)
		if Geometry2D.is_point_in_polygon(Vector2(x,z),town.boundary) or (x>72. and z<6. and z> -42.):continue
		var a:Transform3D=g.at(x,z)
		g.ball(a,Vector3(0,-4.6,0),Vector3(14.,9.67,14.),"465842",11)
		_fir(a,Vector3(0,-.18,0),rng.randf_range(6.2,13.))

func _fir(t,p,h):
	g.pole(t,p+Vector3(0,h*.245,0),h*.042,h*.49,OAK,4)
	for i in 4:
		g.pole(t,p+Vector3(0,h*(.422+i*.131),0),h*(.554-i*.085),h*(.524-i*.032),"203f36" if i%2 else "2d4a3b",11,2)

func _dock():
	var t:Transform3D=g.at(0,-86.5)
	g.box(t,Vector3(0,-.186,0),Vector3(9.4,.47,27.5),OAK,10)
	for s in [-1.,1.]:
		for j in 8:
			var p:=Vector3(s*4.481,0,12.9-j*3.74)
			g.pole(t,p-Vector3(0,.96,0),.44,4.29,OAK,4)
			g.pole(t,p+Vector3(0,1.19,0),.51,.16,TAR,7)
			if j in [2,5]:
				g.pole(t,p+Vector3(0,1.63,0),.114,.74,"393935",7)
				g.pole(t,p+Vector3(0,1.969,0),.39,.103,TAR,7)
				g.pole(t,p+Vector3(0,2.209,0),.281,.419,"ffc270",9)
				for k in 4:
					var edge:=Vector3(.156,0,0).rotated(Vector3.UP,k*PI*.5+.46)
					g.pole(t,p+edge+Vector3(0,2.209,0),.018,.455,TAR,7)
				g.pole(t,p+Vector3(0,2.485,0),.482,.198,COPPER,7,3)
				g.ball(t,p+Vector3(0,2.625,0),Vector3(.089,.147,.089),"d6ac69",7)
				town.light(t*(p+Vector3(-s*.205,2.154,0)),2.65,8.4)
			for y in [.48,.88]:
				g.pole(t,p+Vector3(0,y,0),.51,.105,TAR,7)
				if j<7:_rope(t,p+Vector3(0,y,0),p+Vector3(0,y,-3.74),.158,.049)
		# The sawtooth quay beyond the timber pier is built from Plan.shore().
	g.box(t,Vector3(0,.79,-13.35),Vector3(9.24,.175,.151),TAR,7)
	for i in 7:g.pole(t,Vector3((i-3)*1.469,.52,-13.35),.17,.986,TAR)
	for j in 3:
		var x:float=2.99 if j%2 else -3.11
		var z:float=8.23-6.2*j
		_crate(t,Vector3(x,0,z),1.28)
		_barrel(t,Vector3(x,0,z-1.385),1.12)
		town.block(Vector2(x,z-87.11),Vector2(1.31,2.67))

func _rope(t,a,b,slack:float,w:float):
	var p:Vector3=a
	for i in 8:
		var f:float=(i+1)/8.
		var q:Vector3=a.lerp(b,f)-Vector3(0,sin(PI*f)*slack,0)
		g.beam(t,p,q,w,CORD)
		p=q

func _crane(t):
	g.pole(t,Vector3(0,2.22,0),1.01,4.44,TAR,7)
	g.pole(t,Vector3(0,4.26,0),1.65,.65,RUST)
	g.box(t,Vector3(0,5.22,0),Vector3(2.019,1.69,2.94),OAK,4)
	g.box(t,Vector3(0,5.67,0),Vector3(2.15,.662,3.01),"263c44",8)
	g.box(t,Vector3(0,6.194,0),Vector3(2.342,.238,3.21),TAR,7)
	for s in [-1,1]:
		g.beam(t,Vector3(.47*s,4.9,1.),Vector3(.47*s,9.25,9.),.27,RUST)
		g.beam(t,Vector3(.47*s,6.,1.),Vector3(.47*s,9.99,9.),.22,TAR)
		g.beam(t,Vector3(.47*s,8.6,-.31),Vector3(.47*s,9.99,9.),.06,CORD)
		g.beam(t,Vector3(.47*s,6.3,-1.2),Vector3(.47*s,8.6,-.31),.16,TAR)
		for j in 8:g.beam(t,Vector3(.47*s,4.95+j*.547,1+j),Vector3(.47*s,6.43+j*.487,j+2.),.121,TAR,7)
	g.pole(t,Vector3(0,7.56,9.),.058,4.422,CORD)
	g.box(t,Vector3(0,5.15,9.),Vector3(.42,.49,.372),RUST)
	town.block(Vector2(t.origin.x,t.origin.z),Vector2(1.41,1.41))

func _boat(anchor:Transform3D,s:float,steam:bool):
	var t:=anchor.scaled_local(Vector3.ONE*s)
	t.origin.y=-1.6
	# Raked bow and stern use a stack of narrowing ribs with a continuous gunwale.
	for i in 29:
		var f:=float(i-14)/14.
		var breadth:=.39+4.97*pow(maxf(0.,1.-f*f),.592)
		var rise:=.46*pow(f,4.)
		g.box(t,Vector3(f*11.,.28+rise,0),Vector3(.809,2.32,breadth),TAR,10)
		g.box(t,Vector3(f*11.,1.52+rise,0),Vector3(.81,.19,breadth+.13),WHITE)
		g.box(t,Vector3(f*11.,1.698+rise,0),Vector3(.811,.172,breadth+.23),OAK,4)
		for side in [-1.,1.]:
			if i%3==0:
				g.ball(t,Vector3(f*11.,1.013+rise,side*breadth*.5),Vector3(.253,.25,.05),"ffc873",9)
	if steam:
		g.box(t,Vector3(-1.,2.527,0),Vector3(8.38,1.51,4.379),WHITE,10)
		g.box(t,Vector3(-1.,3.486,0),Vector3(8.6,.569,4.603),"29383c",8)
		g.box(t,Vector3(-1.,3.86,0),Vector3(9.,.234,4.843),TAR)
		for sign_x in [-1.,1.]:
			for window in 8:
				var rx:float=-4.54+window*1.013
				g.box(t,Vector3(rx,2.58,2.2*sign_x),Vector3(.659,.745,.095),TAR)
				g.box(t,Vector3(rx,2.58,2.26*sign_x),Vector3(.538,.62,.085),"405054" if window in [0,3,6] else "b27d49",8)
				g.box(t,Vector3(rx,2.61,2.32*sign_x),Vector3(.063,.65,.027),TAR)
				g.box(t,Vector3(rx,3.52,2.36*sign_x),Vector3(.092,.66,.086),TAR,7)
			g.box(t,Vector3(-1.,3.108,2.24*sign_x),Vector3(8.66,.073,.254),RUST,7)
			g.box(t,Vector3(-1.,4.62,2.23*sign_x),Vector3(8.702,.093,.093),TAR,7)
			for k in 7:g.pole(t,Vector3(-5.16+k*1.36,4.25,sign_x*2.23),.067,.784,TAR,7)
		for i in [-1,1]:
			g.pole(t,Vector3(-1.+i*1.84,6.032,0),1.465,4.23,RUST)
			g.pole(t,Vector3(-1.+i*1.84,7.859,0),1.527,.818,TAR)
	for x in [-5.63,4.67]:
		var height:float=10.26 if steam else 14.413+(1.683 if x>0 else 0.)
		g.pole(t,Vector3(x,height*.5,0),.187,height,OAK)
		for y in [height*.721,height*.902]:
			g.beam(t,Vector3(x-2.75,y,0),Vector3(x+2.75,y,0),.167,OAK)
			if not steam:
				for j in 5:g.ball(t,Vector3(x-2.19+j*1.091,y-.104,0),Vector3(1.428,.541,.584),WHITE,11)
		for side in [-1.,1.]:
			_rope(t,Vector3(x,height,0),Vector3(x+side*4.52,1.63,.53*side),.34,.041)
			_rope(t,Vector3(x,height*.78,0),Vector3(x,1.63,2.*side),.164,.049)
		g.box(t,Vector3(x+.956,height-.419,0),Vector3(1.87,.784,.086),RUST)
	_rope(t,Vector3(-5.63,9.21,0),Vector3(4.67,9.21,0),.52,.042)

func _beacon(t):
	g.ball(t,Vector3(0,-3.98,0),Vector3(22.,11.,19.),"494b4c",11)
	g.pole(t,Vector3(0,8.27,0),6.24,15.687,WHITE,2,3)
	for i in 3:g.pole(t,Vector3(0,4.27+i*4.32,0),5.73-i*.708,1.538,RUST)
	g.pole(t,Vector3(0,16.27,0),5.492,.582,TAR,7)
	g.pole(t,Vector3(0,17.65,0),3.39,2.475,"ffca6b",9)
	var flare:=MeshInstance3D.new()
	var halo:=QuadMesh.new()
	halo.size=Vector2(22.,22.)
	flare.mesh=halo
	flare.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	flare.position=t*Vector3(0,17.65,0)
	town.beacon.shader=preload("res://town09/gaslight.gdshader")
	town.beacon.set_shader_parameter("beacon",true)
	flare.material_override=town.beacon
	town.add_child(flare)
	g.pole(t,Vector3(0,19.99,0),5.037,2.51,COPPER,7,2)
	for i in 12:
		var a:Transform3D=t.rotated_local(Vector3.UP,i*PI/6.)
		g.pole(a,Vector3(0,17.672,1.72),.146,2.518,TAR)
		g.pole(a,Vector3(0,17.03,2.528),.118,1.22,TAR)
		g.beam(a,Vector3(0,17.599,2.528),Vector3(1.264,17.599,2.19),.086,TAR)

func _crate(t:Transform3D,p:Vector3,size:float):
	var a:=t.translated_local(p).scaled_local(Vector3.ONE*size)
	g.box(a,Vector3(0,.5,0),Vector3.ONE,"82583c",4)
	for s in [-1,1]:
		for h in [.087,.921]:g.box(a,Vector3(0,h,s*.507),Vector3(1.036,.101,.082),OAK)
		g.beam(a,Vector3(-.45,.096,s*.522),Vector3(.45,.931,s*.522),.134,"aa8357")

func _barrel(t:Transform3D,p:Vector3,size:float):
	var a:=t.translated_local(p).scaled_local(Vector3.ONE*size)
	g.pole(a,Vector3(0,.51,0),.76,1.02,OAK,4)
	for y in [.097,.326,.76,.98]:g.pole(a,Vector3(0,y,0),.791,.061,TAR,7)
