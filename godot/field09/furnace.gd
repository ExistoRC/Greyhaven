extends Node3D

# Gas-lit steam fittings fixed to the existing gate of Greyhaven Cannery.
# At this east-facing gate local X points north and local Z points outside.
const P=preload("res://field09/furnace_points.gd")
const Fabric=preload("res://town09/fabric.gd")
const Form=preload("res://study/form.gd")
const BASES=[Rect2(75.2,-41.93,.73,1.36),Rect2(75.2,-45.43,.94,1.36)]
const IRON:="292c30"
const ENAMEL:="153a3e"
const BLACK:="171c20"
const COPPER:="ae5a35"
const BRASS:="e4ac58"
const BONE:="f4e3b7"
const RED:="ae3026"
const ZERO:=2.28
const RUNNING:=-.82
const FRONT:=Basis(Vector3.UP,PI*.5)

var stage:=0
var indicators:Array[Node3D]=[]
var hammer:Node3D
var latch:Node3D
var fire:Node3D
var tag:Node3D
var light:OmniLight3D

func build(town)->void:
	if hammer:return
	var g:=Fabric.new(self)
	g.material=town.material
	for bounds:Rect2 in BASES:town.block(bounds.get_center(),bounds.size)
	var face:=Transform3D(FRONT,P.FACE)
	var ear:=Transform3D(FRONT,P.PIPE)
	_feed(g)
	_panel(g,face)
	_receiver(g,ear)
	g.commit()
	set_stage(stage)

func set_stage(value:int)->void:
	stage=clampi(value,0,4)
	if not hammer:return
	# Only the second fire is withdrawn. The other gauge is a control.
	indicators[1].rotation.z=ZERO if stage>=1 else RUNNING
	latch.rotation.z=PI*.5 if stage>=1 else 0.
	fire.visible=stage==0
	# A closed shift does not tell us whether anyone heard or witnessed it.
	hammer.rotation.z=-.29 if stage in [2,3] else .27
	tag.visible=stage==3
	light.visible=stage<4

func _mount(t:Transform3D,label:String)->Node3D:
	var part:=Node3D.new()
	part.name=label
	part.transform=t
	add_child(part)
	return part

func _disc(g:Fabric,t:Transform3D,p:Vector3,d:float,th:float,ink:String,kind:=7)->void:
	g.beam(t,p-Vector3.BACK*th*.5,p+Vector3.BACK*th*.5,d,ink,kind,0.,true)

func _rim(g:Fabric,t:Transform3D,r:float,w:float,ink:String)->void:
	for i in 32:
		var a:=TAU*i/32.
		var b:=TAU*(i+1)/32.
		g.beam(t,Vector3(cos(a),sin(a),0)*r,Vector3(cos(b),sin(b),0)*r,w,ink,7,0.,true)

func _feed(g:Fabric)->void:
	var t:=Transform3D(FRONT,Vector3(75.78,0,-43.))
	# This is a pilot line, clear of the latch, beams and old gas lanterns.
	for h in [2.99,3.19]:
		g.beam(t,Vector3(-2.15,h,0),Vector3(2.15,h,0),.091,COPPER,7,0.,true)
		for s in [-1.,1.]:
			var x:float=s*(2.15 if h>3. else 1.36)
			g.ball(t,Vector3(x,h,0),Vector3.ONE*.144,BRASS,7)
			g.pole(t,Vector3(x,(h+2.24)*.5,0),.09,h-2.24,COPPER,7)
			for y in [2.51,2.73]:g.pole(t,Vector3(x,y,0),.126,.045,BRASS,7)
			if s>0.:
				g.ball(t,Vector3(x,2.24,0),Vector3.ONE*.111,COPPER,7)
				g.beam(t,Vector3(x,2.24,0),Vector3(x,2.24,-.14),.089,COPPER,7,0.,true)
				_disc(g,t,Vector3(x,2.24,-.03),.149,.029,BRASS)
	for j in 5:
		var x:float=(j-2)*.826
		g.box(t,Vector3(x,3.09,-.181),Vector3(.095,.42,.33),IRON,7)
		g.box(t,Vector3(x,3.09,.064),Vector3(.065,.373,.071),IRON,7)
		for y in [2.952,3.228]:g.ball(t,Vector3(x,y,.105),Vector3.ONE*.041,BRASS,7)

