extends RefCounted
# Street fittings are built in the same draw batches as the original town.
# Signs identify an entrance. No private resident names are posted in public.
const Plan=preload("res://town09/plan.gd")
const PINE="996749"
const OAK="594031"
const LAMP="ffc674"
const TAR="25363a"
const BRASS="c09253"
const STONE="938b76"
const TEAL="225055"
const RED="813c2f"
var g
var town

func _front(n:int)->Transform3D:
	var b:Array=Plan.LOTS[n-1]
	return g.at(b[0],b[1],deg_to_rad(b[4])).translated_local(Vector3(0,0,b[3]*.5))

func _plate(n:int,number:String,title:String,color:String):
	var t:=_front(n)
	g.signboard(t,Vector3(-1.45,1.74,.31),.76,.43,number,color)
	if title:g.signboard(t,Vector3(0,3.37,.49),3.45,.53,title,color)
	g.box(t,Vector3(1.41,1.45,.39),Vector3(.43,.53,.19),color,7)
	g.box(t,Vector3(1.41,1.55,.5),Vector3(.32,.058,.05),TAR,7)
	g.box(t,Vector3(1.41,1.72,.42),Vector3(.51,.07,.29),BRASS,7)
	g.pole(t,Vector3(1.4,2.42,.54),.32,.42,LAMP,9)
	for h in [2.17,2.67]:g.pole(t,Vector3(1.4,h,.54),.42,.078,TAR,7)
	town.light(t*Vector3(1.4,2.42,.84),1.4,4.9)

func _bucket(t:Transform3D,p:Vector3,water:=true):
	g.pole(t,p+Vector3.UP*.21,.45,.42,PINE,4)
	for h in [.055,.34]:g.pole(t,p+Vector3.UP*h,.47,.046,TAR,7)
	g.pole(t,p+Vector3.UP*.426,.399,.018,"436266" if water else OAK,8 if water else 4)
	for i in 10:
		var a:=float(i)*PI/10.
		var b:=float(i+1)*PI/10.
		g.beam(t,p+Vector3(.21*cos(a),.354+.23*sin(a),0),p+Vector3(.21*cos(b),.354+.23*sin(b),0),.019,TAR,7)

func _pump(x:float,z:float):
	var t:Transform3D=g.at(x,z,-1.18)
	town.block(Vector2(x,z),Vector2(1.95,1.87))
	for h in [0.,.14]:g.pole(t,Vector3(0,h,0),2.31-h*2.3,.18,STONE,2)
	g.pole(t,Vector3(0,1.04,0),.36,1.72,TEAL,7)
	for h in [.31,.42,1.43,1.66,1.89]:g.pole(t,Vector3(0,h,0),.52,.09,BRASS,7)
	g.pole(t,Vector3(0,2.07,0),.58,.33,TEAL,7,2)
	g.ball(t,Vector3(0,2.27,0),Vector3.ONE*.16,BRASS,7)
	g.beam(t,Vector3(0,1.39,0),Vector3(0,1.4,.61),.116,TAR,7,.116,true)
	g.beam(t,Vector3(0,1.45,.6),Vector3(0,1.22,.6),.123,BRASS,7,.123,true)
	g.beam(t,Vector3(-.24,1.83,0),Vector3(-.23,1.32,-.84),.075,TAR,7)
	g.beam(t,Vector3(-.23,1.32,-.84),Vector3(-.23,1.11,-.98),.091,OAK,4)
	_bucket(t,Vector3(0,.231,.61))
	_bucket(t,Vector3(.65,.231,-.17),false)
	# The three turns can be read from the walk without entering a home.
	var tags:Transform3D=g.at(x,z,-2.16)
	g.box(tags,Vector3(-.72,1.04,-.59),Vector3(.09,1.84,.08),OAK,4)
	g.box(tags,Vector3(-.72,1.47,-.61),Vector3(.97,1.35,.09),PINE,4)
	g.signboard(tags,Vector3(-.72,1.97,-.51),.93,.31,"WATER",TEAL)
	for i in 3:
		g.signboard(tags,Vector3(-.72,1.651-i*.313,-.51),.83,.285,["06:20","06:40","06:50"][i],OAK)
	g.box(tags,Vector3(-1.07,1.2,-.37),Vector3(.247,.357,.037),"e1cd9e",0,Vector3(0,0,.164))
	g.ball(tags,Vector3(-1.09,1.34,-.336),Vector3.ONE*.041,BRASS,7)

