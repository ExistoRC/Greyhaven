extends RefCounted

const Plan=preload("res://town09/plan.gd")
const WALNUT="472e23"
const STONE="aa967b"
const IRON="273336"
const ROOF="33434b"
const GLASS="344a55"
const GOLD="d5a558"
const DARK="1b2327"
const COLS=["874837","76544a","774439","625e53","945542","624337","705345","8c654d"]
const SHOP=["194945","633834","2b3947","5c4435","413137"]
const BOARDS=["W. GILL  ·  CHANDLER","HART & SONS","CHEMIST","THE LANTERN","TAILOR","FISH & SALT","PRINT WORKS","WATCHMAKER","FERRY OFFICE"]
var g
var town


func build(kit)->void:
	g=kit
	town=kit.root
	for i in Plan.LOTS.size():_block(i,Plan.LOTS[i])
	_landmarks()

func _block(id:int,lot:Array):
	var w:float=lot[2]
	var d:float=lot[3]
	var floors:int=lot[5]
	var usage:String=lot[6]
	var high:=floors*3.35+.77
	if usage=="chapel":high+=2.5
	if usage=="mine":high+=2.8
	var a:Transform3D=g.at(lot[0],lot[1],deg_to_rad(lot[4]))
	var roof_color:String=[ROOF,"4d5356","703c30","334344","405554"][id%5]
	var bldg:String={"pit":"80604a","stone":"847967","shed":"644439","fisher":"7b8179","warehouse":"844737","gate":"853e32","mine":"605749","east":"955847","desk":"824437"}.get(usage,COLS[(id*5+3)%COLS.size()])
	# Plinth meets the sloping street. Public ground floors are hollow shells.
	g.box(a,Vector3(0,-.71,0),Vector3(w,1.42,d),"5e5951",2)
	if high>3.99:g.box(a,Vector3(0,(high+3.98)*.5,0),Vector3(w-.15,high-3.98,d-.15),bldg,1)
	for side in 4:
		var front:=a.rotated_local(Vector3.UP,side*PI*.5).translated_local(Vector3(0,0,d*.5 if side%2==0 else w*.5))
		var width:=w if side%2==0 else d
		var key:=""
		if side==0 and usage in ["inn","hall","post"]:key=usage
		if side==2 and usage in ["desk","chapel","mine"]:key=usage
		if usage=="gate" and side==1:key=usage
		if usage=="east" and side in [1,3]:key="east" if side==3 else "alley"
		var facing:String=SHOP[(id+side)%SHOP.size()]
		_front(front,width,high,floors,key,bldg,facing,id,side)
		g.box(front,Vector3(0,high+.04,.161),Vector3(width+.33,.19,.36),IRON,7)
		if usage in ["pit","fisher","house","shop"] and side==(1 if id==49 else 0):
			_door(front,Vector3.ZERO,facing)
			if usage=="shop":_store(front,-width*.278,facing,BOARDS[id%BOARDS.size()])
		if usage in ["pit","fisher","shed","warehouse"]:
			for j in [-1.,1.]:
				g.beam(front,Vector3(j*(width*.5-.42),.73,.263),Vector3(j*1.24,3.73,.263),.137,WALNUT,4)
	_roofline(a,high,usage,roof_color,w,d,bldg,id)

