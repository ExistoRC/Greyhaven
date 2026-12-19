extends RefCounted

const G = preload("res://study/form.gd")
# Horizontal sections of the skull in millimetres above the base of the chin.
# [height, half breadth, centre, distance to front, distance to occiput]
const PROFILE = [
	[3, 4, 83, 8, 9], [7, 24, 83, 29, 35], [14, 38, 76, 48, 58],
	[23, 50, 60, 68, 68], [38, 67, 42, 86, 82], [52, 78, 31, 101, 92],
	[78, 87, 21, 112, 107], [110, 100, 16, 119, 120], [127, 102, 14, 119, 125],
	[146, 102, 12, 122, 132], [162, 102, 11, 127, 134], [177, 103, 11, 126, 132],
	[200, 104, 11, 121, 127], [230, 97, 9, 109, 115], [255, 80, 7, 87, 96],
	[276, 53, 5, 59, 63], [289, 3, 4, 4, 4]
]
var cranium: Node3D
var blush := G.mat("bd7251")
var skin := G.mat("d59465")
var umber := G.mat("502717")
var crease := G.mat("8e5138")
var shades := [G.mat("2c1814",.92), G.mat("3c2217",.94), G.mat("502a19",.94), G.mat("6b3821",.96)]
var flecks := [G.mat("c07b53"), G.mat("bd7450"), G.mat("a95633")]

func section(h: float) -> Vector4:
	var k := 0
	while k<PROFILE.size()-2 and h>PROFILE[k+1][0]:
		k+=1
	var a: Array = PROFILE[k]
	var b: Array = PROFILE[k+1]
	return Vector4(a[1],a[2],a[3],a[4]).lerp(Vector4(b[1],b[2],b[3],b[4]),inverse_lerp(a[0],b[0],h))

func bell(a: float,b: float) -> float:
	return exp(-a*a-b*b)

func z_detail(x: float,y: float) -> float:
	var a := absf(x)
	var z := 6.5*bell((a-60)/26,(y-110)/20) - 4*bell((a-68)/21,(y-67)/19)
	z += 4.0*bell((a-46)/28,(y-159)/10) - 9.8*bell((a-44)/23,(y-137)/13)
	z += 13*bell(x/13,(y-123)/32) + 21*bell(x/15,(y-95)/13)
	z += 11*bell((a-15)/8,(y-89)/7) - 2.3*bell(x/4,(y-73)/7)
	z += 3*bell(x/33,(y-57)/16) + 3.0*bell(x/21,(y-48)/4)
	z += 3*bell((a-7)/13,(y-58)/4) - 2.3*bell(x/18,(y-37)/4)
	z -= 2.1*bell((a-36)/5,(y-58)/7)
	return z

func at(x:float, y:float, lift:=0.0) -> Vector3:
	var s := section(y)
	var z := s.y + s.z * pow(maxf(0,1.0-pow(absf(x)/s.x,2.0)),.39) + z_detail(x,y) + lift
	return Vector3(x,y+1500,z)*.001

func flush(x:float,y:float) -> Color:
	var a := absf(x)
	var c := Color("d8a077")
	c = c.lerp(Color("c36747"), .82*bell((a-59)/29,(y-102)/20)+.76*bell(x/20,(y-93)/15))
	c = c.lerp(Color("8c4b39"), .65*bell((a-42)/30,(y-138)/15)+.48*bell((a-12)/18,(y-83)/5))
	c = c.lerp(Color("c3705c"), .88*bell(x/32,(y-53)/7))
	c = c.lerp(Color("986445"), .42*smoothstep(68,105,a)+.36*(1.0-smoothstep(10,38,y)))
	return c.lerp(Color("905138"),.38*smoothstep(163,195,y))

