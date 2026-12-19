extends Node3D

# All fittings are on the outside of the sealed shaft. North is -Z and
# cabinet right is west. The disconnected work lamp can move, the valve cannot.
const P=preload("res://field09/pit_points.gd")
const Fabric=preload("res://town09/fabric.gd")
const Form=preload("res://study/form.gd")
const FRONT=Basis(Vector3.UP,PI)
const GATE=Transform3D(FRONT,Vector3(56,0,-69))
const IRON="273239"
const INK="19252a"
const OAK="745036"
const WOOD="4c3225"
const BRASS="c28b4b"
const GOLD="f2c47a"
const BONE="ffedc6"
const RUST="984a32"
const RED="ae3828"
const GREEN="174549"
const BLUE="11619b"

var stage:=0
var chart:MeshInstance3D
var lamp:Node3D
var font:=SystemFont.new()

func build(town)->void:
	if lamp:return
	font.font_names=PackedStringArray(["SimSun","Noto Serif CJK SC","Microsoft YaHei"])
	font.font_weight=650
	var g:=Fabric.new(self)
	g.material=town.material
	_headgear(g)
	_gable(g)
	_spur(g)
	_barrier(g)
	g.detailed=true
	_memorial(g,GATE.translated_local(Vector3(-5.35,1.28,.99)))
	_notice(g,Transform3D(FRONT,P.FACE))
	_fittings(g,Transform3D(FRONT,P.WHEEL))
	_lamp(g)
	g.commit()
	# Flush rails cross the lane. The three projecting faces and their
	# wooden supports are solid from the brickwork to the outermost rim.
	town.block(Vector2(56,-69.59),Vector2(6.48,1.18))
	town.block(Vector2(50.85,-69.65),Vector2(3.82,1.3))
	town.block(Vector2(61.36,-69.57),Vector2(3.92,1.14))
	set_stage(stage)

func set_stage(value:int)->void:
	stage=clampi(value,0,4)
	if not lamp:return
	lamp.visible=stage<4
	if stage==0:
		lamp.position=P.FACE+FRONT*Vector3(-1.26,.105,.19)
	else:
		var y:=.29 if stage==1 else -.26
		lamp.position=P.WHEEL+FRONT*Vector3(-.74,y,.045)

func _ink(t:Transform3D,p:Vector3,words:String,h:float,c:String=INK)->void:
	var label:=Label3D.new()
	label.font=font
	label.text=words
	label.font_size=72
	label.pixel_size=h/72.
	label.outline_size=1
	label.outline_modulate=Color(c)
	label.modulate=Color(c)
	label.transform=t.translated_local(p)
	label.visibility_range_end=18.
	label.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(label)

func _disc(g:Fabric,t:Transform3D,p:Vector3,w:float,d:float,c:String)->void:
	g.part(1,t,p,Vector3(w,d,w),c,7,Basis(Vector3.RIGHT,PI*.5))

func _rim(g:Fabric,t:Transform3D,r:float,w:float,c:String,n:=32)->void:
	for i in n:
		var a:=t.rotated_local(Vector3.BACK,TAU*i/n)
		g.box(a,Vector3(r,0,0),Vector3(w,2.*r*tan(PI/n)+.002,w),c,7)

