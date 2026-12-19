extends Node3D

# North-quay rescue shed. Only the hook and the bottom cupboard change when
# a shift advances. The west aisle, both work surfaces and the doorway stay put.
const P=preload("res://field09/refuge_points.gd")
const Fabric=preload("res://town09/fabric.gd")
const OAK="835436"
const TAR="392c27"
const SEA="2f5656"
const GREEN="173839"
const BONE="ddcba2"
const HEMP="ba925e"
const BRASS="dfaa5e"
const RUST="b33f24"
const IRON="252d30"
const BLUE="218edf"
const CLOTH="c8ab7f"
const I=Transform3D.IDENTITY

var stage:=0
var ticket:Node3D
var shutter:Node3D
var register:Node3D
var ribbon:Node3D
var reading_light:OmniLight3D

func build(town)->void:
	if shutter:return
	var g:=Fabric.new(self)
	g.material=town.material
	for r:Rect2 in P.WALLS:town.wall(r)
	for r:Rect2 in P.FURNITURE:town.block(r.get_center(),r.size)
	_shell(g)
	_quay(g)
	g.detailed=true
	_door(g)
	_bench(g)
	_rack(g)
	_locker(g)
	g.commit()
	set_stage(stage)

func set_stage(value:int)->void:
	stage=clampi(value,0,4)
	if not shutter:return
	ticket.rotation.z=.82 if stage in [1,2,3] else -.13
	register.visible=stage in [2,3]
	ribbon.visible=stage==3
	# Slide the central facing behind the left-hand panel.
	shutter.position=Vector3(.85,0,.108) if register.visible else Vector3.ZERO
	reading_light.visible=register.visible

func _detail(g:Fabric,label:String,t:Transform3D=I)->Fabric:
	var n:=Node3D.new()
	n.name=label
	n.transform=t
	add_child(n)
	var kit:=Fabric.new(n)
	kit.material=g.material
	kit.detailed=true
	return kit

func _lamp(g:Fabric,p:Vector3)->void:
	var t:=Transform3D(Basis.IDENTITY,p)
	g.pole(t,Vector3.ZERO,.155,.228,"ffb760",9)
	g.pole(t,Vector3.UP*.174,.33,.111,SEA,7,3)
	g.pole(t,Vector3.UP*.251,.096,.082,IRON,7)
	for s in [-1.,1.]:
		g.pole(t,Vector3.UP*(s*.116),.221,.032,BRASS,7)
	for i in 6:
		g.pole(t.rotated_local(Vector3.UP,i*TAU/6.),Vector3(0,0,.094),.011,.23,IRON,7)
	_light(p-Vector3.UP*.22,1.65,4.2,"ffd294")

func _light(p:Vector3,energy:float,radius:float,paint:String)->OmniLight3D:
	var light:=OmniLight3D.new()
	light.position=p
	light.light_energy=energy
	light.light_color=Color(paint)
	light.omni_range=radius
	light.distance_fade_enabled=true
	light.distance_fade_begin=19.
	add_child(light)
	return light

