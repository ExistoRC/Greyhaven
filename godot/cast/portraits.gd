extends "res://study/portrait.gd"

# The head shares Noah's anchor points and eyelid states. Profiles, expressions,
# skin tones and hair follow the individual portraits in public/art/faces.png.
var martha := false
var elaine := false
var doctor := false
var complexion: Color
var iris: Color
var brass := G.mat("c99550",.31,.64)
var linework := G.mat("9d634d")
var glint := G.mat("fff4dc")
var silver := G.mat("ab9380",.87)
var porcelain := G.mat("e7d6b3",.38)

func sculpt_for(parent:Node3D,id:String) -> void:
	martha = id=="martha"
	elaine = id=="elaine"
	doctor = id=="lucia"
	var palette: Array
	if martha:
		palette=["33231f","433433","574844","87766c"]
		complexion=Color("cc9270")
		iris=Color("845831")
	elif elaine:
		palette=["3c1d14","582b1b","783a21","a15b32"]
		complexion=Color("edb891")
		iris=Color("88933e")
	else:
		palette=["211918","34231f","46322d","654739"]
		complexion=Color("deaa87")
		iris=Color("885c36")
	for i in 4:
		shades[i]=G.mat(palette[i],.87)
	blush.albedo_color=complexion.lerp(Color("93463e"),.58)
	skin.albedo_color=complexion
	linework.albedo_color=complexion.darkened(.23)
	glint.emission_enabled=true
	glint.emission=Color("eed4a6")
	sculpt(parent)
	if doctor: spectacles()

func section(h:float) -> Vector4:
	var s := super.section(h)
	var jaw := 1.0-smoothstep(44,126,h)
	s.x *= 1.0+jaw*(.092 if martha else (-.058 if elaine else -.042))
	s.z += (1.-smoothstep(12,80,h))*(3.6 if martha else -.8)
	return s

func z_detail(x:float,y:float) -> float:
	var a := absf(x)
	var z := super.z_detail(x,y)
	if martha:
		z+=2.6*bell((a-57)/26,(y-111)/24)-1.8*bell((a-59)/23,(y-71)/29)
		z+=6.5*bell(x/14,(y-110)/36)+4.4*bell(x/16,(y-91)/9)
		z+=4.7*bell((a-23)/16,(y-153)/12)-2.*bell((a-9)/3,(y-166)/14)
		z-=2.6*bell((a-30+(y-74)*.43)/4,(y-72)/22)
		z+=2.0*bell((a-45)/16,(y-121)/5)
	elif elaine:
		z+=3.1*bell((a-58)/28,(y-90)/22)-4.2*bell(x/14,(y-113)/31)
		z-=2.2*bell((a-15)/9,(y-89)/7)
		z+=2.8*bell(x/20,(y-50)/11)
	else:
		z+=1.9*bell(x/10,(y-117)/35)-2.6*bell(x/14,(y-98)/8)
		z-=1.3*bell((a-39)/27,(y-128)/12)
		z+=5.3*bell((a-55)/29,(y-75)/29)+1.3*bell((a-10)/24,(y-48)/5)
	return z

func flush(x:float,y:float) -> Color:
	var a := absf(x)
	var c := complexion
	c=c.lerp(Color("c86a55"),.68*bell((a-63)/28,(y-101)/17)+.41*bell(x/19,(y-92)/13))
	c=c.lerp(Color("844637"),.52*bell((a-44)/29,(y-137)/17)+.42*bell((a-13)/18,(y-83)/4))
	c=c.lerp(Color("985c46"),.36*smoothstep(72,105,a)+.31*(1.-smoothstep(10,38,y)))
	if martha:
		c=c.darkened(.13*bell((a-29+(y-74)*.43)/4,(y-73)/17)+.09*bell((a-44)/24,(y-118)/6))
	return c.darkened(.25*smoothstep(170,219,y))

