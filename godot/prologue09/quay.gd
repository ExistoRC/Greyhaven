extends "res://prologue09/workshop.gd"

var sea
var beacon
var bell
var tongue
var slab
var edmund
var noah
var rain=[]
var boats=[]
var lantern
var sand
var gulls=[]
var far_light
var lamp_axis

func build():
	sea=water(self,-.64,120.,.169)
	for j in 36:
		var z=5.64-j*.425
		box(self,[oak,walnut,teak][rng.randi()%3],Vector3(0,-.061,z),Vector3(4.05,.124,.411))
	for s in [-1,1]:
		for i in 8:
			var z=5.-2.*i
			cylinder(self,walnut,Vector3(1.884*s,.024,z),.119,2.01,.106,14)
			for k in 2:
				ring(self,bronze,Vector3(1.884*s,.719+.046*k,z),.113,.01)
			if i==7:continue
			for k in 2:
				var points=[]
				for j in 12:
					points.append(Vector3(1.884*s,.377+.456*k-.17*sin(PI*j/11.),z-2.*j/11.))
				cord(self,walnut,points,.025)
	# A fixed horizon of low warehouses, lit dormers and chimneys.
	var glass=glow("f6b45e",.88)
	var plaster=finish("746756",.91,0.,3)
	box(self,rock,Vector3(0,.081,-25.4),Vector3(58.,1.63,7.36))
	for side in [-1,1]:
		# Stone revetments break up the line between the tide and the warehouses.
		for j in 18:
			G.oval(self,rock,Vector3((3.6+1.32*j)*side,-.416,-18.74+sin(5.*j)),Vector3(1.44,.83,.99),Vector3(j*.2,j*.37,.27),10)
		for j in 5:
			G.oval(self,coal,Vector3(side*11.74+4.*j,-.84,-36.),Vector3(7.6,3.6+2.25*sin(j),5.3),Vector3(0,.18,j*.63),9)
	for j in 12:
		var x=-25+j*4.76
		if abs(x)<6.:continue
		var z=-21.-rng.randf_range(0.,6.)
		var height=rng.randf_range(4.,8.8)
		box(self,plaster,Vector3(x,height*.5-1.,z),Vector3(4.74,height,5))
		box(self,rock,Vector3(x,height-1.,z),Vector3(5.,.43,5.4))
		for s in [-1,1]:
			box(self,coal,Vector3(x,height-.195,z+s*1.4),Vector3(4.98,.18,3.21),Vector3(.468*s,0,0))
			box(self,walnut,Vector3(x+2.18*s,height*.5-1.,z+2.6),Vector3(.152,height,.143))
		cylinder(self,rust,Vector3(x-.54,height,z),.45,4.8,.29,12)
		for i in 8:
			var window=Vector3(x-1.65+1.1*(i%4),height-2.36-floori(i/4.)*1.59,z+2.51)
			box(self,glass if i%4 else coal,window,Vector3(.54,1.,.119))
			box(self,black,window+Vector3(0,0,.074),Vector3(.062,1.081,.069))
			box(self,black,window+Vector3(0,.081,.074),Vector3(.63,.051,.019))
	# A hand-operated crane worked into the distant waterline.
	var hoist=pivot(self,Vector3(-5.,.18,-15.6))
	for side in [-1,1]:
		rod(hoist,walnut,Vector3(side*1.4,0,0),Vector3(0,6.7,0),.11)
	rod(hoist,walnut,Vector3(-1.42,1.02,0),Vector3(4.54,5.62,0),.147)
	rod(hoist,iron,Vector3(0,6.62,0),Vector3(4.54,5.62,0),.031)
	rod(hoist,iron,Vector3(4.48,5.62,0),Vector3(4.48,2.62,0),.024)
	ring(hoist,iron,Vector3(4.48,2.52,0),.13,.035,PI/2)
	var tower=pivot(self,Vector3(4.76,-.78,-17.2))
	for i in 8:
		G.oval(tower,coal,Vector3(sin(i*PI/4)*1.38,.18,cos(i*PI/4)*1.38),Vector3(1.16,.92,1.09),Vector3(.4,.4*i,.2),10)
	G.loft(tower,marble,[[-.34,1.57,1.57],[.22,1.52,1.52],[.45,1.28,1.28],[6.9,.79,.79],[7.1,1.07,1.07],[7.24,1.16,1.16]])
	for j in 3:cylinder(tower,rust,Vector3.UP*(1.8+j*1.62),1.22-.123*j,.37,1.195-.123*j)
	cylinder(tower,iron,Vector3.UP*8.89,1.04,.77,.13)
	beacon=cylinder(tower,pale,Vector3.UP*7.856,.61,1.26)
	for k in 8:
		rod(tower,iron,Vector3(sin(k*PI/4),7.23,cos(k*PI/4)),Vector3(sin(k*PI/4),8.5,cos(k*PI/4)),.066)
	ring(tower,iron,Vector3.UP*7.6,1.02,.027)
	for k in 3:
		box(tower,iron,Vector3(0,1.74+1.56*k,1.14-.1*k),Vector3(.23,.42,.17))
		box(tower,glass,Vector3(0,1.74+1.56*k,1.22-.1*k),Vector3(.148,.33,.047))
	lamp_axis=pivot(tower,Vector3.UP*7.86)
	far_light=SpotLight3D.new()
	lamp_axis.add_child(far_light)
	far_light.spot_range=36.
	far_light.spot_angle=14.
	far_light.light_energy=13.
	far_light.light_color=Color("ffe7bf")
	far_light.rotation.x=-.27
	for j in 3:
		var ship=pivot(self,Vector3([-6.,7.,-10.][j],-.56,-8.2+j*3.7))
		ship.rotation.y=.36+j*.94
		boats.append(ship)
		G.loft(ship,walnut,[[-.67,1.62,.48],[.06,2.67,.98],[.61,3.02,1.08]],22)
		G.loft(ship,bronze,[[.53,3.05,1.111],[.63,3.091,1.129]],22)
		rod(ship,oak,Vector3.ZERO,Vector3(.07,6.,0),.075)
		rod(ship,oak,Vector3(-1.98,4.91,0),Vector3(1.89,5.29,0),.049)
		for s in [-1,1]:
			rod(ship,black,Vector3(s*2.84,.56,0),Vector3(.07,5.81,0),.014)
			rod(ship,black,Vector3(0,.56,s*1.01),Vector3(.07,5.69,0),.012)
			box(ship,oak,Vector3(s*1.06,.94,0),Vector3(.78,.72,.95))
			box(ship,glass,Vector3(s*1.06,.96,.49),Vector3(.43,.27,.025))
	for i in 6:
		var bird=pivot(self)
		gulls.append(bird)
		for s in [-1,1]:
			rod(bird,coal,Vector3.ZERO,Vector3(.21*s,.085,0),.036)
			G.oval(bird,coal,Vector3(.359*s,.067,0),Vector3(.21,.028,.079),Vector3(0,.134,.2*s),9)
	var rain_mat=glow("75919b",.32)
	for k in 114:
		var p=Vector3(rng.randf_range(-3.49,3.49),0,rng.randf_range(-9.,1.4))
		rain.append(box(self,rain_mat,p,Vector3(.002,.16,.002),Vector3(.06,0,-.19)))
	make_bell()
	make_slab()
	lantern=lamp(self,Vector3(-1.448,.012,1.48))
	for i in 5:
		var hank=ring(self,teak,Vector3(1.32,.014+.028*i,-.68),.256+.013*i,.021)
		hank.scale.z=.71
		hank.rotation.y=-.34+.085*i
	cord(self,teak,[Vector3(1.46,.04,-.64),Vector3(1.342,.025,-.121),Vector3(1.62,.038,.136),Vector3(1.881,.16,.19)],.017)
	edmund=citizen(self,"edmund_vale","档案轮值官",47,Vector3(.147,.0,-3.1))
	noah=citizen(self,"noah","邮差",27,Vector3(.27,.0,-3.1))
	var bag=pivot(noah.torso)
	cord(bag,walnut,[Vector3(-.239,-.14,0),Vector3(-.116,.063,.18),Vector3(.012,.27,.149),Vector3(.168,.46,.02),Vector3(.165,.441,-.067),Vector3(-.139,.093,-.169),Vector3(-.229,-.14,0)],.023)
	box(bag,walnut,Vector3(-.223,-.182,.065),Vector3(.144,.289,.301))
	box(bag,oak,Vector3(-.292,-.128,.065),Vector3(.024,.158,.303))
	box(bag,brass,Vector3(-.309,-.178,.072),Vector3(.016,.035,.043))
	light(self,Vector3(-.94,2.39,1.22),"ffca85",1.12,4.6,true)
	light(self,Vector3(.69,1.63,-2.31),"9fccea",2.74,4.1)