func _shell(g:Fabric)->void:
	var c:=P.LOT.get_center()
	var t:=Transform3D(Basis.IDENTITY,Vector3(c.x,0,c.y))
	g.box(t,Vector3(0,-.042,0),Vector3(3.7,.128,8.),"775b44",10)
	# Last strip in the survey is canvas, built below.
	for i in P.WALLS.size()-1:
		var wall:Rect2=P.WALLS[i]
		var v:=wall.get_center()
		g.box(I,Vector3(v.x,1.57,v.y),Vector3(wall.size.x,3.16,wall.size.y),SEA,10)
		g.box(I,Vector3(v.x,.17,v.y),Vector3(wall.size.x+.06,.32,wall.size.y+.06),GREEN,4)
		for h in [.35,2.89,3.13]:
			g.box(I,Vector3(v.x,h,v.y),Vector3(wall.size.x+.07,.086,wall.size.y+.07),BONE,4)
	var pitch:=atan(.53)
	for s in [-1.,1.]:
		# Boarded gables, projecting roof slates, trusses and corner uprights.
		for i in 10:
			g.box(t,Vector3(0,3.172+i*.1,s*3.91),Vector3(3.53-i*.368,.11,.161),SEA,4)
		g.box(t,Vector3(s*1.012,3.584,0),Vector3(2.31,.152,8.48),"364654",3,Vector3(0,0,-s*pitch))
		for i in 12:
			g.beam(t,Vector3(0,4.207,i*.73-4.015),Vector3(s*2.,3.147,i*.73-4.015),.039,IRON,7)
		g.box(t,Vector3(s*2.,3.014,0),Vector3(.136,.166,8.46),IRON,7)
		for z in [-3.91,.415,3.91]:
			g.box(t,Vector3(s*1.766,1.58,z),Vector3(.25,3.15,.2),BONE,4)
		for edge in [-1.,1.]:
			g.beam(t,Vector3(s*2.05,3.04,edge*4.17),Vector3(0,4.13,edge*4.17),.129,BONE,4)
		for z in [-3.68,-1.42,.415,2.94]:
			g.beam(t,Vector3(s*1.69,2.96,z),Vector3(0,4.04,z),.137,OAK,4)
			g.beam(t,Vector3(s*1.65,2.46,z),Vector3(s*1.08,2.93,z),.119,OAK,4)
			if s>0.:g.box(t,Vector3(0,2.94,z),Vector3(3.45,.144,.154),OAK,4)
	g.box(t,Vector3(0,4.157,0),Vector3(.237,.157,8.55),IRON,7)
	# Daylight over the bench and a lamplit return route from the cupboard.
	for z in [-53.27,-48.42]:
		g.pole(I,Vector3(-7.7,2.886,z),.026,.53,IRON,7)
		_lamp(g,Vector3(-7.7,2.386,z))

func _loop(g:Fabric,t:Transform3D,r:float,w:float,paint:String,n:=24)->void:
	for i in n:
		var a:=t.rotated_local(Vector3.BACK,(i+.5)*TAU/n)
		var color:=BONE if paint==RUST and i%(n/4)<2 else paint
		g.box(a,Vector3(0,r,0),Vector3((r+w*.5)*TAU/n,w,w*(.792 if color==BONE else .77)),color,11)

func _buoy(g:Fabric,t:Transform3D)->void:
	_loop(g,t,.356,.144,RUST,32)
	_loop(g,t,.468,.022,HEMP)
	for i in 4:
		var a:=t.rotated_local(Vector3.BACK,(i+.5)*PI*.5)
		g.box(a,Vector3(0,.418,0),Vector3(.042,.13,.119),HEMP,11)
	g.box(t,Vector3(0,.43,-.049),Vector3(.071,.113,.199),IRON,7)

func _oars(g:Fabric,t:Transform3D)->void:
	for side in [-1.,1.]:
		var a:=t.translated_local(Vector3(0,0,side*.041)).rotated_local(Vector3.BACK,side*.48)
		g.pole(a,Vector3(0,-.236,0),.063,2.11,OAK,4)
		g.pole(a,Vector3(0,-.43,0),.078,.362,HEMP,11)
		g.box(a,Vector3(0,.933,0),Vector3(.212,.614,.064),HEMP,4)
		g.box(a,Vector3(0,.945,0),Vector3(.224,.124,.072),RUST)
		g.box(a,Vector3(0,1.097,0),Vector3(.224,.123,.072),BONE)
		g.box(a,Vector3(0,-1.277,0),Vector3(.154,.05,.082),OAK,4)

func _window(g:Fabric,t:Transform3D)->void:
	g.box(t,Vector3.ZERO,Vector3(1.7,1.08,.058),"28454c",8)
	for s in [-1.,1.]:
		g.box(t,Vector3(0,s*.562,.032),Vector3(1.941,.093,.177),BONE,4)
		g.box(t,Vector3(s*.87,0,.032),Vector3(.093,1.094,.139),BONE,4)
		g.box(t,Vector3(s*.284,0,.059),Vector3(.043,1.061,.06),OAK,4)
	g.box(t,Vector3(0,0,.071),Vector3(1.708,.04,.063),OAK,4)