func _dry(a:Vector3,b:Vector3,nets:bool):
	for i in 24:
		var p:=a.lerp(b,i/24.)-Vector3.UP*.79*sin(i*PI/24.)
		var q:=a.lerp(b,(i+1)/24.)-Vector3.UP*.79*sin((i+1)*PI/24.)
		g.beam(Transform3D.IDENTITY,p,q,.028,OAK)
		if i%4==0 or i<2 or i>21:continue
		var c:String=(["bf7e4c","4b5f5e","72534a"] if nets else ["925455","ddd2b4","d3aa70","456166","839180"])[int(i/4)%(3 if nets else 5)]
		if nets:
			g.beam(Transform3D.IDENTITY,p,p+Vector3(0,-1.36,0),.024,c)
			g.beam(Transform3D.IDENTITY,q,p+Vector3(0,-1.36,0),.024,c)
			if i%2:g.ball(Transform3D.IDENTITY,p,Vector3(.17,.26,.17),"cd7953",4)
		else:
			var v:=q-p
			var len:=.84+float(int(i/4)%3)*.27
			g.box(Transform3D.IDENTITY,(p+q)*.5+Vector3(0,-len*.5,.02*sin(i)),Vector3(v.length()+.014,len,.049),c,0,Vector3(.045*sin(i),-atan2(v.z,v.x),.02))
			g.box(Transform3D.IDENTITY,p,Vector3(.045,.16,.066),PINE,4)

func _counter(p:Vector2,width:float,paint:String,title:String,kettle:bool):
	var t:Transform3D=g.at(p.x,p.y,0. if kettle else PI)
	town.block(p,Vector2(width+.1,1.64))
	for x in [-width*.46,width*.46]:
		g.box(t,Vector3(x,1.51,-.6),Vector3(.116,3.02,.116),OAK,4)
		g.beam(t,Vector3(x,2.25,-.6),Vector3(x,2.76,.85),.105,PINE,4)
	for i in 12:
		g.box(t,Vector3((i-5.5)*width/11.,2.95,.04),Vector3(width/11.+.013,.09,2.31),paint if i%2 else "d7c6a1",0,Vector3(.24,0,0))
	g.signboard(t,Vector3(0,2.52,1.09),width,.47,title,paint)
	g.box(t,Vector3(0,.938,.05),Vector3(width,.139,1.3),PINE,4)
	for i in 12:g.box(t,Vector3((i-5.5)*width/12.,.443,.48),Vector3(width/12.-.028,.86,.121),paint,4)
	for x in [-width*.44,width*.44]:
		g.box(t,Vector3(x,.44,-.5),Vector3(.145,.9,.145),OAK,4)
	if kettle:
		g.pole(t,Vector3(-.7,1.27,.117),.87,.53,TAR,7)
		g.pole(t,Vector3(-.7,1.54,.117),.922,.049,BRASS,7)
		g.ball(t,Vector3(-.7,1.61,.117),Vector3(.19,.106,.19),TAR,7)
		g.beam(t,Vector3(-.63,1.44,.36),Vector3(-.29,1.79,.21),.047,PINE,4)
		for i in 4:
			var x:=.19+i*.363
			var glaze:="286698" if i==0 else "e6ce9d"
			g.pole(t,Vector3(x,1.027,.31),.179,.04,OAK,4)
			g.pole(t,Vector3(x,1.08,.31),.244,.096,glaze,0)
			g.pole(t,Vector3(x,1.14,.31),.296,.09,glaze,0)
			g.pole(t,Vector3(x,1.184,.31),.303,.015,"b7dad6" if i==0 else "f6ddae")
			g.pole(t,Vector3(x,1.193,.31),.263,.01,"9d512e")
	else:
		for x in [-.94,.76]:
			for i in 7:
				var a:=i*TAU/7.
				g.pole(t,Vector3(x+.23*cos(a),1.045,.23*sin(a)),.21,.092,"bd8b53",4)
		for i in 4:g.box(t,Vector3(0,1.02+i*.022,.41),Vector3(.62,.022,.419),"dbbc7c",0,Vector3(0,.054*i,0))
	town.light(t*Vector3(0,2.2,.6),1.91,5.4)

