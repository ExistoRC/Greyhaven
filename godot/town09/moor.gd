extends RefCounted
var noise:=FastNoiseLite.new()
var fine:=FastNoiseLite.new()

func height(x:float,z:float)->float:
	var coast:=maxf(maxf(absf(x)-87.,z-82.),-z-170.)
	var base:=lerpf(-3.4,-.366,smoothstep(-23.,8.,z))
	var h:=noise.get_noise_2d(x,z)
	var slope:=smoothstep(0.,56.,coast+h*10.)
	var ridge:=sin((.72*x+.17*z)*.171)+cos((x-z)*.113)
	# Two low headlands flank the open channel. Keep the sea horizon
	# visible from the quay and let the spire sit above the inland ridge.
	var passage:=smoothstep(35.,144.,absf(x+18.+sin(.037*z)*22.))
	var bank:=lerpf(passage,1.,smoothstep(-170.,-73.,z))
	return base+slope*bank*(24.+ridge*1.84+h*17.+fine.get_noise_2d(x,z)*3.)

func build(g):
	noise.seed=18840314
	noise.frequency=.0195
	fine.seed=18530511
	fine.frequency=.076
	var vertices:=PackedVector3Array()
	var normals:=PackedVector3Array()
	var colors:=PackedColorArray()
	var indices:=PackedInt32Array()
	var cols:=168
	var rows:=154
	for j in rows:
		for i in cols:
			var x:=i*3.-252.
			var z:=j*3.-269.
			var y:=height(x,z)
			var u:=Vector3(2.,height(x+1.,z)-height(x-1.,z),0.)
			var v:=Vector3(0.,height(x,z+1.)-height(x,z-1.),2.)
			var n:=v.cross(u).normalized()
			var color:=Color("354c40") if n.y>.704 else Color("504f4b")
			if y<1.:color=Color("384146")
			var c:=color.lerp(Color("86a196"),smoothstep(18.,37.,y)*.43)
			vertices.append(Vector3(x,y,z))
			normals.append(n)
			colors.append(c.srgb_to_linear())
			if i>0 and j>0:
				var k:int=j*cols+i
				indices.append_array([k-cols-1,k-cols,k-1,k-1,k-cols,k])
	var arrays:=[]
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=vertices
	arrays[Mesh.ARRAY_NORMAL]=normals
	arrays[Mesh.ARRAY_COLOR]=colors
	arrays[Mesh.ARRAY_INDEX]=indices
	var mesh:=ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
	var m:=StandardMaterial3D.new()
	m.vertex_color_use_as_albedo=true
	m.roughness=.97
	m.cull_mode=BaseMaterial3D.CULL_DISABLED
	var moor:=MeshInstance3D.new()
	moor.mesh=mesh
	moor.material_override=m
	moor.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	g.root.add_child(moor)