func sculpt(parent: Node3D) -> void:
	cranium = parent
	var grid := []
	var colors := PackedColorArray()
	for y in range(3,290,2):
		var points := []
		var s := section(y)
		for j in 168:
			# More resolution over the brow, lips and nose than at the back.
			var t := PI*(float(j)/84.0-1.0)
			var a := t*(.55+.45*absf(t)/PI)
			var x := sin(a)*s.x
			if cos(a)>=0:
				points.append(at(x,y))
				colors.append(flush(x,y))
			else:
				points.append(.001*Vector3(x,1500+y,s.y+s.w*cos(a)))
				colors.append(Color("bc7c59"))
		grid.append(points)
	var clay := G.mat("ffffff",.85)
	clay.vertex_color_use_as_albedo=true
	clay.vertex_color_is_srgb=true
	G.patch(parent,clay,grid,true,false,colors)
	var eyes := Node3D.new()
	eyes.name="Open"
	parent.add_child(eyes)
	var reading := Node3D.new()
	reading.name="Reading"
	reading.visible=false
	parent.add_child(reading)
	var closed := Node3D.new()
	closed.name="Closed"
	closed.visible=false
	parent.add_child(closed)
	for side in [-1,1]:
		ear(side)
		cranium = eyes
		eye(side)
		cranium = reading
		eye(side,true)
		cranium = parent
		var shut := []
		var sizes := []
		for j in 21:
			var u := j*.1-1.
			shut.append(at(side*(42+22*u),134.+u*1.3-3.1*(1.-u*u),.8))
			sizes.append(.00038+.0013*(1.-u*u))
		G.tube(closed,umber,shut,sizes,8)
		G.oval(parent,G.mat("773b2a"),at(side*12,85,.5),Vector3(.005,.0016,.0012),Vector3(.42,.28*side,side*.20),12)
	mouth()
	freckles()
	curls()

func ear(side: int) -> void:
	var center := Vector3(.101*side,1.616,.005)
	G.oval(cranium,blush,center,Vector3(.018,.036,.019),Vector3(-.20,.15*side,-side*.19))
	G.oval(cranium,crease,center+Vector3(.011*side,.004,.008),Vector3(.009,.021,.009),Vector3(-.22,0,-side*.2))
	var rim := []
	var radii := []
	for j in 18:
		var a := j*.26-.66
		rim.append(center+Vector3((10+9*cos(a))*side,5+26*sin(a),10-6*sin(a))*.001)
		radii.append(.001+sin(PI*j/17)*.003)
	G.tube(cranium,skin,rim,radii)

func eye(side: int, reading := false) -> void:
	var grid := []
	var colors := PackedColorArray()
	var edge := []
	var lower := []
	var fold := []
	var brow := []
	var width := []
	var arch := []
	for k in 17:
		var row := []
		for i in 45:
			var t := i/44.0
			var u := 2*t-1
			var shape := pow(sin(PI*t),.82)
			var x := side * (42+22*u)
			var yc := 135+1.3*u
			var y := yc + shape*lerpf(-5.4,3.2 if reading else 8.2,k/16.)
			var b := 1.25+4.7*(1-u*u)+1.6*shape*sin(k*PI/16)
			row.append(at(x,y,b))
			var r := Vector2(x-(41.5*side-.9),y-(131. if reading else 135.7)).length()
			var c := Color("f2dfc2").lerp(Color("a77660"), .6*absf(u)+.3*k/16)
			if r<8.6:
				c = Color("283536")
				if r<7.5: c=Color("6c9998").lerp(Color("254047"),smoothstep(131,141,y))
				if r<4.3: c=Color("182125")
			colors.append(c)
			if k==16:
				edge.append(at(x,y,b+.8))
				lower.append(at(x,yc-5.4*shape,b-.1))
				fold.append(at(x,y+6*shape+1,.5))
				brow.append(at(side*(18+t*57),158-4.5*t+7.7*sin(t*PI*.96)+side*1.3,.68))
				width.append(.00022+.00146*shape)
				arch.append(.00032+.0046*pow(sin(PI*pow(t,.73)),.75))
		grid.append(row)
	var vitreous := G.mat("ffffff",.66)
	vitreous.vertex_color_use_as_albedo=true
	vitreous.vertex_color_is_srgb=true
	G.patch(cranium,vitreous,grid,false,false,colors)
	var cheek := []
	for i in lower.size():
		var p: Vector3 = lower[i]
		cheek.append(at(p.x*1000,p.y*1000-1500-5.5*sin(i*PI/44),-.45))
	G.patch(cranium,skin,[cheek,lower])
	G.patch(cranium,blush,[edge,fold])
	G.tube(cranium,blush,lower,width,8)
	G.tube(cranium,crease,fold,width.map(func(v):return v*.5),8)
	G.tube(cranium,umber,edge,width,8)
	if not reading:
		G.tube(cranium.get_parent(),shades[0],brow,arch,9)
	var shine := G.mat("fff6dc")
	shine.emission_enabled = true
	shine.emission = Color("fff4cc")
	G.oval(cranium,shine,at(side*40-4,134.7 if reading else 139.,7.7),Vector3.ONE*.0016,Vector3.ZERO,8)

