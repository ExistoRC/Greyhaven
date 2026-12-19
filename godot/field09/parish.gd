extends Node3D

# St Veil, south wall of the west aisle. The floor, pews, altar and two
# pendants are already in Rooms._chapel. Measurements below are in metres.
const P=preload("res://field09/parish_points.gd")
const Fabric=preload("res://town09/fabric.gd")
const WALNUT="412620"
const OAK="78422a"
const GOLD="f3c584"
const BRASS="bf8d48"
const GREEN="1b4946"
const INK="232735"
const RED="8e3034"
const PAPER="efd8af"
const TWINE="e9bc7f"
const WOOL=["67493d","455970","596447","81373b","4b4445","b37f4c",
	"33485c","685045","4e655c","93563c","5c3b46","28485a"]
const PITCH=.291
const TABLE=Vector2(-25.115,47.48)
const TABLE_SIZE=Vector2(.63,1.82)

var stage:=0
var plates:Array[Vector3]=[]
var tags:Array[Vector3]=[]
var numerals:=SurfaceTool.new()
var knot:Node3D
var reading:Node3D
var checked:Node3D
var closed:Node3D
var envelope:Node3D
var lamp:OmniLight3D
var font:=SystemFont.new()

func build(town)->void:
	if knot:return
	font.font_names=PackedStringArray(["Georgia","SimSun","Noto Serif CJK SC","Microsoft YaHei"])
	font.font_weight=650
	var g:=Fabric.new(self)
	g.material=town.material
	g.detailed=true
	var floor_y:float=town.ground(P.STOP.x,P.STOP.y)
	var rack:=Transform3D(Basis(Vector3.UP,PI),Vector3(P.FACE.x,floor_y,P.FACE.z+.38))
	var table:=Transform3D(Basis(Vector3.UP,PI*.5),Vector3(TABLE.x,floor_y,TABLE.y))
	_aisle(g,rack)
	_wardrobe(g,rack)
	_check_desk(g,table)
	_guest_lamp(g,rack.translated_local(Vector3(-5.35,.93,1.14)))
	g.commit()
	# Leave the passage between the pews and the altar, and a return
	# path along the outside of the pews, clear all the way to the door.
	town.block(TABLE,TABLE_SIZE)
	town.block(Vector2(P.FACE.x+1.69,P.FACE.z+.185),Vector2(4.05,.67))
	set_stage(stage)

func set_stage(value:int)->void:
	stage=clampi(value,0,4)
	if not knot:return
	reading.visible=stage in [1,2,3]
	checked.visible=stage in [2,3]
	closed.visible=stage==4
	envelope.visible=not closed.visible
	lamp.light_energy=.16 if closed.visible else .69

func _group(g:Fabric,title:String)->Fabric:
	var holder:=Node3D.new()
	holder.name=title
	add_child(holder)
	var kit:=Fabric.new(holder)
	kit.material=g.material
	kit.detailed=true
	return kit

func _ink(t:Transform3D,p:Vector3,words:String,height:float,colour:=INK,parent:Node3D=self)->Label3D:
	var text:=Label3D.new()
	text.font=font
	text.text=words
	text.font_size=72
	text.pixel_size=height/72.
	text.modulate=Color(colour)
	text.outline_size=1
	text.outline_modulate=Color(colour)
	text.transform=t.translated_local(p)
	text.visibility_range_end=13.
	text.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(text)
	return text

