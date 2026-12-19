extends RefCounted

# All sections use metres, Y up. Keep material objects shared for batching.
static func mat(hex: String, rough: float = .75, metal: float = 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(hex)
	m.roughness = rough
	m.metallic = metal
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m

static func place(parent: Node3D, m: Material, shape: Mesh) -> MeshInstance3D:
	var obj := MeshInstance3D.new()
	obj.mesh = shape
	obj.material_override = m
	parent.add_child(obj)
	return obj

static func oval(parent: Node3D, m: Material, center: Vector3, radii: Vector3, rot: Vector3 = Vector3.ZERO, steps: int = 20) -> MeshInstance3D:
	var shape := SphereMesh.new()
	shape.radius = 1.0
	shape.height = 2.0
	shape.radial_segments = steps
	shape.rings = maxi(4, steps / 2)
	var obj := place(parent, m, shape)
	obj.position = center
	obj.rotation = rot
	obj.scale = radii
	return obj

static func spow(v: float, power: float) -> float:
	return signf(v) * pow(absf(v), power)

static func loft(parent: Node3D, m: Material, rows: Array, steps: int = 32) -> MeshInstance3D:
	var grid := []
	for row in rows:
		var c := Vector3(row[3] if row.size()>3 else 0.0, row[0], row[4] if row.size()>4 else 0.0)
		var exponent: float = row[5] if row.size()>5 else 1.0
		var ring := []
		for k in steps:
			var a := TAU*k/steps
			ring.append(c + Vector3(row[1]*spow(sin(a),exponent),0,row[2]*spow(cos(a),exponent)))
		grid.append(ring)
	return patch(parent, m, grid, true, true)

static func tube(parent: Node3D, m: Material, points: Array, radii: Array, steps: int = 10) -> MeshInstance3D:
	var grid := []
	var x := Vector3.RIGHT
	for i in points.size():
		var tangent: Vector3 = (points[mini(i+1,points.size()-1)] - points[maxi(i-1,0)]).normalized()
		if absf(tangent.dot(x))>.98:
			x = Vector3.UP if absf(tangent.y)<.98 else Vector3.BACK
		var z := x.cross(tangent).normalized()
		x = tangent.cross(z)
		var ring := []
		for k in steps:
			var a := TAU*k/steps
			ring.append(points[i] + radii[i]*(x*sin(a)+z*cos(a)))
		grid.append(ring)
	return patch(parent,m,grid,true,true)

# Smooth across the wrap, keep the two optional end faces flat.
static func patch(parent: Node3D, m: Material, rows: Array, wrap := false, caps := false, colors := PackedColorArray()) -> MeshInstance3D:
	var v := PackedVector3Array()
	var n := PackedVector3Array()
	var idx := PackedInt32Array()
	var width: int = rows[0].size()
	var height := rows.size()
	for i in height:
		for j in width:
			var prev := posmod(j-1,width) if wrap else maxi(0,j-1)
			var next := (j+1)%width if wrap else mini(j+1,width-1)
			var du: Vector3 = rows[i][next] - rows[i][prev]
			var dv: Vector3 = rows[mini(i+1,height-1)][j] - rows[maxi(0,i-1)][j]
			v.append(rows[i][j])
			n.append(du.cross(dv).normalized())
			if i<height-1 and (wrap or j<width-1):
				var a := i*width+j
				var b := i*width+next
				idx.append_array(PackedInt32Array([a,a+width,b,b,a+width,b+width]))
	if caps:
		for i in [0,height-1]:
			var start := v.size()
			var dir: Vector3 = (rows[i][0]-rows[1 if i==0 else height-2][0]).normalized()
			for j in width:
				v.append(rows[i][j])
				n.append(dir)
				if colors.size()>0:
					colors.append(colors[i*width+j])
			for j in range(1,width-1):
				if i==0:
					idx.append_array(PackedInt32Array([start,start+j,start+j+1]))
				else:
					idx.append_array(PackedInt32Array([start,start+j+1,start+j]))
	var mesh := ArrayMesh.new()
	var data := []
	data.resize(Mesh.ARRAY_MAX)
	data[Mesh.ARRAY_VERTEX] = v
	data[Mesh.ARRAY_NORMAL] = n
	data[Mesh.ARRAY_INDEX] = idx
	if colors.size()>0:
		data[Mesh.ARRAY_COLOR] = colors
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
	return place(parent,m,mesh)
