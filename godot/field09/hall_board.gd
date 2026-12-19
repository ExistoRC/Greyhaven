extends Node3D

# The chamber, blue runner, Council sign and two clerks' desks are already
# part of town09/rooms.gd. All coordinates on the board refer to its paper.
const P = preload("res://field09/hall_points.gd")
const Fabric = preload("res://town09/fabric.gd")
const OAK := "72432d"
const WALNUT := "3e241d"
const NAVY := "172f45"
const BAIZE := "204e47"
const INK := "182c34"
const WAX := "9a2b20"
const BRASS := "c28b47"
const GOLD := "efc079"
const PAPER := "ebd5aa"
const HEADLINE := "雾航换标告示"
const REMARK := "盖印时，救生艇已出航。"

var stage := 0
var notice:MeshInstance3D
var card:Label3D
var receipt:Node3D
var closed:Node3D
var font := SystemFont.new()
var lamps:Array[OmniLight3D] = []

func build(town)->void:
	if notice:return
	font.font_names=PackedStringArray(["SimSun","Noto Serif CJK SC","Microsoft YaHei","Source Han Serif SC"])
	font.font_weight=650
	var g:=Fabric.new(self)
	g.material=town.material
	var t:=Transform3D(Basis.IDENTITY,P.FACE)
	_cabinet(g,t)
	_posting(g,t)
	_register(g,t)
	# Standing against the projecting writing shelf still leaves enough
	# room to read the whole sheet without backing away from the case.
	_writing_shelf(g,t)
	town.block(Vector2(P.FACE.x,P.FACE.z-.045),Vector2(5.88,.69))
	town.block(Vector2(P.FACE.x,P.FACE.z+.56),Vector2(2.96,.62))
	for side in [-1.,1.]:
		_banner(g,t.translated_local(Vector3(side*4.126,.485,-.186)))
		_lamp(g,t.translated_local(Vector3(side*1.46,.6,0)))
		_counter(g,t.translated_local(Vector3(side*3.921,-.69,2.98)),side)
	var foot:=Transform3D(Basis.IDENTITY,Vector3(P.STOP.x,town.ground(P.STOP.x,P.STOP.y)+.066,P.STOP.y))
	for side in [-1.,1.]:
		g.beam(foot,Vector3(side*.2,0,.082),Vector3(0,0,-.13),.041,PAPER,0,.007)
	g.commit()
	set_stage(stage)

func set_stage(value:int)->void:
	stage=clampi(value,0,4)
	if not card:return
	card.text=["待查阅","已查阅","抄件已办","抄件已办","本班已结"][stage]
	receipt.visible=stage in [2,3]
	closed.visible=stage==4
	for light in lamps:light.light_energy=.18 if stage==4 else .68

func _ink(t:Transform3D,p:Vector3,text:String,height:float,colour:String=INK)->Label3D:
	# Real ink in world space. The print stays on the sheet even obliquely.
	var label:=Label3D.new()
	label.font=font
	label.text=text
	label.font_size=64
	label.pixel_size=height/64.
	label.outline_size=2
	label.outline_modulate=Color(colour)
	label.modulate=Color(colour)
	label.transform=t.translated_local(p)
	label.visibility_range_end=16.
	label.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(label)
	return label

func _cabinet(g:Fabric,t:Transform3D)->void:
	# The seven older loose pages and wall panelling sit behind this case.
	g.box(t,Vector3(0,0,-.159),Vector3(5.78,1.374,.235),WALNUT,4)
	g.box(t,Vector3(0,0,-.036),Vector3(5.63,1.23,.022),NAVY,11)
	g.box(t,Vector3(0,-1.11,-.055),Vector3(5.73,.96,.61),WALNUT,4)
	g.box(t,Vector3(0,-.678,-.03),Vector3(5.88,.077,.657),OAK,10)
	g.box(t,Vector3(0,-.661,.3),Vector3(5.87,.013,.014),BRASS,7)
	for side in [-1.,1.]:
		g.box(t,Vector3(0,side*.63,-.032),Vector3(5.82,.061,.155),OAK,4)
		g.box(t,Vector3(0,side*.61,.049),Vector3(5.8,.016,.011),GOLD,7)
		for d in [.735,1.84,2.85]:
			var x:float=side*d
			g.box(t,Vector3(x,0,.002),Vector3(.089,1.27,.106),OAK,4)
			g.box(t,Vector3(x,0,.059),Vector3(.017,1.196,.015),BRASS,7)
			for h in [-.56,.56]:
				g.box(t,Vector3(x,h,.032),Vector3(.117,.069,.078),BRASS,7)
				g.ball(t,Vector3(x,h,.077),Vector3(.034,.034,.02),GOLD,7)
	for i in 8:
		for row in 3:
			var p:=Vector3((i-3.5)*.706,-.88-row*.242,.258)
			g.box(t,p,Vector3(.676,.216,.029),OAK,4)
			g.box(t,p+Vector3(0,.035,.021),Vector3(.22,.072,.02),BRASS,7)
			g.box(t,p+Vector3(0,.035,.034),Vector3(.188,.05,.009),PAPER)
			g.ball(t,p+Vector3(0,-.049,.039),Vector3(.087,.055,.069),BRASS,7)