func _roofline(t:Transform3D,h:float,usage:String,roof:String,w:float,depth:float,base:String,id:int):
	var a:=t.translated_local(Vector3(0,h,0))
	var bays:=3 if usage=="gate" else (2 if usage in ["post","hall","warehouse","east"] else 1)
	if usage=="chapel" or usage=="mine" or (usage=="house" and id%2==0):
		a=a.rotated_local(Vector3.UP,PI*.5)
		var swap:=depth
		depth=w
		w=swap
	var d:=depth/bays
	var rise:=minf(6.6,d*(.23 if usage in ["shed","gate","warehouse"] else .428))
	var pitch:=atan2(rise,d*.5)
	for i in bays:
		var z:=d*(i+.5)-depth*.5
		var b:=a.translated_local(Vector3(0,0,z))
		g.box(b,Vector3(0,rise,0),Vector3(w+.68,.218,.373),IRON,7)
		for s in [-1.,1.]:
			g.box(b,Vector3(0,rise*.5,s*d*.25),Vector3(w+.712,.245,d*.5/cos(pitch)+.572),roof,3,Vector3(s*pitch,0,0))
			# Raking barge boards frame a real gable with cut stone below.
			for k in 19:
				var cap:=rise*(k+.5)/19.
				g.box(b,Vector3(s*(w*.5-.128),cap,0),Vector3(.248,rise/19.+.021,d*(1.-(k+.5)/19.)),base,2 if usage=="chapel" else 1)
			for edge in [-1.,1.]:
				g.beam(b,Vector3(s*(w*.5+.201),rise,0),Vector3(s*(w*.5+.201),-.158,edge*(d*.5+.19)),.193,WALNUT,4)
			if rise>2.67:
				_window(b.rotated_local(Vector3.UP,s*PI*.5),Vector3(0,1.19,w*.5),.981,1.41,STONE,usage=="chapel")
			if usage in ["warehouse","gate","post"]:
				for j in [-1.,1.]:
					var pane:=b.translated_local(Vector3(j*w*.26,rise*.58,s*d*.25)).rotated_local(Vector3.RIGHT,s*pitch)
					g.box(pane,Vector3.ZERO,Vector3(2.641,.178,1.823),IRON,7)
					for k in [-1,1]:g.box(pane,Vector3(k*.62,.111,0),Vector3(1.106,.062,1.693),GLASS,7)
	if usage not in ["gate","mine","chapel","stone"]:
		var stack:=a.translated_local(Vector3((.31 if id%2 else -.33)*w,rise+.33,(depth-d)*.5+.61))
		g.box(stack,Vector3.ZERO,Vector3(1.218,3.19,.934),base,1)
		g.box(stack,Vector3(0,1.603,0),Vector3(1.45,.241,1.071),STONE)
		for j in [-1,1]:g.pole(stack,Vector3(j*.34,1.991,0),.349,.63,"743c2c",0,3)

func _front(t:Transform3D,w:float,h:float,floors:int,place:String,base:String,paint:String,id:int,side:int):
	var room:=Plan.PORTALS.has(place)
	var institutional:=place in ["desk","hall","chapel","post"]
	var trim:String="d2b993" if institutional else "a79379"
	var wall:String="817765" if place in ["hall","chapel"] else base
	var pat:=2 if place in ["hall","chapel","mine"] else 1
	var width:=1.47
	var spans:=maxi(2,roundi(w/4.))
	if room:
		for d in [-1.,1.]:
			g.box(t,Vector3(d*(w*.25+width*.5),1.99,-.16),Vector3(w*.5-width,3.98,.32),wall,pat)
		g.box(t,Vector3(0,3.67,-.16),Vector3(width*2,.62,.32),wall,pat)
	else:g.box(t,Vector3(0,1.99,-.16),Vector3(w,3.98,.32),wall,pat)
	g.box(t,Vector3(0,(h+3.96)*.5,-.095),Vector3(w,h-3.96,.19),wall,pat)
	for d in [-1.,1.]:
		var x:float=d*(w*.25+(width*.5 if room else 0.))
		var dx:=w*.5-(width if room else 0.)
		g.box(t,Vector3(x,.31,.035),Vector3(dx,.61,.19),"655e54",2)
		g.box(t,Vector3(d*(w*.5-.26),h*.5,.015),Vector3(.58,h,.41),trim,2)
		g.pole(t,Vector3(d*(w*.5-.74),h*.5,.28),.107,h,IRON,7)
	for y in [3.81,h-.32]:
		g.box(t,Vector3(0,y,.13),Vector3(w+.35,.24,.45),trim,2)
		g.box(t,Vector3(0,y+.168,.145),Vector3(w+.54,.1,.57),IRON,7)
	for col in spans:
		var x:float=(col+.5)*w/spans-w*.5
		for row in floors:
			var y:float=1.96+row*3.35
			if id==23 and side==1 and row<2:continue # external gallery and second-floor doors
			if row==0:
				if absf(x)<(3.5 if place!="" else 2.32):continue
				if side==0 and Plan.LOTS[id][6]=="shop" and x<0.:continue
				if place=="post" and x>9.:continue
				if place in ["hall","chapel"]:_window(t,Vector3(x,y+.16,0),1.68,2.36,trim,true)
				elif w>18. and col in [1,spans-2] and place=="" and (id+side+col)%3==0:_store(t,x,paint,BOARDS[(id+side+col)%BOARDS.size()])
				else:_window(t,Vector3(x,y,0),2.13,2.22,trim,false)
			else:
				var pointed:bool=institutional or (col==int(spans/2) and (id+side)%3==1)
				_window(t,Vector3(x,y,0),1.55,2.08,trim,pointed)
				if row==1 and (col+id)%4==0:_balcony(t,Vector3(x,4.17,0))
	if place!="":_entry(t,place)
	elif w==28.:_door(t,Vector3.ZERO,paint)