func _headgear(g:Fabric)->void:
	# The original town model supplies the four legs, middle drum and floor.
	# Twin grooved sheaves, bearings and steel stays straddle that same shaft.
	var t:=Transform3D(FRONT,Vector3(56,0,-63))
	_disc(g,t,Vector3(0,21.48,0),.34,5.74,IRON)
	for side in [-1.,1.]:
		var wheel:=t.translated_local(Vector3(0,21.48,side*2.42))
		_disc(g,wheel,Vector3.ZERO,.86,.58,RUST)
		_disc(g,wheel,Vector3(0,0,side*.31),.56,.18,BRASS)
		_rim(g,wheel,2.26,.195,IRON)
		for lip in [-1.,1.]:
			_rim(g,wheel.translated_local(Vector3.BACK*lip*.12),2.29,.118,RUST)
		for j in 10:
			var spoke:=wheel.rotated_local(Vector3.BACK,TAU*j/10.)
			g.box(spoke,Vector3(1.27,0,0),Vector3(1.95,.122,.15),BRASS,7)
		var frame:=t.translated_local(Vector3(0,0,side*1.78))
		g.box(frame,Vector3(0,21.14,0),Vector3(2.57,.42,.36),RUST,7)
		g.box(frame,Vector3(0,21.47,0),Vector3(.87,.66,.47),IRON,7)
		g.box(frame,Vector3(0,19.12,0),Vector3(7.,.39,2.97),WOOD,4)
		g.box(frame,Vector3(0,19.34,0),Vector3(7.12,.095,3.05),BRASS,7)
		g.box(frame,Vector3(0,14.1,side*.42),Vector3(5.84,.31,.33),RUST,7)
		for s in [-1.,1.]:
			g.beam(frame,Vector3(s*3.15,19.,0),Vector3(s*2.26,16.2,side*.26),.25,OAK,4)
			g.beam(frame,Vector3(s*1.54,19.,0),Vector3(s*.48,21.1,0),.24,IRON,7)
			g.beam(frame,Vector3(s*2.26,21.48,side*.64),Vector3(s*2.26,10.8,side*.64),.096,INK,7,0.,true)
			for y in [19.89,20.37]:
				g.box(t,Vector3(side*3.36,y,0),Vector3(.076,.077,6.3),IRON,7)
				g.box(t,Vector3(0,y,side*3.1),Vector3(6.79,.077,.076),IRON,7)
		for i in 5:
			g.pole(t,Vector3((i-2)*1.68,19.88,side*3.1),.091,1.13,IRON,7)
			if i in [0,4]:
				var p:=Vector3((i-2)*1.68,20.63,side*3.1)
				g.pole(t,p,.28,.373,"ed6f34",9)
				g.pole(t,p+Vector3.UP*.24,.5,.15,IRON,7,2)
		for z in [-1.5,0.,1.5]:
			g.pole(t,Vector3(side*3.36,19.88,z),.091,1.13,IRON,7)
		for y in [14.1,18.7]:
			g.box(t,Vector3(side*(2.62 if y<15. else 1.6),y,0),Vector3(.24,.26,4.75),IRON,7)
		g.beam(t,Vector3(side*3.6,9.6,-2.85),Vector3(side*1.46,18.9,1.93),.184,OAK,4)
		g.beam(t,Vector3(side*3.6,9.6,2.85),Vector3(side*1.46,18.9,-1.93),.184,OAK,4)
	# Maintenance ladder fixed between the roof and the eastern catwalk.
	for d in [-1.,1.]:
		g.pole(t,Vector3(-3.46,15.49,d*.41),.09,10.2,IRON,7)
	for i in 24:
		g.box(t,Vector3(-3.46,10.69+i*.366,0),Vector3(.079,.082,.86),BRASS,7)

func _gable(g:Fabric)->void:
	# A C7 blade is visible coming up the slope. Timber trusses frame the
	# original small roof window without closing the sight line to the rig.
	var t:=GATE
	for s in [-1.,1.]:
		g.beam(t,Vector3(0,12.96,.34),Vector3(s*6.92,7.04,.34),.196,OAK,4)
		g.beam(t,Vector3(s*5.87,7.04,.34),Vector3(s*2.26,9.07,.34),.172,WOOD,4)
		g.box(t,Vector3(s*2.26,8.04,.34),Vector3(.188,2.03,.229),OAK,4)
		for y in [7.21,8.85]:
			g.box(t,Vector3(s*2.26,y,.34),Vector3(.212,.264,.251),IRON,7)
			_disc(g,t,Vector3(s*2.26,y,.481),.082,.076,BRASS)
	var vent:=t.translated_local(Vector3(0,10.41,.368))
	_disc(g,vent,Vector3.ZERO,2.25,.143,INK)
	_rim(g,vent,1.138,.147,RUST)
	_rim(g,vent.translated_local(Vector3.BACK*.095),1.107,.038,BRASS)
	for i in 10:
		var h:float=(i-4.5)*.192
		g.box(vent,Vector3(0,h,.13),Vector3(sqrt(1.07*1.07-h*h)*2.,.129,.084),OAK,4,Vector3(.52,0,0))
	for s in [-1.,1.]:
		g.box(vent,Vector3(.336*s,0,.209),Vector3(.062,2.114,.059),IRON,7)
	var blade:=t.translated_local(Vector3(4.87,5.21,1.438)).rotated_local(Vector3.UP,PI*.5)
	g.beam(blade,Vector3(1.419,.707,0),Vector3(-1.204,.707,0),.111,IRON,7)
	g.beam(blade,Vector3(1.42,1.34,0),Vector3(.161,.707,0),.097,IRON,7)
	for s in [-1.,1.]:
		g.pole(blade,Vector3(s*.631,.51,0),.052,.43,BRASS,7)
		var face:=blade.rotated_local(Vector3.UP,0. if s>0. else PI)
		g.signboard(face,Vector3(0,0,.082),1.863,.793,"C 7",GREEN)

