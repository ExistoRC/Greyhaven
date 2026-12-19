extends Node3D

# All dimensions in metres. No painted scenery, imported frames or image plates.
const G=preload("res://study/form.gd")
const Actor=preload("res://cast/townsfolk.gd")
const Surface=preload("res://prologue09/surface.gdshader")
const Water=preload("res://prologue09/water.gdshader")
var rng=RandomNumberGenerator.new()
var brass=finish("ce9853",.34,.62)
var gold=finish("efc880",.37,.52)
var black=finish("39302a",.52,.35)
var bronze=finish("825031",.43,.55)
var rust=finish("69352a",.54,.33)
var iron=finish("263038",.48,.56)
var coal=finish("25272a",.67,.17,3)
var paper=finish("e6cc9a",.84,0.,2)
var vellum=finish("d0aa74",.77,0.,2)
var oak=finish("783f23",.61,0.,1)
var walnut=finish("4a2a20",.65,0.,1)
var teak=finish("975331",.64,0.,1)
var hide=finish("58272a",.72,0.,3)
var marble=finish("7b8275",.71,0.,3)
var rock=finish("434d51",.83,0.,3)
var wax=finish("a21e24",.39,.07,3)
var ink=G.mat("492f25")
var wine=G.mat("7c221e")
var flame=glow("ffb44c",2.8)
var pale=glow("ffdfa0",1.6)
var font=SystemFont.new()
var style=SystemFont.new()
var typewriter=SystemFont.new()

func _init():
	rng.seed=10291897
	font.font_names=PackedStringArray(["Georgia","Times New Roman","SimSun"])
	style.font_names=PackedStringArray(["Palatino Linotype","Cambria","SimSun"])
	style.font_italic=true
	typewriter.font_names=PackedStringArray(["Courier New","Consolas"])

func finish(hue,grain,metallic=0.,kind=0):
	var m=ShaderMaterial.new()
	m.shader=Surface
	m.set_shader_parameter("colour",Color(hue))
	m.set_shader_parameter("rough",grain)
	m.set_shader_parameter("metal",metallic)
	m.set_shader_parameter("stock",kind)
	return m

func glow(hue,strength):
	var m=G.mat(hue)
	m.emission_enabled=true
	m.emission=Color(hue)
	m.emission_energy_multiplier=strength
	return m

func pivot(root,pos=Vector3.ZERO,rot=Vector3.ZERO):
	var n=Node3D.new()
	root.add_child(n)
	n.position=pos
	n.rotation=rot
	return n

func box(root,mat,pos,size,rot=Vector3.ZERO):
	var mesh=BoxMesh.new()
	mesh.size=size
	var obj=G.place(root,mat,mesh)
	obj.position=pos
	obj.rotation=rot
	return obj

func cylinder(root,mat,pos,r,h,r_top=-1.,steps=32):
	var mesh=CylinderMesh.new()
	mesh.top_radius=r if r_top<0 else r_top
	mesh.bottom_radius=r
	mesh.height=h
	mesh.radial_segments=steps
	var obj=G.place(root,mat,mesh)
	obj.position=pos
	return obj

func ring(root,mat,pos,r,t,angle=0.):
	var mesh=TorusMesh.new()
	mesh.inner_radius=r-t
	mesh.outer_radius=r+t
	mesh.rings=40
	mesh.ring_segments=8
	var obj=G.place(root,mat,mesh)
	obj.position=pos
	obj.rotation.x=angle
	return obj

func rod(root,mat,a,b,width):
	return G.tube(root,mat,[a,b],[width,width],9)

func cord(root,mat,path,width):
	var widths=[]
	widths.resize(path.size())
	widths.fill(width)
	return G.tube(root,mat,path,widths,8)

func lettering(root,content,pos,height,tint="41271e",flat=true,face=null):
	var label=Label3D.new()
	label.text=content
	label.font=font if face==null else face
	label.font_size=68
	label.pixel_size=height/68.
	label.modulate=Color(tint)
	label.outline_size=0
	label.position=pos
	label.rotation.x=-PI/2 if flat else 0.
	label.shaded=true
	label.double_sided=false
	label.alpha_cut=Label3D.ALPHA_CUT_DISCARD
	label.alpha_scissor_threshold=.28
	label.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	root.add_child(label)
	return label

