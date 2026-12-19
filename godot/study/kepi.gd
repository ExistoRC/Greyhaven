extends RefCounted

const G = preload("res://study/form.gd")

# Millimetres above the sweatband. Crown settles to the wearer's right.
# Each row gives height, half-width, depth radius, X and Z offsets.
const CROWN := [
	[  0, 123, 138,  0,  0],
	[  4, 126, 140,  0,  0],
	[ 22, 126, 141,  0,  0],
	[ 26, 125, 140,  0,  0],
	[ 29, 128, 143,  0,  0],
	[ 33, 131, 146,  0,  0],
	[ 38, 130, 145,  0,  0],
	[ 45, 132, 147,  0,  0],
	[ 56, 132, 148, -1,  0],
	[ 66, 134, 149, -1,  0],
	[ 74, 132, 148, -1,  1],
	[ 79, 136, 152, -2,  1],
	[ 83, 145, 159, -4,  0],
	[ 89, 152, 164, -5, -1],
	[ 96, 153, 165, -6, -2],
	[102, 151, 164, -6, -2],
	[108, 146, 161, -6, -2],
	[112, 136, 150, -6, -2],
	[116, 111, 123, -6, -2],
	[120,  78,  86, -5, -1],
	[122,  39,  43, -5, -1],
	[123,   4,   5, -5, -1]
]

var wool := G.mat("232e44", .90)
var welt := G.mat("111c2e", .77)
var polished := G.mat("1b1c22", .28, .16)
var edge := G.mat("0e111a", .39)
var thread := G.mat("695749", .66)
var brass := G.mat("d9a256", .34, .56)
var burnished := G.mat("f4c477", .27, .49)
var tarnish := G.mat("704726", .48, .45)

func sew(parent: Node3D) -> void:
	var cap := Node3D.new()
	cap.name = "GPO"
	cap.position = Vector3(0, 1.716, .010)
	cap.rotation = Vector3(-.019, -.035, .053)
	parent.add_child(cap)
	_crown(cap)
	_peak(cap)
	_band(cap)
	_post_horn(cap)

func _point(row: Array, a: float) -> Vector3:
	var y := float(row[0])
	var fullness := smoothstep(23., 48., y) * (1. - smoothstep(94., 120., y))
	var tuck := sin(7.*a + .047*y) + .6*cos(12.*a - .068*y) + .31*sin(19.*a)
	var relief := fullness * tuck * (.4 + 1.6 * absf(sin(a)))
	var x: float = (row[1] + relief) * sin(a) + row[3]
	var z: float = (row[2] + relief) * cos(a) + row[4]
	y += smoothstep(22., 95., y) * (.056 * z - 4.) + fullness * (tuck + 1.4*sin(3.*a))
	return Vector3(x, y, z) * .001

func _cord(parent: Node3D, m: Material, path: Array, radius_mm: float) -> void:
	var r := []
	r.resize(path.size())
	r.fill(radius_mm * .001)
	G.tube(parent, m, path, r, 8)

func _crown(cap: Node3D) -> void:
	var rings := []
	var shading := PackedColorArray()
	wool.vertex_color_use_as_albedo = true
	for i in CROWN.size():
		var ring := []
		for k in 64:
			var a := TAU*k/64.
			ring.append(_point(CROWN[i], a))
			var value := .94 + .06 * sin(11.*a + i) - (.28 if i in [3, 6, 10, 11] else 0.)
			shading.append(Color(value, value, value))
		rings.append(ring)
	G.patch(cap, wool, rings, true, true, shading)
	for ix in [4, 11, 15]:
		var path: Array = rings[ix].duplicate()
		path.append(path[0])
		_cord(cap, welt, path, 1.45 if ix==15 else 1.04)
	for angle in [-2.2, -.88, .88, 2.2, PI]:
		var seam := []
		for i in range(4, 12):
			seam.append(_point(CROWN[i], angle))
		_cord(cap, welt, seam, .93)

func _peak_point(a: float, t: float) -> Vector3:
	# The peak is moulded down over the temples, with a slightly lifted lip.
	var reach := maxf(0., 1. - pow(a / 1.19, 2))
	var x := (122. + 7.5*t) * sin(a)
	var z := 137.*cos(a) + 64.*t*reach
	var y := 6. - t*(5. + 19.*reach) - 3.7*sin(t*PI)
	return Vector3(x,y,z)*.001

