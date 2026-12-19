extends RefCounted
const Plan=preload("res://town09/plan.gd")
var g
var town
var shore:=Plan.shore()
var vertices:=PackedVector3Array()
var normals:=PackedVector3Array()
var colors:=PackedColorArray()

# Height-band clipping keeps curved and diagonal paving flush with the slope.
func _surface(poly:PackedVector2Array,h:float,kind:int):
	if poly.size()<3:return
	var bounds:=Rect2(poly[0],Vector2.ZERO)
	for p in poly:bounds=bounds.expand(p)
	var breaks:=[-110.]
	for y in [-34.,0.,34.]:
		for i in 11:breaks.append(y-5.+i)
	breaks.append(84.)
	for i in range(1,breaks.size()):
		var z:float=breaks[i-1]
		var end:float=breaks[i]
		if z>=bounds.end.y or end<=bounds.position.y:continue
		var rect:=PackedVector2Array([Vector2(-100,z),Vector2(100,z),Vector2(100,end),Vector2(-100,end)])
		for shell in Geometry2D.intersect_polygons(poly,rect):
			var triangles=Geometry2D.triangulate_polygon(shell)
			for ix in triangles:
				var p:Vector2=shell[ix]
				vertices.append(Vector3(p.x,town.ground(p.x,p.y)+h,p.y))
				normals.append(Vector3.UP)
				colors.append(Color(float(kind)/8.,0,0))

func _lane(path:PackedVector2Array,w:float,h:float,k:int):
	for part in Geometry2D.offset_polyline(path,w,Geometry2D.JOIN_ROUND,Geometry2D.END_ROUND):
		for section in Geometry2D.intersect_polygons(part,shore):_surface(section,h,k)

func build(kit):
	g=kit
	town=g.root
	_surface(shore,-.042,0)
	for p in [Vector2(-19,34),Vector2(19,-17),Vector2(-57,-34),Vector2(17,34)]:
		var ring:=PackedVector2Array()
		for i in 32:
			var a:=TAU*i/32.
			var size:=Vector2(17.1,10.1) if p.y>0 else (Vector2(15.5,13.62) if p.x>0 else Vector2(9.,6.84))
			ring.append(p+Vector2(cos(a),sin(a))*size)
		_surface(ring,-.028,3)
	var paths:=Plan.routes()
	for i in paths.size():
		var width:=2.63 if i<4 else 1.75
		_lane(paths[i],width+.66,-.019,2)
		_lane(paths[i],width+.12,-.009,4)
		_lane(paths[i],width,.002,1)
	var arrays:=[]
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=vertices
	arrays[Mesh.ARRAY_NORMAL]=normals
	arrays[Mesh.ARRAY_COLOR]=colors
	var mesh:=ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
	var node:=MeshInstance3D.new()
	var mat:=ShaderMaterial.new()
	mat.shader=preload("res://town09/paving.gdshader")
	node.mesh=mesh
	node.material_override=mat
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	town.add_child(node)
	_perimeter()

func _perimeter():
	for i in shore.size():
		var a:=shore[i]
		var b:=shore[(i+1)%shore.size()]
		var n:=maxi(1,ceili(a.distance_to(b)/2.65))
		for k in n:
			var p:=a.lerp(b,float(k)/n)
			var q:=a.lerp(b,float(k+1)/n)
			var center:=(p+q)*.5
			var len:=p.distance_to(q)
			var t:Transform3D=g.at(center.x,center.y,-p.angle_to_point(q))
			var delta:float=town.ground(q.x,q.y)-town.ground(p.x,p.y)
			if absf(center.x)<5. and center.y< -73.:continue
			g.box(t,Vector3(0,-2.71,0),Vector3(len+.142,5.596,.55),"695e51",2,Vector3(0,0,atan2(delta,len)))
			if center.y< -41.:
				g.box(t,Vector3(0,.86,0),Vector3(len+.132,.112,.094),"3e3933",7)
				g.pole(t,Vector3(-len*.5,.53,0),.183,1.07,"3d3833",7)
			else:
				g.box(t,Vector3(0,.473,0),Vector3(len+.12,.945,.463),"7c7064",2,Vector3(0,0,atan2(delta,len)))
				g.box(t,Vector3(0,.981,0),Vector3(len+.12,.172,.649),"94846e",2,Vector3(0,0,atan2(delta,len)))
