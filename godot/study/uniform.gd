extends RefCounted

# Noah's tailored postal uniform. Dimensions in metres, front facing +Z.
const G = preload("res://study/form.gd")
const CUT := [
	[.600,.257,.173,0,0,.84], [.612,.256,.172,0,0,.84],
	[.740,.246,.165,0,0,.85], [.83,.230,.160,0,0,.85],
	[.97,.198,.147,0,0,.87], [1.05,.190,.140,0,0,.88],
	[1.12,.196,.144,0,0,.88], [1.18,.205,.150,0,0,.88],
	[1.30,.237,.164,0,0,.88], [1.38,.244,.150,0,0,.90],
	[1.43,.256,.145,0,0,.92], [1.46,.195,.110,0,0,.96],
	[1.485,.108,.081]
]

var wool := G.mat("263750",.95)
var facing := G.mat("354865",.90)
var piping := G.mat("722f33",.81)
var seam := G.mat("121c30",.98)
var copper := G.mat("cc934c",.4,.51)
var tarnish := G.mat("69401e",.5,.44)
var linen := G.mat("b5a990",.87)
var kid := G.mat("4b3028",.63)
var leather := G.mat("362425",.47)
var edge := G.mat("8a5538",.62)
var sole := G.mat("1e1a1b",.75)

func dress(parent: Node3D) -> void:
	weave()
	G.loft(parent,G.mat("b17955"),[[1.385,.076,.076],[1.474,.067,.071],[1.541,.065,.073,0,.012],[1.59,.074,.08,0,.013]])
	coat(parent)
	cravat(parent)
	var trouser := G.mat("303340",.97)
	for s in [-1,1]:
		lapel(parent,s)
		sleeve(parent,s)
		leg(parent,s,trouser)
	# Keep the hand, envelope and cuff on one joint. The street can then show
	# an empty hand after delivery without leaving it suspended in mid-air.
	var joint := Node3D.new()
	joint.name = "MailArm"
	parent.add_child(joint)
	var sleeve_root := parent.get_node("RightSleeve") as Node3D
	joint.position = sleeve_root.position
	parent.remove_child(sleeve_root)
	joint.add_child(sleeve_root)
	sleeve_root.position = Vector3.ZERO
	var grip := Node3D.new()
	grip.name = "Grip"
	joint.add_child(grip)
	grip.position = -joint.position
	dispatch(grip)

# Small alternating diagonal ribs in the wool. Local sampling keeps the fabric
# still on the bent sleeve, mipmaps let it recede at street scale.
func weave() -> void:
	var yarn := Image.create(128,128,false,Image.FORMAT_RGB8)
	var seedling := RandomNumberGenerator.new()
	seedling.seed = 10291897
	for y in 128:
		for x in 128:
			var rib := posmod(x + y * (1 if x%32<16 else -1),4)
			var value := seedling.randf_range(.73,1.0) + (.08 if rib == 0 else .0)
			yarn.set_pixel(x,y,Color(value,value,value))
	yarn.generate_mipmaps()
	var yarn_map := ImageTexture.create_from_image(yarn)
	for cloth in [wool,facing]:
		cloth.uv1_triplanar = true
		cloth.uv1_scale = Vector3.ONE*5.0
		cloth.albedo_texture = yarn_map

# Follow the curved coat front even as the waist narrows.
func depth(x: float, y: float) -> float:
	for i in range(1,CUT.size()):
		var a: Array = CUT[i-1]
		var b: Array = CUT[i]
		if y > b[0]:
			continue
		var t := inverse_lerp(a[0],b[0],y)
		var rx := lerpf(a[1],b[1],t)
		var rz := lerpf(a[2],b[2],t)
		var e := 2.0 / float(a[5])
		return rz*pow(1.0-pow(minf(1,absf(x)/rx),e),1/e)
	return .08

func cord(p: Node3D, m: Material, path: Array, r: float) -> void:
	var sizes := []
	sizes.resize(path.size())
	sizes.fill(r)
	G.tube(p,m,path,sizes,8)

func stud(p: Node3D, pos: Vector3, r: float, yaw := 0.0) -> void:
	var rot := Vector3(0,yaw,0)
	var axis := Vector3(sin(yaw),0,cos(yaw))
	G.oval(p,tarnish,pos,Vector3(r,r,r*.48),rot,16)
	G.oval(p,copper,pos+axis*r*.31,Vector3(r*.86,r*.86,r*.4),rot,16)