func _panel(g:Fabric,t:Transform3D)->void:
	g.box(t,Vector3(0,-.069,-.216),Vector3(1.312,1.653,.354),IRON,7)
	g.box(t,Vector3(0,-.063,-.036),Vector3(1.249,1.588,.026),ENAMEL,4)
	for s in [-1.,1.]:
		g.box(t,Vector3(s*.599,-.064,-.011),Vector3(.024,1.52,.023),BRASS,7)
		g.box(t,Vector3(0,-.064+s*.756,-.011),Vector3(1.22,.024,.023),BRASS,7)
		for h in [-.775,-.308,.119,.657]:
			_disc(g,t,Vector3(s*.559,h,.003),.037,.047,BRASS)
		var leg:float=s*.452
		g.pole(t,Vector3(leg,-1.248,-.206),.143,.796,COPPER,7)
		for y in [-1.514,-1.057]:g.pole(t,Vector3(leg,y,-.206),.21,.079,BRASS,7)
		g.pole(t,Vector3(leg,-1.598,-.206),.332,.134,IRON,7)
	# The inventory medallion is the crosshair target.
	g.box(t,Vector3(0,0,-.004),Vector3(.934,.341,.039),BRASS,7)
	g.box(t,Vector3(0,0,.021),Vector3(.905,.312,.018),"45201d")
	for s in [-1.,1.]:
		var x:float=s*.076
		g.box(t,Vector3(x,0,.048),Vector3(.046,.224,.041),BONE)
		for y in [-.106,.106]:
			g.box(t,Vector3(x,y,.048),Vector3(.122,.022,.041),BONE)
		for i in 3:
			g.box(t,Vector3(.301*s,.039*(i-1),.043),Vector3(.198-.053*absf(i-1),.011,.014),BRASS,7)
		_dial(g,t.translated_local(Vector3(s*.285,.421,-.008)),s>0)
	_firebox(g,t.translated_local(Vector3(-.201,-.491,.012)))
	var v:=t.translated_local(Vector3(.293,-.491,.048))
	_disc(g,v,Vector3.ZERO,.259,.126,IRON)
	_disc(g,v,Vector3(0,0,.069),.154,.114,BRASS)
	latch=_mount(v.translated_local(Vector3.BACK*.122),"Shutoff")
	var lever:=Fabric.new(latch)
	_rim(lever,Transform3D.IDENTITY,.172,.038,RED)
	for j in 5:
		var a:=Transform3D.IDENTITY.rotated_local(Vector3.BACK,TAU*j/5.)
		lever.box(a,Vector3(0,.084,0),Vector3(.028,.164,.026),RED)
	_disc(lever,Transform3D.IDENTITY,Vector3.ZERO,.101,.059,BRASS)
	lever.box(Transform3D.IDENTITY,Vector3(0,.147,.027),Vector3(.032,.084,.021),BONE)
	lever.commit()
	light=OmniLight3D.new()
	light.position=t*Vector3(.164,.464,.765)
	light.light_color=Color("ffd498")
	light.light_energy=.86
	light.omni_range=2.21
	add_child(light)

func _dial(g:Fabric,t:Transform3D,second:bool)->void:
	_disc(g,t,Vector3.ZERO,.481,.112,IRON)
	_disc(g,t,Vector3.BACK*.059,.425,.026,BONE,0)
	_rim(g,t.translated_local(Vector3.BACK*.067),.208,.038,BRASS)
	for i in 25:
		var a:=t.rotated_local(Vector3.BACK,ZERO-i*ZERO/12.)
		var bold:=i%4==0
		g.box(a,Vector3(0,.153,.083),Vector3(.013 if bold else .007,.047 if bold else .024,.011),RED if i>=20 else BLACK)
	for i in (2 if second else 1):
		var x:float=(i-.5)*.038 if second else 0.
		g.box(t,Vector3(x,-.101,.082),Vector3(.014,.066,.014),IRON)
		for y in [-.129,-.073]:g.box(t,Vector3(x,y,.082),Vector3(.031,.009,.012),IRON)
	var arm:=t.translated_local(Vector3.BACK*.101)
	var pivot:=_mount(arm,"GaugeII" if second else "GaugeI")
	var needle:=Fabric.new(pivot)
	needle.box(Transform3D.IDENTITY,Vector3(0,.055,0),Vector3(.014,.197,.017),RED)
	_disc(needle,Transform3D.IDENTITY,Vector3.ZERO,.053,.048,BLACK)
	_disc(needle,Transform3D.IDENTITY,Vector3.BACK*.028,.028,.018,BRASS)
	needle.commit()
	pivot.rotation.z=RUNNING if second else .49
	indicators.append(pivot)

func _firebox(g:Fabric,t:Transform3D)->void:
	g.box(t,Vector3.ZERO,Vector3(.567,.387,.081),BRASS,7)
	g.box(t,Vector3.BACK*.044,Vector3(.525,.335,.043),IRON,7)
	g.box(t,Vector3.BACK*.072,Vector3(.428,.224,.021),BLACK)
	for i in 5:
		g.box(t,Vector3((i-2)*.081,0,.126),Vector3(.026,.288,.026),IRON,7)
	fire=_mount(t,"PilotFlame")
	# A flickering bed of coals behind the bars. TIME is visual only.
	var flame:=ShaderMaterial.new()
	flame.shader=Shader.new()
	flame.shader.code="""
shader_type spatial;
render_mode unshaded;
void fragment() {
	float x=UV.x*28.;
	float y=UV.y;
	float h=y-.4+.095*sin(x+3.*TIME)+.099*sin(1.7*x-4.7*TIME)+.055*sin(2.6*x+7.*TIME);
	float coal=smoothstep(.07,.3,y)*(.85+.15*sin(x*2.0+y*4.-TIME));
	ALBEDO=vec3(.08,.017,.005)+vec3(.84,.09,.012)*coal;
	ALBEDO+=smoothstep(.04,.46,h)*vec3(.76,.65,.05)*coal;
}
"""
	var slit:=QuadMesh.new()
	slit.size=Vector2(.415,.216)
	var embers:=Form.place(fire,flame,slit)
	embers.position=Vector3.BACK*.092