func _window(t:Transform3D,p:Vector3,w:float,h:float,trim:String,arch:bool):
	var a:=t.translated_local(p)
	g.box(a,Vector3(0,0,.047),Vector3(w+.22,h+.24,.155),DARK)
	g.box(a,Vector3(0,0,.14),Vector3(w,h,.058),GLASS,8)
	for d in [-1,1]:
		g.box(a,Vector3(d*(w*.5+.08),0,.164),Vector3(.14,h+.09,.165),trim)
		g.box(a,Vector3(0,d*(h*.5+.093),.197),Vector3(w+.57,.18,.39),trim)
	if arch:
		for d in [-1,1]:
			g.beam(a,Vector3(d*(w*.5+.2),h*.5+.21,.196),Vector3(0,h*.5+.71,.196),.16,trim,0,.23)
		g.box(a,Vector3(0,h*.5+.35,.179),Vector3(.23,.23,.21),GOLD,7,Vector3(0,0,PI*.25))
	g.detailed=true
	g.box(a,Vector3(0,0,.191),Vector3(.075,h,.065),WALNUT)
	for d in [-1,1]:
		g.box(a,Vector3(0,d*h*.166,.19),Vector3(w,.06,.056),WALNUT)
	g.detailed=false

func _balcony(t:Transform3D,p:Vector3):
	var a:=t.translated_local(p)
	g.box(a,Vector3(0,0,.49),Vector3(2.8,.21,1.18),STONE,2)
	g.box(a,Vector3(0,.95,1.),Vector3(2.77,.09,.09),IRON,7)
	for d in [-1,1]:
		g.box(a,Vector3(1.32*d,.95,.51),Vector3(.072,.082,1.),IRON,7)
	g.detailed=true
	for i in 11:g.pole(a,Vector3((i-5)*.264,.5,1.),.051,.9,IRON,7)
	g.detailed=false

func _door(t:Transform3D,p:Vector3,paint:String):
	var a:=t.translated_local(p)
	g.box(a,Vector3(0,1.48,.09),Vector3(2.06,2.96,.27),DARK)
	g.box(a,Vector3(0,1.406,.227),Vector3(1.72,2.8,.115),paint,4)
	for d in [-1,1]:
		g.box(a,Vector3(d*.99,1.51,.175),Vector3(.21,3.02,.29),STONE)
		for h in [.76,2.07]:
			g.box(a,Vector3(d*.388,h,.315),Vector3(.63,1.03,.08),WALNUT,4)
			g.box(a,Vector3(d*.388,h,.37),Vector3(.51,.87,.044),paint if h<1. else GLASS,4 if h<1. else 8)
	g.box(a,Vector3(0,3.09,.21),Vector3(2.36,.24,.5),STONE)
	g.ball(a,Vector3(.13,1.1,.43),Vector3(.14,.14,.14),GOLD,7)

func _store(t:Transform3D,x:float,paint:String,title:String):
	var a:=t.translated_local(Vector3(x,0,0))
	g.box(a,Vector3(0,1.75,.12),Vector3(3.78,3.5,.36),paint,4)
	_window(a,Vector3(0,1.67,.31),2.97,1.98,STONE,false)
	g.signboard(a,Vector3(0,3.27,.47),3.8,.62,title,paint)
	_awning(a,3.76,paint)

func _awning(t:Transform3D,w:float,paint:String):
	for i in 11:
		var c:String=paint if i%2==0 else "caba9c"
		g.box(t,Vector3((i-5)*w/11.,2.771,.899),Vector3(w/10.99,.086,1.64),c,0,Vector3(.277,0,0))
		g.box(t,Vector3((i-5)*w/11.,2.4,1.676),Vector3(w/10.99,.31,.079),c)