func _spur(g:Fabric)->void:
	# The unused tram no longer runs through the wall to the pump station.
	# Short cut rails end in the paving, leaving the public lane walkable.
	for i in 11:
		var t:=GATE.translated_local(Vector3(0,.005,1.15+i*.507))
		g.box(t,Vector3.ZERO,Vector3(1.86,.048,.155),WOOD if i%3 else OAK,4)
		for side in [-1.,1.]:
			g.box(t,Vector3(.61*side,.027,0),Vector3(.19,.027,.106),IRON,7)
	for side in [-1.,1.]:
		var end:float=6.22+side*.13
		g.beam(GATE,Vector3(side*.61,.061,.69),Vector3(side*.61,.061,end),.058,RUST,7)
		g.beam(GATE,Vector3(side*.61,.088,.69),Vector3(side*.61,.088,end),.041,IRON,7,.074)
		g.beam(GATE,Vector3(side*.61,.088,end),Vector3(side*.61,-.047,end+.41),.068,RUST,7)
	# White paint on the sleeper points toward the handover sheet.
	g.box(GATE,Vector3(0,.013,2.4),Vector3(.93,.031,.418),WOOD,4)
	for stop:Vector2 in [P.STOP,P.VALVE]:
		var foot:=Transform3D(FRONT,Vector3(stop.x,.041 if stop==P.STOP else .017,stop.y))
		for s in [-1.,1.]:
			g.beam(foot,Vector3(s*.17,0,.094),Vector3(0,0,-.092),.033,BONE,0,.009)

func _barrier(g:Fabric)->void:
	var t:=GATE.translated_local(Vector3(0,0,.8))
	for s in [-1.,1.]:
		for x in [1.45,3.11]:
			g.box(t,Vector3(s*x,1.26,0),Vector3(.18,2.55,.213),WOOD,4)
			for y in [.22,.76,2.47]:
				g.box(t,Vector3(s*x,y,0),Vector3(.208,.113,.23),IRON,7)
		for y in [.47,2.49]:
			g.box(t,Vector3(s*1.54,y,-.057),Vector3(3.05,.184,.14),OAK,4)
		for i in 12:
			var point:=Vector3(s*(1.43+(i+.5)*.115),.92-.27*sin(PI*(i+.5)/12.),.087)
			_disc(g,t,point,.066,.058,BRASS)
			if i<11:
				var next:=Vector3(s*(1.43+(i+1.5)*.115),.92-.27*sin(PI*(i+1.5)/12.),.087)
				g.beam(t,point,next,.044,IRON,7,0.,true)
	g.box(t,Vector3(0,.615,.161),Vector3(2.58,.238,.205),WOOD,4)
	g.box(t,Vector3(0,.615,.277),Vector3(2.38,.181,.063),IRON,7)
	for i in 16:
		g.box(t,Vector3((i-7.5)*.146,.615,.32),Vector3(.056,.166,.018),BRASS,7,Vector3(0,0,-.42))
	# Braced wood canopy over the drawing and its two side hooks.
	g.box(t,Vector3(0,2.68,-.069),Vector3(3.74,.098,1.12),WOOD,10,Vector3(.21,0,0))
	g.box(t,Vector3(0,2.563,.465),Vector3(3.82,.147,.112),GREEN,7)
	for s in [-1.,1.]:
		g.beam(t,Vector3(s*1.73,2.06,-.514),Vector3(s*1.73,2.55,.459),.097,OAK,4)