func _wardrobe(g:Fabric,t:Transform3D)->void:
	var casework:=t.translated_local(Vector3(-1.695,0,0))
	g.box(casework,Vector3(0,1.285,.054),Vector3(3.99,2.51,.111),WALNUT,4)
	for i in 13:
		var x:float=(i-12)*PITCH
		g.box(t,Vector3(x,1.09,.119),Vector3(PITCH-.009,1.779,.024),["634135","75503c"][i%2],4)
	for side in [-1.,1.]:
		var x:float=side*1.947
		g.box(casework,Vector3(x,1.296,.196),Vector3(.089,2.53,.409),WALNUT,4)
		g.box(casework,Vector3(x,1.335,.402),Vector3(.058,2.197,.021),OAK,4)
		for y in [.234,2.328]:
			g.box(casework,Vector3(x,y,.415),Vector3(.09,.046,.017),BRASS,7)
	for h in [.114,2.497]:
		g.box(casework,Vector3(0,h,.251),Vector3(4.04,.137,.558),OAK,4)
		g.box(casework,Vector3(0,h,.534),Vector3(4.02,.014,.015),BRASS,7)
	g.box(casework,Vector3(0,2.217,.137),Vector3(3.866,.413,.107),GREEN,4)
	for y in [2.04,2.39]:
		g.box(casework,Vector3(0,y,.197),Vector3(3.826,.016,.019),BRASS,7)
	# One batched textile mesh. Twelve coats of varying lengths, colours,
	# repairs and folds, with separate brass numbers and paper tickets.
	var wool:=SurfaceTool.new()
	wool.begin(Mesh.PRIMITIVE_TRIANGLES)
	numerals.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in 13:
		var hook:=t.translated_local(Vector3((i-12)*PITCH,0,0))
		_hook(g,hook)
		if i<12:_coat(g,wool,hook,i)
		else:_twine(g,hook)
	var mat:=StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo=true
	mat.roughness=.98
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	var clothes:=MeshInstance3D.new()
	clothes.name="Overcoats"
	clothes.mesh=wool.commit()
	clothes.material_override=mat
	clothes.visibility_range_end=27.
	add_child(clothes)
	var ink:=StandardMaterial3D.new()
	ink.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	ink.albedo_color=Color(INK)
	var numbers:=MeshInstance3D.new()
	numbers.mesh=numerals.commit()
	numbers.material_override=ink
	numbers.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	numbers.visibility_range_end=17.
	add_child(numbers)
	numerals.clear()

# Batch the type on the enamel plates and their matching paper slips.
func _number(t:Transform3D,positions:Array[Vector3],height:float)->void:
	positions.append(t.origin)
	var type:=TextMesh.new()
	type.text=str(positions.size())
	type.font=font
	type.font_size=72
	type.depth=0.
	var bounds:=type.get_aabb()
	if bounds.size.y<=0.:return
	var scale_factor:=height/bounds.size.y
	numerals.append_from(type,0,t.scaled_local(Vector3.ONE*scale_factor).translated_local(-bounds.get_center()))

func _hook(g:Fabric,t:Transform3D)->void:
	var metal:=t.rotated_local(Vector3.RIGHT,PI*.5)
	var pick:=Vector3(0,.204,-2.213)
	g.pole(metal,pick,.252,.036,BRASS,7)
	g.pole(metal,pick+Vector3.UP*.022,.221,.014,PAPER)
	_number(t.translated_local(Vector3(0,2.213,.237)),plates,.087)
	var pos:=Vector3(0,1.847,.162)
	g.box(t,pos,Vector3(.108,.302,.056),BRASS,7)
	for y in [-.115,.115]:
		g.ball(t,pos+Vector3(0,y,.033),Vector3(.03,.03,.014),WALNUT,7)
	# The end curls up in front of the neck loop.
	var a:=pos+Vector3(0,0,.021)
	for b in [Vector3(0,1.771,.319),Vector3(0,1.776,.38),Vector3(0,1.827,.422),Vector3(0,1.897,.412)]:
		g.beam(t,a,b,.043,BRASS,7,0.,true)
		g.ball(t,b,Vector3.ONE*.043,BRASS,7)
		a=b
	g.ball(t,a,Vector3(.069,.069,.069),GOLD,7)

