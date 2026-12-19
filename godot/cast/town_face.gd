extends "res://cast/portraits.gd"

# Preserve the cast's facial anchors in millimetres. A finer sampling around
# eyes, nose, chin and lip allows a lighter mesh on the upper and rear skull.
var jaw_width:float
var chin:float
var bridge:float
var cheeks:float
var rng:=RandomNumberGenerator.new()
var male:bool
var years:int
var who:String
var beard:int

func section(h:float)->Vector4:
	var shape:=super.section(h)
	var strength:=1.-smoothstep(37.,128.,h)
	shape.x*=1.+strength*jaw_width
	shape.z+=chin*strength
	return shape

func z_detail(x:float,y:float)->float:
	return super.z_detail(x,y)+bridge*bell(x/17.,(y-108.)/28.)+cheeks*bell((absf(x)-58.)/25.,(y-88.)/25.)

func build(parent:Node3D,p:Dictionary,hat:bool):
	who=p.id
	rng.seed=hash("portrait/"+who)
	years=int(p.age)
	male=p.gender==1
	martha=years>49
	elaine=not male and years<32
	jaw_width=rng.randf_range(-.065,.09) if male else rng.randf_range(-.07,.02)
	chin=rng.randf_range(-2.,7.)
	bridge=rng.randf_range(-3.,7.)
	cheeks=rng.randf_range(-4.,6.)
	var base=Color(["39251d","673c25","302222","482317","8a5132","2a2322","996245"][rng.randi()%7])
	complexion=Color(["c0825b","bb815b","e1ac83","95603e","dfac8c","d69c78","b67455"][rng.randi()%7])
	iris=Color(["585c50","8b5c3d","383226","789494","809078"][rng.randi()%5])
	beard=(1+rng.randi_range(0,1)) if male and years>34 and rng.randi()%3!=0 else 0
	match who:
		"austin":
			base=Color("442519")
			iris=Color("674335")
			complexion=Color("ce9066")
			jaw_width=.22
			chin=10.
			cheeks=10.
			bridge=-1.
			beard=1
		"edward":
			base=Color("281c19")
			iris=Color("63402b")
			complexion=Color("daa079")
			jaw_width=.13
			chin=4.
			cheeks=-2.
			bridge=5.
		"hermann":
			base=Color("775644")
			complexion=Color("b9825d")
			iris=Color("8aacab")
			beard=2
			bridge=4.
			cheeks=-4.
		"agnes":
			base=Color("592d1a")
			complexion=Color("dcaa85")
		"samuel":beard=0
		"grace":
			base=Color("964730")
			complexion=Color("d7996c")
	base=base.lerp(Color("e0d7c6"),.68*smoothstep(41,73,years))
	for i in 4:
		shades[i].albedo_color=base.darkened(.48-.21*i) if i<3 else base.lightened(.12)
	blush.albedo_color=complexion.lerp(Color("984833"),.34)
	skin.albedo_color=complexion
	crease.albedo_color=complexion.darkened(.34)
	linework.albedo_color=complexion.darkened(.28)
	cranium=parent
	var grid:=[]
	var colors:=PackedColorArray()
	var steps:=64 if who in ["austin","edward","hermann"] else 48
	var heights:=[3,7,14,23,32,38,43,47,50,53,56,60,64,70,77,81,85,89,92,95,99,104,110,116,121,126,129,132,136,139,143,147,151,155,159,163,170,177,185,200,215,230,243,255,268,276,285,289]
	for y in heights:
		var s:=section(y)
		var pts:=[]
		for j in steps:
			var t:=PI*(2.*j/steps-1.)
			var ang:=t*(.48+.52*absf(t)/PI)
			var x:=sin(ang)*s.x
			if cos(ang)>0.:
				pts.append(at(x,y))
				colors.append(flush(x,y))
			else:
				pts.append(.001*Vector3(x,1500+y,s.y+s.w*cos(ang)))
				colors.append(complexion.darkened(.21))
		grid.append(pts)
	var clay:=G.mat("ffffff",.85)
	clay.vertex_color_use_as_albedo=true
	clay.vertex_color_is_srgb=true
	G.patch(parent,clay,grid,true,false,colors)
	var eyes:=Node3D.new()
	parent.add_child(eyes)
	eyes.name="Open"
	var shut:=Node3D.new()
	parent.add_child(shut)
	shut.name="Closed"
	for side in [-1,1]:
		cranium=eyes
		var before:=parent.get_child_count()
		eye(side)
		# The shared eye sculpt puts the brow outside the blink group. Shape the
		# same strip along the resident's brow ridge, preserving the eyelid mesh.
		if parent.get_child_count()==before+1 and parent.get_child(before) is MeshInstance3D:
			parent.get_child(before).free()
			eyebrow(parent,side)
		cranium=parent
		ear(side)
		G.oval(parent,crease,at(side*12,85,1.),Vector3(.005,.0016,.0012),Vector3(.42,.28*side,side*.20),8)
		var rim:=[]
		var radii:=[]
		for j in 12:
			var u:=j*2./11.-1.
			rim.append(at(side*(42+22*u),134.+u*1.3-3.*(1.-u*u),1.))
			radii.append(.0004+.0016*(1.-u*u))
		G.tube(shut,shades[0],rim,radii,5)
	mouth()
	if martha:
		for s in [-1,1]:
			line([Vector2(s*29,121),Vector2(s*40,116),Vector2(s*54,117),Vector2(s*62,122)],.0011)
			line([Vector2(s*21,90),Vector2(s*29,82),Vector2(s*38,64),Vector2(s*42,52)],.00096)
	if who in ["hermann","howe","ida","lin","frost"] or (years>53 and rng.randi()%4==1): spectacles()
	if not male:
		for side in [-1,1]:
			G.oval(parent,brass,Vector3(.105*side,1.588,.012),Vector3.ONE*.006,Vector3.ZERO,8)
	hair(hat)
	facial_hair()

