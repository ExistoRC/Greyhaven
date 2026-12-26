extends RefCounted
# One clump of overlapping, bent laurel-shaped leaves. Its shape is reused
# for all the trees in a street batch. No alpha textures or sorting.
static func cluster()->ArrayMesh:
	var a:=PackedVector3Array()
	var n:=PackedVector3Array()
	var indices:=PackedInt32Array()
	var dice:=RandomNumberGenerator.new()
	dice.seed=18971029
	for i in 89:
		var y:=float(i)*2./89.-1.
		var c:=sqrt(1.-y*y)
		var up:=Vector3(c*sin(i*2.399),y,c*cos(i*2.399))
		var p:=up*dice.randf_range(.26,.49)
		var outside:=up.lerp(Vector3.UP,.29).normalized()
		var side:=outside.cross(Vector3.BACK).normalized().rotated(outside,dice.randf_range(0.,PI))
		var tip:=outside.cross(side).normalized()
		var w:=dice.randf_range(.041,.089)
		var h:=dice.randf_range(.093,.16)
		var base:=a.size()
		for v in [p-tip*h,p-side*w,p+outside*.042+tip*h,p+side*w,p+outside*.028]:
			a.append(v)
			n.append((outside+(v-p)*1.63).normalized())
		for j in 4:
			var k:=base+(j+1)%4
			indices.append_array(PackedInt32Array([base+j,k,base+4,k,base+j,base+4]))
	var data:=[]
	data.resize(Mesh.ARRAY_MAX)
	data[Mesh.ARRAY_VERTEX]=a
	data[Mesh.ARRAY_NORMAL]=n
	data[Mesh.ARRAY_INDEX]=indices
	var mesh:=ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
	return mesh