func _quay(g:Fabric)->void:
	var t:=Transform3D(Basis(Vector3.UP,PI*.5),Vector3(P.DOOR.x,0,P.DOOR.y))
	g.box(t,Vector3(0,2.746,-.085),Vector3(2.4,.781,.162),GREEN,10)
	g.box(t,Vector3(0,2.361,0),Vector3(2.553,.129,.401),BONE,4)
	g.signboard(t,Vector3(0,2.674,.075),2.6,.456,"LIFEBOAT  STATION",GREEN)
	for x in [-1.274,1.126]:
		g.box(t,Vector3(x,1.179,-.032),Vector3(.163,2.324,.27),BONE,4)
		g.box(t,Vector3(x,.186,-.032),Vector3(.191,.373,.29),IRON,7)
	g.box(t,Vector3(0,.019,.086),Vector3(2.39,.061,.429),OAK,4)
	g.box(t,Vector3(-1.37,2.276,.287),Vector3(.05,.06,.619),IRON,7)
	_lamp(g,t*Vector3(-1.37,1.982,.571))
	_buoy(g,t.translated_local(Vector3(1.735,1.464,.142)))
	_window(g,t.translated_local(Vector3(-2.766,1.77,.028)))
	_oars(g,t.translated_local(Vector3(-4.646,1.549,.147)))
	# The two towels hung at the door in the quay account.
	for x in [-3.78,-1.51]:
		g.box(t,Vector3(x,1.09,.121),Vector3(.046,.046,.253),IRON,7)
	g.beam(t,Vector3(-3.78,1.09,.235),Vector3(-1.51,1.09,.235),.028,HEMP,11,0.,true)
	for j in 2:
		var a:=t.translated_local(Vector3(-2.159-j*.802,1.09,.239))
		var length:=.642+j*.097
		g.box(a,Vector3(0,-length*.5,0),Vector3(.612,length,.055),BONE if j==0 else CLOTH,11)
		for s in [-1.,1.]:
			g.box(a,Vector3(s*.197,0,.01),Vector3(.033,.102,.07),OAK)
			g.box(a,Vector3(0,.088-length+s*.026,0),Vector3(.613,.026,.063),SEA)
		_knot(g,a.translated_local(Vector3(.124,-length+.002,.022)).scaled_local(Vector3.ONE*.623))

func _knot(g:Fabric,t:Transform3D)->void:
	_loop(g,t.translated_local(Vector3(0,.014,.016)),.092,.015,BLUE)
	for s in [-1.,1.]:
		g.beam(t,Vector3(0,-.084,.018),Vector3(s*.049,-.195+s*.028,.021),.014,BLUE)
	g.ball(t,Vector3(0,-.078,.017),Vector3(.051,.042,.043),BLUE)

