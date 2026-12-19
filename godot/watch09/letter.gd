extends SubViewportContainer

# An unopened letter. The camera sees two different physical faces. The
# minute ridges under the seal are readable only under the travelling lamp.
var paper := Node3D.new()
var tide := Node3D.new()
var lamp := OmniLight3D.new()
var turn := 0.
var tilt := Vector2.ZERO
var grazing := false
var font := SystemFont.new()

func _solid(parent:Node, mesh:Mesh, p:Vector3, hex:String, shine:=0.) -> MeshInstance3D:
	var ob:=MeshInstance3D.new()
	ob.mesh=mesh
	ob.position=p
	var mat:=StandardMaterial3D.new()
	mat.albedo_color=Color(hex)
	mat.metallic=shine
	mat.roughness=.65-shine*.37
	ob.material_override=mat
	parent.add_child(ob)
	return ob

func _line(parent:Node,a:Vector2,b:Vector2,z:float,w:float,c:String) -> void:
	var mesh:=BoxMesh.new()
	mesh.size=Vector3(a.distance_to(b)+.003,w,.008)
	var p:=(a+b)*.5
	var ob:=_solid(parent,mesh,Vector3(p.x,p.y,z),c)
	ob.rotation.z=(b-a).angle()

func _round(parent:Node,p:Vector3,r:float,h:float,c:String,shine:=0.) -> void:
	var mesh:=CylinderMesh.new()
	mesh.top_radius=r
	mesh.bottom_radius=r
	mesh.height=h
	mesh.radial_segments=48
	_solid(parent,mesh,p,c,shine).rotation.x=PI*.5

func _text(parent:Node,words:String,p:Vector3,s:float,c:String) -> void:
	var label:=Label3D.new()
	parent.add_child(label)
	label.font=font
	label.text=words
	label.position=p
	label.modulate=Color(c)
	label.pixel_size=s/76.
	label.font_size=76
	label.outline_size=0
	label.shaded=true
	label.double_sided=false

func _ready() -> void:
	stretch=true
	mouse_filter=Control.MOUSE_FILTER_STOP
	var vp:=SubViewport.new()
	vp.own_world_3d=true
	vp.transparent_bg=true
	vp.msaa_3d=Viewport.MSAA_2X
	add_child(vp)
	vp.add_child(paper)
	font.font_names=PackedStringArray(["Georgia","Times New Roman"])
	var cam:=Camera3D.new()
	vp.add_child(cam)
	cam.position=Vector3(0,0,7.8)
	cam.fov=33
	vp.add_child(lamp)
	lamp.position=Vector3(-2,2,4)
	lamp.light_color=Color("ffe6ae")
	lamp.light_energy=5.
	lamp.omni_range=9.
	var fill:=DirectionalLight3D.new()
	vp.add_child(fill)
	fill.light_energy=.68
	fill.rotation_degrees=Vector3(9,-16,0)
	var page:=BoxMesh.new()
	page.size=Vector3(5.84,3.23,.055)
	_solid(paper,page,Vector3.ZERO,"debf8c")
	for side in [-1,1]:
		_line(paper,Vector2(2.91*side,1.6),Vector2(0,-.27),.03,.026,"907253")
		_line(paper,Vector2(2.91*side,-1.6),Vector2(.62*side,.12),.03,.02,"987751")
		_line(paper,Vector2(-2.91,.12+side*.027),Vector2(2.91,.12+side*.027),.046,.033,"7b2422")
	_round(paper,Vector3(0,.06,.071),.5,.081,"741c17",.18)
	for i in 37:
		var a:=TAU*i/37.
		_round(paper,Vector3(.446*cos(a),.06+.446*sin(a),.074),.074+.022*sin(17.*a),.064,"8d2519",.18)
	_round(paper,Vector3(0,.06,.116),.416,.034,"b63a22",.24)
	_round(paper,Vector3(0,.06,.14),.381,.025,"852422",.13)
	for i in range(-3,4):
		var x:=i*.085
		var y:=.26-.035*absf(i)
		_line(paper,Vector2(x,y-(.074 if i==-3 else 0.)),Vector2(x,.032),.158,.025,"dc7841")
		_line(paper,Vector2(x,.032),Vector2(0,-.067),.158,.025,"dc7841")
	_round(paper,Vector3(0,-.134,.16),.056,.02,"df8247")
	_text(paper,"S. VEIL    •    PAROCHIAL OFFICE",Vector3(0,1.06,.052),.154,"664131")
	_text(paper,"G R E Y H A V E N",Vector3(0,-1.12,.052),.155,"623f32")
	paper.add_child(tide)
	for j in 3:
		for i in range(45):
			var x:=i*.049
			var y:=-.09-.096*j
			_line(tide,Vector2(.4+x,y+.08*sin(x*7.)),Vector2(.449+x,y+.08*sin((x+.049)*7.)),.057,.024,"315956")
		_line(tide,Vector2(.54,-.10-.096*j),Vector2(.41,-.03-.096*j),.061,.032,"315956")
	var back:=Node3D.new()
	paper.add_child(back)
	back.rotation.y=PI
	_text(back,"Mr. Thomas Reed",Vector3(-.22,.35,.042),.43,"352d25")
	_text(back,", East Street",Vector3(.26,-.19,.042),.323,"352d25")
	# A pen stroke with a hooked tail on the house number.
	var ink:=Curve2D.new()
	ink.add_point(Vector2(-.813,-.125),Vector2.ZERO,Vector2(.08,.12))
	ink.add_point(Vector2(-.765,-.19),Vector2(.15,.006),Vector2(.169,.012))
	ink.add_point(Vector2(-.834,-.28),Vector2(.049,-.168),Vector2(-.025,.053))
	ink.add_point(Vector2(-.792,-.274),Vector2(-.01,.042))
	ink.bake_interval=.009
	var stroke:=ink.get_baked_points()
	for i in stroke.size()-1:_line(back,stroke[i],stroke[i+1],.055,.021,"352d25")
	_text(back,"Greyhaven",Vector3(.62,-.71,.042),.23,"352d25")
	_text(back,"VOID   /   413",Vector3(-1.94,-1.04,.049),.193,"912920")
	for j in 2:
		_line(back,Vector2(-2.66,-1.21+j*.35),Vector2(-1.21,-1.21+j*.35),.048,.017,"912920")
	for i in 7:
		_round(back,Vector3(-2.5+i*.18,-1.36,.049),.05,.01,"423729")
	for i in 2:
		_round(back,Vector3(2.23,.96,.038+i*.008),.4-i*.034,.008,"805641" if i==0 else "d0b07d")
	_text(back,"29 OCT\n1897",Vector3(2.23,.96,.06),.145,"6b483b")

func _gui_input(e:InputEvent) -> void:
	if e is InputEventMouseMotion:
		tilt=(e.position/size-Vector2(.5,.5))*.34

func _process(dt:float) -> void:
	var t:=minf(1.,dt*9.)
	paper.rotation.y=lerpf(paper.rotation.y,turn+tilt.x,t)
	paper.rotation.x=lerpf(paper.rotation.x,tilt.y+(.26 if grazing else -.065),t)
	paper.rotation.z=-.052
	tide.visible=grazing
	lamp.position=lamp.position.lerp(Vector3(3.,-.6,1.1) if grazing else Vector3(-2,2,4),t)