func _posting(g:Fabric,t:Transform3D)->void:
	# The north-up diagram reproduces the PRINTED bearings. The real buoys
	# in tide_station.gd face the opposite way. The stamp records sequence,
	# since the docket contains no exact sailing or sealing time.
	var page:=Image.new()
	if page.load_svg_from_string(PLATE)!=OK:
		push_error("Cannot read town hall notice")
		return
	page.generate_mipmaps()
	var paper:=StandardMaterial3D.new()
	paper.albedo_texture=ImageTexture.create_from_image(page)
	paper.albedo_color=Color("d2cfc6")
	paper.roughness=.97
	paper.emission_enabled=true
	paper.emission_texture=paper.albedo_texture
	paper.emission=Color.WHITE
	paper.emission_energy_multiplier=.21
	var mesh:=QuadMesh.new()
	mesh.size=Vector2(1.28,1.12)
	mesh.material=paper
	notice=MeshInstance3D.new()
	notice.mesh=mesh
	notice.transform=t
	notice.visibility_range_end=32.
	add_child(notice)
	g.box(t,Vector3(0,0,-.015),Vector3(1.295,1.136,.022),WALNUT,4)
	for x in [-.602,.602]:
		for y in [-.522,.522]:
			g.ball(t,Vector3(x,y,.004),Vector3(.03,.03,.017),BRASS,7)
	_ink(t,Vector3(0,.411,.002),HEADLINE,.111)
	_ink(t,Vector3(0,.262,.002),"北堤　·　测标图朝北",.054)
	_ink(t,Vector3(-.316,-.142,.002),"左　红横纹",.056,"862e23")
	_ink(t,Vector3(.316,-.142,.002),"右　绿三角",.056,"104d3e")
	_ink(t,Vector3(-.117,-.337,.002),REMARK,.063)

func _writing_shelf(g:Fabric,t:Transform3D)->void:
	var ledge:=t.translated_local(Vector3(0,-.721,.56))
	g.box(ledge,Vector3.ZERO,Vector3(2.96,.095,.62),OAK,4)
	g.box(ledge,Vector3(0,.023,.313),Vector3(2.958,.017,.011),BRASS,7)
	g.box(ledge,Vector3(0,.052,.02),Vector3(1.865,.008,.496),BAIZE,11)
	for side in [-1.,1.]:
		var x:float=side*1.409
		g.beam(ledge,Vector3(x,-.59,-.294),Vector3(x,-.064,.246),.089,WALNUT,4)
		g.box(ledge,Vector3(x,-.072,0),Vector3(.109,.059,.603),WALNUT,4)
		g.box(ledge,Vector3(x,-.402,-.28),Vector3(.105,.63,.051),WALNUT,4)
	# Blank forms, a blotter and a brass pen tray within arm's reach.
	for i in 4:
		g.box(ledge,Vector3(-.47,.064+.009*i,.023),Vector3(.507,.008,.348),PAPER,11,Vector3(0,.055*i-.063,0))
	g.box(ledge,Vector3(.426,.072,.101),Vector3(.492,.033,.118),BRASS,7)
	g.box(ledge,Vector3(.426,.091,.101),Vector3(.466,.006,.094),WALNUT)
	g.beam(ledge,Vector3(.249,.109,.101),Vector3(.586,.109,.109),.02,GOLD,7,0.,true)
	g.pole(ledge,Vector3(.764,.122,-.103),.151,.132,INK,7,3)
	g.pole(ledge,Vector3(.764,.197,-.103),.092,.022,BRASS,7)