func eye(side:int,reading:=false) -> void:
	var whites := []
	var colors := PackedColorArray()
	var edge := []
	var lower := []
	var fold := []
	var brow := []
	var width := []
	var arch := []
	var upper := 6.0 if martha else (8.85 if elaine else 7.8)
	var centre := Vector2(side*41.+(-3.3 if martha else .2),136.1)
	if reading: centre.y=131.
	for k in 15:
		var row := []
		for i in 37:
			var t := i/36.
			var u := 2*t-1.
			var shape := pow(maxf(0,sin(PI*t)),.78)
			var x := side*(42.+(23. if elaine else 21.)*u)
			var yc := 135.+(2.25 if elaine else .67)*u
			var y := yc+shape*lerpf(-5.65,3.1 if reading else upper,k/14.)
			var b := 1.25+4.7*(1.-u*u)+1.6*shape*sin(k*PI/14)
			row.append(at(x,y,b))
			var r := Vector2(x,y).distance_to(centre)
			var c := Color("f4e6d0").lerp(Color("a56a58"),.55*absf(u)+.31*k/14.)
			if r<8.9:
				c=Color("321f1c")
				if r<7.45: c=iris.darkened(smoothstep(130,144,y)*.67)
				if r<4.55: c=Color("211b1c")
			colors.append(c)
			if k==14:
				edge.append(at(x,y,b+.74))
				lower.append(at(x,yc-5.65*shape,b-.12))
				fold.append(at(x,y+shape*(4. if martha else 6.)+1.5,.46))
				var yb := 155.+9.*sin(t*PI)-5.*t
				if martha: yb=150.+10.*t+3.7*sin(t*PI)+side*2.
				elif elaine: yb=155.+10.*sin(t*PI*.96)-2.*t+side*1.85
				else: yb=161.+5.*sin(t*PI)-8.*t+side*1.5
				brow.append(at(side*(16+59*t),yb,.55))
				width.append(.00034+(.0016 if elaine else .0012)*shape)
				arch.append(.00028+(.0048 if martha else .00365)*pow(maxf(0,sin(PI*pow(t,.72))),.71))
		whites.append(row)
	var vitreous := G.mat("ffffff",.63)
	vitreous.vertex_color_use_as_albedo=true
	vitreous.vertex_color_is_srgb=true
	G.patch(cranium,vitreous,whites,false,false,colors)
	var cheek := []
	for i in lower.size():
		var p:Vector3=lower[i]
		cheek.append(at(p.x*1000,p.y*1000-1500-5.7*sin(i*PI/36),-.45))
	G.patch(cranium,skin,[cheek,lower])
	G.patch(cranium,blush,[edge,fold])
	G.tube(cranium,blush,lower,width,7)
	G.tube(cranium,crease,fold,width.map(func(v):return v*.45),7)
	G.tube(cranium,shades[0],edge,width,7)
	if not reading:
		G.tube(cranium.get_parent(),shades[1 if martha else 0],brow,arch,9)
	G.oval(cranium,glint,at(centre.x-2.75,centre.y+2.75,7.81),Vector3.ONE*.00162,Vector3.ZERO,8)

func mouth() -> void:
	var top := []
	var line := []
	var lower := []
	var widths := []
	var red := G.mat("984f46" if martha else ("ad4140" if elaine else "aa544a"))
	var light := G.mat("c97f64" if martha else ("da7062" if elaine else "cf7868"))
	for i in 37:
		var u:=i/18.-1.
		var x:=u*(34. if martha else 31.5)
		var m:=1.-u*u
		var y:=54.-1.2*exp(-u*u*28)
		if martha: y+=-5.5*u*u+1.3*u
		elif elaine: y+=-.8*u*u+.3*u
		else: y+=2.4*u*u+.91*u
		line.append(at(x,y,2.15))
		top.append(at(x,y+m*(2.65-1.1*exp(-u*u*61)),1.56))
		lower.append(at(x,y-m*2.87,1.53))
		widths.append(.00021+m*(.00142 if martha else (.00226 if elaine else .00214)))
	G.tube(cranium,light,lower,widths.map(func(v):return v*1.53))
	G.tube(cranium,red,top,widths.map(func(v):return v*1.51))
	G.tube(cranium,G.mat("672d29"),line,widths.map(func(v):return v*.55))

func line(points:Array,r:float) -> void:
	var path:=[]
	var widths:=[]
	for i in points.size():
		path.append(at(points[i].x,points[i].y,.45))
		widths.append(r*(.19+.81*sin(PI*i/(points.size()-1))))
	G.tube(cranium,linework,path,widths,6)