func coat(p: Node3D) -> void:
	# Cut the neckline under the collar, leaving the shoulders at full depth.
	var shell := []
	for section in CUT:
		var row := []
		for i in 64:
			var a := i*TAU/64.0
			var e: float = section[5] if section.size()>5 else 1.0
			var x: float = section[1]*G.spow(sin(a),e)
			var y: float = section[0]
			var z: float = section[2]*G.spow(cos(a),e)
			if z>0:
				z -= .046*smoothstep(1.23,1.448,y)*(1.-smoothstep(.074,.151,absf(x)))
			row.append(Vector3(x,y,z))
		shell.append(row)
	G.patch(p,wool,shell,true,true)
	G.loft(p,seam,[[.597,.254,.172,0,0,.84],[.607,.258,.174,0,0,.84]],40)
	G.loft(p,facing,[[.607,.257,.174,0,0,.84],[.612,.2565,.173,0,0,.84]],40)
	var overlap := []
	for pt in CUT.slice(0,8):
		var x: float = .032 + (1.18-pt[0])*.057
		overlap.append(Vector3(x,pt[0],depth(x,pt[0])+.002))
	cord(p,seam,overlap,.004)
	cord(p,piping,overlap.map(func(v): return v+Vector3(-.004,0,.001)),.002)
	for s in [-1,1]:
		for i in 5:
			var y := 1.219 - i*.111
			var x: float = s*(.084 - .013*sin(i*PI*.25))
			stud(p,Vector3(x,y,depth(x,y)+.005),.013,s*.23)
		# Slant pocket flap.
		var grid := []
		for i in 3:
			var row := []
			for j in 8:
				var x: float = s*(.111+j*.0145)
				var y := .837+i*.021+j*.008
				row.append(Vector3(x,y,depth(x,y)+.008-i*.002))
			grid.append(row)
		G.patch(p,facing,grid)
		cord(p,seam,grid[0],.003)
		# Back shaping seam and coat vent.
		var darts := []
		for pt in CUT.slice(0,11):
			var x: float = pt[1]*.49*s
			darts.append(Vector3(x,pt[0],-depth(x,pt[0])-.001))
		cord(p,seam,darts,.002)
	cord(p,seam,[Vector3(0,.6,-.174),Vector3(0,.75,-.166),Vector3(0,.83,-.161),Vector3(0,.967,-.148)],.004)

func cravat(p: Node3D) -> void:
	var silk := G.mat("60292d",.75)
	var fold := G.mat("4f1e20",.71)
	var collar := G.mat("d6c9b3",.92)
	G.loft(p,G.mat("988573"),[[1.406,.089,.106,0,.02],[1.456,.085,.098,0,.02],[1.49,.078,.08,0,.012],[1.501,.073,.076,0,.01]])
	G.loft(p,silk,[[1.413,.092,.117,0,.024],[1.435,.094,.118,0,.024],[1.444,.09,.11,0,.022]])
	G.patch(p,linen,[
		[Vector3(-.011,1.245,.164),Vector3(0,1.245,.164),Vector3(.011,1.245,.164)],
		[Vector3(-.062,1.34,.150),Vector3(0,1.34,.161),Vector3(.062,1.34,.150)],
		[Vector3(-.078,1.408,.127),Vector3(0,1.408,.143),Vector3(.078,1.408,.127)],
		[Vector3(-.076,1.441,.122),Vector3(0,1.441,.133),Vector3(.076,1.441,.122)]])
	for s in [-1,1]:
		G.patch(p,collar,[
			[Vector3(.042*s,1.389,.160),Vector3(.045*s,1.392,.159),Vector3(.048*s,1.395,.158)],
			[Vector3(.018*s,1.433,.153),Vector3(.046*s,1.433,.147),Vector3(.077*s,1.443,.111)],
			[Vector3(.007*s,1.463,.128),Vector3(.041*s,1.47,.111),Vector3(.076*s,1.48,.069)],
			[Vector3(.005*s,1.492,.097),Vector3(.037*s,1.494,.09),Vector3(.065*s,1.496,.052)]])
	G.loft(p,silk,[[1.221,.009,.007,0,.157],[1.302,.037,.009,0,.167],[1.36,.03,.012,.002,.156],[1.398,.017,.011,.003,.154]],18)
	G.loft(p,silk,[[1.39,.013,.014,.002,.154],[1.402,.022,.021,.003,.157],[1.432,.031,.022,0,.150,.75],[1.442,.021,.019,0,.148]],18)
	for s in [-1,1]:
		G.tube(p,fold,[Vector3(.004*s,1.402,.178),Vector3(.008*s,1.416,.177),Vector3(.015*s,1.435,.17)],[.0006,.002,.0009],6)
	stud(p,Vector3(.001,1.353,.17),.007)