func _sheet(g:Fabric,t:Transform3D,w:float,h:float,colour:String)->void:
	g.box(t,Vector3(0,0,-.006),Vector3(w,h,.012),colour,11)
	g.box(t,Vector3(0,h*.5-.154,.002),Vector3(w-.074,.009,.003),INK)
	g.ball(t,Vector3(0,h*.5-.028,.008),Vector3(.03,.03,.021),BRASS,7)

func _register(g:Fabric,t:Transform3D)->void:
	# Older circulars and pinned lists flank a log extract and a tear-off
	# counterfoil. Their depth and angles vary independently of the notice.
	for side in [-1.,1.]:
		for i in 4:
			var x:float=side*(2.148+.384*(i%2))
			var y:float=.242-.488*floori(i*.5)
			var s:=t.translated_local(Vector3(x,y,-.009+.006*i)).rotated_local(Vector3.BACK,.066*sin(x*19.+i))
			_sheet(g,s,.367,.467,["bda578","d3bf9f","c4b693","ddc392"][i])
			for j in 8:
				var w:=.191+fposmod(13.*i+.617*j,.109)
				g.box(s,Vector3(-.145+.5*w,.048-j*.027,.003),Vector3(w,.006,.004),"766049")
			g.box(s,Vector3(0,.12,.004),Vector3(.19,.024,.004),INK)
			g.box(s,Vector3(.089,-.188,.006),Vector3(.092,.031,.007),WAX)
	var a:=t.translated_local(Vector3(-1.174,.012,-.002)).rotated_local(Vector3.BACK,.047)
	_sheet(g,a,.659,.92,"d8c193")
	_ink(a,Vector3(0,.361,.005),"北堤出航簿",.069)
	_ink(a,Vector3(0,.209,.005),"救生艇　已离堤",.055)
	for i in 7:
		g.box(a,Vector3(0,.132-i*.068,.003),Vector3(.563,.005,.004),"977855")
	for x in [-.282,-.153,.096,.282]:
		g.box(a,Vector3(x,-.072,.003),Vector3(.004,.41,.004),"977855")
	for i in 3:
		for j in 5:
			g.box(a,Vector3([-.215,-.028,.187][i],.029-j*.068,.006),Vector3([.065,.169,.111][i],.009,.004),"735c43")
	_ink(a,Vector3(.112,-.362,.005),"留　底",.051,WAX)
	var b:=t.translated_local(Vector3(1.158,.026,-.003)).rotated_local(Vector3.BACK,-.031)
	_sheet(g,b,.632,.906,"efe0bf")
	_ink(b,Vector3(0,.353,.006),"誊录存根",.068)
	_ink(b,Vector3(0,.192,.006),"雾航换标告示",.055)
	for i in 2:
		g.box(b,Vector3(0,.118-.183*i,.004),Vector3(.53,.006,.004),"937251")
	card=_ink(b,Vector3(0,.021,.008),"",.084,WAX)
	receipt=Node3D.new()
	closed=Node3D.new()
	receipt.transform=b.translated_local(Vector3(0,-.227,.011)).rotated_local(Vector3.BACK,.097)
	closed.transform=b.translated_local(Vector3(0,-.227,.011))
	add_child(receipt)
	add_child(closed)
	var seal:=Fabric.new(receipt)
	seal.material=g.material
	for side in [-1.,1.]:
		seal.box(Fabric.I,Vector3(.039*side,-.061,.003),Vector3(.056,.18,.008),WAX,4,Vector3(0,0,side*.24))
	var face:=Fabric.I.rotated_local(Vector3.RIGHT,PI*.5)
	seal.pole(face,Vector3(0,.012,0),.163,.017,"7f1f16")
	seal.pole(face,Vector3(0,.023,0),.129,.012,WAX)
	seal.box(Fabric.I,Vector3(0,0,.032),Vector3(.069,.069,.007),"cc543b",0,Vector3(0,0,PI*.25))
	seal.commit()
	var end:=Fabric.new(closed)
	end.material=g.material
	for side in [-1.,1.]:
		end.box(Fabric.I,Vector3.ZERO,Vector3(.382,.028,.009),WAX,0,Vector3(0,0,side*.415))
	end.commit()

