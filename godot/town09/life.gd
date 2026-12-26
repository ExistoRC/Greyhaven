extends RefCounted
const Plan=preload("res://town09/plan.gd")
const OAK="795238"
const IRON="253233"
const BRASS="cd9e5e"
const GREEN="24453e"
var g
var town
var rng=RandomNumberGenerator.new()

func build(kit):
	g=kit
	town=g.root
	rng.seed=18971015
	for pos in [[-28,31],[-8,37],[7,30],[25,37],[35,38],[41,17],[41,-8],[34,-24],[4,-5],[-29,-36],[-40,-43],[-54,-32],[-32,10],[1,-57]]:
		var p=Vector2(pos[0],pos[1])
		_lamp(g.at(p.x,p.y),true)
		town.block(p,Vector2(.594,.594))
	_gardens()
	var stalls=[[9,-23,.41],[13,-26,.14],[24,-26,-.27],[29,-23,-.61],[10,-11,2.56],[15,-8,2.96],[25,-8,3.53],[31,-12,4.23]]
	for i in stalls.size():
		var k=stalls[i]
		_stall(g.at(k[0],k[1],k[2]),i)
		town.block(Vector2(k[0],k[1]),Vector2(4.72,3.31))
	var f:Transform3D=g.at(23.624,-17.)
	g.pole(f,Vector3(0,.187,0),3.42,.373,"837969",2)
	g.pole(f,Vector3(0,.406,0),3.03,.212,"a2977d",2)
	g.pole(f,Vector3(0,.518,0),2.762,.036,"49757b",7)
	g.pole(f,Vector3(0,1.613,0),1.025,2.21,GREEN,7,3)
	g.pole(f,Vector3(0,2.566,0),1.67,.426,"887456",7)
	g.ball(f,Vector3(0,3.166,0),Vector3(1.27,1.27,1.27),GREEN,7)
	g.pole(f,Vector3(0,4.,0),.536,.945,BRASS,7,2)
	town.block(Vector2(23.624,-17.),Vector2(3.38,3.38))
	# A line of flags above the fish market leaves a clear walking aisle.
	for i in 2:
		var t:Transform3D=g.at(19.,-20.62+i*7.224)
		for j in [-1,1]:
			g.pole(t,Vector3(j*12.,2.64,0),.118,5.27,OAK)
			town.block(Vector2(19+j*12.,t.origin.z),Vector2(.214,.214))
		for j in 32:
			var v:=Vector3(j*.75-12.,5.22-.933*sin(PI*j/32.),0)
			var v2:=Vector3(j*.75-11.25,5.22-.933*sin(PI*(j+1)/32.),0)
			g.beam(t,v,v2,.029,IRON)
			g.box(t,(v+v2)*.5-Vector3(0,.238,0),Vector3(.376,.486,.035),["a14b39",GREEN,"d7ae69","20465b"][j%4],0,Vector3(0,.164*j,.05))