func _door(g:Fabric)->void:
	# The inward leaf is half open. A numbered sail tag pivots on the peg,
	# exposing a loop of blue thread instead of a painted emblem.
	var t:=Transform3D(Basis(Vector3.UP,.75*PI),P.FACE)
	g.box(t,Vector3(0,-.306,-.099),Vector3(1.19,2.196,.091),OAK,10)
	for side in [-1.,1.]:
		g.box(t,Vector3(side*.537,-.306,-.062),Vector3(.094,2.211,.069),TAR,4)
		var y:float=-.306+side*.854
		g.box(t,Vector3(0,y,-.048),Vector3(1.14,.132,.074),TAR,4)
		g.box(t,Vector3(-.411,y,-.01),Vector3(.386,.069,.025),IRON,7)
		for i in 3:g.ball(t,Vector3(-.538+i*.126,y,.003),Vector3.ONE*.027,BRASS,7)
	g.box(t,Vector3(0,.103,-.043),Vector3(1.039,.145,.064),BONE,4)
	g.box(t,Vector3(.377,-.489,-.044),Vector3(.116,.204,.034),IRON,7)
	g.ball(t,Vector3(.377,-.447,.008),Vector3(.106,.106,.121),BRASS,7)
	g.box(t,Vector3(.377,-.536,-.024),Vector3(.021,.033,.009),BRASS,7)
	for i in 3:
		var a:=t.translated_local(Vector3((i-1)*.328,.093,0))
		g.beam(a,Vector3(0,0,-.031),Vector3(0,.023,.086),.032,BRASS,7,0.,true)
		g.ball(a,Vector3(0,.024,.087),Vector3.ONE*.052,BRASS,7)
	_knot(g,t)
	var pivot:=Node3D.new()
	pivot.transform=t.translated_local(Vector3(0,.106,.048))
	add_child(pivot)
	var tab:=_detail(g,"HookTag")
	ticket=tab.root
	ticket.reparent(pivot,false)
	tab.box(I,Vector3(0,-.11,0),Vector3(.134,.251,.009),CLOTH,11)
	tab.box(I,Vector3(0,-.189,0),Vector3(.135,.021,.011),SEA)
	for i in 3:tab.box(I,Vector3((i-1)*.024,-.092,.006),Vector3(.009,.059,.003),TAR)
	tab.commit()

func _bench(g:Fabric)->void:
	var t:=Transform3D(Basis.IDENTITY,Vector3(-7.71,0,-53.84))
	g.box(t,Vector3(0,.86,0),Vector3(2.49,.101,.80),OAK,10)
	for s in [-1.,1.]:
		for z in [-.269,.269]:
			g.box(t,Vector3(s*1.12,.42,z),Vector3(.132,.84,.129),OAK,4)
		g.box(t,Vector3(0,.745,s*.307),Vector3(2.36,.162,.092),TAR,4)
	# Canvas laid over the front of the bench with patches, needles and reels.
	g.box(t,Vector3(-.118,.922,.028),Vector3(1.34,.021,.774),CLOTH,11)
	g.box(t,Vector3(-.118,.726,.412),Vector3(1.34,.401,.021),CLOTH,11)
	g.box(t,Vector3(-.388,.727,.426),Vector3(.328,.269,.008),BONE,11)
	for i in 9:
		g.box(t,Vector3(-.388+(i-4)*.034,.622,.431),Vector3(.018,.008,.004),TAR)
	for i in 3:
		var spool:=t.translated_local(Vector3(.713+i*.188,.999,.131*sin(i*4.)))
		g.pole(spool,Vector3.ZERO,.116,.179,OAK,4)
		g.pole(spool,Vector3.ZERO,.12,.136,[BLUE,HEMP,BONE][i],11)
		g.pole(spool,Vector3.UP*.087,.051,.009,TAR)
	g.beam(t,Vector3(.713,.988,0),Vector3(.382,.937,.092),.008,BLUE)
	g.beam(t,Vector3(.382,.937,.092),Vector3(-.142,.937,-.111),.009,BLUE)
	g.beam(t,Vector3(-.211,.943,-.033),Vector3(.065,.943,-.265),.011,BRASS,7)
	for s in [-1.,1.]:
		var scissors:=t.translated_local(Vector3(-.465,.942,.116))
		g.beam(scissors,Vector3(-.121,0,-.058*s),Vector3(.209,0,.06*s),.019,IRON,7)
		_loop(g,scissors.translated_local(Vector3(-.164,0,-.059*s)).rotated_local(Vector3.RIGHT,PI*.5),.049,.012,BRASS,16)
	g.beam(t,Vector3(-1.059,.989,-.272),Vector3(-1.059,.989,.339),.154,"a58156",11,0.,true)
	_window(g,t.translated_local(Vector3(0,1.873,-.374)))
	_buoy(g,Transform3D(Basis(Vector3.UP,PI*.5),Vector3(-9.023,1.615,-52.)))
	for j in 4:
		var coil:=Transform3D(Basis(Vector3.UP,PI*.5),Vector3(-9.087,1.562,-50.855))
		_loop(g,coil,.159+.039*j,.041,HEMP,20)
	g.beam(I,Vector3(-9.087,1.359,-50.996),Vector3(-9.072,.371,-51.106),.034,HEMP)