func make_bell():
	var frame=pivot(self,Vector3(-1.157,0,-1.36))
	for s in [-1,1]:
		box(frame,walnut,Vector3(.581*s,1.45,0),Vector3(.14,2.97,.24))
		box(frame,bronze,Vector3(.581*s,2.37,0),Vector3(.152,.14,.26))
		box(frame,oak,Vector3(.581*s,.54,.403),Vector3(.116,1.35,.123),Vector3(-.671,0,0))
	box(frame,oak,Vector3(0,2.82,0),Vector3(1.61,.18,.39))
	bell=pivot(frame,Vector3(0,2.437,0))
	rod(bell,iron,Vector3(-.68,0,0),Vector3(.68,0,0),.047)
	box(bell,walnut,Vector3(0,-.031,0),Vector3(.59,.176,.26))
	var patina=finish("8c673f",.473,.53,3)
	G.loft(bell,patina,[[-.89,.419,.419],[-.861,.44,.44],[-.836,.439,.439],[-.806,.396,.396],[-.731,.332,.332],[-.595,.281,.281],[-.459,.262,.262],[-.338,.253,.253],[-.271,.243,.243],[-.231,.207,.207],[-.204,.154,.154],[-.178,.071,.071],[-.105,.071,.071]],52)
	for pair in [[-.842,.44],[-.747,.342],[-.335,.252],[-.312,.252]]:
		ring(bell,brass,Vector3.UP*pair[0],pair[1],.009)
	tongue=pivot(bell,Vector3(0,-.82,0))
	rod(tongue,iron,Vector3.ZERO,Vector3(0,-.294,0),.027)
	G.oval(tongue,black,Vector3(0,-.213,0),Vector3.ONE*.078)
	cord(tongue,wine,[Vector3(0,-.239,0),Vector3(.047,-.481,.016),Vector3(.091,-.746,.134)],.009)