func _gardens():
	# Pear trees at the trading circle, formal clipped grounds around the
	# vestry, rust-coloured taller alders following the old miners' stream.
	for k in [[5,-18],[13,-16],[30,-16],[24,-4],[8,-7],[33,-9],
			[-5,31],[-5,39],[-5,46],[-6,52],[-7,57],[-8,61],
			[-32,38],[-38,44],[-39,53],[-39,60],[-26,67],[-23,65],
			[8,39],[8,48],[9,55],[8,58],[29,40],[41,23],[41,7],
			[-44,6],[-49,9],[-56,8],[-57,11],[-60,14],[-69,-13],
			[-17,-8],[-21,-6],[-24,-2],[-12,-5],[7,5],[4,11]]:
		var v:=Vector2(k[0],k[1])
		if not _room(v,1.19):continue
		var t:Transform3D=g.at(v.x,v.y,rng.randf_range(-PI,PI))
		var pear:bool=v.x>0 and v.y<0
		var clipped:bool=v.y>30.
		var h:=rng.randf_range(4.12,5.66) if pear else rng.randf_range(5.89,8.51)
		var colors:=["506032","466442","71803d"] if pear else (["29463d","3b5946","45644b"] if clipped else ["835134","935429","8d6133"])
		g.pole(t,Vector3(0,.25*h,0),.476,h*.558,"503824",4,3)
		g.pole(t,Vector3(0,.088,0),1.21,.198,"77634b",2)
		town.block(v,Vector2(.78,.78))
		for j in 9:
			var a:=t.rotated_local(Vector3.UP,float(j)*2.399)
			var height:float=h*(.51+j*.048)
			var spread:float=(.67 if clipped else 1.47)*(1.-j*.086)
			var p:=Vector3(spread,height,0)
			g.beam(a,Vector3(0,h*.31,0),p,.157,"503824",4)
			var diameter:=rng.randf_range(1.223,2.331)
			var crown:=Vector3(diameter,diameter*(1.14 if clipped else .73),diameter*.849)
			g.ball(a,p,crown*.78,colors[j%3],12)
			g.part(5,a,p,crown,["967636","b18a3f","ba7335"][j%3] if pear else colors[(j+1)%3],13)
			for f in 3:
				var tip:=p+Vector3(rng.randf_range(.355,1.08),rng.randf_range(-.69,.735),rng.randf_range(-.64,.669))
				g.ball(a,tip,Vector3(.75,.696,.645),colors[(j+f)%3],12)
				g.part(5,a,tip,Vector3(1.08,1.03,.88),["ba7c3e","ab9f59","8f7634"][(f+j)%3] if pear else colors[j%3],13,Basis(Vector3.UP,float(f)))
				if pear:
					g.ball(a,tip+Vector3(.277,-.366,.1),Vector3(.143,.188,.152),"c28133",11)
	for p in [Vector2(-53,-37),Vector2(-64,-34),Vector2(-40,-45),Vector2(34,-14),Vector2(47,3),Vector2(3,-46),Vector2(10,32)]:
		if not _room(p,1.81):continue
		_cart(g.at(p.x,p.y))
		town.block(p,Vector2(2.492,1.662))
	for p in [Vector2(14.,38.),Vector2(24.,38.),Vector2(-27.,30.2),Vector2(-11.,30.2),Vector2(-27.,37.9),Vector2(-11.,37.9),Vector2(13.,30.),Vector2(24.,30.),Vector2(42.,-13.6),Vector2(42.,-20.4)]:
		if not _room(p,.59):continue
		_pot(g.at(p.x,p.y))
		town.block(p,Vector2(.636,.636))

func _room(v:Vector2,r:float)->bool:
	if not town.can_walk(v):return false
	for i in 8:
		if not town.can_walk(v+Vector2.RIGHT.rotated(i*TAU/8.)*r):return false
	for line in paths:
		for j in range(1,line.size()):
			if Geometry2D.get_closest_point_to_segment(v,line[j-1],line[j]).distance_to(v)<r+1.28:return false
	return true

var paths:=Plan.routes()

func _lamp(t:Transform3D,lit:bool):
	g.pole(t,Vector3(0,1.928,0),.138,3.858,IRON,7)
	g.pole(t,Vector3(0,.489,0),.487,.963,IRON,7,3)
	for h in [.087,.936,1.107,3.444,3.763]:g.pole(t,Vector3(0,h,0),.554 if h<.13 else .311,.081,BRASS,7)
	g.pole(t,Vector3(0,3.786,0),.584,.16,IRON,7)
	g.pole(t,Vector3(0,4.175,0),.479,.668,"ffbc63",9)
	g.pole(t,Vector3(0,4.632,0),.769,.374,IRON,7,2)
	g.ball(t,Vector3(0,4.86,0),Vector3(.147,.169,.147),BRASS,7)
	for i in 6:g.pole(t,Vector3(.242*cos(i*PI/3.),4.15,.242*sin(i*PI/3.)),.038,.695,IRON,7)
	if lit:town.light(t*Vector3(0,4.02,0),2.864,7.982)

func _pot(t):
	g.pole(t,Vector3(0,.289,0),.564,.578,"7f4834",11)
	g.pole(t,Vector3(0,.566,0),.668,.105,OAK)
	for i in 9:
		var a:Transform3D=t.rotated_local(Vector3.UP,i*TAU/9.)
		g.ball(a,Vector3(.214,.77,.084),Vector3(.286,.466,.264),"3b593b",11)
		g.ball(a,Vector3(.266,rng.randf_range(.883,1.12),.093),Vector3(.163,.155,.183),"b64c53" if i%2 else "c7a670",11)

func _cart(t:Transform3D):
	g.box(t,Vector3(0,.702,0),Vector3(2.425,.142,1.202),OAK,4)
	for d in [-1,1]:
		for i in 3:g.box(t,Vector3(0,.864+.184*i,d*.589),Vector3(2.418,.166,.122),OAK,4)
		g.box(t,Vector3(d*1.165,.933,0),Vector3(.117,.597,1.2),OAK,4)
		var a:=t.translated_local(Vector3(0,.644,d*.786))
		for i in 16:
			var ring:=a.rotated_local(Vector3.BACK,TAU*i/16.)
			g.box(ring,Vector3(.609,0,0),Vector3(.088,.266,.084),IRON,7)
			g.box(ring,Vector3(.3,0,0),Vector3(.621,.045,.053),OAK)
		g.ball(a,Vector3.ZERO,Vector3(.238,.238,.243),IRON,7)
	for i in 2:g.box(t,Vector3(i-.469,1.153,0),Vector3(.896,.885,.941),"a37c55",4)