func _rack(g:Fabric)->void:
	var t:=Transform3D(Basis.IDENTITY,Vector3(-6.72,0,-49.99))
	for s in [-1.,1.]:
		g.box(t,Vector3(s*.888,1.247,0),Vector3(.133,2.46,.138),OAK,4)
		g.box(t,Vector3(0,2.474,s*.082),Vector3(1.922,.122,.081),OAK,4)
		g.box(t,Vector3(s*.881,.122,0),Vector3(.151,.219,.162),IRON,7)
	# Different folds of sailcloth, with a blue repair number sewn on each.
	for i in 5:
		var x:float=(i-2)*.333
		var bottom:=.247+.093*cos(float(i)*1.37)
		var a:=t.translated_local(Vector3(x,0,.018*sin(float(i)*2.7)))
		g.box(a,Vector3(0,(2.449+bottom)*.5,0),Vector3(.342,2.449-bottom,.079),CLOTH if i%2 else BONE,11)
		g.box(a,Vector3(-.129,(2.447+bottom)*.5,0),Vector3(.05,2.447-bottom,.112),"bfa581",11)
		g.box(a,Vector3(0,bottom+.118,0),Vector3(.338,.036,.119),SEA,11)
		g.box(a,Vector3(0,1.937,0),Vector3(.19,.131,.111),"345d75",11)
		for j in i+1:
			g.box(a,Vector3((j-i*.5)*.025,1.937,0),Vector3(.01,.07,.118),BONE)
		for side in [-1.,1.]:
			g.box(a,Vector3(.105*side,2.476,0),Vector3(.033,.186,.198),HEMP,11)

func _locker(g:Fabric)->void:
	var t:=Transform3D(Basis(Vector3.UP,PI),Vector3(P.BOOK.x,0,-46.56))
	g.box(t,Vector3(0,.141,.426),Vector3(2.607,.237,.844),TAR,4)
	g.box(t,Vector3(0,.934,.473),Vector3(2.62,.114,.946),OAK,10)
	g.box(t,Vector3(0,.875,.921),Vector3(2.62,.061,.066),TAR,4)
	g.box(t,Vector3(0,.493,.053),Vector3(2.58,.522,.091),TAR,10)
	for side in [-1.,1.]:
		g.box(t,Vector3(side*.884,.561,.424),Vector3(.821,.634,.837),OAK,10)
		for y in [.262,.823]:
			g.box(t,Vector3(side*.884,y,.861),Vector3(.84,.061,.044),HEMP,4)
		for x in [.456,1.263]:
			g.box(t,Vector3(side*x,.549,.853),Vector3(.083,.672,.067),TAR,4)
		g.box(t,Vector3(side*.864,.611,.856),Vector3(.215,.093,.042),BRASS,7)
		g.box(t,Vector3(side*.864,.611,.881),Vector3(.193,.063,.014),BONE)
		g.ball(t,Vector3(side*.864,.439,.874),Vector3(.092,.071,.071),BRASS,7)
	# An ordinary stack of dry towels and a row of spare garments on hooks.
	for i in 4:
		g.box(t,Vector3(-.721,1.033+.084*i,.55),Vector3(.831,.084,.456),BONE if i%2 else CLOTH,11,Vector3(0,.061*i,0))
	g.box(t,Vector3(0,2.115,.052),Vector3(2.895,.136,.078),OAK,4)
	for i in 5:
		var a:=t.translated_local(Vector3((i-2)*.528,2.099,.154))
		g.beam(a,Vector3(0,0,-.089),Vector3(0,.048,.106),.042,BRASS,7,0.,true)
		if i in [1,2]:continue
		var colour:String=["7c5034",BONE,BONE,"374356","ac7030"][i]
		g.box(a,Vector3(0,-.452,0),Vector3(.325,.927,.08),colour,11)
		for s in [-1.,1.]:
			g.box(a,Vector3(s*.156,-.349,0),Vector3(.127,.627,.126),colour,11,Vector3(0,0,s*.125))
			g.beam(a,Vector3(0,-.17,.053),Vector3(s*.096,0,.053),.031,BONE)
		for j in 5:
			g.ball(a,Vector3(0,-.234-j*.123,.047),Vector3.ONE*.021,BRASS,7)
		g.box(a,Vector3(0,-.819,.049),Vector3(.33,.038,.03),BONE)
	var slide:=_detail(g,"FalseFront")
	shutter=slide.root
	slide.box(t,Vector3(0,.555,.786),Vector3(.879,.646,.067),OAK,10)
	slide.box(t,Vector3(0,.604,.841),Vector3(.202,.089,.055),BRASS,7)
	slide.box(t,Vector3(0,.604,.872),Vector3(.177,.067,.013),BONE)
	_loop(slide,t.translated_local(Vector3(0,.513,.872)),.073,.012,BLUE)
	slide.ball(t,Vector3(0,.446,.87),Vector3(.094,.072,.072),BRASS,7)
	for j in 3:slide.box(t,Vector3((j-1)*.025,.604,.881),Vector3(.007,.042,.004),TAR)
	slide.commit()
	_book(g)
	reading_light=_light(Vector3(-7.3,.653,-47.39),.53,1.24,"ffe0aa")