func _twine(g:Fabric,t:Transform3D)->void:
	var kit:=_group(g,"KnottedCord")
	knot=kit.root
	# A loop around the shank, two crossing turns and frayed ends. Nothing
	# hangs from this knot, even after a slip is checked at the desk.
	var thread:=[Vector3(0,1.69,.38),Vector3(-.042,1.754,.34),Vector3(-.029,1.797,.333),
		Vector3(0,1.809,.332),Vector3(.032,1.797,.333),Vector3(.042,1.754,.34),
		Vector3(.008,1.693,.395),Vector3(-.038,1.675,.372),Vector3(.012,1.645,.348),
		Vector3(.044,1.657,.379),Vector3(.026,1.684,.402),Vector3(-.014,1.65,.405),
		Vector3(-.035,1.588,.391),Vector3(-.016,1.469,.377),Vector3(-.049,1.328,.368)]
	for i in range(1,thread.size()):
		kit.beam(t,thread[i-1],thread[i],.024,TWINE,11,0.,true)
		kit.ball(t,thread[i],Vector3.ONE*.024,TWINE,11)
	# A single blue ply unwinds from the lower turn of the knot.
	var blue:=[Vector3(.038,1.684,.405),Vector3(-.006,1.655,.422),
		Vector3(-.041,1.588,.404),Vector3(-.016,1.471,.389),
		Vector3(-.064,1.403,.396),Vector3(-.071,1.311,.388),Vector3(-.092,1.273,.394)]
	for i in range(1,blue.size()):
		kit.beam(t,blue[i-1],blue[i],.011,"177dc2",0,0.,true)
	kit.beam(t,thread[0],Vector3(.039,1.56,.365),.024,TWINE,11,0.,true)
	for p in [thread.back(),Vector3(.039,1.56,.365)]:
		for i in 4:
			kit.beam(t,p,p+Vector3((i-1.5)*.011,-.042-.008*(i%3),sin(i)*.014),.005,PAPER)
	kit.commit()

# Sweep elliptical cross-sections down the coat. Radius and pleat depth
# change at the shoulders, waist, skirt and hem so the cloth reads in relief.
func _cloth(wool:SurfaceTool,t:Transform3D,rows:Array,dye:Color,pleat:float)->void:
	const N=16
	var rings:=[]
	for row in rows:
		var ring:=[]
		for i in N:
			var theta:=i*TAU/N
			var ripple:float=1.+pleat*sin(5.*theta+row[0]*1.3)
			var local:=Vector3(row[1]+row[2]*cos(theta),row[0],row[3]+row[4]*sin(theta)*ripple)
			var normal:=Vector3(cos(theta),.11,sin(theta)*ripple).normalized()
			ring.append([t*local,t.basis*normal,dye*(.69+.27*cos(5.*theta+row[0]))])
		rings.append(ring)
	for j in rings.size()-1:
		for i in N:
			var k:=(i+1)%N
			for v in [rings[j][i],rings[j+1][i],rings[j+1][k],rings[j][i],rings[j+1][k],rings[j][k]]:
				wool.set_color(v[2])
				wool.set_normal(v[1])
				wool.add_vertex(v[0])