func _lamp(g:Fabric,t:Transform3D)->void:
	g.beam(t,Vector3(0,0,-.034),Vector3(0,0,.296),.033,BRASS,7,0.,true)
	g.beam(t,Vector3(0,-.179,.006),Vector3(0,0,.214),.017,BRASS,7,0.,true)
	g.pole(t,Vector3(0,-.082,.296),.039,.163,BRASS,7)
	g.pole(t,Vector3(0,-.167,.296),.296,.093,NAVY,7,3)
	g.pole(t,Vector3(0,-.216,.296),.298,.012,GOLD,7)
	g.ball(t,Vector3(0,-.234,.296),Vector3(.154,.106,.154),"ffd494",9)
	var light:=OmniLight3D.new()
	light.position=t*Vector3(0,-.304,.37)
	light.omni_range=2.67
	light.light_color=Color("ffe1af")
	light.distance_fade_enabled=true
	light.distance_fade_begin=15.
	add_child(light)
	lamps.append(light)

func _banner(g:Fabric,t:Transform3D)->void:
	# Carry the navy-and-gold lozenge above the street entrance indoors.
	const BLUE := "263857"
	g.box(t,Vector3.ZERO,Vector3(1.05,2.242,.03),BLUE,11)
	g.beam(t,Vector3(-.672,1.128,0),Vector3(.672,1.128,0),.063,BRASS,7,0.,true)
	for side in [-1.,1.]:
		g.ball(t,Vector3(side*.681,1.128,0),Vector3.ONE*.11,GOLD,7)
		g.beam(t,Vector3(side*.431,1.128,-.2),Vector3(side*.431,1.128,0),.063,BRASS,7)
		g.box(t,Vector3(side*.472,0,.019),Vector3(.018,2.23,.01),GOLD)
	for h in [-1.026,-.953,1.021]:
		g.box(t,Vector3(0,h,.021),Vector3(1.024,.034,.012),GOLD)
	for j in 3:
		var d:=.573-.192*j
		g.box(t,Vector3(0,.116,.023+j*.008),Vector3(d,d,.012),BLUE if j==1 else GOLD,0,Vector3(0,0,PI*.25))

func _counter(g:Fabric,t:Transform3D,side:float)->void:
	g.box(t,Vector3(0,.008,.04),Vector3(1.63,.015,.91),BAIZE,11)
	var a:=t.translated_local(Vector3(-side*1.13,0,-.224))
	g.pole(a,Vector3(0,.029,0),.323,.058,BRASS,7,3)
	g.pole(a,Vector3(0,.293,0),.045,.492,BRASS,7)
	g.pole(a,Vector3(0,.56,0),.547,.176,BAIZE,7,3)
	g.pole(a,Vector3(0,.468,0),.552,.016,GOLD,7)
	g.ball(a,Vector3(0,.438,0),Vector3(.264,.143,.264),"ffce83",9)
	var glow:=OmniLight3D.new()
	glow.position=a*Vector3(0,.374,.126)
	glow.light_energy=.48
	glow.light_color=Color("ffcd80")
	glow.omni_range=1.84
	glow.distance_fade_enabled=true
	glow.distance_fade_begin=15.
	add_child(glow)
	var b:=t.translated_local(Vector3(side*.121,.064,.061)).rotated_local(Vector3.UP,-side*.18)
	g.box(b,Vector3.ZERO,Vector3(.83,.091,.537),WALNUT,4)
	for k in [-1.,1.]:
		var page:=b.translated_local(Vector3(.201*k,.056,0)).rotated_local(Vector3.BACK,-k*.052)
		g.box(page,Vector3.ZERO,Vector3(.392,.046,.512),PAPER,11)
		for line in 9:
			g.box(page,Vector3(0,.024,-.192+.046*line),Vector3(.286,.002,.005),INK)
	g.pole(t,Vector3(-side*.597,.081,.21),.151,.141,INK,7,3)
	g.beam(t,Vector3(-side*.597,.147,.21),Vector3(-side*.746,.429,.194),.015,GOLD,7)
	if side<0:
		for i in 4:
			var bundle:=t.translated_local(Vector3(-1.262,.048+.089*i,.022)).rotated_local(Vector3.UP,.08*sin(i*13.5))
			g.box(bundle,Vector3.ZERO,Vector3(.512,.086,.39),PAPER,11)
			g.box(bundle,Vector3.ZERO,Vector3(.043,.091,.4),WAX,4)
			g.box(bundle,Vector3.ZERO,Vector3(.52,.093,.035),WAX,4)
	else:
		# Hand screw copying press on the transcription desk.
		var press:=t.translated_local(Vector3(1.234,0,.023))
		g.box(press,Vector3(0,.047,0),Vector3(.682,.094,.517),INK,7)
		g.box(press,Vector3(0,.127,0),Vector3(.458,.064,.418),PAPER,11)
		g.box(press,Vector3(0,.201,0),Vector3(.466,.082,.427),INK,7)
		for k in [-1.,1.]:
			g.pole(press,Vector3(.283*k,.305,0),.07,.515,INK,7)
			g.pole(press,Vector3(.283*k,.46,0),.079,.059,BRASS,7)
			g.ball(press,Vector3(.258*k,.772,0),Vector3.ONE*.072,WALNUT,4)
		g.box(press,Vector3(0,.554,0),Vector3(.644,.097,.123),INK,7)
		g.pole(press,Vector3(0,.51,0),.073,.566,BRASS,7)
		g.beam(press,Vector3(-.257,.772,0),Vector3(.257,.772,0),.035,BRASS,7,0.,true)
	g.box(t,Vector3(0,-.142,.633),Vector3(1.197,.316,.045),NAVY,4)
	_ink(t,Vector3(0,-.144,.664),"签　收" if side<0 else "誊　录",.184,"ffdfa3")