func _memorial(g:Fabric,t:Transform3D)->void:
	# Twelve small plates on one continuous rail. Only the last two
	# rivets are bare. No undocumented names are supplied.
	for s in [-1.,1.]:
		g.box(t,Vector3(s*1.814,-.47,-.116),Vector3(.14,1.64,.19),WOOD,4)
		g.pole(t,Vector3(s*1.814,.428,-.116),.207,.249,RUST,7,2)
	for y in [-.943,-.281,.204]:
		g.box(t,Vector3(0,y,-.103),Vector3(3.79,.083,.098),RUST,7)
	for i in 15:
		g.pole(t,Vector3((i-7)*.23,-.454,-.124),.058,1.64,IRON,7)
		g.pole(t,Vector3((i-7)*.23,.432,-.124),.097,.161,RUST,7,2)
	g.box(t,Vector3(0,0,-.066),Vector3(3.56,.338,.12),OAK,4)
	for i in 13:
		var x:float=(i-6)*.267
		if i<12:
			g.box(t,Vector3(x,0,.014),Vector3(.212,.275,.026),BRASS if i%3 else "ae7946",7)
			for j in 3:g.box(t,Vector3(x,-.039*j,.03),Vector3(.129-.016*((j+i)%3),.009,.007),WOOD)
			g.box(t,Vector3(x,.066,.032),Vector3(.068,.032,.007),GOLD,7)
		for s in [-1.,1.]:
			g.ball(t,Vector3(x+s*.077,.092,.028 if i<12 else 0.),Vector3.ONE*.031,IRON,7)
	# A few stubs of wax sit on the ledge under the nearest plates.
	var glow:=OmniLight3D.new()
	glow.position=t*Vector3(.924,-.044,.266)
	glow.light_color=Color("ffad55")
	glow.light_energy=.313
	glow.omni_range=1.52
	glow.distance_fade_enabled=true
	glow.distance_fade_begin=14.
	add_child(glow)
	g.box(t,Vector3(.926,-.303,.015),Vector3(1.24,.062,.264),WOOD,4)
	for j in 5:
		var h:=.076+.082*absf(sin(j*7.94))
		var x:=.565+.154*j
		g.pole(t,Vector3(x,-.273+h*.5,.081),.084,h,BONE,11)
		g.ball(t,Vector3(x,h-.246,.081),Vector3(.028,.064,.029),"ff9524",9)

func _notice(g:Fabric,t:Transform3D)->void:
	g.box(t,Vector3(0,0,-.104),Vector3(2.17,1.412,.179),OAK,4)
	g.box(t,Vector3(0,0,-.02),Vector3(2.091,1.357,.03),GREEN)
	for side in [-1.,1.]:
		for x in [.962,1.02]:
			g.box(t,Vector3(side*x,0,0),Vector3(.017,1.31,.026),BRASS,7)
		g.box(t,Vector3(0,side*.64,0),Vector3(2.053,.025,.027),BRASS,7)
		for y in [-.576,-.21,.21,.58]:
			_disc(g,t,Vector3(side*.992,y,.006),.044,.041,GOLD)
		g.box(t,Vector3(0,side*.41,-.046),Vector3(1.88,.021,.123),BRASS,7)
		g.box(t,Vector3(side*.725,.522,0),Vector3(.369,.011,.03),GOLD,7)
	_ink(t,Vector3(0,.521,.009),"鸦嘴井　排水交接图",.114,BONE)
	_ink(t,Vector3(-.423,-.517,.009),"蓝线　旧排水管",.078,BONE)
	_ink(t,Vector3(.437,-.517,.009),"查阀往西",.078,BONE)
	g.box(t,Vector3(.74,-.519,.014),Vector3(.195,.016,.019),GOLD)
	for s in [-1.,1.]:
		g.beam(t,Vector3(.77,-.519+s*.048,.014),Vector3(.845,-.519,.014),.02,GOLD)

	var page:=Image.new()
	if page.load_svg_from_string(PLATE)!=OK:
		push_error("Cannot load C7 drawing")
		return
	page.generate_mipmaps()
	var paper:=Form.mat("d3d0c5",.96)
	paper.albedo_texture=ImageTexture.create_from_image(page)
	paper.emission_enabled=true
	paper.emission_texture=paper.albedo_texture
	paper.emission=Color.WHITE
	paper.emission_energy_multiplier=.15
	var quad:=QuadMesh.new()
	quad.size=Vector2(1.86,.8)
	chart=Form.place(self,paper,quad)
	chart.transform=t
	chart.visibility_range_end=28.
	_ink(t,Vector3(-.759,.23,.004),"C7",.103,"923827")
	_ink(t,Vector3(-.101,.267,.004),"井、泵合账　分门交接",.052,"77432b")
	_ink(t,Vector3(-.538,-.278,.004),"旧井 · 停采",.07)
	_ink(t,Vector3(.479,.078,.004),"北堤六号泵站",.065)
	_ink(t,Vector3(.48,.297,.004),"北口",.056,"8e311d")
	_ink(t,Vector3(.345,-.13,.004),"围　墙",.056)
	_ink(t,Vector3(.779,.268,.004),"北",.059)
	# A separate slip tucked under one nail on the gate.
	var slip:=t.translated_local(Vector3(1.272,-.083,-.075)).rotated_local(Vector3.BACK,-.076)
	g.box(slip,Vector3(0,0,-.054),Vector3(.365,.557,.094),WOOD,4)
	g.box(slip,Vector3.ZERO,Vector3(.343,.493,.016),"ecd6a6",11)
	_ink(slip,Vector3(0,.131,.01),"救生所 · 借绳",.043)
	for j in 5:
		g.box(slip,Vector3(-.017,.049-j*.033,.014),Vector3(.236-.04*(j%2),.007,.008),OAK)
	_disc(g,slip,Vector3(.075,-.134,.019),.134,.017,RED)
	_rim(g,slip.translated_local(Vector3(.075,-.134,.03)),.046,.007,BRASS,16)
	_disc(g,slip,Vector3(0,.214,0),.049,.054,BRASS)