func _entry(t:Transform3D,key:String):
	var title:String={"desk":"MUNICIPAL ARCHIVE","hall":"GREYHAVEN  •  TOWN HALL","post":"ROYAL POST OFFICE","inn":"THE DROWNED LANTERN","chapel":"ST. VEIL","east":"Nº 3   •   EAST STREET","alley":"III   •   SERVICE","gate":"GREYHAVEN CANNERY","mine":"PIT   Nº  13"}[key]
	var c:String={"chapel":"452d38","hall":"23354a","inn":"652f2e","post":"743328","mine":"392f2d"}.get(key,"183d3e")
	if key=="mine" or key=="gate":
		g.box(t,Vector3(0,1.87,.099),Vector3(5.88,3.73,.36),DARK)
		for i in 17:
			g.box(t,Vector3((i-8)*.31,1.78,.32),Vector3(.109,3.54,.108),IRON if key=="gate" else WALNUT,7)
		for y in [.61,2.8]:g.box(t,Vector3(0,y,.39),Vector3(5.6,.17,.13),IRON,7)
		for side in [-1.,1.]:
			g.box(t,Vector3(side*2.91,2.,.34),Vector3(.62,4.,1.02),STONE,2)
			g.beam(t,Vector3(0,.24,.58),Vector3(side*2.8,3.21,.58),.16,"76503a",4)
	elif key in ["east","alley"]:
		_door(t,Vector3.ZERO,c)
		g.arch(t,Vector3(0,2.16,.163),1.175,.22,STONE,.36)
	else:
		for side in [-1.,1.]:
			g.box(t,Vector3(side*1.67,1.64,.125),Vector3(.42,3.28,.63),STONE,2)
			g.box(t,Vector3(side*1.67,.31,.16),Vector3(.67,.62,.73),STONE)
			g.box(t,Vector3(side*1.65,3.28,.15),Vector3(.72,.3,.78),STONE)
			g.box(t,Vector3(side*1.38,1.58,-1.01),Vector3(.16,3.16,1.44),WALNUT,4)
		g.arch(t,Vector3(0,3.21,.13),1.666,.29,STONE,.518)
	for s in [-1.,1.]:
		var p:=Vector3(2.51*s,2.376,.946)
		_sconce(t,p)
	g.signboard(t,Vector3(0,3.78 if key not in ["gate","mine"] else 4.12,1.075),5.99,.807,title,c)
	if key=="post":
		var a:=t.translated_local(Vector3(11.,0,0))
		g.box(a,Vector3(0,1.57,.215),Vector3(3.07,3.14,.62),WALNUT,4)
		g.box(a,Vector3(0,1.93,.55),Vector3(2.64,1.83,.06),DARK)
		for i in 7:g.box(a,Vector3((i-3)*.388,1.88,.6),Vector3(.063,1.8,.077),GOLD,7)
		g.box(a,Vector3(0,1.045,.62),Vector3(3.33,.16,1.14),"835840",4)
		g.signboard(a,Vector3(0,3.19,.52),3.81,.62,"SORTING WINDOW",c)
		town.block(Vector2(30,29.55),Vector2(3.38,1.12))
		g.pole(a,Vector3(-2.31,.74,1.),.76,1.48,"932727")
		g.pole(a,Vector3(-2.31,1.57,1.),.9,.27,"982c28",0,3)
		g.box(a,Vector3(-2.31,1.23,1.37),Vector3(.44,.117,.068),DARK)
		town.block(Vector2(27.69,30.),Vector2(.76,.76))
	elif key=="inn":
		_awning(t,5.45,c)

func _sconce(t:Transform3D,p:Vector3):
	g.box(t,p-Vector3(0,0,.28),Vector3(.09,.104,.61),IRON,7)
	g.pole(t,p,.32,.44,"ffbd60",9)
	g.pole(t,p+Vector3(0,.34,0),.51,.26,IRON,7,2)
	g.pole(t,p-Vector3(0,.241,0),.38,.08,IRON,7)
	for s in [-1,1]:g.box(t,p+Vector3(s*.155,0,0),Vector3(.042,.48,.05),IRON,7)
	town.light(t*p+Vector3(0,0,.24),1.7,4.7)