func _peak(cap: Node3D) -> void:
	var surface := []
	var stitch := []
	for j in 9:
		var row := []
		for i in 49:
			var a := 1.19 * (i/24. - 1.)
			row.append(_peak_point(a, 1.-j/8.))
			if j==0 and i>2 and i<46:
				stitch.append(_peak_point(a, .938))
		surface.append(row)
	G.patch(cap, polished, surface)
	_cord(cap, edge, surface.front(), 2.02)
	_cord(cap, thread, stitch, .52)
	# The underside of the bill is matt.
	surface.reverse()
	for row in surface:
		for i in row.size():
			row[i] -= Vector3.UP * .0017
	G.patch(cap, welt, surface)

func _band_point(a: float, y: float, r := 0.) -> Vector3:
	return Vector3((128.+r)*sin(a), y+1.8*cos(a), (143.+r)*cos(a)) * .001

func _band(cap: Node3D) -> void:
	var strip := []
	for h in [0., 2., 7., 19., 22., 23.]:
		var row := []
		for i in 64:
			var a := TAU*i/64.
			row.append(_band_point(a, h, -1. if h==0. or h==23. else 0.))
		strip.append(row)
	G.patch(cap, polished, strip, true)
	for i in [1, 4]:
		var seam: Array = strip[i].duplicate()
		seam.append(seam[0])
		_cord(cap, edge, seam, 1.36)
	for s in [-1., 1.]:
		var a: float = s * 1.26
		var center := _band_point(a, 11., 2.)
		var rot := Vector3(0, a, 0)
		G.oval(cap, tarnish, center, Vector3(.0117,.0117,.004), rot)
		G.oval(cap, brass, _band_point(a, 11., 4.), Vector3(.0096,.0096,.004), rot)
		G.oval(cap, burnished, _band_point(a, 11., 7.), Vector3(.004,.004,.0017), rot)
		var loop := []
		for p in [Vector2(-.045, 2),Vector2(-.045, 21),Vector2(.045, 21),
				Vector2(.045, 2),Vector2(-.045, 2)]:
			loop.append(_band_point(s*.79+p.x, p.y, 1.3))
		_cord(cap, tarnish, loop, 1.24)

func _post_horn(cap: Node3D) -> void:
	# A single curled length of brass crosses over itself at the foot of the loop.
	var path := []
	var radius := []
	for i in 41:
		var a := TAU*i/40.
		var x := .003 + .019*sin(a)
		var y := .056 - .018*cos(a)
		path.append(Vector3(x,y, .150 + .004*i/40. - x*x*3.1))
		radius.append(.00315)
	G.tube(cap, brass, path, radius, 12)
	var mouth := [Vector3(.003,.038,.154), Vector3(.012,.0388,.154),
		Vector3(.023,.043,.152), Vector3(.029,.049,.15),
		Vector3(.033,.057,.149), Vector3(.035,.066,.148)]
	G.tube(cap, brass, mouth, [.003,.003,.0026,.0024,.0021,.002], 12)
	G.oval(cap, burnished, mouth.back(), Vector3(.004,.002,.0036), Vector3(0,0,-.20))
	var bell := [Vector3(.003,.038,.15), Vector3(-.010,.0387,.151),
		Vector3(-.019,.041,.151), Vector3(-.026,.045,.15),
		Vector3(-.032,.051,.149), Vector3(-.037,.058,.148), Vector3(-.04,.063,.147)]
	G.tube(cap, brass, bell, [.0031,.0033,.0037,.0042,.005,.007,.0097], 16)
	G.oval(cap, burnished, bell.back(), Vector3(.011,.0023,.011), Vector3(0,0,.54))
	G.oval(cap, tarnish, Vector3(-.041,.0646,.147), Vector3(.008,.001,.008), Vector3(0,0,.54))
	for p in [Vector3(-.019,.041,.151), Vector3(-.023,.043,.1505)]:
		G.oval(cap, burnished, p, Vector3(.00135,.005,.005), Vector3(0,0,-.51))