func _lamp(g:Fabric)->void:
	lamp=Node3D.new()
	lamp.name="InspectionLamp"
	add_child(lamp)
	var kit:=Fabric.new(lamp)
	kit.material=g.material
	var t:=Transform3D(FRONT,Vector3.ZERO)
	kit.pole(t,Vector3.ZERO,.164,.232,"ffbc5f",9)
	for y in [-.134,.134]:
		kit.pole(t,Vector3(0,y,0),.228,.049,IRON,7)
		kit.pole(t,Vector3(0,y*1.31,0),.196,.058,BRASS,7)
	for i in 6:
		kit.pole(t,Vector3(.092*cos(TAU*i/6.),0,.092*sin(TAU*i/6.)),.014,.266,IRON,7)
	kit.pole(t,Vector3(0,.219,0),.115,.041,IRON,7)
	kit.arch(t,Vector3(0,.212,0),.081,.017,BRASS,.017)
	kit.beam(t,Vector3(0,.298,-.655),Vector3(0,.298,.04),.027,IRON,7)
	kit.commit()
	var light:=OmniLight3D.new()
	light.position=FRONT*Vector3(0,0,.28)
	light.light_color=Color("ffcf8e")
	light.light_energy=.89
	light.omni_range=2.62
	light.distance_fade_enabled=true
	light.distance_fade_begin=15.
	lamp.add_child(light)

