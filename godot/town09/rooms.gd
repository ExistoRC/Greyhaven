extends RefCounted
const Plan=preload("res://town09/plan.gd")
const OAK="68432e"
const W="412b24"
const INDIA="762f2c"
const INK="233436"
const GOLD="c59955"
const PAPER="dfc393"
const BOOKS=["6f3429","334b41","223e50","a36c41","a7784d","463536","594035","6b6245","83523b"]
var g
var town
var rng:=RandomNumberGenerator.new()

func build(kit):
	g=kit
	town=g.root
	rng.seed=18840605
	for id in Plan.PORTALS:
		var d=Plan.PORTALS[id]
		var room:Transform3D=g.at(d[0],d[1],d[2])
		_floor(room,id)
		match id:
			"desk":_archive(room)
			"post":_post(room)
			"hall":_hall(room)
			"chapel":_chapel(room)
			"inn":_inn(room)

func _block(t:Transform3D,pos:Vector3,w:float,d:float):
	var p:=t*pos
	town.block(Vector2(p.x,p.z),Vector2(w,d))

func _floor(t:Transform3D,key:String):
	var stone:bool=key in ["hall","chapel"]
	var panel:String="70614e" if stone else OAK
	var rug:String={"post":"30514e","desk":"5b2727","chapel":"642432","inn":"7d4729","hall":"293d52"}[key]
	g.box(t,Vector3(0,-.055,-5.),Vector3(13.,.171,10.),"967354" if not stone else "a79479",6 if stone else 10)
	g.box(t,Vector3(0,3.905,-5.),Vector3(13.,.143,10.),W,10)
	g.box(t,Vector3(0,.044,-5.),Vector3(2.36,.026,8.35),rug,11)
	for s in [-1,1]:
		for x in [1.04,1.11]:
			g.box(t,Vector3(s*x,.06,-5.),Vector3(.027,.012,8.31),GOLD)
	for i in 7:
		g.box(t,Vector3(0,3.711,-.5-i*1.55),Vector3(13.,.284,.23),W,4)
	for i in 3:
		var a:=t.translated_local(Vector3(0,0,-10.) if i==0 else Vector3(-6.5 if i==1 else 6.5,0,-5.))
		if i:a=a.rotated_local(Vector3.UP,PI*.5 if i==1 else -PI*.5)
		var w:=13. if i==0 else 10.
		g.box(a,Vector3(0,2.,-.107),Vector3(w,4.,.215),"907b65" if stone else "846b53",2 if stone else 11)
		g.box(a,Vector3(0,.668,.037),Vector3(w,1.34,.094),panel,4)
		g.box(a,Vector3(0,1.34,.099),Vector3(w,.087,.16),W)
		for j in 10:g.box(a,Vector3((j-4.5)*w/10.,.677,.105),Vector3(.081,1.33,.13),W,4)
	for side in [-1.,1.]:
		for j in [0,1]:
			var a:=t.translated_local(Vector3(side*(3.88+2.*j),0,-.37))
			g.box(a,Vector3(0,1.91,-.02),Vector3(1.56,2.11,.09),"5a4331",4)
			for k in [-1.,1.]:
				for y in [1.4,2.36]:
					g.box(a,Vector3(k*.351,y,-.078),Vector3(.627,.867,.035),"ac9176",8)
	for z in [-2.94,-7.63]:
		var a:=t.translated_local(Vector3(0,0,z))
		g.pole(a,Vector3(0,3.48,0),.067,.64,GOLD,7)
		g.pole(a,Vector3(0,3.176,0),.864,.281,INK,7,3)
		g.ball(a,Vector3(0,3.,0),Vector3(.46,.33,.46),"ffd295",9)
		town.light(a*Vector3(0,2.861,0),2.31,7.)

func _shelf(t:Transform3D,p:Vector3,yaw:float,w:float,books:bool=true):
	var a:=t.translated_local(p).rotated_local(Vector3.UP,yaw)
	g.box(a,Vector3(0,1.67,0),Vector3(w,3.34,.302),W,4)
	for i in 7:
		g.box(a,Vector3(0,.21+i*.507,.208),Vector3(w+.11,.086,.488),OAK)
		if books:
			var x:float=-w*.5+.095
			while x<w*.5-.1:
				var width:=rng.randf_range(.088,.191)
				var h:=rng.randf_range(.309,.44)
				g.box(a,Vector3(x,h*.5+.25+i*.507,.306),Vector3(width-.01,h,.24),BOOKS[rng.randi()%BOOKS.size()],4)
				if rng.randf()>.35:g.box(a,Vector3(x,.318+i*.507,.433),Vector3(width*.86,.018,.015),GOLD,7)
				x+=width
		else:
			for j in 4:
				var x:float=(j-1.5)*(w-.13)*.25
				var y:=.46+i*.507
				g.box(a,Vector3(x,y,.328),Vector3((w-.191)*.24,.411,.139),OAK,4)
				g.box(a,Vector3(x,y+.026,.407),Vector3(.33,.126,.022),GOLD,7)
				g.box(a,Vector3(x,y+.026,.428),Vector3(.265,.078,.021),PAPER)
				g.ball(a,Vector3(x,y-.1,.455),Vector3(.058,.058,.065),GOLD,7)
	for d in [-1,1]:g.box(a,Vector3(d*w*.5,1.785,.171),Vector3(.086,3.541,.603),W,4)