func mouth() -> void:
	var lips := []
	var line := []
	var top := []
	var width := []
	for i in 41:
		var u := i/20.0-1
		var y := 53.7+2.5*u*u+1.3*u-.88*exp(-u*u*23)
		var x := u*35.8
		line.append(at(x,y,1.8))
		top.append(at(x,y+1+2*(1-u*u),1.15))
		lips.append(at(x,y-2.4*(1-u*u),1.2))
		width.append(.0003+.00124*(1-u*u))
	G.tube(cranium,G.mat("c47e60"),lips,width.map(func(v):return v*1.8))
	G.tube(cranium,G.mat("a9604c"),top,width.map(func(v):return v*1.5))
	G.tube(cranium,G.mat("683123"),line,width.map(func(v):return v*.71))

func freckles() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed=18971029
	for i in 122:
		var x := rng.randf_range(-81,81)
		var y := 111.0+rng.randfn(0,7.4)-absf(x)*.08
		var r := rng.randf_range(.40,1.52)
		G.patch(cranium,flecks[i%3],[
			[at(x-.5*r,y-.8*r,.38),at(x+.5*r,y-.8*r,.38)],
			[at(x-r,y,.38),at(x+r,y,.38)],
			[at(x-.5*r,y+.82*r,.38),at(x+.5*r,y+.82*r,.38)]
		])

# Curved, tapered locks in overlapping tiers, each with a finer sunlit strand.
func lock_of_hair(ctrl: Array, thickness:float, index:int) -> void:
	var path := []
	var glint := []
	var radii := []
	for i in range(ctrl.size()-1):
		for j in 4:
			var a: Vector3 = ctrl[i]
			var p := a.cubic_interpolate(ctrl[i+1],ctrl[maxi(i-1,0)],ctrl[mini(i+2,ctrl.size()-1)],j*.25)
			var t := (i+j*.25)/(ctrl.size()-1)
			var r := thickness*(.55+.46*sin(t*PI))*(1.0-smoothstep(.59,1.0,t))
			var axis := Vector3(p.x,.0,p.z-12).normalized()
			path.append(p*.001)
			glint.append((p+axis*r*.93+Vector3.UP*r*.28)*.001)
			radii.append(r*.001)
	G.tube(cranium,shades[index%3],path,radii,9)
	G.tube(cranium,shades[2+index%2],glint,radii.map(func(v):return v*.126),6)

func curls() -> void:
	G.loft(cranium,shades[0],[[1.57,.053,.035,0,-.064],[1.59,.083,.058,0,-.057],
		[1.64,.108,.09,0,-.04],[1.68,.12,.122,0,-.021],[1.718,.119,.144,0,.003],
		[1.766,.107,.124,0,.005],[1.787,.076,.087]],48)
	var rng := RandomNumberGenerator.new()
	rng.seed=1897
	for i in 32:
		var a := i*TAU/32+.043
		var front := clampf((cos(a)-.34)/.51,0,1)
		var length_mm := lerpf(127,50,front)+rng.randf_range(-11,11)
		var twist := 1 if (i%4==0 or sin(a)<0) else -1
		var controls := []
		for s in [[0,0,0],[5,.38,.12],[15,.65,.08],[15,.85,-.045],[7,1,.04],[14,.99,.17],[21,.88,.19]]:
			var b: float = a+twist*s[2]
			var w: float = s[0]-s[1]*8-7*front*(1.0-s[1])
			controls.append(Vector3((111+w)*sin(b),1735-length_mm*s[1],11+(122+w)*cos(b)))
		lock_of_hair(controls,rng.randf_range(9,13),i)
	for i in 15:
		var a := (i-7)*.213+PI
		var controls := []
		for s in [[0,1733,0],[10,1698,.095],[14,1670,.18],[15,1645,.07],[13,1635,-.01],[19,1645,-.10]]:
			var b: float = a+s[2]
			controls.append(Vector3((109+s[0])*sin(b),s[1]+rng.randf_range(-7,7),6+(125+s[0])*cos(b)))
		lock_of_hair(controls,13,i)
	for i in 16:
		var a := (i+.32)*TAU/16
		var controls := []
		for s in [[0,1736,.0],[16,1715,-.15],[20,1700,-.02],[14,1693,.14],[12,1701,.21],[16,1709,.15]]:
			var b: float = a+s[2]
			var y: float = s[1]-maxf(0,.5-cos(a))*15+rng.randf_range(-3,3)-6
			controls.append(Vector3((111+s[0])*sin(b),y,11+(124+s[0])*cos(b)))
		lock_of_hair(controls,9.5,i+1)
	lock_of_hair([Vector3(-55,1720,122),Vector3(-28,1694,141),Vector3(2,1691,144),
		Vector3(10,1677,140),Vector3(0,1669,139),Vector3(-12,1677,138)],9,1)