func _fittings(g:Fabric,t:Transform3D)->void:
	# The cast valve controls a branch of the old drain. Two cut flanges
	# and a blind plate remain in place irrespective of the evidence stage.
	g.box(t,Vector3(.834,.081,-.772),Vector3(3.41,2.38,.216),WOOD,10)
	for x in [-.736,.823,2.407]:
		g.box(t,Vector3(x,-.071,-.617),Vector3(.131,2.6,.207),IRON,7)
	for y in [-.966,1.185]:
		g.box(t,Vector3(.838,y,-.582),Vector3(3.44,.112,.16),OAK,4)
	g.pole(t,Vector3(0,-.18,-.457),.328,2.435,GREEN,7)
	g.pole(t,Vector3(0,-1.302,-.457),.54,.19,IRON,7)
	g.pole(t,Vector3(0,-1.183,-.457),.372,.119,RUST,7)
	for h in [-.631,-.819]:
		g.pole(t,Vector3(0,h,-.457),.344,.046,BRASS,7)
	g.pole(t,Vector3(0,-.725,-.457),.34,.157,BLUE)
	# Polished relief under the wheel can still be read when the upper
	# direction board is outside the player's field of view.
	var band:=t.translated_local(Vector3(0,-.725,-.275))
	g.box(band,Vector3(0,0,-.026),Vector3(.329,.188,.089),BRASS,7)
	g.box(band,Vector3(0,0,.024),Vector3(.304,.154,.024),BLUE)
	for side in [-1.,1.]:
		_disc(g,band,Vector3(side*.123,0,.047),.025,.035,GOLD)
		g.beam(band,Vector3(-.031+side*.045,.056,.049),Vector3(-.031,-.056,.049),.015,GOLD)
		g.box(band,Vector3(.057,side*.056,.049),Vector3(.056,.013,.014),GOLD)
	g.box(band,Vector3(.057,0,.049),Vector3(.015,.112,.014),GOLD)
	g.ball(t,Vector3(0,0,-.423),Vector3(.596,.571,.51),GREEN,7)
	for y in [-.983,-.465,.461,.957]:
		g.pole(t,Vector3(0,y,-.457),.453,.087,BRASS,7)
		for i in 8:g.pole(t,Vector3(.19*cos(i*PI*.25),y,-.457+.19*sin(i*PI*.25)),.037,.124,IRON,7)
	_disc(g,t,Vector3(0,0,-.248),.429,.16,IRON)
	_disc(g,t,Vector3(0,0,-.134),.34,.073,BRASS)
	_disc(g,t,Vector3(0,0,-.067),.123,.18,IRON)
	_rim(g,t,.356,.062,RED,40)
	for i in 6:
		var spoke:=t.rotated_local(Vector3.BACK,TAU*i/6.)
		g.box(spoke,Vector3(0,.189,0),Vector3(.037,.336,.038),RED,7)
		g.ball(spoke,Vector3(0,.356,0),Vector3.ONE*.081,RUST,7)
	_disc(g,t,Vector3.ZERO,.172,.078,RUST)
	_disc(g,t,Vector3(0,0,.053),.119,.043,GOLD)
	g.box(t,Vector3(0,0,.078),Vector3(.084,.018,.01),IRON)
	# Stencil and arrow belong to the old pipe. Reading does not open it.
	var mark:=t.translated_local(Vector3(0,.553,-.203))
	g.box(mark,Vector3(0,0,-.043),Vector3(.994,.258,.088),BRASS,7)
	g.box(mark,Vector3(0,0,.007),Vector3(.958,.226,.016),BLUE)
	_ink(mark,Vector3(.088,0,.021),"北堤 · VI",.117,BONE)
	g.box(mark,Vector3(-.297,-.002,.03),Vector3(.024,.15,.012),BONE)
	for s in [-1.,1.]:
		g.beam(mark,Vector3(-.297+s*.067,.005,.03),Vector3(-.297,.072,.03),.023,BONE)
		_disc(g,mark,Vector3(s*.428,0,.026),.029,.026,BRASS)
	# The parallel copper speaking tube has its own bell mouth, away from
	# the closed drain. It carries no water indicator.
	var mouth:=t.translated_local(Vector3(.855,.264,-.144))
	g.pole(mouth,Vector3(0,-.82,-.284),.094,1.659,BRASS,7)
	g.pole(mouth,Vector3(0,-1.588,-.284),.211,.125,IRON,7)
	for h in [-1.392,-.648,-.226]:
		g.pole(mouth,Vector3(0,h,-.284),.144,.073,BRASS,7)
	g.ball(mouth,Vector3(0,0,-.284),Vector3.ONE*.136,BRASS,7)
	var horn:=Form.loft(self,Form.mat("ba713e",.52,.47),[
		[-.282,.054,.054],[-.117,.071,.071],[-.045,.113,.113],[0.,.167,.167],
		[.011,.161,.161],[-.035,.101,.101],[-.119,.058,.058],[-.196,.045,.045]],32)
	horn.transform=mouth.rotated_local(Vector3.RIGHT,PI*.5)
	_rim(g,mouth,.167,.016,GOLD)
	_disc(g,mouth,Vector3(0,0,-.144),.099,.021,INK)
	g.box(mouth,Vector3(0,-.299,-.179),Vector3(.442,.147,.047),GREEN)
	_ink(mouth,Vector3(0,-.299,-.151),"传声管",.087,BONE)
	_drum(g,t.translated_local(Vector3(1.705,-.512,-.328)))