func _coat(g:Fabric,wool:SurfaceTool,hook:Transform3D,i:int)->void:
	var hue:String=WOOL[i]
	var dye:=Color(hue).srgb_to_linear()
	var hem:=.29+((i*7)%5)*.082
	var t:=hook.translated_local(Vector3(0,0,.354)).rotated_local(Vector3.UP,.13*sin(7.*i))
	var trim:=Color(hue).lightened(.16).to_html(false)
	var cuff:=1.012+.025*(i%4)
	for side in [-1.,1.]:
		g.beam(t,Vector3(0,1.794,0),Vector3(.039*side,1.667,0),.017,trim,11)
		var x:float=.117*side
		_cloth(wool,t,[[1.601,x*.75,.024,.006,.024],[1.542,x,.051,.004,.078],
			[1.26,x*1.07,.045,.046,.062],[cuff,x*.89,.047,.093,.064]],dye,.11)
		g.box(t,Vector3(.89*x,cuff,.093),Vector3(.083,.047,.119),trim,11,Vector3(.11,0,side*.12))
	_cloth(wool,t,[[1.698,0,.06,0,.054],[1.615,0,.087,0,.103],[1.548,0,.124,0,.114],
		[1.346,0,.116,0,.13],[1.091,0,.096,.013,.088],[(1.053+hem)*.5,.006,.118,0,.099],
		[hem,.015*sin(i),.133,.006,.134]],dye,.19)
	for s in [-1.,1.]:
		g.beam(t,Vector3(s*.056,1.665,.085),Vector3(s*.105,1.528,.123),.053,trim,11,.036)
		g.beam(t,Vector3(s*.091,1.536,.124),Vector3(0,1.309,.146),.044,hue,11,.035)
		g.beam(t,Vector3(s*.054,.904,.109),Vector3(s*.111,.931,.087),.026,trim,11)
	for j in 4:
		g.ball(t,Vector3(.011,1.334-j*.099,.153-j*.014),Vector3(.022,.022,.014),BRASS,7)
	if i%3==0 or i==11:
		g.box(t,Vector3(.066,hem+.135,.127),Vector3(.093,.123,.015),trim,11,Vector3(.05,.31,-.1))
		for j in 4:
			g.box(t,Vector3(.041+.015*j,hem+.177,.148-j*.005),Vector3(.004,.018,.004),TWINE)
	var tag:=t.translated_local(Vector3(-.049,1.376+.037*sin(5.*i),.18)).rotated_local(Vector3.BACK,.117*cos(i*3.))
	var tie:=t*Vector3(-.035,1.625,.123)
	g.beam(Transform3D.IDENTITY,tag*Vector3(0,.055,.006),tie,.006,TWINE)
	g.beam(Transform3D.IDENTITY,tie,hook*Vector3(0,1.778,.364),.006,TWINE)
	g.box(tag,Vector3.ZERO,Vector3(.105,.159,.008),PAPER,11)
	g.ball(tag,Vector3(0,.055,.006),Vector3(.019,.019,.007),BRASS,7)
	g.box(tag,Vector3(0,-.057,.005),Vector3(.088,.006,.002),RED)
	_number(tag.translated_local(Vector3(0,-.008,.008)),tags,.041)