func freckles() -> void:
	if martha:
		for y in [173,183,191]:
			var furrow:=[]
			for i in 21:
				var x:float=(i-10)*4.
				furrow.append(Vector2(x,y+1.68*sin(x*.09)+.002*x*x))
			line(furrow,.00073)
		for s in [-1,1]:
			line([Vector2(s*9,154),Vector2(s*8,160),Vector2(s*9,166),Vector2(s*13,173)],.00091)
			line([Vector2(s*68,133),Vector2(s*72,131),Vector2(s*79,128)],.00083)
			line([Vector2(s*67,132),Vector2(s*71,127),Vector2(s*77,122)],.00068)
			line([Vector2(s*21,89),Vector2(s*27,83),Vector2(s*32,75),Vector2(s*37,66),Vector2(s*40,56),Vector2(s*39,48)],.00093)
			line([Vector2(s*30,121),Vector2(s*37,118),Vector2(s*46,117),Vector2(s*55,119),Vector2(s*61,123)],.00092)
	elif elaine:
		var rand_gen:=RandomNumberGenerator.new()
		rand_gen.seed=1823
		for i in 24:
			var x:=rand_gen.randf_range(30,73)*(-1 if i%2==0 else 1)
			var y:=rand_gen.randfn(106,5.)
			var r:=rand_gen.randf_range(.47,1.09)
			G.patch(cranium,flecks[0],[[at(x-r,y-r,.4),at(x+r,y-r,.4)],[at(x-r,y+r,.4),at(x+r,y+r,.4)]])
	for s in [-1,1]:
		G.oval(cranium,brass,Vector3(.106*s,1.591,.017),Vector3.ONE*.0054)
		if elaine:
			G.oval(cranium,porcelain,Vector3(.107*s,1.581,.017),Vector3(.0056,.008,.0056))

func cord(mat:Material,path:Array,radius:float) -> void:
	var widths:=[]
	widths.resize(path.size())
	widths.fill(radius)
	G.tube(cranium,mat,path,widths,8)

func spectacles() -> void:
	for side in [-1,1]:
		var ring := []
		for j in 49:
			var a:=TAU*j/48.
			ring.append(Vector3(side*(.047+.035*cos(a)),1.621+.027*sin(a),.151-.008*cos(a)))
		cord(brass,ring,.00163)
		G.oval(cranium,brass,Vector3(.083*side,1.621,.143),Vector3(.005,.003,.003))
		cord(brass,[Vector3(.083*side,1.621,.143),Vector3(.093*side,1.623,.138),
			Vector3(.108*side,1.634,.048),Vector3(.11*side,1.64,.009),Vector3(.11*side,1.63,-.006)],.0014)
	var bridge:=[]
	for i in 17:
		var a:=i*PI/16.
		bridge.append(Vector3(.012*cos(a),1.622+.008*sin(a),.159+.004*sin(a)))
	cord(brass,bridge,.00182)