func light(root,pos,tint,energy,reach,shadow=false):
	var bulb=OmniLight3D.new()
	bulb.position=pos
	bulb.light_color=Color(tint)
	bulb.light_energy=energy
	bulb.omni_range=reach
	bulb.omni_attenuation=1.4
	bulb.shadow_enabled=shadow
	bulb.shadow_bias=.035
	bulb.shadow_normal_bias=.45
	root.add_child(bulb)
	return bulb

func lamp(root,pos):
	var group=pivot(root,pos)
	G.loft(group,bronze,[[0.,.087,.087],[.021,.088,.088],[.03,.073,.073],[.039,.079,.079],[.073,.055,.055],[.083,.038,.038]])
	cylinder(group,black,Vector3(0,.09,0),.045,.022)
	var glass=G.mat("f1dbab",.18)
	glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	glass.albedo_color.a=.14
	G.loft(group,glass,[[.09,.047,.047],[.118,.073,.073],[.147,.078,.078],[.209,.066,.066],[.277,.05,.05]])
	var wick=G.oval(group,flame,Vector3(0,.146,0),Vector3(.024,.055,.022))
	G.oval(group,pale,Vector3(0,.136,.016),Vector3(.015,.038,.014))
	for i in 4:
		var a=i*PI/2+.84
		var arm=Vector3(cos(a),0,sin(a))
		rod(group,bronze,arm*.073+Vector3.UP*.037,arm*.071+Vector3.UP*.282,.004)
		ring(group,brass,Vector3.UP*[.028,.078,.261,.29][i],[.078,.061,.069,.058][i],.004)
	G.loft(group,black,[[.265,.081,.081],[.275,.083,.083],[.302,.044,.044],[.326,.044,.044],[.33,.052,.052]])
	ring(group,bronze,Vector3(0,.325,0),.087,.005,PI/2)
	return [group,wick,light(group,Vector3(.083,.179,.063),"ff9a47",1.4,1.85)]

func citizen(root,id,job,years,pos,yaw=0.):
	var player=Actor.new({"id":id,"gender":1,"age":years,"job":job})
	root.add_child(player)
	player.position=pos
	player.rotation.y=yaw
	# Uniform eye line for shot continuity.
	player.scale=Vector3.ONE
	if id=="edmund_vale":
		var details=preload("res://cast/portraits.gd").new()
		details.cranium=player.head.get_node("Portrait")
		details.spectacles()
		var ribbon=[]
		for j in 12:
			var u=j/11.
			ribbon.append(Vector3(-.022-.137*u,.125-.061*sin(PI*u),.164-.053*u*u))
		cord(player.torso,brass,ribbon,.0028)
	return player

func water(root,height,size,swell):
	var mesh=PlaneMesh.new()
	mesh.size=Vector2(size,size)
	mesh.subdivide_width=108
	mesh.subdivide_depth=108
	var m=ShaderMaterial.new()
	m.shader=Water
	m.set_shader_parameter("swell",swell)
	var pool=G.place(root,m,mesh)
	pool.position.y=height
	return pool

func watch(root):
	var group=pivot(root,Vector3(.015,.009,.088),Vector3(0,-.24,0))
	var metal=G.mat("bc8742",.39,.63)
	cylinder(group,metal,Vector3.ZERO,.058,.011,-1.,72)
	cylinder(group,paper,Vector3.UP*.006,.052,.002,-1.,72)
	ring(group,gold,Vector3.UP*.006,.054,.0036)
	ring(group,bronze,Vector3.UP*.007,.048,.0006)
	for i in 60:
		var a=TAU*i/60.
		box(group,ink,Vector3(.045*sin(a),.0073,-.045*cos(a)),Vector3(.0005 if i%5 else .001,.0004,.002 if i%5 else .004),Vector3(0,-a,0))
	for i in 12:
		var a=TAU*i/12.
		lettering(group,["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"][i],Vector3(.036*sin(a),.0078,-.036*cos(a)),.0088)
	lettering(group,"T.  R.",Vector3(0,.0077,.018),.006,"774c2e",true,style)
	for i in 2:
		var hand=pivot(group,Vector3.UP*(.0083+.0006*i),Vector3(0,[1.52,-2.2][i],0))
		box(hand,black,Vector3(0,0,-.013),Vector3(.0026-.001*i,.0005,.032+.008*i))
		G.oval(hand,black,Vector3(0,0,-.023-.008*i),Vector3(.0028,.0004,.0053))
	var sweep=pivot(group,Vector3.UP*.0098)
	box(sweep,wine,Vector3(0,0,-.015),Vector3(.001,.0004,.055))
	cylinder(group,brass,Vector3.UP*.011,.003,.002)
	var crown=cylinder(group,brass,Vector3(0,0,-.062),.008,.013)
	crown.rotation.x=PI/2
	ring(group,metal,Vector3(0,0,-.079),.012,.0024)
	for i in 28:
		var a=i*.13
		var pt=Vector3(.104-.104*cos(a),-.006,-.089-.076*sin(a))
		var link=ring(group,metal,pt,.006,.0015,(i%2)*1.25)
		link.rotation.y=-a
	return sweep