func _desk(t:Transform3D,p:Vector3,w:float,d:float):
	var a:=t.translated_local(p)
	_block(t,p,w,d)
	for x in [-1,1]:
		for z in [-1,1]:
			var v:=Vector3(x*(w*.5-.16),.44,z*(d*.5-.138))
			g.pole(a,v,.123,.827,W,4)
			for dy in [-.289,.201]:g.pole(a,v+Vector3(0,dy,0),.171,.036,GOLD,7)
	g.box(a,Vector3(0,.77,0),Vector3(w-.12,.158,d-.14),W,4)
	g.box(a,Vector3(0,.876,0),Vector3(w,.108,d),OAK,10)
	for i in [-1,1]:g.box(a,Vector3(0,.848,i*(d*.5-.017)),Vector3(w-.07,.018,.038),GOLD,7)

func _archive(t:Transform3D):
	for i in 4:_shelf(t,Vector3((i-1.5)*3.11,0,-9.71),0.,3.,i%2==0)
	for s in [-1,1]:
		for i in 3:_shelf(t,Vector3(s*6.172,0,-2.41-i*2.918),-PI*.5*s,2.801,i!=1)
		_block(t,Vector3(s*6.12,0,-5.),.786,9.42)
	_block(t,Vector3(0,0,-9.57),12.99,.86)
	g.signboard(t.rotated_local(Vector3.UP,PI),Vector3(0,3.456,.576),2.26,.4,"EXIT",INK)
	var a:Transform3D=g.at(17.05,43.5)
	_desk(a,Vector3.ZERO,2.23,1.39)
	g.box(a,Vector3(.36,.936,0),Vector3(1.24,.011,.89),"1c3936")
	for s in [-1,1]:
		g.box(a,Vector3(.36,.943,s*.39),Vector3(1.17,.002,.011),GOLD)
		g.box(a,Vector3(.36+s*.57,.943,0),Vector3(.012,.002,.78),GOLD)
	for i in 3:
		var b:=a.translated_local(Vector3(-.656,.984+i*.109,.335)).rotated_local(Vector3.UP,.19*i)
		g.box(b,Vector3.ZERO,Vector3(.453,.101,.329),BOOKS[i],4)
		g.box(b,Vector3(.009,.001,.007),Vector3(.462,.072,.337),PAPER,4)
		g.box(b,Vector3(0,0,.165),Vector3(.479,.09,.033),BOOKS[i])
	g.pole(a,Vector3(-.345,.969,-.371),.318,.072,GOLD,7)
	g.pole(a,Vector3(-.345,1.231,-.371),.056,.531,GOLD,7)
	g.pole(a,Vector3(-.345,1.529,-.371),.61,.244,"22463c",7,3)
	g.ball(a,Vector3(-.345,1.404,-.371),Vector3(.317,.134,.317),"ffd084",9)
	town.light(a*Vector3(-.288,1.349,-.191),1.22,2.136)
	g.pole(a,Vector3(.173,1.001,-.285),.126,.135,INK,7,3)
	g.beam(a,Vector3(.173,1.018,-.285),Vector3(.369,1.402,-.373),.011,PAPER)
	g.pole(a,Vector3(.173,1.058,-.285),.103,.015,GOLD,7)
	var quill:=a.translated_local(Vector3(.257,1.188,-.325)).rotated_local(Vector3.BACK,-.465)
	for j in 17:
		var y:=j*.015
		var w:=.005+.038*sin(PI*pow(float(j+1)/18.,1.54))
		for side in [-1,1]:
			if j==7 and side==1:continue
			g.beam(quill,Vector3(0,y,-.2*y),Vector3(side*w,y+.031,-.2*y+.004),.012,"e8dfbf" if side==1 else "c9b796",0,.008)
	g.beam(quill,Vector3(0,0,.001),Vector3(0,.259,-.05),.006,"f8edd0")
	for j in 3:
		var file:=a.translated_local(Vector3(-.15,.942+.009*j,.41)).rotated_local(Vector3.UP,-.23+j*.161)
		g.box(file,Vector3.ZERO,Vector3(.23,.008,.313),"decda6")
		if j==2:
			g.box(file,Vector3(0,.006,-.096),Vector3(.155,.002,.014),INK)
			for l in 6:g.box(file,Vector3(0,.006,-.04+l*.027),Vector3(.13+.035*cos(l),.002,.004),"977651")
			g.box(file,Vector3(.086,.011,-.132),Vector3(.066,.022,.043),GOLD,7)
	# A hand lens and a broken stick of sealing wax, away from the letter.
	var rim:=a.translated_local(Vector3(.811,.958,-.259))
	for i in 22:
		var r:=TAU*i/22.
		var s:=TAU*(i+1)/22.
		g.beam(rim,Vector3(cos(r)*.09,0,sin(r)*.09),Vector3(cos(s)*.09,0,sin(s)*.09),.011,GOLD,7,.016)
	g.beam(rim,Vector3(.022,0,.081),Vector3(.075,0,.266),.025,INK,7,0.,true)
	g.beam(a,Vector3(-.524,.946,.025),Vector3(-.729,.946,-.064),.03,"9d352e",0,0.,true)
	# The wax seal is its own mesh group so returning the letter removes
	# both paper and wax while preserving the writing desk and lamp.
	var ink:=preload("res://town09/fabric.gd").new(town.letter)
	var b:=a.translated_local(Vector3(.5,.948,0)).rotated_local(Vector3.UP,.917)
	ink.box(b,Vector3.ZERO,Vector3(.44,.007,.266),"f6dfa9",11)
	for d in [-1,1]:
		ink.beam(b,Vector3(d*.219,.004,-.129),Vector3(0,.004,.012),.004,"81533e")
		ink.box(b,Vector3(d*.015,.005,.073),Vector3(.018,.003,.12),"8d2821",0,Vector3(0,d*.09,0))
	ink.pole(b,Vector3(0,.009,0),.084,.01,"681216")
	ink.pole(b,Vector3(0,.015,0),.066,.004,"8e201e")
	ink.pole(b,Vector3(0,.017,0),.048,.003,"591316")
	for side in [-1,1]:ink.box(b,Vector3(0,.021,0),Vector3(.032,.003,.004),"b8432b",0,Vector3(0,side*.77,0))
	ink.commit()