func eyebrow(parent:Node3D,s:int):
	var start:=155.+float(hash(who+"forehead")%6)
	var tilt:=float(hash(who+"brow")%11)-5.
	var arc:=5.+float(hash(who+"arch")%4)
	var thick:=4.4 if male else 3.5
	match who:
		"austin":
			start=156.+3.*s
			tilt=2.
			arc=10.
			thick=5.4
		"edward":
			start=151.
			tilt=7.
			arc=5.5
			thick=5.2
		"hermann":
			start=154.
			tilt=3.
			arc=3.
			thick=5.6
		"nelly":
			start=157.+s*3.5
			tilt=-3.
			arc=8.
			thick=3.5
	var path:=[]
	var radii:=[]
	for i in 21:
		var t:=i*.05
		var x:=s*(16.+59.*t)
		var y:=start+tilt*t+arc*sin(t*PI)
		path.append(at(x,y,.9))
		radii.append(.00025+thick*.001*pow(maxf(0.,sin(PI*pow(t,.7))),.78))
	G.tube(parent,shades[1 if years>58 else 0],path,radii,8)
	if who in ["hermann","austin","nelly"]:
		for i in 2:
			var crease_points:=[]
			for j in 15:
				var x:=s*(14.+j*3.)
				crease_points.append(Vector2(x,175.+9.*i+.001*x*x+sin(x*.12)))
			var save:=cranium
			cranium=parent
			line(crease_points,.00057)
			cranium=save

func mouth():
	# A short, separate lip seam permits a reaction without rebuilding a head.
	var lip:=Node3D.new()
	lip.name="LowerLip"
	cranium.add_child(lip)
	var shade:=G.mat("522b25" if male else "672828")
	var top:=G.mat("ffffff")
	var bottom:=G.mat("ffffff")
	top.albedo_color=complexion.lerp(Color("832a26"),.61 if male else .76)
	bottom.albedo_color=complexion.lerp(Color("cb645d"),.36 if male else .66)
	var arc:=float(hash(who+"mouth")%11)*.58-3.2
	if who in ["edward","finch","arthur","samuel"]:arc=-3.
	if who in ["nelly","austin","agnes"]:arc=3.
	var width:=28.+float(hash(who+"width")%9)
	var upper:=[]
	var lower_line:=[]
	var seam:=[]
	var radius:=[]
	for i in 23:
		var f:=i/11.-1.
		var x:=f*width
		var y:=53.+arc*f*f+.93*f-.67*exp(-f*f*31.)
		var shape:=1.-f*f
		upper.append(at(x,y+3.*shape,1.52))
		lower_line.append(at(x,y-2.6*shape,1.66))
		seam.append(at(x,y,2.55))
		radius.append(.00034+.00267*shape)
	G.tube(cranium,top,upper,radius,7)
	G.tube(lip,bottom,lower_line,radius,7)
	G.tube(cranium,shade,seam,radius.map(func(r):return .46*r),6)
	G.patch(lip,shade,[seam,upper.map(func(pt):return pt+Vector3(0,.001,0))])

