extends RefCounted

const G = preload("res://study/form.gd")

var edge := G.mat("301c16", .59)
var worn := G.mat("a57457", .65)
var brass := G.mat("d49a54", .32, .72)
var shadow := G.mat("241615", .84)
var leather := G.mat("58301f", .64)
var flap := G.mat("6c3e2b", .60)
var belt := G.mat("623923", .59)

# Local triplanar grain keeps the same hide scale over the rolled lid and harness.
func _grain() -> void:
	var noise := FastNoiseLite.new()
	noise.seed = 1897
	noise.frequency = .135
	var grain := Image.create(128, 128, false, Image.FORMAT_RGB8)
	for y in 128:
		for x in 128:
			var mottling := noise.get_noise_2d(x * .35, y * .35)
			var scratches := noise.get_noise_2d(x * 3.0, y * .75)
			var value := clampf(.847 + .23 * mottling + .18 * scratches, .57, 1)
			grain.set_pixel(x,y,Color(value,value,value))
	grain.generate_mipmaps()
	var color := ImageTexture.create_from_image(grain)
	grain.clear_mipmaps()
	grain.bump_map_to_normal_map(.55)
	grain.generate_mipmaps()
	var bump := ImageTexture.create_from_image(grain)
	for m in [leather, flap, belt]:
		m.uv1_triplanar = true
		m.uv1_scale = Vector3.ONE * 4.0
		m.albedo_texture = color
		m.normal_enabled = true
		m.normal_texture = bump
		m.normal_scale = .52

func _cord(parent: Node3D, m: Material, line: Array, radius: float) -> void:
	var sizes := []
	sizes.resize(line.size())
	sizes.fill(radius)
	G.tube(parent,m,line,sizes,8)

# A pair of stitched lines is batched into one mesh, even across the shoulder.
func _stitch(parent: Node3D, lines: Array, normals: Array) -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for line in lines:
		for i in range(1,line.size()):
			var a: Vector3 = line[i-1]
			var b: Vector3 = line[i]
			var n: Vector3 = (normals[i-1] + normals[i]).normalized()
			var d := (b-a).normalized().cross(n).normalized() * .00067
			var count := maxi(1,roundi(a.distance_to(b)/.008))
			for j in count:
				var p := a.lerp(b,(j+.18)/count) + n * .00032
				var q := a.lerp(b,(j+.82)/count) + n * .00032
				for v in [p-d,q-d,p+d,p+d,q-d,q+d]:
					st.set_normal(n)
					st.add_vertex(v)
	G.place(parent,worn,st.commit())

func _pouch(bag: Node3D) -> void:
	G.loft(bag,leather,[
		[-.133,.145,.040,0,0,.36],[-.129,.160,.055,0,0,.27],
		[-.113,.169,.061,0,0,.26],[-.078,.171,.062,0,.001,.25],
		[-.028,.168,.061,0,0,.25],[.022,.169,.061,0,0,.28],
		[.071,.165,.055,0,0,.30],[.105,.158,.045,0,0,.35],
		[.117,.152,.030,0,0,.35]],48)
	# A soft rolled flap over the top, with a slightly bowed lower edge.
	var rows := []
	for row in [[.006,.073,.157],[.015,.072,.168],[.033,.070,.173],
			[.066,.064,.174],[.100,.056,.172],[.122,.040,.171],
			[.132,.018,.169],[.133,-.013,.168],[.124,-.039,.168],
			[.098,-.054,.168],[.045,-.064,.167]]:
		var ring := []
		for j in 21:
			var t := (j-10)/10.0
			var curl := pow(absf(t),6.0)
			var side := signf(row[1])
			ring.append(Vector3(t * row[2], row[0] + (.024-row[0]*.23) * curl,
				row[1] - side * (.009 * curl + .002*t*t) + .0015*sin(t*7.0)))
		rows.append(ring)
	G.patch(bag,flap,rows)
	_cord(bag,edge,rows[0],.0032)
	var seam := []
	var normals := []
	for p in rows[0]:
		seam.append(p + Vector3(0,.006,0))
		normals.append(Vector3.BACK)
	_stitch(bag,[seam],normals)
	for sign_x in [-1.0,1.0]:
		var side := []
		for row in rows:
			side.append(row[0 if sign_x<0 else -1])
		_cord(bag,edge,side,.0026)
		_cord(bag,edge,[Vector3(.151*sign_x,.054,.050), Vector3(.157*sign_x,-.066,.054),
			Vector3(.153*sign_x,-.109,.054),Vector3(.135*sign_x,-.124,.055),
			Vector3(0,-.124,.058)],.0025)
		G.oval(bag,brass,Vector3(.137*sign_x,.037,.066),Vector3(.0044,.0044,.0028),Vector3.ZERO,12)