func make_slab():
	slab=pivot(self,Vector3(.45,0,-2.383))
	for j in 3:box(slab,rock,Vector3(0,.081+.14*j,0),Vector3(1.81-.159*j,.167,.93-.14*j))
	box(slab,marble,Vector3(0,1.35,0),Vector3(1.28,1.91,.48))
	box(slab,rock,Vector3(0,2.29,0),Vector3(1.42,.144,.567))
	box(slab,black,Vector3(0,1.38,.255),Vector3(1.16,1.55,.044))
	for s in [-1,1]:
		box(slab,brass,Vector3(.535*s,1.38,.283),Vector3(.008,1.45,.018))
		box(slab,brass,Vector3(0,1.38+s*.724,.283),Vector3(1.076,.009,.018))
	lettering(slab,"IN  MEMORIAM",Vector3(0,1.939,.285),.095,"f6d495",false)
	lettering(slab,"XII    •    1884",Vector3(0,1.762,.285),.129,"f5da98",false)
	for i in 12:
		var x=-.24 if i<6 else .24
		var y=1.54-(i%6)*.128
		lettering(slab,["J. Wells","W. Hale","A. Kent","T. Shaw","L. Hall","Thomas Reed","H. Finn","B. Ford","E. Nash","C. Haig","G. Bell","M. Wynn"][i],Vector3(x,y,.285),.058,"ffda99",false)

func pose(key,t):
	sea.material_override.set_shader_parameter("seconds",t)
	lamp_axis.rotation.y=t*.91
	beacon.material_override.emission_energy_multiplier=1.62+1.17*sin(t*.91)
	for j in boats.size():
		boats[j].position.y=-.56+.081*sin(t*1.02+j)
		boats[j].rotation.z=.048*sin(t*1.28+j)
	for i in gulls.size():
		var bird=gulls[i]
		bird.position=Vector3(-14.+fposmod(t*1.74+1.19*i,28.),3.7+.69*sin(i*7.+t*.81),-12.+.51*i)
		bird.rotation.z=.09*sin(t*2.73+i)
	for k in rain.size():
		rain[k].position.y=4.46-fposmod(t*(4.9+.009*k)+k*1.273,5.38)
	bell.rotation.x=.339*sin(t*2.87)
	tongue.rotation.x=.59*sin(t*2.87-1.072)
	slab.visible=key=="stone"
	edmund.visible=key=="arrival"
	noah.visible=key=="post"
	if edmund.visible or noah.visible:
		var who=edmund if edmund.visible else noah
		var dt=t-(41. if edmund.visible else 77.)
		who.position=Vector3(.371+.07*sin(.82*dt),0,-5.4+dt*.974)
		who.pose(t,false,.5,sin(dt*6.76),"walk")
		who.head.rotation.y+=.51*smoothstep(3.96,5.37,dt)
		if edmund.visible:
			who.arms[1].rotation.x=-.17
			who.elbows[1].rotation.x=-1.186
		else:
			who.arms[0].rotation.x=-.13
			who.elbows[0].rotation.x=-.72