func lapel(p: Node3D, s: int) -> void:
	# Each row describes the silk-side edge and the outer, tipped edge.
	var rows := [
		[.002,1.192,.166,.016,1.190,.164],
		[.010,1.235,.172,.069,1.241,.169],
		[.024,1.277,.179,.138,1.305,.161],
		[.041,1.328,.180,.111,1.343,.151],
		[.065,1.382,.166,.162,1.36,.138],
		[.078,1.432,.137,.137,1.425,.129],
		[.077,1.458,.115,.114,1.462,.113],
		[.075,1.472,.091,.090,1.491,.077]]
	var panel := []
	var border := []
	var roll := []
	for v in rows:
		var a := Vector3(v[0]*s,v[1],v[2])
		var b := Vector3(v[3]*s,v[4],v[5])
		var c := a.lerp(b,.53)+Vector3(0,0,.007)
		panel.append([a,c,b])
		border.append(b)
		roll.append(a)
	G.patch(p,facing,panel)
	cord(p,piping,border,.0042)
	cord(p,wool,roll,.003)
	cord(p,seam,panel[3],.002)
	if s == 1:
		G.loft(p,wool,[[1.435,.101,.084,0,-.022],[1.49,.094,.078,0,-.022],[1.5,.088,.075,0,-.026]])

func sleeve(p: Node3D, s: int) -> void:
	var z := .028 if s>0 else -.025
	G.loft(p,wool,[
		[.976,.025,.028,.322*s,z],[.99,.061,.059,.323*s,z],
		[1.036,.073,.080,.325*s,z],[1.06,.075,.085,.322*s,z],
		[1.084,.071,.073,.317*s,z],[1.098,.077,.078,.315*s,z],
		[1.124,.069,.073,.312*s,z],[1.191,.079,.08,.296*s,z*.7],
		[1.291,.089,.091,.27*s,z*.4],[1.342,.091,.094,.254*s,0],
		[1.392,.083,.088,.241*s,0],[1.425,.062,.067,.229*s,0],
		[1.444,.039,.049,.214*s,0],[1.449,.017,.027,.205*s,0]],24)
	var arm := Node3D.new()
	if s>0: arm.name="RightSleeve"
	p.add_child(arm)
	arm.position = Vector3(.323*s,1.044,z)
	arm.rotation.x = 1.306 if s>0 else 2.94
	var l := .225 if s>0 else .179
	G.loft(arm,wool,[
		[-.03,.063,.061],[.014,.071,.069],[.052,.078,.074],
		[.063,.071,.065],[.082,.073,.068],[l,.058,.055]],24)
	G.loft(arm,facing,[[l-.056,.067,.063],[l-.048,.066,.063],[l,.06,.059]],24)
	G.loft(arm,piping,[[l-.054,.068,.065],[l-.049,.068,.065]],24)
	G.loft(arm,linen,[[l-.002,.049,.046],[l+.013,.047,.044],[l+.015,.042,.04]],20)
	stud(arm,Vector3(.062*s,l-.028,0),.009,s*PI/2)
	if s < 0:
		G.loft(arm,kid,[[l,.038,.037],[l+.034,.028,.043],[l+.09,.025,.045],[l+.105,.019,.042]],16)
		for i in 4:
			var d := -.032+.021*i
			G.tube(arm,kid,[Vector3(0,l+.085,d),Vector3(0,l+.128,d),Vector3(.02,l+.146,d),Vector3(.034,l+.144,d)],[.012,.011,.010,.006])
		G.tube(arm,kid,[Vector3(.008,l+.043,-.027),Vector3(.025,l+.076,-.046),Vector3(.042,l+.102,-.037)],[.021,.015,.009])