func _receiver(g:Fabric,t:Transform3D)->void:
	# A hollow flared listening tube: the perforated throat sits behind
	# the rolled lip, while the test bell hangs independently above it.
	var back:=t.translated_local(Vector3(0,0,-.41))
	g.box(back,Vector3(0,.007,-.069),Vector3(1.24,1.69,.137),IRON,7)
	g.box(back,Vector3(0,.007,.012),Vector3(1.182,1.638,.021),ENAMEL,4)
	for s in [-1.,1.]:
		var x:float=s*.535
		g.pole(back,Vector3(x,-.372,.048),.084,2.436,COPPER,7)
		for h in [-1.45,-.732,-.326,0.,.328,.795]:
			g.pole(back,Vector3(x,h,.048),.127,.061,BRASS,7)
		for i in 6:
			g.box(back,Vector3(.362*s,.062*i-.165,.064),Vector3(.183,.03,.047),IRON,7)
		g.pole(back,Vector3(x,-1.552,.048),.261,.089,BLACK,7)
	g.signboard(back,Vector3(0,-.603,.056),.917,.27,"TEST   •   II",BLACK)
	_disc(g,back,Vector3(0,0,.04),.488,.066,BRASS)
	_disc(g,back,Vector3(0,0,.093),.411,.049,BLACK)
	_disc(g,back,Vector3(0,0,.136),.238,.054,BRASS)
	_disc(g,back,Vector3(0,0,.172),.174,.021,IRON)
	for i in 3:
		g.box(back,Vector3((i-1)*.04,0,.194),Vector3(.017,.126,.014),BRASS,7)
	var wall:=[]
	for section in [
		[-.254,.089,.089],[-.164,.119,.119],[-.064,.202,.202],
		[-.023,.281,.281],[-.006,.292,.292],[0.,.278,.278],
		[-.042,.195,.195],[-.141,.105,.105],[-.216,.077,.077]]:
		var ring:=[]
		for i in 40:
			var a:=TAU*i/40.
			ring.append(Vector3(cos(a)*section[1],sin(a)*section[2],section[0]))
		wall.append(ring)
	var shell:=Form.patch(self,Form.mat("c17a41",.43,.5),wall,true,false)
	shell.transform=t
	_rim(g,t,.282,.036,BRASS)
	_test_bell(g,back.translated_local(Vector3(0,.557,.172)))
	_receipt(back.translated_local(Vector3(.34,-.6,.206)))

func _test_bell(g:Fabric,t:Transform3D)->void:
	g.box(t,Vector3(0,.224,-.067),Vector3(.42,.051,.321),IRON,7)
	var bell:=Form.loft(self,Form.mat("ecb368",.37,.61),[
		[-.149,.206,.206],[-.13,.212,.212],[-.103,.19,.19],
		[-.084,.163,.163],[.078,.127,.127],[.122,.097,.097],
		[.135,.044,.044],[.211,.044,.044]],32)
	bell.transform=t
	g.pole(t,Vector3(0,-.117,0),.419,.009,COPPER,7)
	g.pole(t,Vector3(0,-.151,0),.38,.009,BLACK,7)
	g.pole(t,Vector3(0,-.156,0),.039,.119,BLACK,7)
	g.ball(t,Vector3(0,-.209,0),Vector3(.072,.067,.072),BRASS,7)
	var mount:=t.translated_local(Vector3(.33,.174,.016))
	hammer=_mount(mount,"TestStriker")
	var movable:=Fabric.new(hammer)
	movable.pole(Transform3D.IDENTITY,Vector3(0,-.153,0),.036,.306,IRON,7)
	movable.ball(Transform3D.IDENTITY,Vector3(0,-.302,0),Vector3.ONE*.103,BRASS,7)
	movable.commit()
	_disc(g,mount,Vector3.ZERO,.126,.28,BRASS)
	_disc(g,mount,Vector3.BACK*.145,.084,.03,IRON)

func _receipt(t:Transform3D)->void:
	tag=_mount(t.rotated_local(Vector3.BACK,-.119),"WitnessSeal")
	var g:=Fabric.new(tag)
	g.beam(Transform3D.IDENTITY,Vector3(0,.167,-.046),Vector3.ZERO,.008,COPPER)
	g.box(Transform3D.IDENTITY,Vector3(0,-.123,0),Vector3(.21,.307,.021),BONE)
	for i in 4:
		g.box(Transform3D.IDENTITY,Vector3(-.011,-.03-.021*i,.014),Vector3(.12-i*.013,.007,.004),IRON)
	_disc(g,Transform3D.IDENTITY,Vector3(0,-.193,.029),.102,.04,RED,0)
	for s in [-1.,1.]:g.box(Transform3D.IDENTITY,Vector3(s*.013,-.193,.052),Vector3(.009,.046,.009),BONE)
	g.commit()