func report(root,stamp_title):
	var leaf=pivot(root,Vector3(-.012,.004,.047),Vector3(0,.078,0))
	box(leaf,paper,Vector3.ZERO,Vector3(.348,.006,.442))
	for s in [-1,1]:
		box(leaf,ink,Vector3(.157*s,.0035,0),Vector3(.001,.0003,.404))
		box(leaf,ink,Vector3(.16*s,.0036,0),Vector3(.00055,.0003,.409))
		box(leaf,ink,Vector3(0,.0035,.202*s),Vector3(.315,.0003,.001))
	lettering(leaf,"GREYHAVEN",Vector3(0,.004,-.179),.026)
	lettering(leaf,stamp_title,Vector3(0,.004,-.15),.0124,"7f2923",true,typewriter)
	return leaf

func ruled(root,pos,w,d,count):
	var nib=G.mat("7d5c40")
	for i in count:
		var len=w*rng.randf_range(.59,1.)
		box(root,nib,pos+Vector3(len*.5,0,i*d/count),Vector3(len,.00028,.00083))
		for k in 3:
			box(root,nib,pos+Vector3(len*(k+.32)/3.,.0001,i*d/count-.0019),Vector3(len*rng.randf_range(.066,.194),.00021,.0014))

func ledger(root):
	var leaf=report(root,"MINE INQUEST     /     OCTOBER 1884")
	var names=["J. WELLS","W. HALE","A. KENT","T. SHAW","L. HALL","THOMAS REED","H. FINN","B. FORD","E. NASH","C. HAIG","G. BELL","M. WYNN"]
	for i in 12:
		var z=-.117+i*.0217
		var col="853024" if i==5 else "412e27"
		lettering(leaf,"%02d"%(i+1),Vector3(-.124,.004,z),.011,col,true,typewriter)
		lettering(leaf,names[i],Vector3(-.035,.004,z),.013,col,true,typewriter)
		lettering(leaf,"1884",Vector3(.109,.004,z),.01,col,true,typewriter)
		box(leaf,ink,Vector3(0,.0035,z+.01),Vector3(.287,.00023,.00045))
	lettering(leaf,"13",Vector3(-.12,.004,.162),.022,"78241f",true,style)
	lettering(leaf,"In confidence",Vector3(.054,.004,.167),.019,"7f2620",true,style)
	for i in 3:
		box(leaf,wine,Vector3(-.047,.004,.158+i*.0028),Vector3(.088,.0004,.003),Vector3(0,.052-i*.038,0))
	return leaf

