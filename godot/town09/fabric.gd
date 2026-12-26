extends RefCounted

# Each solid is an instanced primitive. Groups are split by city block to
# let the frustum discard unseen districts, and by near/far ornament level.
var root
var material:=ShaderMaterial.new()
var buckets:={}
var primitives:=[]
var tint:={}
var count:=0
var detailed:=false
const I=Transform3D.IDENTITY

func _init(scene)->void:
	root=scene
	material.shader=preload("res://town09/masonry.gdshader")
	if root.has_method("show_letter"):root.material=material
	var cube:=BoxMesh.new()
	cube.size=Vector3.ONE
	primitives.append(cube)
	for top in [.5,0.,.29]:
		var c:=CylinderMesh.new()
		c.bottom_radius=.5
		c.top_radius=top
		c.height=1.
		c.radial_segments=12
		c.rings=1
		primitives.append(c)
	var sphere:=SphereMesh.new()
	sphere.height=1.
	sphere.radius=.5
	sphere.rings=6
	sphere.radial_segments=12
	primitives.append(sphere)
	primitives.append(preload("res://town09/leaves.gd").cluster())

func at(x:float,z:float,yaw:float=0.,height:float=0.)->Transform3D:
	return Transform3D(Basis(Vector3.UP,yaw),Vector3(x,root.ground(x,z)+height,z))

func part(k:int,t:Transform3D,p:Vector3,size:Vector3,c:String,m:int,rot:Basis=Basis.IDENTITY):
	if not tint.has(c):tint[c]=Color(c).srgb_to_linear()
	var b:Transform3D=t*Transform3D(rot.scaled_local(size),p)
	var key:=Vector3i(floori(b.origin.x/32.),floori(b.origin.z/32.),k+(8 if detailed else 0))
	if not buckets.has(key):buckets[key]=[]
	buckets[key].append([b,tint[c],m])
	count+=1

func box(t:Transform3D,p:Vector3,size:Vector3,c:String,m:int=0,rot:Vector3=Vector3.ZERO):
	part(0,t,p,size,c,m,Basis.from_euler(rot) if rot!=Vector3.ZERO else Basis.IDENTITY)

func pole(t:Transform3D,p:Vector3,w:float,h:float,c:String,m:int=0,kind:int=1):
	part(kind,t,p,Vector3(w,h,w),c,m)

func ball(t:Transform3D,p:Vector3,size:Vector3,c:String,m:int=0):
	part(4,t,p,size,c,m)

func beam(t:Transform3D,a:Vector3,b:Vector3,w:float,c:String,m:int=0,d:float=0.,rounded:=false):
	var line:=b-a
	if line.length()<.001:return
	part(1 if rounded else 0,t,(a+b)*.5,Vector3(w,line.length(),d if d>0. else w),c,m,Basis(Quaternion(Vector3.UP,line.normalized())))

func signboard(t:Transform3D,p:Vector3,w:float,h:float,title:String,c:String="233736"):
	box(t,p,Vector3(w,h,.16),c,4)
	for side in [-1.,1.]:
		box(t,p+Vector3(0,side*(h*.5-.045),.091),Vector3(w-.055,.035,.03),"d3a663",7)
		box(t,p+Vector3(side*(w*.5-.055),0,.091),Vector3(.035,h-.06,.03),"d3a663",7)
	var text:=TextMesh.new()
	text.text=title
	text.font_size=52
	text.pixel_size=minf(h*.014,w/(maxi(1,title.length())*42.))
	text.depth=.028
	var font:=SystemFont.new()
	font.font_names=PackedStringArray(["Georgia","Cambria","Times New Roman"])
	font.font_weight=650
	text.font=font
	var obj:=MeshInstance3D.new()
	obj.mesh=text
	obj.transform=t.translated_local(p+Vector3(0,0,.108))
	obj.visibility_range_end=58.
	var ink:=StandardMaterial3D.new()
	ink.albedo_color=Color("ffe3ac")
	ink.emission_enabled=true
	ink.emission=Color("d49454")*.14
	obj.material_override=ink
	root.add_child(obj)

func arch(t:Transform3D,p:Vector3,r:float,w:float,c:String,d:float=.26,steps:int=15):
	for i in steps:
		var theta:float=(i+.5)*PI/steps
		var v:=Vector3(cos(theta),sin(theta),0.)
		box(t,p+v*r,Vector3(w,r*PI/steps*.995,d),c,0,Vector3(0,0,theta))

func commit()->void:
	for key in buckets:
		var batch:=MultiMesh.new()
		batch.transform_format=MultiMesh.TRANSFORM_3D
		batch.use_colors=true
		batch.use_custom_data=true
		batch.mesh=primitives[key.z%8]
		var rows:Array=buckets[key]
		batch.instance_count=rows.size()
		for i in rows.size():
			var entry=rows[i]
			batch.set_instance_transform(i,entry[0])
			batch.set_instance_color(i,entry[1])
			batch.set_instance_custom_data(i,Color(float(entry[2])/16.,0,0,1))
		var obj:=MultiMeshInstance3D.new()
		obj.multimesh=batch
		obj.material_override=material
		if key.z%8==5:
			obj.visibility_range_end=49.
			obj.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		elif key.z>=8:
			obj.visibility_range_end=53.
			obj.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(obj)
	buckets.clear()