func _drum(g:Fabric,t:Transform3D)->void:
	for s in [-1.,1.]:
		var a:=t.translated_local(Vector3(s*.48,0,0)).rotated_local(Vector3.UP,PI*.5)
		g.box(t,Vector3(s*.48,-.404,0),Vector3(.123,.89,.47),IRON,7)
		_disc(g,a,Vector3.ZERO,.734,.096,RUST)
		_disc(g,a,Vector3(0,0,s*.056),.451,.055,IRON)
		_disc(g,a,Vector3(0,0,s*.121),.196,.159,BRASS)
	for i in 20:
		var x:float=(i-9.5)*.043
		g.beam(t,Vector3(x-.021,0,0),Vector3(x+.021,0,0),.511-.021*(i%2),OAK,7,0.,true)
	g.box(t,Vector3(0,-.75,0),Vector3(1.312,.203,.702),WOOD,4)
	g.beam(t,Vector3(0,0,.256),Vector3(.055,-.588,.259),.048,OAK,4,0.,true)

# Survey drawing viewed north-up. The blue line is a historical connection,
# not a pedestrian route. The wall between the two gates is unbroken.
const PLATE="""<svg xmlns="http://www.w3.org/2000/svg" width="1302" height="560" viewBox="0 0 1302 560">
<rect width="1302" height="560" fill="#ebd9af"/>
<g fill="none" stroke="#856847" stroke-width="3">
<rect x="11" y="11" width="1280" height="538"/>
<path d="M61 25H1241Q1241 61 1277 61V499Q1241 499 1241 535H61Q61 499 25 499V61Q61 61 61 25Z"/>
<path d="M417 138H1107 M417 204H849 M224 315H425 M375 419H847 M730 481H1223 M472 47V496 M1071 47V511 M778 46V503 M56 225H407V499 M570 55V471" opacity=".32"/>
<circle cx="120" cy="119" r="67"/><circle cx="120" cy="119" r="58"/>
<path d="M120 35V52M120 186V206M34 119H53M186 119H208" stroke-width="7"/>
</g>
<g stroke="#633b29" stroke-width="6" fill="none">
<path d="M396 272H1152M396 303H1152 M396 287H1152" stroke-width="4"/>
<path d="M425 272V287M475 272V287M525 272V287M575 272V287M625 272V287M675 272V287M725 272V287M775 272V287M825 272V287M875 272V287M925 272V287M975 272V287M1025 272V287M1075 272V287M1125 272V287 M450 287V303M500 287V303M550 287V303M600 287V303M650 287V303M700 287V303M750 287V303M800 287V303M850 287V303M900 287V303M950 287V303M1000 287V303M1050 287V303M1100 287V303" stroke-width="3"/>
</g>
<path d="M349 387H549L771 165H906" fill="none" stroke="#ebd9af" stroke-width="33"/>
<path d="M349 387H549L771 165H906" fill="none" stroke="#155e85" stroke-width="18"/>
<path d="M419 356L477 387L419 418Z M797 132L859 165L797 198Z" fill="#155e85"/>
<circle cx="659" cy="277" r="36" fill="#ebd9af" stroke="#155e85" stroke-width="10"/>
<path d="M643 261L675 293M643 293L675 261" stroke="#155e85" stroke-width="8"/>
<g fill="none" stroke="#253839" stroke-width="8">
<path d="M158 412H388M193 410V346L273 295L353 346V410 M179 344L273 283L367 344 M217 319L262 145H287L328 319 M238 228H306 M247 187H299 M239 231L314 302 M306 231L235 302 M272 159V280 M222 352H321V408 M231 364L312 403 M312 364L231 403"/>
<circle cx="274" cy="118" r="39"/>
<path d="M247 91L301 145 M247 145L301 91M235 118H313M274 78V157" stroke-width="4"/>
<path d="M865 183H1099M909 182V126L984 100L1060 126V182M893 131L984 93L1075 131 M937 185V145H960V185M991 185V145H1033V185 M1060 125V74H1081V182M1053 73H1088"/>
<circle cx="1196" cy="186" r="51" stroke-width="3"/>
<path d="M1132 186H1260M1196 111V245" stroke-width="3"/>
</g>
<path d="M1196 115L1225 219L1196 195L1167 219Z" fill="#253839"/>
<path d="M1196 115L1196 195L1167 219Z" fill="#a43523"/>
<g transform="translate(1142 422) rotate(-17)" fill="none" stroke="#a23a25" stroke-width="5">
<circle r="75"/><circle r="65"/><circle r="49" stroke-width="2"/>
<path d="M-35 -27L-13 30L9 -27M18 -27H35M26 -27V30M18 30H35"/>
</g></svg>"""