func _stairs():
	var t:Transform3D=g.at(-6,-11,Plan.STAIR_YAW)
	# 18 risers. The floor interpolation uses the same 5.40 m run.
	for i in 18:
		var y:=.2*(i+1)
		var z:=-4.75+.3*i
		g.box(t,Vector3(5.1,y-.055,z),Vector3(2.04,.11,.32),PINE if i%2 else "986847",4)
		g.box(t,Vector3(5.1,y-.14,z-.1),Vector3(1.98,.18,.075),OAK,4)
		g.box(t,Vector3(5.1,y+.006,z-.13),Vector3(1.99,.015,.048),BRASS,7)
	g.box(t,Vector3(5.1,3.52,1.73),Vector3(2.13,.16,2.5),PINE,4)
	for x in [4.14,6.08]:
		g.beam(t,Vector3(x,.03,-4.98),Vector3(x,3.56,.68),.189,TAR,7)
		g.beam(t,Vector3(x,1.15,-4.94),Vector3(x,4.63,.48),.11,BRASS,7)
		for i in 7:
			var height:=.08+i*.59
			g.box(t,Vector3(x,(height+1.04)*.5,-4.88+i*.89),Vector3(.103,height+1.04,.103),TAR,7)
		g.box(t,Vector3(x,1.84,2.87),Vector3(.176,3.68,.176),TAR,7)
	for i in 9:
		g.box(t,Vector3(6.09,4.08,.55+i*.29),Vector3(.062,1.,.062),TEAL,7)
	g.box(t,Vector3(6.09,4.59,1.71),Vector3(.124,.138,2.58),PINE,4)
	g.box(t,Vector3(5.09,4.13,2.89),Vector3(2.08,1.06,.12),TEAL,4)
	var gate:=t.translated_local(Vector3(5.11,0,-5.15)).rotated_local(Vector3.UP,PI)
	for side in [-1.,1.]:g.box(gate,Vector3(side,1.88,0),Vector3(.118,3.75,.14),TEAL,4)
	g.signboard(gate,Vector3(0,3.33,0),2.61,.83,"DALE'S  INN",TEAL)
	g.pole(gate,Vector3(-.92,2.38,0),.33,.53,LAMP,9)
	town.light(gate*Vector3(-.8,2.46,.36),1.6,5.)
	var door:=t.translated_local(Vector3(4.,3.6,1.63)).rotated_local(Vector3.UP,PI*.5)
	g.box(door,Vector3(0,1.38,.355),Vector3(1.95,2.76,.12),TAR,4)
	for x in [-.38,.38]:
		for h in [.66,1.96]:g.box(door,Vector3(x,h,.428),Vector3(.658,1.12,.08),TEAL if h<1. else "865d35",4 if h<1. else 8)
	g.signboard(door,Vector3(0,1.33,.519),1.38,.36,"W  ·  VALE",TEAL)
	g.ball(door,Vector3(.61,1.04,.55),Vector3.ONE*.154,BRASS,7)
	g.box(door,Vector3(0,3.02,1.01),Vector3(3.41,.23,2.71),TEAL,4,Vector3(.1,0,0))
	town.light(door*Vector3(.36,2.48,.89),1.8,4.3)
	g.signboard(t,Vector3(5.1,4.22,2.73),1.57,.36,"PRIVATE  ·  E",RED)

func build(kit):
	g=kit
	town=g.root
	_stairs()
	_pump(82.43,-13.38)
	_counter(Vector2(-34.55,-68.85),3.6,RED,"HOT  BROTH",true)
	_counter(Vector2(-20.4,-68.45),3.7,TEAL,"SHIPWRIGHTS",false)
	_dry(Vector3(86,5.9,-20.2),Vector3(71,5.48,-20.2),false)
	_dry(Vector3(81.9,6.1,-9),Vector3(70.1,5.2,-11.44),false)
	_dry(Vector3(-43,5.,-75.9),Vector3(-37,5.54,-78),true)
	_dry(Vector3(-30,5.3,-80.41),Vector3(-19.9,5.3,-79.2),true)
	for a in [[51,"16","CINDER LANE",TEAL],[52,"24","BELL ROW",RED],[53,"42","NET LOFT",TEAL],[54,"28","BOAT YARD",TEAL],
			[55,"09","DRYING LANE",RED],[56,"07","WASH COURT",TEAL],[57,"05","SHEET ROW",TEAL],
			[27,"59","",RED],[29,"41","",TEAL],[30,"03","MENDING",RED],[31,"04","",TEAL],[32,"02","A. HOLLOWAY",TEAL]]:
		_plate(a[0],a[1],a[2],a[3])
	var watch:=_front(26)
	g.box(watch,Vector3(1.85,.929,.533),Vector3(.84,.66,.348),"205886",7)
	g.box(watch,Vector3(1.85,1.25,.55),Vector3(.92,.059,.4),"4886a2",7)
	g.box(watch,Vector3(1.85,1.121,.709),Vector3(.607,.067,.022),"0e222c",7)
	g.signboard(watch,Vector3(1.85,.867,.686),.71,.291,"21:00","214e76")
	g.ball(watch,Vector3(2.218,.851,.726),Vector3.ONE*.079,BRASS,7)
	for i in 2:
		var color:=TEAL if i==0 else RED
		g.signboard(watch,Vector3(1.82,2.17-i*.62,.49),1.27,.43,"3  ·  NORA" if i==0 else "2  ·  BELL",color)
		g.ball(watch,Vector3(2.61,2.16-i*.62,.53),Vector3.ONE*.178,BRASS,7)
	g.signboard(_front(22),Vector3(1.66,2.17,.47),1.39,.49,"BACK  FLAT",TEAL)
	for q in [[85.25,-17.3],[85.25,-16.58],[83.17,-28.25],[-45.13,-74.82],[-31.25,-76.85]]:
		_bucket(g.at(q[0],q[1]),Vector3.ZERO,q[0]>0)
		town.block(Vector2(q[0],q[1]),Vector2(.38,.38))