func curls() -> void:
	scalp()
	var knot:=Vector3(-15,1774,-74) if martha else (Vector3(-20,1645,-123) if elaine else Vector3(9,1730,-102))
	var part:=15. if martha else (42. if elaine else -4.)
	var dip:=5. if martha else (14. if elaine else 0.)
	for side in [-1,1]:
		for i in 7:
			var u:=i/6.
			var w:=dip if side<0 else 0.
			var path:=[
				Vector3(part+3*sin(i),1708+84*u,130-96*u*u),
				Vector3(side*33+part*.55,1730+73*u-w*.58,131-82*u*u),
				Vector3(side*(77+9*u),1710+79*u-w,109-90*u*u),
				Vector3(side*(106+9*sin(u*PI)),1684+82*u-w*.48+9*sin(i),77-90*u),
				Vector3(side*(120+7*cos(i)),1663+69*u,10-69*u),
				Vector3(side*(111-22*u),1668+54*u,-53-22*u),
				knot.lerp(Vector3(side*73,1677+61*u,-108),.52),
				knot]
			if elaine:
				path[4].y+=17*sin(u*PI)
				path[5].x*=1.20
				path[5].y-=31*(1.-u)
			lock_of_hair(path,14.5+2.55*cos(i*1.85),i%3)
			if martha and i in [0,1,3]:
				var grey:=[]
				for v in path:
					var pt:Vector3=v
					grey.append(pt+(pt-Vector3(0,1651,9)).normalized()*13)
				strand(grey,silver,1.65 if i==0 else 1.17)
		var wisp:=[Vector3(93*side,1707,82),Vector3(105*side,1675,64),Vector3(97*side,1640,59),
			Vector3(100*side,1618,61),Vector3(108*side,1599,69),Vector3(101*side,1586,68)]
		if elaine:
			wisp.append(Vector3(92*side,1573,58))
			wisp.append(Vector3(105*side,1562,62))
		elif martha:
			wisp.resize(4)
		lock_of_hair(wisp,5.1 if elaine else 3.9,2)
		strand(wisp,shades[1],2.)
		if doctor:
			lock_of_hair([Vector3(101*side,1677,25),Vector3(120*side,1658,14),
				Vector3(127*side,1637,-9),Vector3(115*side,1620,-23),Vector3(112*side,1599,-30),
				Vector3(122*side,1580,-33),Vector3(115*side,1566,-20)],4.65,1)
		side_waves(side,part)
		nape(side,knot)
	if elaine:
		forelock()
	bun(knot,74. if elaine else (81. if martha else 65.))

func side_waves(s:int,part:float) -> void:
	for j in 3:
		var f:=float(j)
		var path:=[
			Vector3(part+f*4,1702+13*f,130),
			Vector3(part*.6+s*25,1718+19*f,143-f*7),
			Vector3(s*64,1710+21*f,124-f*5),
			Vector3(s*81,1690+14*f,112-f*11),
			Vector3(s*98,1684+10*f,83-f*13),
			Vector3(s*123,1695+6*f,72-f*19),
			Vector3(s*(120+5*f),1716+9*f,52-f*20),
			Vector3(s*(103-f*3),1713+8*f,60-f*23)]
		if elaine and s<0: continue
		if martha:
			path[2].y+=10.
			path[5].y-=17.
			path[6].y-=12.
		lock_of_hair(path,8.+j*1.3,(j+1)%3)
		if martha:
			for k in path.size():
				var p:Vector3=path[k]
				path[k]=p+(p-Vector3(0,1650,0)).normalized()*10.2+Vector3(0,3.*sin(k),0)
			strand(path,silver,1.27)
	# A loose lock turns back on itself above the ear instead of following
	# the directions of the pinned crown closely.
	var curl:=[
		Vector3(s*95,1704,80),Vector3(s*114,1685,74),Vector3(s*119,1665,59),
		Vector3(s*134,1651,38),Vector3(s*133,1638,29),Vector3(s*119,1638,17),
		Vector3(s*115,1653,19),Vector3(s*122,1654,26)]
	if martha:
		curl.resize(5)
	lock_of_hair(curl,7.8 if doctor else 5.4,2)
	if not martha:
		for i in curl.size():
			curl[i]+=Vector3(s*6,sin(i*1.8)*7,5)
		strand(curl,shades[2],1.6)

func nape(s:int,knot:Vector3) -> void:
	# Winding hair around the back of the head, gathering into the chignon.
	for j in 6:
		var u:=j/5.
		var roots:=[
			Vector3(s*(38+69*u),1577+81*u,-86+42*u),
			Vector3(s*(26+75*u),1595+86*u,-112+29*u),
			Vector3(s*(8+69*u),1630+70*u,-132+20*u),
			Vector3(s*(12+52*u),1665+48*u,-138+11*u),
			knot.lerp(Vector3(s*(3+36*u),1700,-148),.68),knot]
		if elaine:
			roots[3].y+=41.
			roots[4].y+=69.
			roots.insert(5,Vector3(s*(24+38*u),1751,-98))
		lock_of_hair(roots,10.6+3.9*sin(u*PI),j)

