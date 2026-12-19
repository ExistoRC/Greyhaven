extends RefCounted

const P=preload("res://field09/pump_points.gd")
const GREEN="15403e"
const BRASS="cc9a4d"
const IRON="242f34"
const WHITE="e6d6ac"
const WOOD="683929"
const FRONT=Basis(Vector3.UP,PI)
const I=Transform3D.IDENTITY

func build(g)->void:
	var town=g.root
	var a:=Transform3D(FRONT,Vector3(67.,0.,-84.5))
	# The locked north entrance is on the opposite side of the dividing wall.
	g.box(a,Vector3(0,2.,.2),Vector3(4.91,4.,.38),IRON,7)
	for j in 17:
		g.box(a,Vector3((j-8)*.25,1.84,.405),Vector3(.231,3.68,.15),GREEN,4)
	for s in [-1.,1.]:
		g.box(a,Vector3(2.35*s,2.,.38),Vector3(.32,4.,.73),"82675b",2)
		g.beam(a,Vector3(2.55*s,0,.7),Vector3(2.55*s,3.7,.7),.18,BRASS,7,0.,true)
		g.beam(a,Vector3(2.55*s,3.7,.7),Vector3(2.1*s,4.15,.7),.18,BRASS,7,0.,true)
		g.box(a,Vector3(1.82*s,2.61,.72),Vector3(.34,.52,.3),"ffcd73",9)
		g.pole(a,Vector3(1.82*s,2.94,.72),.54,.16,IRON,7)
		g.box(a,Vector3(1.82*s,2.32,.72),Vector3(.45,.09,.42),IRON,7)
	g.box(a,Vector3(0,3.38,.49),Vector3(4.7,.88,.2),WOOD,4)
	g.signboard(a,Vector3(0,3.38,.61),4.56,.73,"PUMP  VI   /   NORTH",GREEN)
	g.box(a,Vector3(0,1.6,.53),Vector3(2.03,1.74,.11),BRASS,7)
	g.box(a,Vector3(0,1.6,.59),Vector3(1.94,1.65,.05),GREEN,7)
	g.signboard(a,Vector3(0,2.05,.63),1.72,.42,"C 7   ·   VI",GREEN)
	g.signboard(a,Vector3(0,1.02,.63),1.69,.29,"SPEAKING  TUBE",GREEN)
	for s in [-1.,1.]:
		g.beam(a,Vector3(.34*s,1.54,.68),Vector3(1.4*s,1.54,.68),.133,BRASS,7,0.,true)
		for i in 4:g.box(a,Vector3((.8+.065*i)*s,1.54,.68),Vector3(.032,.18,.18),"35799c",7)
		g.beam(a,Vector3(1.4*s,1.54,.68),Vector3(1.4*s,.05,.68),.133,BRASS,7,0.,true)
	var tube:=a.translated_local(Vector3(0,1.54,.68)).rotated_local(Vector3.RIGHT,PI*.5)
	g.pole(tube,Vector3.ZERO,.69,.18,BRASS,7)
	g.pole(tube,Vector3(0,.096,0),.564,.032,IRON,7)
	for i in range(-3,4):
		g.box(tube,Vector3(i*.063,.126,0),Vector3(.022,.04,.49-absf(i)*.049),BRASS,7)
	town.block(Vector2(67,-84.97),Vector2(5.52,1.04))
	town.light(Vector3(67,2.35,-86.2),1.8,5.)
	town.wall(P.WALL)
	var t:=Transform3D(Basis.IDENTITY,Vector3(P.WALL.get_center().x,0.,P.WALL.get_center().y))
	g.box(t,Vector3(0,1.11,0),Vector3(17,2.22,.34),"784037",1)
	g.box(t,Vector3(0,2.25,0),Vector3(17.3,.2,.55),"a88d70",2)
	for j in 7:
		var x:=float(j-3)*2.78
		g.box(t,Vector3(x,1.19,0),Vector3(.55,2.38,.65),"61372b",1)
		g.box(t,Vector3(x,2.42,0),Vector3(.72,.16,.83),"b29974",2)
	g.signboard(t,Vector3(4.1,1.61,.23),2.3,.65,"VI    >>>",GREEN)
	g.beam(t,Vector3(-7.6,.64,.48),Vector3(8.64,.64,.48),.135,BRASS,7,0,true)
	for x in [-7.5,-4.6,-1.8,1.,3.8,6.6,8.48]:
		g.box(t,Vector3(x,.64,.48),Vector3(.083,.24,.23),IRON,7)
	town.light(Vector3(71.5,2.6,-75.35),1.3,6.)