func _book(g:Fabric)->void:
	# Keep the row between the two entries and the entire name column blank.
	# The lip above the book hides the entries at standing eye level.
	var t:=Transform3D(Basis(Vector3.UP,PI),P.BOOK).rotated_local(Vector3.RIGHT,-.252)
	var leaf:=_detail(g,"Register",t)
	register=leaf.root
	var font:=SystemFont.new()
	font.font_names=PackedStringArray(["SimSun","Noto Serif CJK SC","Microsoft YaHei"])
	font.font_weight=650
	leaf.box(I,Vector3(0,0,-.061),Vector3(.731,.452,.057),"652e21",4)
	for s in [-1.,1.]:
		var a:=I.translated_local(Vector3(s*.168,0,-.009)).rotated_local(Vector3.UP,s*.053)
		leaf.box(a,Vector3(0,0,-.016),Vector3(.329,.416,.037),"d6ad72",11)
		leaf.box(a,Vector3(0,0,.006),Vector3(.32,.411,.011),"fae7bc",11)
		for y in [-.174,.056,.066]:
			leaf.box(a,Vector3(0,y,.013),Vector3(.289,.004,.001),RUST)
		for y in [-.021,-.098]:
			leaf.box(a,Vector3(0,y,.014),Vector3(.289,.002,.001),"706549")
		for side in [-1.,1.]:
			leaf.box(a,Vector3(side*.143,-.054,.013),Vector3(.003,.233,.001),RUST)
		_ink(font,a,.112,"借还联" if s<0 else "姓　名")
		if s<0.:
			_ink(font,a,.018,"借绳 · VI")
			_ink(font,a,-.136,"还衣 · XIII")
	leaf.commit()
	var mark:=_detail(g,"PageRibbon",t)
	ribbon=mark.root
	mark.box(I,Vector3(.022,-.025,.023),Vector3(.021,.427,.005),BLUE,11,Vector3(0,0,.018))
	mark.commit()

func _ink(font:SystemFont,t:Transform3D,height:float,words:String)->void:
	var text:=Label3D.new()
	text.font=font
	text.text=words
	text.font_size=72
	text.pixel_size=.045/72.
	text.outline_size=1
	text.outline_modulate=Color(TAR)
	text.modulate=Color(TAR)
	text.transform=t.translated_local(Vector3(0,height,.016))
	text.visibility_range_end=9.
	text.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	register.add_child(text)