func hair(hat:bool):
	var thinning:=who=="austin" or (male and years>55 and not hat)
	G.loft(cranium,shades[0],[[1.563,.046,.026,0,-.07],[1.58,.069,.05,0,-.066],
		[1.629,.107,.09,0,-.037],[1.67,.111,.112,0,-.023],
		[1.716,.113,.132,0,-.008 if not thinning else -.027],
		[1.76,.087,.11,0,-.047 if thinning else .0],[1.769 if thinning else 1.79,.045,.064,0,-.043]],20)
	var split:=rng.randf_range(-52.,52.)
	if who=="edward":split=42.
	for side in [-1,1]:
		for k in 4:
			var f:=k*1./3.
			var flow:=[
				Vector3(split,1706+66*f,120-50*f),
				Vector3(side*46+split*.42,1724+68*f,132-81*f),
				Vector3(side*86,1710+61*f,102-79*f),
				Vector3(side*(100+11*sin(f*PI)),1680+68*f,66-22*f),
				Vector3(side*108,1653+64*f,5-25*f),
				Vector3(side*95,1619+53*f,-78),
				Vector3(side*19,1598+42*f,-112)]
			if thinning:
				flow=flow.slice(2)
				flow[0]=Vector3(side*81,1710+54*f,94-99*f)
			elif hat:
				flow=flow.slice(2)
			elif not male:
				flow[-2]=Vector3(side*106,1662+56*f,-58)
				flow[-1]=Vector3(-8,1672,-116)
			lock_of_hair(flow,15.+2.*sin(k),k%3)
		for k in 3:
			var h:=1650+rng.randf_range(-13,8)
			lock_of_hair([Vector3(104*side,1695,60-28*k),Vector3((113+3*k)*side,1679,54-29*k),
				Vector3((101+5*k)*side,h+2.,46-32*k),Vector3((97+6*k)*side,h-22.,51-33*k)],8.+k*2.,k)
	if not hat and not thinning:
		for i in 4:
			var x:=split-12.*i
			var dy:=sin(i*1.2)*12.
			lock_of_hair([Vector3(x-30,1766,78),Vector3(x-50,1750+dy,113),Vector3(x-33,1736,139),
				Vector3(x-3,1721+dy,143),Vector3(x+3,1692+dy,132),Vector3(x-15,1689+dy,137)],14.,i)
	if not male:
		var knot:=Vector3(0,rng.randf_range(1.617,1.704),-.123)
		G.oval(cranium,shades[0],knot,Vector3(.077,.075,.068),Vector3.ZERO,14)
		for i in 6:
			var t:=i*PI/6.
			G.oval(cranium,shades[1+i%2],knot,Vector3(.081,.023,.072),Vector3(0,0,t),12)
		if not hat:
			for side in [-1,1]:
				var curl:=[Vector3(99*side,1690,88),Vector3(108*side,1669,71),Vector3(99*side,1640,60),
					Vector3(107*side,1613,49),Vector3(111*side,1590,58),Vector3(105*side,1576,58)]
				if years>35:curl.resize(4)
				lock_of_hair(curl,6.3,side+1)
			for i in 3:
				G.oval(cranium,porcelain,Vector3(.103+.006*i,1.716-i*.006,.076-i*.012),Vector3.ONE*.005,Vector3.ZERO,8)

func facial_hair():
	if beard==2:
		G.loft(cranium,shades[0],[[1.447,.025,.02,0,.105],[1.477,.064,.047,0,.098],
			[1.506,.085,.058,0,.077],[1.532,.094,.064,0,.062]],18)
		for i in range(-4,5):
			var x:=i*17.
			lock_of_hair([Vector3(x,1538+9*abs(i),130-2*i*i),Vector3(x*1.15,1511,142-3*i*i),
				Vector3(x*.82-5*cos(i),1476,147-3*i*i),Vector3(x*.56,1442+8*abs(i),138-1.5*i*i)],15.,posmod(i,3))
	if beard==0:return
	for s in [-1,1]:
		var curl:=7. if who=="austin" else -8.
		var depth:=9. if who=="austin" else 0.
		for i in 3:
			lock_of_hair([Vector3(0,1572+i*3,135.+depth),Vector3(15*s,1565+i*4,145.+depth),
				Vector3(34*s,1559+i*3,134.+depth),Vector3(54*s,1558+i*3,116.+depth),
				Vector3(64*s,1561+curl,117.+depth),Vector3(62*s,1568+curl,120.+depth)],8.+i*.5,i)