func _check_desk(g:Fabric,t:Transform3D)->void:
	# Knee recess, two drawer stacks and a raised rim inside the west wall.
	g.box(t,Vector3(0,.958,0),Vector3(1.82,.09,.63),OAK,10)
	g.box(t,Vector3(0,.953,.313),Vector3(1.811,.017,.015),BRASS,7)
	g.box(t,Vector3(0,1.01,.01),Vector3(1.73,.012,.55),GREEN,11)
	for side in [-1.,1.]:
		var d:=t.translated_local(Vector3(.681*side,.475,0))
		g.box(d,Vector3.ZERO,Vector3(.388,.885,.528),WALNUT,4)
		for j in 3:
			g.box(d,Vector3(0,.271*(j-1),.281),Vector3(.346,.242,.043),OAK,4)
			g.ball(d,Vector3(0,.271*(j-1),.322),Vector3(.061,.061,.046),BRASS,7)
	# The envelope and the counterfoil can be read by turning right from
	# the empty hook. The separate trays never touch the coat rack.
	var slope:=t.translated_local(Vector3(-.582,1.235,.03)).rotated_local(Vector3.UP,.52).rotated_local(Vector3.RIGHT,-.44)
	g.box(slope,Vector3(0,0,-.035),Vector3(.535,.474,.063),WALNUT,4)
	g.box(slope,Vector3(0,-.21,0),Vector3(.543,.034,.066),BRASS,7)
	var seal:=_group(g,"BellEnvelope")
	envelope=seal.root
	seal.box(slope,Vector3.ZERO,Vector3(.478,.351,.031),PAPER,11)
	for side in [-1.,1.]:
		seal.beam(slope,Vector3(side*.231,.162,.019),Vector3(0,-.05,.019),.004,OAK)
		seal.box(slope,Vector3(.016*side,-.096,.018),Vector3(.023,.147,.004),RED,0,Vector3(0,0,.135*side))
	var wax:=slope.translated_local(Vector3(0,-.055,.027)).rotated_local(Vector3.RIGHT,PI*.5)
	seal.pole(wax,Vector3.ZERO,.112,.02,"892723")
	seal.pole(wax,Vector3.UP*.012,.087,.009,"c03726")
	seal.pole(wax,Vector3.UP*.019,.066,.007,"831d20")
	_ink(slope,Vector3(0,.091,.02),"试铃封套",.059,INK,envelope)
	seal.commit()
	var cover:=_group(g,"Shut")
	closed=cover.root
	cover.box(slope,Vector3.ZERO,Vector3(.486,.369,.04),RED,4)
	_ink(slope,Vector3(0,.006,.024),"本班已结",.069,PAPER,closed)
	cover.commit()
	var pad:=t.translated_local(Vector3(-.074,1.13,.103)).rotated_local(Vector3.RIGHT,-.958)
	g.box(pad,Vector3(0,0,-.018),Vector3(.354,.419,.036),WALNUT,4)
	g.box(pad,Vector3.ZERO,Vector3(.321,.39,.007),PAPER,11)
	_ink(pad,Vector3(0,.135,.006),"交 衣 挂 签",.042)
	for j in 3:
		g.box(pad,Vector3(0,.08-j*.078,.005),Vector3(.287,.003,.002),OAK)
	var tab:=_group(g,"Reading")
	reading=tab.root
	tab.box(pad,Vector3(.153,0,.008),Vector3(.085,.058,.006),RED)
	tab.box(pad,Vector3(.179,0,.013),Vector3(.007,.055,.003),PAPER)
	tab.commit()
	var slip:=_group(g,"CountChecked")
	checked=slip.root
	_ink(pad,Vector3(-.014,.04,.01),"衣　十二件",.042,INK,checked)
	_ink(pad,Vector3(-.014,-.038,.01),"十三号　空",.042,INK,checked)
	var sealmark:=pad.translated_local(Vector3(.074,-.127,.011)).rotated_local(Vector3.BACK,.2)
	for y in [-.036,.036]:
		slip.box(sealmark,Vector3(0,y,0),Vector3(.119,.004,.003),RED)
		slip.box(sealmark,Vector3(y*1.6,0,0),Vector3(.004,.07,.003),RED)
	_ink(sealmark,Vector3(0,0,.003),"核过",.046,RED,checked)
	slip.commit()
	# Spools, spare cloth and sealing tools.
	for i in 4:
		var p:=Vector3(.66,1.054+.074*i,-.116)
		g.box(t,p,Vector3(.389,.07,.246),[RED,"886847",GREEN,"556578"][i],11,Vector3(0,.065*sin(i*5.),0))
		g.box(t,p+Vector3(.053,0,.132),Vector3(.035,.066,.018),TWINE)
	for i in 3:
		var p:=Vector3(.499+.115*i,1.087,.159)
		g.pole(t,p,.086,.123,["d2bb8e",RED,INK][i],11)
		for y in [-.063,.063]:g.pole(t,p+Vector3.UP*y,.102,.014,OAK,4)
	g.pole(t,Vector3(.284,1.033,.159),.127,.033,BRASS,7)
	g.ball(t,Vector3(.284,1.119,.159),Vector3(.082,.153,.082),WALNUT,4)
	var hood:=t.translated_local(Vector3(.226,1.017,-.122))
	g.pole(hood,Vector3(0,.034,0),.211,.063,BRASS,7,3)
	g.pole(hood,Vector3(0,.174,0),.046,.243,BRASS,7)
	g.ball(hood,Vector3(0,.337,0),Vector3(.18,.176,.18),"ffce84",9)
	g.pole(hood,Vector3(0,.441,0),.303,.154,GREEN,7,3)
	g.pole(hood,Vector3(0,.361,0),.311,.014,GOLD,7)
	g.ball(hood,Vector3(0,.538,0),Vector3(.069,.071,.069),GOLD,7)
	lamp=_light(hood*Vector3(-.073,.317,.219),.69,2.42,"ffbd79")

func _light(p:Vector3,energy:float,radius:float,hue:String)->OmniLight3D:
	var light:=OmniLight3D.new()
	light.position=p
	light.light_color=Color(hue)
	light.light_energy=energy
	light.omni_range=radius
	light.distance_fade_enabled=true
	light.distance_fade_begin=16.
	add_child(light)
	return light