func _washing(t:Transform3D):
	for i in 15:
		var p:=Vector3(0,6.612-.799*sin(i*PI/15.),i*10./15.)
		var q:=Vector3(0,6.612-.799*sin((i+1)*PI/15.),(i+1)*10./15.)
		g.beam(t,p,q,.032,IRON)
		if i in [2,4,5,8,10,11]:
			var c:String=["743a3c","ccbc96","394953","46605a"][i%4]
			g.box(t,(p+q)*.5-Vector3(0,.546,0),Vector3(.047,1.189,.533),c,0,Vector3(.07,0,.153))
			g.box(t,(p+q)*.5-Vector3(0,.194,0),Vector3(.062,.298,.815),c)

func _stall(t:Transform3D,i:int):
	var paint:String=["933734",GREEN,"344e68","774e38","936723","543b54"][i%6]
	for x in [-1.963,1.963]:
		for z in [-.982,.982]:g.pole(t,Vector3(x,1.22,z),.111,2.441,OAK,4)
	g.box(t,Vector3(0,.484,.614),Vector3(4.137,.958,1.055),OAK,4)
	g.box(t,Vector3(0,.964,.618),Vector3(4.26,.126,1.23),"af875c",4)
	for j in 12:
		for d in [-1,1]:
			var c:String=paint if j%2 else "d6c6a6"
			g.box(t,Vector3((j-5.5)*.37,2.711,d*.604),Vector3(.373,.098,1.478),c,0,Vector3(d*.486,0,0))
			g.box(t,Vector3((j-5.5)*.37,2.243,d*1.216),Vector3(.37,.27,.062),c)
	_stall_lamp(t,i)
	for k in 3:
		var color:String=["993725","dfac46","7f8d41","8b4e46","3c634a","a38362"][(k+i)%6]
		for j in 6:
			for z in 3:g.ball(t,Vector3((k-1)*1.282+(j-2.5)*.199,1.136,.473+.207*z),Vector3(.196,.21,.216),color,11)
		g.box(t,Vector3((k-1)*1.282,1.102,1.093),Vector3(1.228,.169,.072),OAK,4)
		for j in 5:
			var x:float=(k-1)*1.282+(j-2)*.199
			for z in 2:
				var p:=Vector3(x,1.277,.57+z*.207)
				g.ball(t,p,Vector3(.2,.192,.204),color,11)
				if (k+j+i)%3!=0:g.beam(t,p+Vector3(0,.085,0),p+Vector3(.027,.127,0),.012,"523320")
		var label:=Vector3((k-1)*1.282+.27,1.058,1.154)
		g.box(t,label,Vector3(.234,.131,.015),"f0d49a",0,Vector3(0,0,.08))
		for q in 2:g.box(t,label+Vector3(.01,q*.04-.021,.011),Vector3(.07+.046*q,.012,.008),INK_DARK)

const INK_DARK="3d3526"
func _stall_lamp(t:Transform3D,i:int):
	var side:float=1. if i%2 else -1.
	var a:=t.translated_local(Vector3(1.321*side,1.81,.861))
	g.beam(a,Vector3(0,.16,0),Vector3(0,.734,0),.021,IRON,7)
	g.pole(a,Vector3(0,.134,0),.30,.103,IRON,7,3)
	g.pole(a,Vector3(0,-.142,0),.239,.042,BRASS,7)
	g.ball(a,Vector3.ZERO,Vector3(.221,.32,.221),"ffbb67",9)
	for d in [-1,1]:
		g.beam(a,Vector3(.103*d,-.142,.03),Vector3(.103*d,.12,.03),.016,IRON,7)
	town.light(a*Vector3(0,-.121,.136),1.89,5.25)
	var brace:=t.translated_local(Vector3(-1.484*side,1.071,.208))
	g.pole(brace,Vector3(0,.299,0),.043,.613,BRASS,7)
	g.pole(brace,Vector3.ZERO,.179,.1,IRON,7)
	g.beam(brace,Vector3(-.343,.57,0),Vector3(.343,.614,0),.033,BRASS,7)
	for k in [-1,1]:
		g.pole(brace,Vector3(k*.304,.324+k*.022,0),.237,.04,"ab7e44",7)
		for z in [-1,1]:g.beam(brace,Vector3(k*.304,.592+k*.022,0),Vector3(k*.304,.331+k*.022,z*.103),.009,BRASS)