func _landmarks():
	# Steeple above the west nave. Recesses, surrounds and clocks are
	# modelled on all four faces, including the view back from the sea.
	_tower(g.at(-19.,42.),true)
	_tower(g.at(-19.,25.),false)
	for x in [-28.,-10.]:
		var t:Transform3D=g.at(x,42.)
		g.pole(t,Vector3(0,15.,0),3.8,7.,"817766",2)
		g.pole(t,Vector3(0,18.41,0),4.14,.62,STONE,2)
		g.pole(t,Vector3(0,21.69,0),4.37,6.26,ROOF,7,2)
		g.pole(t,Vector3(0,24.91,0),.11,1.32,GOLD,7)
	for id in Plan.PORTALS:
		var f=Plan.PORTALS[id]
		var t:Transform3D=g.at(f[0],f[1],f[2])
		var c:String={"chapel":"663842","post":"922d26","desk":"14493f","hall":"263857","inn":"6c452d"}[id]
		for side in [-1,1]:
			# A hanging blade can be read on approach along the street.
			var x:float=side*4.799
			g.beam(t,Vector3(x,4.12,0),Vector3(x,4.12,2.46),.097,IRON,7)
			g.beam(t,Vector3(x,4.58,0),Vector3(x,4.12,.91),.074,IRON,7)
			for z in [.564,2.14]:g.pole(t,Vector3(x,3.933,z),.042,.46,GOLD,7)
			var a:=t.translated_local(Vector3(x,3.239,1.353)).rotated_local(Vector3.UP,PI*.5)
			var title:String={"chapel":"CHAPEL","hall":"TOWN HALL","post":"POST","desk":"ARCHIVE","inn":"INN"}[id]
			g.signboard(a,Vector3.ZERO,2.019,.853,title,c)
			g.signboard(a.rotated_local(Vector3.UP,PI),Vector3(0,0,.001),2.019,.853,title,c)
			var x2:=x*.631
			var banner:=t.translated_local(Vector3(0,-1.62 if id in ["post","inn"] else 0.,0))
			g.box(banner,Vector3(x2,6.83,.56),Vector3(1.065,4.875,.091),c)
			for y in [4.57,4.71,9.072]:g.box(banner,Vector3(x2,y,.617),Vector3(1.028,.046,.021),GOLD,7)
			for j in 2:g.box(banner,Vector3(x2,6.5,.638+j*.013),Vector3(.547-j*.176,.547-j*.176,.046),GOLD if j==0 else c,0,Vector3(0,0,PI*.25))
			# Repeated buttress and lancet details only on the civic pair.
			if id in ["hall","chapel"]:
				for ix in [1.959,6.016,10.0]:
					var p:=Vector3(side*ix,0,.317)
					if id=="hall":
						g.pole(t,p+Vector3(0,5.39,0),.674,10.78,"c2ad8a",2)
						for y in [.3,3.597,10.489]:g.pole(t,p+Vector3(0,y,0),.998,.556,STONE,2)
					else:
						g.box(t,p+Vector3(0,5.621,0),Vector3(.652,11.24,.843),"736d60",2)
						g.box(t,p+Vector3(0,1.132,.259),Vector3(.803,2.28,1.03),STONE,2)
						g.pole(t,p+Vector3(0,12.582,0),1.23,2.82,ROOF,3,2)
					var pt:=t*p
					town.block(Vector2(pt.x,pt.z),Vector2(.775,1.26))
		if id=="chapel":
			_oculus(t,Vector3(0,8.63,.36))
		if id in ["post","desk"]:
			g.box(t,Vector3(0,4.59,.615),Vector3(6.252,.202,1.55),c,4)
			for i in 7:g.box(t,Vector3((i-3)*.866,4.82,.977),Vector3(.117,.21,.168),GOLD,7)
	# The east cannery and the sealed pit mark the cape road.
	for i in 3:
		var t:Transform3D=g.at(55.+i*6.143,-47.+i*2.)
		var h:=26.+i*3.7
		g.pole(t,Vector3(0,h*.5,0),3.835,h,"834533",1,3)
		for y in [h-3.25,h-1.41,h-.42]:g.pole(t,Vector3(0,y,0),2.73,.66,"463e37",2)
	var rig:Transform3D=g.at(56,-63.)
	for d in [-1,1]:
		for s in [-1,1]:
			g.beam(rig,Vector3(s*4.3,7.,d*3.),Vector3(s*.927,21.,d*1.466),.49,WALNUT,4)
			g.beam(rig,Vector3(s*4.3,8.7,d*3.),Vector3(-s*1.44,17.99,d*1.863),.29,WALNUT,4)
	g.box(rig,Vector3(0,19.2,0),Vector3(4.197,.46,4.),IRON,7)
	g.part(1,rig,Vector3(0,21.48,0),Vector3(4.25,.422,4.25),IRON,7,Basis(Vector3.RIGHT,PI*.5))
	for i in 8:
		g.beam(rig,Vector3(0,21.48,.23),Vector3(cos(i*PI*.25)*1.92,21.48+sin(i*PI*.25)*1.92,.23),.104,GOLD,7)