func _guest_lamp(g:Fabric,t:Transform3D)->void:
	# The parish's seven-branched guest lamp. Only the outer six burn.
	g.pole(t,Vector3(0,.047,0),.38,.094,BRASS,7,3)
	g.pole(t,Vector3(0,.43,0),.061,.758,BRASS,7)
	for h in [.119,.225,.406,.709]:
		g.ball(t,Vector3(0,h,0),Vector3(.106,.069,.106),GOLD,7)
	for j in range(-3,4):
		var x:=j*.203
		var y:=.837-.061*absf(j)
		if j:
			var base:=.625-.129*absf(j)
			g.beam(t,Vector3(0,base,0),Vector3(.81*x,base+.093,0),.037,BRASS,7,0.,true)
			g.beam(t,Vector3(.81*x,base+.093,0),Vector3(x,base+.161,0),.037,BRASS,7,0.,true)
			g.beam(t,Vector3(x,base+.161,0),Vector3(x,y,0),.037,BRASS,7,0.,true)
			g.ball(t,Vector3(x,y+.111,0),Vector3(.047,.133,.047),"ffb555",9)
		var bowl:=t.translated_local(Vector3(x,y,0)).rotated_local(Vector3.RIGHT,PI)
		g.pole(bowl,Vector3.ZERO,.167,.071,BRASS,7,3)
		g.pole(bowl,Vector3(0,-.035,0),.17,.017,GOLD,7)
		g.pole(bowl,Vector3(0,-.045,0),.142,.007,WALNUT)
	_light(t*Vector3(0,.899,-.163),.55,2.6,"ffba75")

func _aisle(g:Fabric,t:Transform3D)->void:
	# Keep the carved screen inside the back of the last pew. The entire
	# space below the transom remains open from the altar to the side wall.
	var arch:=t.translated_local(Vector3(-1.55,0,3.60))
	g.box(arch,Vector3(0,3.434,0),Vector3(4.74,.268,.275),WALNUT,4)
	for s in [-1.,1.]:
		var post:=arch.translated_local(Vector3(s*1.699,0,0))
		g.pole(post,Vector3(0,1.811,0),.127,3.522,OAK,4)
		for y in [1.124,2.553,3.23]:
			g.pole(post,Vector3(0,y,0),.195,.115,WALNUT,4)
			g.pole(post,Vector3(0,y+.054,0),.199,.021,BRASS,7)
		g.beam(post,Vector3(0,2.62,0),Vector3(-s*.682,3.33,0),.092,OAK,4)
		g.beam(post,Vector3(0,2.89,0),Vector3(-s*.407,3.31,0),.047,BRASS,7)
	var sign_t:=arch.translated_local(Vector3(0,2.917,0))
	g.box(sign_t,Vector3.ZERO,Vector3(1.918,.61,.143),WALNUT,4)
	for s in [-1.,1.]:
		g.beam(sign_t,Vector3(s*.664,.285,0),Vector3(s*.664,.467,0),.029,BRASS,7)
		var face:=sign_t.rotated_local(Vector3.UP,0. if s<0 else PI)
		g.box(face,Vector3(0,0,.076),Vector3(1.843,.545,.017),RED,11)
		for d in [-1.,1.]:
			g.box(face,Vector3(0,d*.243,.092),Vector3(1.802,.012,.012),GOLD,7)
			g.box(face,Vector3(d*.891,0,.092),Vector3(.012,.488,.012),GOLD,7)
			g.box(face,Vector3(d*.697,0,.095),Vector3(.125,.125,.012),GOLD,7,Vector3(0,0,PI*.25))
		_ink(face,Vector3(0,.055,.098),"交 衣 室",.245,PAPER)
		_ink(face,Vector3(0,-.144,.098),"ST. VEIL   ·   CLOAKROOM",.079,PAPER)
	var runner:=t.translated_local(Vector3(-1.822,.041,1.911))
	g.box(runner,Vector3.ZERO,Vector3(4.668,.019,1.235),RED,11)
	for s in [-1.,1.]:
		g.box(runner,Vector3(0,.012,s*.526),Vector3(4.603,.006,.022),TWINE)
		g.box(runner,Vector3(0,.012,s*.486),Vector3(4.603,.006,.011),TWINE)
		for i in 19:
			g.box(runner,Vector3((i-9)*.244,.012,s*.41),Vector3(.059,.006,.059),TWINE,0,Vector3(0,.785,0))
	# Transom lights framed by the top shelf and the existing ceiling.
	for i in 3:
		var rose:=t.translated_local(Vector3(-.444-1.258*i,3.011,.068))
		_glass(g,rose,.395)
	var window:=t.translated_local(Vector3(1.115,2.32,1.685)).rotated_local(Vector3.UP,-PI*.5)
	_glass(g,window,.704)
	_banner(g,t.translated_local(Vector3(.687,1.977,-.028)))
	_light(t*Vector3(-1.395,2.91,1.243),1.15,3.57,"ffddaa")