# Engraved north arrow, two side marks, hatching, waves and a harbour seal.
const PLATE := """<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="1120" viewBox="0 0 1280 1120">
<rect width="1280" height="1120" fill="#efdeb6"/>
<g stroke="#544636" fill="none">
<rect x="24" y="24" width="1232" height="1072" stroke-width="7"/>
<path d="M91 45H1189Q1189 91 1235 91V1029Q1189 1029 1189 1075H91Q91 1029 45 1029V91Q91 91 91 45Z" stroke-width="3"/>
<path d="M88 231H1192M88 781H1192" stroke-width="7"/>
<path d="M88 244H1192M88 768H1192M88 1040H1192" stroke-width="2"/>
<path d="M105 302H353 M927 302H1175 M128 148H237 M1043 148H1152" stroke-width="5"/>
</g>
<g fill="#a6462e"><path d="M95 130L113 148 95 166 77 148Z M1185 130L1203 148 1185 166 1167 148Z"/></g>
<path d="M93 352H1187V639H93Z" fill="#b6c9bb"/>
<g stroke="#507373" fill="none" stroke-width="3" opacity=".75">
<path d="M93 352H1187V639H93Z M93 496H1187 M130 352L1150 639 M130 639L1150 352 M640 352V639"/>
<path d="M94 591 Q119 566 144 591T194 591T244 591T294 591T344 591T394 591T444 591T494 591T544 591T594 591T644 591T694 591T744 591T794 591T844 591T894 591T944 591T994 591T1044 591T1094 591T1144 591T1190 591"/>
<path d="M94 617 Q119 592 144 617T194 617T244 617T294 617T344 617T394 617T444 617T494 617T544 617T594 617T644 617T694 617T744 617T794 617T844 617T894 617T944 617T994 617T1044 617T1094 617T1144 617T1190 617"/>
<circle cx="640" cy="496" r="99"/><circle cx="640" cy="496" r="86"/>
</g>
<path d="M640 368L693 560 640 527 587 560Z" fill="#25434a"/>
<path d="M640 368V527L587 560Z" fill="#9c412f"/>
<g fill="#f9eccc" stroke="#324849" stroke-width="7">
<rect x="210" y="375" width="228" height="212"/><rect x="842" y="375" width="228" height="212"/>
</g>
<path d="M241 423H407 M241 481H407 M241 539H407" stroke="#b82b20" stroke-width="31"/>
<path d="M956 411L1038 551H874Z" fill="none" stroke="#087650" stroke-width="28"/>
<g transform="translate(1082 914) rotate(14)" stroke="#a23122" fill="none">
<circle r="112" stroke-width="9"/><circle r="100" stroke-width="4"/><circle r="80" stroke-width="4"/>
<circle cy="-46" r="14" stroke-width="9"/>
<path d="M0 -32V59 M-37 -19H37 M-56 12Q-42 50 0 59 Q42 50 56 12 M-33 18L-56 8 -62 30 M33 18L56 8 62 30" stroke-width="11"/>
<path d="M-91 -6V6 M91 -6V6 M-6 -91H6 M-6 91H6" stroke-width="10"/>
</g>
</svg>"""