func _clasp(bag: Node3D) -> void:
	var loop := []
	for i in 41:
		var a := TAU * (i%40) / 40.0
		loop.append(Vector3(.034 * G.spow(sin(a),.32), .031 + .024*G.spow(cos(a),.32),.088))
	_cord(bag,brass,loop,.0038)
	_cord(bag,brass,[Vector3(0,.028,.083),Vector3(0,.032,.092),Vector3(0,.055,.093)],.0024)
	for y in [-.059,-.037,-.015,.006,.028,.073]:
		var z := .084 if y<.025 else .083 - maxf(0,(y-.03)*.13)
		G.oval(bag,shadow,Vector3(0,y,z),Vector3(.0028,.003,.0015),Vector3.ZERO,10)

func _harness(parent: Node3D, frame: Transform3D) -> void:
	# A single belt from the free tongue, through the clasp, up over the shoulder
	# and down to the back of the pouch. Each waypoint includes its outside normal.
	var path := []
	for r in [[-.088,.085,.10],[-.075,.081,.82],[-.068,.079,1],
			[-.020,.079,1],[.012,.080,1],[.032,.078,1],[.068,.073,1],[.101,.064,1]]:
		path.append([frame * Vector3(0,r[0],r[1]), frame.basis.z, r[2]])
	for r in [
		[-.154,1.008,.210,-.36,0,1],[-.096,1.078,.177,-.19,0,1],
		[-.012,1.180,.170,.04,0,1],[.038,1.244,.185,.10,0,1],
		[.081,1.302,.187,.21,.12,1],[.112,1.343,.176,.34,.27,1],
		[.144,1.389,.158,.39,.46,1],[.157,1.413,.142,.40,.56,1],
		[.167,1.433,.122,.35,.70,1],
		[.176,1.455,.079,.34,1,.55],[.180,1.470,.043,.30,1,.28],
		[.181,1.476,.000,.30,1,0],[.179,1.470,-.042,.30,1,-.32],
		[.171,1.445,-.099,.33,.78,-1],[.161,1.418,-.130,.36,.50,-1],
		[.146,1.384,-.138,.38,.4,-1],
		[.091,1.308,-.165,.32,0,-1],[.009,1.215,-.164,.05,0,-1],
		[-.105,1.091,-.145,-.40,0,-1],[-.173,1.038,-.106,-.77,0,-1],
		[-.210,.993,-.063,-1,0,-.60],[-.228,.961,.000,-1,0,-.20],
		[-.234,.936,.065,-1,0,.20],[-.236,.916,.139,-1,0,.45]]:
		path.append([Vector3(r[0],r[1],r[2]),Vector3(r[3],r[4],r[5]).normalized(),1.0])
	var rows := []
	var seam := [[],[]]
	var welt := [[],[]]
	var normals := []
	for i in path.size():
		var f: Vector3 = (path[mini(path.size()-1,i+1)][0] - path[maxi(0,i-1)][0]).normalized()
		var across := f.cross(path[i][1]).normalized()
		var n := across.cross(f)
		var p: Vector3 = path[i][0]
		var w: float = .0255 * path[i][2]
		rows.append([p-across*w,p-across*w*.85+n*.003,p+n*.004,p+across*w*.85+n*.003,p+across*w,
			p+across*w-n*.003,p-across*w-n*.003])
		normals.append(n)
		for k in 2:
			var x := across * w * (k*2-1)
			seam[k].append(p+x*.82+n*.0033)
			welt[k].append(p+x)
	G.patch(parent,belt,rows,true,true)
	for line in welt:
		_cord(parent,edge,line,.0019)
	_stitch(parent,seam,normals)

func fit(parent: Node3D) -> void:
	_grain()
	var gear := Node3D.new()
	gear.name = "Postbag"
	parent.add_child(gear)
	var bag := Node3D.new()
	gear.add_child(bag)
	bag.position = Vector3(-.215,.84,.187)
	bag.rotation = Vector3(.025,-.225,-.125)
	_pouch(bag)
	_harness(gear,bag.transform)
	_clasp(bag)