func forelock() -> void:
	# Elaine's pronounced side part winds over her temple in broad S curves.
	for i in 5:
		var f:=float(i)
		var path:=[
			Vector3(42-3*f,1705+15*f,132-6*f),
			Vector3(26-5*f,1717+21*f,143-10*f),
			Vector3(-6-3*f,1707+23*f,157-12*f),
			Vector3(-38-3*f,1686+20*f,149-13*f),
			Vector3(-74-5*f,1684+17*f,126-11*f),
			Vector3(-114-5*f,1703+7*f,96-17*f),
			Vector3(-114-6*f,1722+8*f,69-20*f),
			Vector3(-91-4*f,1739+9*f,69-18*f)]
		lock_of_hair(path,10.4+1.2*f,(i+1)%3)
		for j in path.size():
			path[j]+=Vector3(-2*j,3*sin(j*1.67),9.)
		strand(path,shades[3],1.52)
	lock_of_hair([Vector3(32,1712,135),Vector3(2,1701,153),Vector3(-36,1679,151),
		Vector3(-67,1670,132),Vector3(-88,1680,115),Vector3(-88,1698,112),
		Vector3(-77,1704,110),Vector3(-70,1693,114)],5.7,2)
	for i in 3:
		var f:=float(i)
		lock_of_hair([Vector3(-77,1716,71),Vector3(-122,1718+15*f,48+25*f),
			Vector3(-139-5*f,1683+25*f,20),Vector3(-130-6*f,1650+20*f,-12),
			Vector3(-102,1641+18*f,-38),Vector3(-115,1669+22*f,-60)],11.,i)

func scalp() -> void:
	# Front hairline arches over the temples, the back sweeps down to the nape.
	var grid:=[]
	for j in 18:
		var row:=[]
		var t:=j/17.
		for i in 56:
			var a:=TAU*i/56.
			var line_y:=67.+144.*smoothstep(-.52,.93,cos(a))
			var h:=lerpf(line_y,289.,t)
			var s:=section(h)
			var side:=sin(a)
			var z:=cos(a)
			var bulk:=5.+2.*sin(t*PI)
			var dx:=side*(s.x+bulk)
			var dz:=s.y+(pow(z,.78)*(s.z+bulk) if z>=0 else z*(s.w+bulk))
			row.append(Vector3(dx,1500+h+t*10,dz)*.001)
		grid.append(row)
	G.patch(cranium,shades[0],grid,true,false)
	G.oval(cranium,shades[1],Vector3(0,1.78,.003),Vector3(.058,.025,.073))

func strand(points:Array,mat:Material,r:float) -> void:
	var curve:=[]
	var widths:=[]
	for i in range(points.size()-1):
		var v:Vector3=points[i]
		for j in 4:
			var t:=j/4.
			var p:=v.cubic_interpolate(points[i+1],points[maxi(i-1,0)],points[mini(i+2,points.size()-1)],t)
			curve.append(p*.001)
			widths.append(r*.001*(.16+.84*sin((i+t)*PI/(points.size()-1))))
	G.tube(cranium,mat,curve,widths,6)

func bun(c:Vector3,r:float) -> void:
	G.oval(cranium,shades[0],c*.001,Vector3(1.,.83,.94)*r*.001)
	for i in 11:
		var a:=TAU*i/11.
		var points:=[]
		for j in 7:
			var b:=j*PI/6.
			var phase:=a+b*.59
			points.append(c+r*Vector3(cos(phase)*sin(b)*.91,sin(phase)*sin(b)*.84,cos(b)*.92))
		lock_of_hair(points,r*.24,i)
		if martha and i%3==0:
			var greys:=[]
			for p in points:
				greys.append(c+(p-c)*1.24)
			strand(greys,silver,1.32)
	if elaine:
		for i in 4:
			var path:=[]
			var centre:=Vector3(-71+45*i,1632+sin(i*2.)*17,-131)
			for j in 8:
				var a:=j*TAU*.16
				path.append(centre+Vector3(cos(a)*31,sin(a)*35,-10*j/8.))
			lock_of_hair(path,14,i)
	elif martha:
		cord(brass,[c*.001+Vector3(-.068,.035,-.045),c*.001+Vector3(.085,.052,.024)],.0022)
		G.oval(cranium,brass,c*.001+Vector3(.085,.052,.024),Vector3.ONE*.0067)