func _banner(g:Fabric,t:Transform3D)->void:
	# The seven-branch device above the first line of the parish maxim.
	g.beam(t,Vector3(-.317,.482,0),Vector3(.317,.482,0),.031,BRASS,7,0.,true)
	g.box(t,Vector3.ZERO,Vector3(.538,.973,.028),RED,11)
	for s in [-1.,1.]:
		g.ball(t,Vector3(s*.312,.482,0),Vector3.ONE*.057,GOLD,7)
		g.box(t,Vector3(s*.235,0,.019),Vector3(.008,.924,.009),GOLD)
		g.box(t,Vector3(0,s*.456,.019),Vector3(.47,.008,.009),GOLD)
		g.beam(t,Vector3(s*.244,.47,0),Vector3(s*.244,.47,-.144),.026,BRASS,7)
	g.box(t,Vector3(0,.154,.021),Vector3(.012,.34,.008),GOLD)
	g.box(t,Vector3(0,-.01,.021),Vector3(.16,.012,.008),GOLD)
	for j in range(-3,4):
		var x:=j*.056
		var y:=.313-absf(j)*.022
		if j:
			g.beam(t,Vector3(0,y-.127,.02),Vector3(x,y-.047,.02),.009,GOLD)
			g.beam(t,Vector3(x,y-.047,.02),Vector3(x,y,.02),.009,GOLD)
			g.ball(t,Vector3(x,y+.037,.021),Vector3(.019,.041,.01),PAPER)
		g.box(t,Vector3(x,y,.021),Vector3(.038,.012,.01),GOLD)
	_ink(t,Vector3(0,-.174,.02),"给活人留一处",.059,PAPER)
	_ink(t,Vector3(0,-.285,.02),"能去的地方",.059,PAPER)

func _glass(g:Fabric,t:Transform3D,r:float)->void:
	var glass:=t.rotated_local(Vector3.RIGHT,PI*.5)
	g.pole(glass,Vector3.ZERO,r*2.,.092,WALNUT,4)
	g.pole(glass,Vector3.UP*.056,r*1.889,.031,BRASS,7)
	g.pole(glass,Vector3.UP*.082,r*1.772,.023,"16353e",9)
	for i in 12:
		var petal:=t.rotated_local(Vector3.BACK,i*TAU/12.)
		g.ball(petal,Vector3(0,.564*r,.093),Vector3(.193*r,.467*r,.053),"812838" if i%2 else "357092",9)
		g.beam(petal,Vector3(0,.18*r,.111),Vector3(.227*r,.849*r,.111),.022,WALNUT)
	g.pole(glass,Vector3.UP*.127,r*.537,.039,WALNUT)
	g.pole(glass,Vector3.UP*.155,r*.423,.022,"bb7e3d",9)
	g.box(t,Vector3(0,0,.179),Vector3(.066*r,.337*r,.023),WALNUT)
	g.box(t,Vector3(0,.045*r,.179),Vector3(.213*r,.058*r,.023),WALNUT)