func _post(t:Transform3D):
	for i in 4:_shelf(t,Vector3((i-1.5)*3.11,0,-9.71),0.,3.,false)
	_block(t,Vector3(0,0,-9.57),12.99,.86)
	for side in [-1.,1.]:
		_desk(t,Vector3(side*4.,0,-6.92),4.07,.88)
		for i in 4:
			var x:float=side*(2.11+i*1.33)
			g.pole(t,Vector3(x,1.841,-6.87),.102,1.828,GOLD,7)
		g.signboard(t,Vector3(side*4.,2.659,-6.94),4.21,.62,"COLLECTIONS" if side>0 else "DISPATCH","5e292b")
		for i in 3:g.box(t,Vector3(side*(2.82+i*.38),1.04,-6.9),Vector3(.32,.21,.244),PAPER,11)

func _hall(t:Transform3D):
	for side in [-1.,1.]:
		_desk(t,Vector3(side*3.921,0,-6.63),3.72,1.23)
		for z in [-2.12,-5.,-8.]:
			var p:=Vector3(side*5.8,0,z)
			g.pole(t,p+Vector3(0,1.87,0),.54,3.74,"cebd95",2)
			for h in [.211,3.488]:g.pole(t,p+Vector3(0,h,0),.84,.41,"958570",2)
			_block(t,p,.81,.81)
	g.signboard(t,Vector3(0,2.797,-9.73),5.772,.947,"COUNCIL OF GREYHAVEN")
	for i in 7:g.box(t,Vector3((i-3)*.788,1.65,-9.764),Vector3(.55,.735,.01),PAPER,11)

func _chapel(t:Transform3D):
	for side in [-1.,1.]:
		for j in 4:
			var p:=Vector3(side*3.8,0,-2.2-j*1.438)
			g.box(t,p+Vector3(0,.445,0),Vector3(3.75,.16,.57),OAK,4)
			g.box(t,p+Vector3(0,.722,.274),Vector3(3.75,.815,.105),W,4)
			for k in [-1,1]:g.box(t,p+Vector3(k*1.706,.204,0),Vector3(.12,.418,.54),W,4)
			_block(t,p,3.75,.594)
	g.box(t,Vector3(0,2.37,-9.67),Vector3(.17,2.22,.168),GOLD,7)
	g.box(t,Vector3(0,2.883,-9.67),Vector3(1.304,.163,.168),GOLD,7)
	_desk(t,Vector3(0,0,-8.7),3.21,.96)
	for s in [-1.,1.]:
		for i in 5:
			g.pole(t,Vector3(s*(1.02+.101*i),1.045,-8.7),.068,.24,PAPER)
			g.ball(t,Vector3(s*(1.02+.101*i),1.2,-8.7),Vector3(.041,.096,.044),"ffc568",9)

func _inn(t:Transform3D):
	for s in [-1.,1.]:
		for z in [-2.8,-5.864]:
			var p:=Vector3(s*3.915,0,z)
			_desk(t,p,1.72,1.34)
			for side in [-1,1]:
				g.pole(t,p+Vector3(1.15*side,.293,0),.473,.55,W,4)
				g.pole(t,p+Vector3(1.15*side,.606,0),.56,.09,OAK,4)
				_block(t,p+Vector3(1.15*side,0,0),.55,.55)
	_desk(t,Vector3(0,0,-8.645),9.484,1.07)
	for i in 25:
		var p:=Vector3((i-12)*.282,0,-8.797)
		g.pole(t,p+Vector3(0,1.066,0),.142,.263,BOOKS[i%8],7)
		g.pole(t,p+Vector3(0,1.223,0),.072,.119,INK,7)