func envelope(root):
	# The same unopened envelope as the inspection. The two faces share one
	# pivot. The close cuts show its obverse and reverse, never the contents.
	var letter=pivot(root,Vector3(0,.009,.065),Vector3(0,-.052,0))
	letter.name="ReedLetter"
	box(letter,finish("debf8c",.84,0.,2),Vector3.ZERO,Vector3(.305,.00288,.169))
	var address=pivot(letter)
	address.name="Address"
	lettering(address,"Mr. Thomas Reed",Vector3(-.0115,.00218,-.0183),.0225,"352d25",true,style)
	lettering(address,", East Street",Vector3(.017,.00218,.01),.0169,"352d25",true,style)
	lettering(address,"Greyhaven",Vector3(.0324,.00218,.0371),.012,"352d25",true,style)
	handwritten_three(address)
	lettering(address,"VOID   /   413",Vector3(-.1013,.00256,.0543),.0101,"912920")
	for side in [-1,1]:
		box(address,wine,Vector3(-.101,.00246,.054+side*.0091),Vector3(.0757,.0003,.00089))
	for i in 7:
		cylinder(address,ink,Vector3(-.1305+i*.0094,.0021,.071),.00261,.00046)
	cylinder(address,bronze,Vector3(.1165,.00167,-.0501),.0209,.00041)
	cylinder(address,vellum,Vector3(.1165,.00211,-.0501),.0191,.00051)
	lettering(address,"29 OCT\n1897",Vector3(.1165,.0031,-.0501),.0076,"6b483b")
	var flap=pivot(letter,Vector3.ZERO,Vector3(0,0,PI))
	flap.name="ParishSeal"
	for side in [-1,1]:
		rod(flap,bronze,Vector3(.152*side,.00158,-.083),Vector3(0,.00158,.0141),.0007)
		rod(flap,bronze,Vector3(.152*side,.00158,.083),Vector3(.0324*side,.00158,-.0063),.00053)
		rod(flap,wine,Vector3(-.152,.0024,-.00626+side*.00141),Vector3(.152,.0024,-.00626+side*.00141),.00086)
	lettering(flap,"S. VEIL    •    PAROCHIAL OFFICE",Vector3(0,.00271,-.0554),.008,"664131")
	lettering(flap,"G R E Y H A V E N",Vector3(0,.00271,.0585),.0081,"623f32")
	var tide=pivot(flap)
	tide.name="LowLight"
	var patina=finish("315956",.49,.32)
	for k in 3:
		var wave=[]
		var z=.0047+.005*k
		for i in 46:
			var x=i*.049
			wave.append(Vector3(.0209+.0522*x,.00297,z-.00418*sin(x*7.)))
		cord(tide,patina,wave,.00063)
		rod(tide,patina,Vector3(.0282,.00317,z+.00053),Vector3(.0214,.00317,z-.00313),.00083)
	var seal=pivot(flap,Vector3(0,.0037,-.00313))
	seal.name="Wax"
	var claret=finish("741c17",.57,.18,3)
	var copper=finish("dc7841",.47,.11,3)
	cylinder(seal,claret,Vector3.ZERO,.0261,.00423)
	for i in 37:
		if i==18:continue
		var a=TAU*i/37.
		cylinder(seal,wax,Vector3(.0233*cos(a),.00016,-.0233*sin(a)),.00386+.00115*sin(17.*a),.00334,-1.,13)
	cylinder(seal,finish("b63a22",.43,.24,3),Vector3.UP*.00236,.02172,.00178)
	cylinder(seal,claret,Vector3.UP*.00361,.01991,.00131)
	var lamp_mark=pivot(seal,Vector3.UP*.00455)
	lamp_mark.name="SevenBranches"
	for i in range(-3,4):
		var x=i*.00444
		# The left tooth broke off the parish die, leaving a short stump.
		var end_z=-.00235 if i==-3 else -.01044+.00183*abs(i)
		var path=[Vector3(x,0,end_z),Vector3(x,0,.00146),Vector3(0,0,.00663)]
		cord(lamp_mark,copper,path,.00069)
	cylinder(seal,copper,Vector3(0,.00466,.0101),.00292,.00104)
	return letter

func handwritten_three(address):
	# Ink laid down by a steel nib. The last curve doubles back on itself.
	var stroke=pivot(address,Vector3(-.031,.00175,.0098))
	stroke.name="ReedHook"
	stroke.scale.y=.19
	var knots=[Vector2(-3.3,-3.8),Vector2(-1.7,-7.),Vector2(4.9,-6.8),Vector2(3.7,-3.6),
		Vector2(3.25,-1.8),Vector2(.17,-.54),Vector2(-1.23,-.31),
		Vector2(3.75,-1.1),Vector2(5.11,2.26),Vector2(2.61,4.98),
		Vector2(-.49,8.29),Vector2(-7.4,7.7),Vector2(-6.26,4.4),
		Vector2(-5.57,2.26),Vector2(-3.21,3.37),Vector2(-4.01,4.74)]
	var path=[]
	var widths=[]
	for k in 5:
		for step in 17:
			if step==0 and k>0:continue
			var u=step/16.
			var at=k*3
			var xy=knots[at].bezier_interpolate(knots[at+1],knots[at+2],knots[at+3],u)
			path.append(Vector3(xy.x,0,xy.y)*.001)
			widths.append(.00028+.00049*sin(u*PI)*(.67 if k==4 else 1.))
	G.tube(stroke,G.mat("352d25"),path,widths,9)