func _oculus(t:Transform3D,p:Vector3):
	var a:=t.translated_local(p)
	for j in 3:
		var d:float=4.08-j*.36
		g.part(1,a,Vector3(0,0,.137*j),Vector3(d,.277,d),[STONE,DARK,"674050"][j],8 if j==2 else 0,Basis(Vector3.RIGHT,PI*.5))
	for i in 12:
		var ring:=a.rotated_local(Vector3.BACK,PI*i/6.)
		g.beam(ring,Vector3(0,0,.432),Vector3(0,1.76,.432),.063,STONE)
		g.ball(ring,Vector3(.287,1.147,.439),Vector3(.311,.563,.077),"d5a45a" if i%2 else "723e40",7)
	g.ball(a,Vector3(0,0,.47),Vector3(.8,.8,.134),GOLD,7)

func _tower(t:Transform3D,spire:bool):
	var h:=24.3 if spire else 20.47
	var roof:="344048" if spire else "305651"
	var stone:="766957" if spire else "a08d74"
	g.box(t,Vector3(0,h*.5+4.,0),Vector3(6.22,h-8.,6.22),stone,2)
	for y in [14.51,h-5.6,h-.82,h-.27]:
		g.box(t,Vector3(0,y,0),Vector3(6.88,.375,6.88),STONE,2)
	for i in 4:
		var a:=t.rotated_local(Vector3.UP,i*PI*.5)
		g.box(a,Vector3(2.934,17.3,2.934),Vector3(.831,14.68 if spire else 9.,.831),stone,2)
		g.pole(a,Vector3(2.934,h+1.49,2.934),1.144,3.502,roof,7,2)
		if spire:
			for x in [-1.05,1.05]:
				g.box(a,Vector3(x,h-3.59,3.133),Vector3(1.52,3.406,.151),DARK)
				for j in 7:g.box(a,Vector3(x,h-4.954+.47*j,3.251),Vector3(1.622,.216,.174),WALNUT,4,Vector3(.531,0,0))
				g.arch(a,Vector3(x,h-1.912,3.19),.89,.216,STONE)
		else:
			for j in 3:
				var w:float=4.527-j*.29
				g.part(1,a,Vector3(0,h-3.256,3.13+j*.101),Vector3(w,.196,w),[IRON,GOLD,"e8bc70"][j],9 if j==2 else 0,Basis(Vector3.RIGHT,PI*.5))
			var dial:=a.translated_local(Vector3(0,h-3.256,3.483))
			for j in 12:
				g.box(dial.rotated_local(Vector3.BACK,j*PI/6.),Vector3(0,1.635,0),Vector3(.12,.442,.081),DARK)
			g.ball(dial,Vector3(0,0,.227),Vector3(.314,.314,.189),DARK)
			town.clock_face(dial)
	var height:=12.7 if spire else 6.57
	g.pole(t,Vector3(0,h+height*.5,0),8.43,height,roof,7,2)
	g.pole(t,Vector3(0,h+height+.613,0),.163,2.265,GOLD,7)
	g.ball(t,Vector3(0,h+height-.1,0),Vector3(.694,.694,.694),GOLD,7)
	if spire:g.box(t,Vector3(0,h+height+.924,0),Vector3(1.245,.145,.149),GOLD,7)