func dispatch(p: Node3D) -> void:
	var env := Node3D.new()
	p.add_child(env)
	env.name = "SealedLetter"
	env.position = Vector3(.185,1.166,.332)
	env.rotation = Vector3(-.11,.062,-.248)
	var stock := G.mat("eed6ab",.96)
	var paper_map := FastNoiseLite.new()
	paper_map.seed=1884
	paper_map.frequency=.33
	var fiber := paper_map.get_image(192,192)
	fiber.convert(Image.FORMAT_RGB8)
	for y in fiber.get_height():
		for x in fiber.get_width():
			var value:=.77+.23*fiber.get_pixel(x,y).r
			fiber.set_pixel(x,y,Color(value,value,value))
	fiber.generate_mipmaps()
	stock.albedo_texture=ImageTexture.create_from_image(fiber)
	stock.uv1_triplanar=true
	stock.uv1_scale=Vector3.ONE*16
	G.loft(env,stock,[[-.053,.092,.003,0,0,.12],[.053,.092,.003,0,0,.12]],32)
	G.patch(env,stock,[
		[Vector3(-.002,-.012,.004),Vector3(.002,-.012,.004)],
		[Vector3(-.092,.053,.004),Vector3(.092,.053,.004)]])
	var flap := [Vector3(-.092,.053,.004),Vector3(0,-.012,.004),Vector3(.092,.053,.004)]
	cord(env,edge,flap,.0009)
	G.oval(env,G.mat("842622",.34),Vector3(0,-.008,.005),Vector3(.013,.012,.004))
	var wax := G.mat("922a21",.46)
	G.oval(env,wax,Vector3(0,-.008,.008),Vector3(.009,.009,.002))
	var rim := []
	for j in 37:
		var a:=j*TAU/36
		rim.append(Vector3(.009*sin(a),-.008+.009*cos(a),.0086+.00031*cos(a*5)))
	cord(env,wax,rim,.00079)
	for j in 3:
		var wave := []
		for x in range(-6,7):
			wave.append(Vector3(x*.00084,-.0105+j*.0025+.0007*sin(x*.73),.00997))
		cord(env,wax,wave,.00047)
	G.tube(p,kid,[Vector3(.323,1.10,.24),Vector3(.329,1.115,.277),Vector3(.315,1.116,.295),Vector3(.291,1.117,.303)],[.036,.04,.035,.027],18)
	G.oval(p,kid,Vector3(.30,1.119,.298),Vector3(.046,.041,.028))
	for i in 4:
		var y := 1.139-i*.016
		var x := .231+.006*absf(i-1)
		G.tube(p,kid,[Vector3(.30,y-.012,.291),Vector3(.282,y-.006,.298),Vector3(x+.01,y+.004,.306),Vector3(x,y+.002,.308)],[.012,.011,.01,.005])
	# Thumb closes over the corner, fingers slide under the envelope.
	G.tube(p,kid,[Vector3(.322,1.102,.302),Vector3(.307,1.11,.332),Vector3(.292,1.122,.344),Vector3(.272,1.133,.345),Vector3(.25,1.135,.344),Vector3(.246,1.135,.344)],[.019,.018,.016,.015,.013,.011],14)
	G.oval(p,kid,Vector3(.25,1.135,.344),Vector3(.014,.013,.012))

func leg(p: Node3D, s: int, trouser: Material) -> void:
	var n := Node3D.new()
	p.add_child(n)
	n.position = Vector3(.121*s,0,.045*s)
	n.rotation.y = .17*s
	G.loft(n,trouser,[
		[.148,.062,.067],[.17,.068,.073],[.202,.071,.069,0,.009],
		[.231,.065,.068],[.34,.076,.087,0,-.008],
		[.427,.073,.074,0,.008],[.454,.069,.076,0,.006],
		[.482,.079,.085,0,.01],[.522,.08,.083],
		[.655,.087,.084,-s*.015,-s*.016],[.80,.082,.086,-s*.025,-s*.024]],24)
	G.loft(n,sole,[[.004,.062,.142,0,.062,.65],[.023,.065,.145,0,.062,.65],[.03,.062,.141,0,.062,.65]],28)
	G.loft(n,leather,[
		[.029,.061,.138,0,.061,.65],[.051,.060,.139,0,.061,.7],
		[.071,.058,.131,0,.056,.77],[.082,.055,.108,0,.036,.82],
		[.102,.053,.082,0,.015],[.137,.053,.063],
		[.167,.054,.058],[.198,.054,.053]],28)
	for i in 4:
		var y := .117+i*.012
		var z := .073-i*.005
		cord(n,edge,[Vector3(-.029,y,z-.009),Vector3(0,y,z+.007),Vector3(.029,y,z-.009)],.002)
