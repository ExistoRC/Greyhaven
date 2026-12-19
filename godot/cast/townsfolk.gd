extends Node3D

# Identities in the street are dressed only from persistent traits. A promotion
# changes what a citizen can do, never their face, age or clothing.
const G=preload("res://study/form.gd")
const Face=preload("res://cast/town_face.gd")
const OUTER=["294344","393040","43453c","43312a","394b58","50353a","3b3942","575246","52383b","504739"]
const SCARVES=["813b36","96622f","486854","315964","80423d","63444a","9d8358","5e6875"]
var rng:=RandomNumberGenerator.new()
var label_height:=2.01
var male:bool
var years:int
var who:String
var job:String
var coat:StandardMaterial3D
var lapel:StandardMaterial3D
var waistcoat:StandardMaterial3D
var accent:StandardMaterial3D
var trousers:StandardMaterial3D
var cuff:StandardMaterial3D
var glove:=G.mat("5f3e2d")
var boot:=G.mat("301e1a",.57)
var dark:=G.mat("211b1b")
var ivory:=G.mat("decdac")
var brass:=G.mat("d7a056",.36,.46)
var facing:=G.mat("482a21")
var head:=Node3D.new()
var torso:=Node3D.new()
var arms:=[]
var legs:=[]
var lower:Node3D
var open:Node3D
var closed:Node3D
var lip:Node3D
var phase:float
var period:float
var interest:=0.
var doing:=0.
var hat:String
var bulk:float
var hand_pose:=Vector3.ZERO
var elbows:=[]
var hand_prop:Node3D
var wool_nodes:=[]
var trade:String
static var wool_map:ImageTexture

func _init(p:Dictionary):
	who=p.id
	name="Town_"+who
	job=p.job
	male=p.gender==1
	years=int(p.age)
	rng.seed=hash("street/"+who)
	trade="worker" if job in ["锅炉工","罐头厂工头","船匠","鱼贩","海员","印刷工","铸字工","酒馆伙计","分拣员"] else "tailored"
	if who in ["hermann","arthur","stan","miles","wren","ruth","nelly","agnes","opal","ada"] or job in ["潮位观察员","抄表员","护工","教堂杂役","跑版学徒"]:trade="cape"
	phase=rng.randf_range(.1,TAU)
	period=rng.randf_range(2.9,6.1)
	var stature:=rng.randf_range(.946,1.024) if male else rng.randf_range(.893,.977)
	bulk=rng.randf_range(.91,1.05) if male else rng.randf_range(.82,.94)
	var wool:String=OUTER[rng.randi()%OUTER.size()]
	var silk:String=SCARVES[rng.randi()%SCARVES.size()]
	hat=["cap","bowler","felt",""][rng.randi()%4] if male else ("bonnet" if rng.randi()%3==0 else "")
	match who:
		"otto":
			# His translated job title must not change his work clothes.
			trade="worker"
			hat="cap"
			wool="364e57"
			silk="a75b35"
			ivory.albedo_color=Color("706353")
			glove.albedo_color=Color("754429")
		"austin":
			wool="30272a"
			silk="691f23"
			hat=""
			stature=.978
			bulk=1.22
		"edward":
			wool="353038"
			silk="7b2421"
			hat=""
			stature=1.019
			bulk=.986
		"hermann":
			wool="44342d"
			silk="927142"
			hat="cap"
			stature=.947
		"arthur":
			wool="222d44"
			silk="293347"
			hat="helm"
		"agnes":
			wool="355353"
			silk="ad7041"
			hat=""
		"grace":
			wool="563033"
			silk="9d6943"
			hat=""
		"samuel","opal":
			wool="22232b"
			silk="3c3741"
			hat=""
		"miles","joel","wren":hat="cap"
		"percy","frost":hat="bowler"
		"nelly":
			wool="643b24"
			silk="416678"
			hat="bonnet"
		"stan":hat="felt"
	scale=Vector3.ONE*stature
	label_height=2.025 if hat else 1.96
	coat=G.mat(wool,.89)
	lapel=G.mat(wool,.78)
	lapel.albedo_color=coat.albedo_color.lightened(.07)
	waistcoat=G.mat(silk,.87)
	accent=G.mat(silk,.74)
	accent.albedo_color=waistcoat.albedo_color.lightened(.13)
	trousers=G.mat(wool,.94)
	trousers.albedo_color=coat.albedo_color.darkened(.26)
	cuff=G.mat(wool)
	cuff.albedo_color=coat.albedo_color.darkened(.32)
	add_child(torso)
	torso.position.y=.98
	torso.name="Chest"
	var suit:=Node3D.new()
	torso.add_child(suit)
	wool_nodes.append(suit)
	suit.scale=Vector3(bulk,1.,1.22 if who=="austin" else 1.)
	suit.position.y=-.98
	var face:=Face.new()
	torso.add_child(head)
	head.position=Vector3(0,.537 if who!="austin" else .52,.018)
	var features:=Node3D.new()
	head.add_child(features)
	head.name="Head"
	features.name="Portrait"
	features.position=Vector3(0,-1.54,-.018)
	face.build(features,p,not hat.is_empty())
	open=features.get_node("Open")
	closed=features.get_node("Closed")
	lip=features.get_node("LowerLip")
	head.scale.x=1.12 if who=="austin" else rng.randf_range(.93,1.054)
	crown(features)
	dress(suit,face.skin)
	if not male or who=="samuel":skirt()
	for side in [-1,1]:
		sleeve(side)
		bootleg(side)
	accessories()
	if not wool_map:weave()
	# Keep garment, head and moving joints distinct. Small buttons and locks
	# contribute only coloured vertices to their parent's mesh.
	bake(self)
	pose(0.,false,0.,0.,"wait")

func weave():
	# Dry herringbone at the shoulders, with a receding mip chain in a long shot.
	var yarn:=Image.create(128,128,false,Image.FORMAT_RGB8)
	var loom:=RandomNumberGenerator.new()
	loom.seed=18971029
	for y in 128:
		for x in 128:
			var ridge:=posmod(x+y*(1 if x%16<8 else -1),5)
			var strength:=minf(1.,loom.randf_range(.78,1.)+(.12 if ridge==0 else .0))
			yarn.set_pixel(x,y,Color(strength,strength,strength))
	yarn.generate_mipmaps()
	wool_map=ImageTexture.create_from_image(yarn)

func crown(parent:Node3D):
	if not hat:return
	var radius:=.182 if hat=="bonnet" else .151
	if hat=="cap":
		G.oval(parent,boot,Vector3(0,1.71,.114),Vector3(.131,.014,.094),Vector3(.12,0,0),18)
	else:
		G.loft(parent,cuff,[[1.703,radius,.025+radius],[1.716,radius+.006,.031+radius],[1.723,.112,.141]],24)
	var peak:=1.873 if hat in ["bowler","helm"] else 1.823
	var flare:=1.12 if hat=="cap" else 1.
	G.loft(parent,coat,[[1.698,.121,.145],[1.731,.123,.148],[1.753,.126*flare,.145*flare],
		[peak-.035,.116,.143],[peak-.012,.103,.126],[peak,.069,.094]],24)
	G.loft(parent,cuff,[[1.715,.127,.149],[1.743,.13,.156]],24)
	G.loft(parent,accent,[[1.719,.129,.153],[1.725,.13,.155]],24)
	if hat in ["cap","helm"]:
		G.oval(parent,brass,Vector3(0,1.741,.161),Vector3(.019,.023,.006),Vector3.ZERO,12)
		if hat=="helm":
			for side in [-1,1]:
				G.tube(parent,cuff,[Vector3(side*.119,1.727,.07),Vector3(side*.118,1.781,.057),
					Vector3(side*.098,1.845,.048),Vector3(side*.03,1.878,.02)],[.004,.005,.005,.006],6)
			G.loft(parent,brass,[[1.869,.033,.034],[1.88,.026,.027],[1.887,.016,.016]],10)
	if hat=="cap" and who=="hermann":
		# The enamel clock face sits on the brass backing of the cap pin.
		G.oval(parent,cuff,Vector3(0,1.741,.166),Vector3(.015,.017,.004),Vector3.ZERO,16)
		G.tube(parent,brass,[Vector3(-.009,1.745,.171),Vector3(0,1.74,.171),Vector3(.001,1.754,.17)],[.0017,.002,.0015],6)
		for s in [-1,1]:
			G.oval(parent,brass,Vector3(.074*s,1.733,.125),Vector3(.006,.006,.003),Vector3(0,s*.57,0),10)
	if hat=="bonnet":
		for i in 7:
			var theta:=i*TAU/7.
			var bud:=Vector3(.101+.019*cos(theta),1.746+.019*sin(theta),.121-.009*cos(theta))
			G.oval(parent,accent if i%2 else waistcoat,bud,Vector3(.02,.012,.009),Vector3(.3,.4,theta),10)
		G.oval(parent,brass,Vector3(.102,1.746,.138),Vector3(.012,.012,.007),Vector3.ZERO,12)

func dress(p:Node3D,skin:Material):
	G.loft(p,skin,[[1.411,.071,.069],[1.515,.068,.068,0,.018],[1.573,.079,.078,0,.018]],16)
	var hem:=.56 if who in ["austin","hermann","arthur"] else .67
	G.loft(p,coat,[[hem,.251,.175],[hem+.009,.25,.174],[.742,.237,.16],[.845,.211,.15],
		[.972,.183,.137],[1.04,.174,.132],[1.175,.193,.138],[1.295,.224,.143],
		[1.368,.234,.129],[1.405,.218,.118],[1.442,.144,.099],[1.46,.091,.077]],24)
	# The standing collar only belongs to uncovered shirts. A winter scarf
	# replaces it and the upper lapel, so the two cuts cannot poke through.
	if trade!="cape":
		G.loft(p,ivory,[[1.425,.111,.11,0,.012],[1.442,.106,.108,0,.013],[1.49,.084,.087,0,.012]],24)
	var bib:=[]
	for row in [[.998,.012,.146],[1.112,.061,.146],[1.252,.097,.156],[1.305,.115,.152],[1.37,.115,.137],[1.448,.086,.103]]:
		var col:=[]
		for i in 7:
			var t:float=i/3.-1.
			col.append(Vector3(row[1]*t,row[0],row[2]-.018*t*t))
		bib.append(col)
	G.patch(p,waistcoat,bib)
	for s in [-1,1]:
		var wing:=[]
		var piping:=[]
		for row in [[1.028,.018,.144,.038,.14],[1.12,.048,.15,.089,.141],[1.207,.069,.16,.128,.132],
			[1.321,.093,.15,.186,.102],[1.345,.095,.139,.14,.115],[1.358,.095,.137,.161,.102],
			[1.419,.089,.12,.135,.085],[1.472,.082,.092,.091,.062]]:
			if trade=="cape" and row[0]>1.36:break
			var point:=Vector3(s*row[1],row[0],row[2]+.009)
			wing.append([point,Vector3(s*row[3],row[0],row[4])])
			piping.append(point)
		G.patch(p,lapel,wing)
		G.tube(p,cuff,piping,[.002,.003,.003,.003,.003,.003,.003,.002],6)
		if male and who!="samuel":
			var flap:=[]
			for y in [.833,.869,.88]:
				var line:=[]
				for j in 9:
					var x:=.091+.012*j
					var depth:float=.158*sqrt(1.-pow(x/.22,2.))
					line.append(Vector3(s*x,y+.002*j,depth+.005))
				flap.append(line)
			G.patch(p,lapel,flap)
			G.tube(p,cuff,flap[0],[.002,.002,.002,.002,.002,.002,.002,.002,.002],5)
			G.oval(p,brass,Vector3(s*.14,.86,.132),Vector3(.006,.006,.005),Vector3.ZERO,8)
		if trade!="cape":
			G.patch(p,ivory,[[Vector3(0,1.365,.148),Vector3(s*.019,1.356,.148),Vector3(s*.065,1.393,.135)],
				[Vector3(0,1.423,.14),Vector3(s*.04,1.423,.135),Vector3(s*.081,1.423,.12)],
				[Vector3(0,1.452,.107),Vector3(s*.044,1.452,.096),Vector3(s*.083,1.449,.084)]])
	for i in (3 if who=="edward" else 4):
		if who in ["hermann","stan"]:continue
		G.oval(p,brass,Vector3(.009,1.046+i*.078,.149+i*.004),Vector3(.009,.009,.005),Vector3.ZERO,10)
	var scarf:=dark if who=="austin" else accent
	if trade=="cape" or who=="otto":pass
	elif who in ["austin","percy","frost"] or not male:
		for s in [-1,1]:
			G.oval(p,scarf,Vector3(.036*s,1.409,.143),Vector3(.044,.033,.014),Vector3(.3,.1*s,.26*s),14)
		G.oval(p,scarf,Vector3(0,1.41,.153),Vector3(.027,.024,.019),Vector3.ZERO,12)
	elif who!="samuel":
		G.loft(p,scarf,[[1.268,.009,.012,0,.17],[1.322,.036,.015,0,.16],[1.398,.018,.016,0,.147],[1.424,.029,.017,0,.14]],12)
		G.loft(p,scarf,[[1.397,.017,.013,0,.146],[1.424,.035,.02,0,.14],[1.441,.032,.016,0,.125]],16)
		if who=="edward":
			G.tube(p,brass,[Vector3(-.026,1.338,.177),Vector3(.023,1.344,.176)],[.002,.002],7)
			G.oval(p,brass,Vector3(-.007,1.341,.178),Vector3(.009,.009,.004),Vector3.ZERO,12)
			G.oval(p,G.mat("2a5c64"),Vector3(-.007,1.341,.181),Vector3(.005,.005,.003),Vector3.ZERO,10)
	G.tube(p,cuff,[Vector3(0,hem+.01,.177),Vector3(0,.74,.163),Vector3(0,.84,.154),Vector3(0,.96,.139)],[.003,.003,.003,.002],6)
	if who=="arthur":
		G.loft(p,boot,[[.971,.191,.143],[1.031,.19,.146]],24)
		G.oval(p,brass,Vector3(0,1.003,.151),Vector3(.047,.025,.007),Vector3.ZERO,12)
		G.oval(p,brass,Vector3(.148,1.32,.169),Vector3(.026,.031,.009),Vector3(.05,.34,0),14)
		G.oval(p,cuff,Vector3(.15,1.32,.176),Vector3(.019,.023,.005),Vector3(.05,.34,0),14)
		for i in 3:
			G.oval(p,brass,Vector3(.151,1.32,.18),Vector3(.016,.003,.002),Vector3(.05,.34,i*PI/3.),10)
	if who in ["samuel","opal"]:
		for s in [-1,1]:
			G.tube(p,brass,[Vector3(.087*s,1.43,.105),Vector3(.071*s,1.345,.153),
				Vector3(.033*s,1.268,.167),Vector3(0,1.21,.171)],[.002,.003,.003,.004],5)
		G.tube(p,brass,[Vector3(0,1.21,.172),Vector3(0,1.117,.166)],[.007,.007],6)
		G.tube(p,brass,[Vector3(-.031,1.18,.17),Vector3(.031,1.18,.17)],[.006,.006],6)
	if not male and trade!="cape":
		G.oval(p,brass,Vector3(0,1.41,.169),Vector3(.021,.028,.006),Vector3.ZERO,12)
		G.oval(p,waistcoat,Vector3(0,1.41,.175),Vector3(.014,.021,.005),Vector3.ZERO,12)
	if who in ["austin","frost","percy"]:
		var chain:=[]
		var sizes:=[]
		for i in 22:
			var f:=i/21.
			chain.append(Vector3(lerpf(.009,.148,f),1.118-.066*sin(f*PI),.157-.038*f*f))
			sizes.append(.003 if i%2 else .002)
		G.tube(p,brass,chain,sizes,6)
		G.oval(p,brass,Vector3(.145,1.097,.122),Vector3(.016,.023,.007),Vector3.ZERO,12)
		var fold:=G.mat("984842")
		for i in 4:
			G.tube(p,fold,[Vector3(-.023+i*.015,1.378,.146),Vector3(-.005+i*.004,1.349,.149)],[.005,.002],5)
		G.tube(p,lapel,[Vector3(-.168,1.229,.117),Vector3(-.136,1.222,.139),Vector3(-.108,1.219,.157)],[.009,.008,.007],6)
		G.patch(p,ivory,[[Vector3(-.161,1.228,.119),Vector3(-.127,1.224,.139)],
			[Vector3(-.162,1.264,.114),Vector3(-.146,1.253,.128)]])
	if trade=="cape":cape(p)
	if trade=="worker":apron_straps(p)
	if who in ["edward","ida","iris"]:field_bag(p)
	if male and who!="samuel":
		G.loft(p,cuff,[[hem-.004,.252,.176],[hem+.009,.251,.176]],28)
		for s in [-1,1]:
			G.tube(p,cuff,[Vector3(.137*s,hem,-.148),Vector3(.11*s,.749,-.145),Vector3(.086*s,.979,-.123),
				Vector3(.079*s,1.18,-.128),Vector3(.157*s,1.395,-.085)],[.002,.003,.003,.003,.003],5)

func cape(p:Node3D):
	var rows:=[]
	for tier in [[1.15,.357,.201],[1.17,.353,.197],[1.27,.344,.184],[1.37,.316,.155],[1.438,.231,.129],[1.47,.125,.122]]:
		var ring:=[]
		for j in 39:
			var a:=lerpf(.31,TAU-.31,j/38.)
			var low:float=1.-smoothstep(1.16,1.468,tier[0])
			var r:float=low*.011*cos(13.*a)
			var h:float=low*(.075*cos(a)+.051*cos(2.*a))
			ring.append(Vector3((tier[1]+r)*sin(a),tier[0]+h,(tier[2]+r)*cos(a)))
		rows.append(ring)
	G.patch(p,coat,rows)
	var hem:=[]
	hem.resize(rows[0].size())
	hem.fill(.005)
	G.tube(p,accent,rows[0],hem,6)
	var collar:=waistcoat if who!="arthur" else cuff
	var gathered:=[]
	# Each pleat is a continuous ring of the same scarf, angled towards the knot.
	for cut in [[1.367,.132,.126],[1.393,.161,.141],[1.415,.155,.138],
		[1.426,.158,.143],[1.439,.15,.135],[1.45,.145,.133],
		[1.463,.139,.126],[1.482,.12,.117],[1.484,.086,.098],[1.469,.076,.081]]:
		var fold:=[]
		for j in 36:
			var a:=TAU*j/36.
			var slope:float=sin(a)*.012*cos((cut[0]-1.372)*27.)
			var dip:float=(1.-smoothstep(1.372,1.447,cut[0]))*.018
			fold.append(Vector3(cut[1]*sin(a),cut[0]+slope-cos(a)*dip,cut[2]*cos(a)+.028))
		gathered.append(fold)
	G.patch(p,collar,gathered,true)
	if not male:
		var pin:=Vector3(.028,1.39,.17)
		for j in 8:
			var a:=TAU*j/8.
			G.oval(p,brass,pin+Vector3(cos(a)*.016,sin(a)*.022,0),Vector3.ONE*.006,Vector3.ZERO,8)
		G.oval(p,brass,pin,Vector3(.019,.025,.008),Vector3.ZERO,14)
		G.oval(p,G.mat("356472"),pin+Vector3(0,0,.005),Vector3(.014,.019,.008),Vector3.ZERO,14)
		G.oval(p,ivory,pin+Vector3(-.005,.007,.012),Vector3.ONE*.0022,Vector3.ZERO,8)
	if who=="hermann" or who=="stan":
		G.patch(p,accent,[[Vector3(-.073,1.078,.16),Vector3(.021,1.056,.158)],
			[Vector3(-.062,1.215,.17),Vector3(.034,1.187,.174)],
			[Vector3(-.042,1.335,.186),Vector3(.048,1.327,.182)],
			[Vector3(-.054,1.391,.159),Vector3(.035,1.399,.155)]])
		for i in 11:
			var x:=i*.009-.071
			var y:=1.078-.0022*i
			G.tube(p,accent,[Vector3(x,y,.16),Vector3(x-.004,y-.032-.007*sin(i),.16)],[.004,.002],6)

func apron_straps(p:Node3D):
	for s in [-1,1]:
		G.tube(p,glove,[Vector3(.09*s,1.127,.147),Vector3(.123*s,1.33,.162),
			Vector3(.143*s,1.442,.063),Vector3(.139*s,1.441,-.062),Vector3(.07*s,.94,-.136)],[.017,.018,.017,.016,.018],7)
		G.oval(p,brass,Vector3(.115*s,1.262,.17),Vector3.ONE*.013,Vector3.ZERO,10)
	G.loft(p,boot,[[.953,.191,.151],[1.007,.189,.148]],24)
	G.oval(p,brass,Vector3(0,.975,.151),Vector3(.038,.022,.007),Vector3.ZERO,10)
	if who=="otto":boiler_apron(p)

func boiler_apron(p:Node3D):
	# The leather bib follows the existing chest and leaves the legs free.
	var worn:=G.mat("a56c3f")
	var rows:=[]
	for row in [[.624,.205,.205],[.71,.207,.198],[.86,.19,.184],[.99,.16,.18],
		[1.093,.148,.185],[1.246,.134,.196],[1.315,.131,.193]]:
		var line:=[]
		for i in 13:
			var x:float=(i-6.)/6.
			line.append(Vector3(x*row[1],row[0],row[2]-.057*x*x))
		rows.append(line)
	G.patch(p,glove,rows)
	var seam:=[]
	seam.resize(rows.front().size())
	seam.fill(.006)
	for edge in [rows.front(),rows.back()]:G.tube(p,worn,edge,seam,6)
	for s in [-1,1]:
		G.oval(p,brass,Vector3(.106*s,1.286,.164),Vector3(.015,.015,.007),Vector3.ZERO,10)
		G.oval(p,boot,Vector3(.106*s,1.286,.17),Vector3(.006,.006,.004),Vector3.ZERO,8)
	# A pocket holds a short brass valve key.
	G.tube(p,brass,[Vector3(.071,1.112,.175),Vector3(.084,1.202,.184)],[.009,.009],8)
	G.tube(p,brass,[Vector3(.051,1.208,.184),Vector3(.115,1.197,.184)],[.01,.01],8)
	G.patch(p,facing,[[Vector3(-.012,1.02,.191),Vector3(.095,1.02,.177)],
		[Vector3(-.036,1.047,.209),Vector3(.12,1.047,.178)],
		[Vector3(-.036,1.137,.21),Vector3(.12,1.137,.185)]])
	G.tube(p,worn,[Vector3(-.036,1.137,.21),Vector3(.12,1.137,.185)],[.006,.006],6)

func field_bag(p:Node3D):
	var band:=[]
	for pt in [Vector3(-.163,.808,.119),Vector3(-.134,.966,.14),Vector3(-.086,1.08,.158),
		Vector3(.003,1.182,.173),Vector3(.117,1.34,.166),Vector3(.177,1.43,.07),
		Vector3(.176,1.432,-.05),Vector3(.085,1.231,-.154),Vector3(-.103,.96,-.138),Vector3(-.164,.804,-.119)]:
		band.append([pt+Vector3(-.015,.01,0),pt+Vector3(.015,-.01,0)])
	G.patch(p,glove,band)
	G.oval(p,brass,Vector3(.061,1.263,.174),Vector3(.012,.013,.004),Vector3.ZERO,10)
	G.loft(p,boot,[[.658,.081,.044,-.161,.143,.37],[.676,.096,.056,-.16,.144,.31],[.877,.098,.06,-.158,.144,.31]],26)
	G.loft(p,glove,[[.778,.098,.064,-.158,.147,.28],[.861,.101,.067,-.158,.147,.28],[.887,.097,.06,-.158,.144,.29]],24)
	G.oval(p,brass,Vector3(-.155,.795,.214),Vector3(.017,.014,.005),Vector3.ZERO,10)

func skirt():
	lower=Node3D.new()
	wool_nodes.append(lower)
	add_child(lower)
	lower.position.y=.89
	lower.scale.x=bulk
	var rings:=[]
	for row in [[.115,.336,.258],[.138,.342,.26],[.201,.328,.245],[.387,.295,.21],
		[.57,.269,.197],[.733,.239,.183],[.84,.213,.16],[.944,.198,.153],[1.014,.184,.14]]:
		var ring:=[]
		for j in 48:
			var a:=j*TAU/48.
			var fold:float=(.014*cos(a*12.)-.009*cos(a*7.))*maxf(0.,.87-row[0])
			ring.append(Vector3((row[1]+fold)*sin(a),row[0]-.89,(row[2]+fold)*cos(a)))
		rings.append(ring)
	G.patch(lower,trousers,rings.slice(1),true,true)
	G.patch(lower,lapel,[rings[0],rings[1]],true)
	if who in ["nelly","grace","agnes","june"] or job in ["护工","酒馆伙计","缝纫女工","鱼贩"]:
		var apron:=[]
		for row in rings.slice(2):
			var line:=[]
			for j in range(-7,8):
				line.append(row[posmod(j,48)]+Vector3(0,0,.011))
			apron.append(line)
		G.patch(lower,G.mat("ba9973" if who!="june" else "d8ccb1"),apron)
	G.loft(lower,cuff,[[.079,.197,.153],[.123,.193,.149]],20)
	G.oval(lower,brass,Vector3(0,.1,.15),Vector3(.038,.024,.006),Vector3.ZERO,10)

func sleeve(s:int):
	var arm:=Node3D.new()
	torso.add_child(arm)
	arm.position=Vector3(s*.213*bulk,.378,.001)
	arms.append(arm)
	wool_nodes.append(arm)
	if not male:arm.scale=Vector3(.86,.947,.87)
	G.loft(arm,coat,[[-.341,.069,.072,.059*s,0],[-.31,.079,.081,.061*s,-.009],[-.286,.071,.076,.059*s,-.01],
		[-.242,.077,.08,.054*s,-.015],[-.123,.082,.09,.041*s,-.01],[-.044,.089,.099,.015*s,0],
		[.013,.085,.089,.001*s,0],[.046,.061,.073,-.01*s,0],[.065,.036,.04,-.017*s,0]],14)
	var elbow:=Node3D.new()
	arm.add_child(elbow)
	elbows.append(elbow)
	wool_nodes.append(elbow)
	elbow.position=Vector3(.058*s,-.297,-.006)
	elbow.rotation.x=-.22
	G.loft(elbow,coat,[[-.279,.057,.057],[-.231,.061,.064],[-.213,.057,.062],
		[-.131,.07,.074],[-.078,.066,.069],[-.063,.072,.075],[-.025,.077,.075],[.034,.067,.068]],13)
	G.loft(elbow,cuff,[[-.288,.058,.058],[-.231,.064,.067]],12)
	G.loft(elbow,ivory,[[-.299,.051,.051],[-.286,.053,.053]],12)
	if who=="otto":
		G.loft(elbow,glove,[[-.321,.046,.054],[-.28,.065,.064],[-.176,.079,.081]],14)
		G.loft(elbow,boot,[[-.19,.08,.082],[-.17,.082,.084]],14)
	for i in 2:
		G.oval(elbow,brass,Vector3(s*.059,-.244-.021*i,.008),Vector3.ONE*.006,Vector3.ZERO,8)
	G.oval(elbow,glove,Vector3(0,-.343,0),Vector3(.034,.061,.046),Vector3.ZERO,12)
	for i in 4:
		var z:=i*.02-.032
		G.tube(elbow,glove,[Vector3(.014*s,-.364,z),Vector3(.009*s,-.406,z+.006),
			Vector3(-.018*s,-.424+absf(i-1.)*.006,z+.009)],[.013,.012,.009],7)
	G.oval(elbow,glove,Vector3(-.019*s,-.362,.044),Vector3(.017,.044,.016),Vector3(-.24,0,-s*.28),10)

func bootleg(s:int):
	var leg:=Node3D.new()
	add_child(leg)
	legs.append(leg)
	wool_nodes.append(leg)
	leg.position=Vector3(.102*s*bulk,.806,.021*s*sin(phase))
	leg.scale.x=bulk
	leg.rotation.y=.13*s
	G.loft(leg,trousers,[[-.659,.079,.084],[-.63,.086,.093],[-.607,.076,.086],[-.458,.072,.079],
		[-.41,.079,.089,0,.009],[-.389,.076,.088],[-.302,.082,.092],[-.142,.093,.106],[.021,.102,.114]],14)
	G.loft(leg,boot,[[-.77,.075,.122,0,.05],[-.712,.067,.089,0,.016],[-.673,.065,.078],[-.611,.069,.076]],14)
	G.loft(leg,dark,[[-.805,.08,.155,0,.058,.71],[-.782,.08,.155,0,.058,.71]],16)
	G.loft(leg,boot,[[-.783,.079,.154,0,.059,.73],[-.751,.073,.151,0,.057,.74],
		[-.73,.064,.117,0,.041,.78],[-.687,.059,.085,0,.015]],16)

func accessories():
	var prop:=Node3D.new()
	elbows[1].add_child(prop)
	prop.position=Vector3(-.008,-.368,.008)
	hand_prop=prop
	if who=="hermann":
		hand_pose=Vector3(-1.21,-.27,.02)
		var ring:=[]
		var radii:=[]
		for i in 25:
			var a:=i*TAU/24.
			ring.append(Vector3(.059*cos(a),-.046+.059*sin(a),.012))
			radii.append(.005)
		G.tube(prop,brass,ring,radii,7)
		for i in 4:
			var key:=Node3D.new()
			prop.add_child(key)
			key.position=Vector3(.028*(i-1.5),-.094+.008*absf(i-1.5),.012)
			key.rotation.z=.24*(i-1.5)
			key.rotation.y=.91*i
			G.oval(key,facing,Vector3.ZERO,Vector3(.013,.024,.008),Vector3.ZERO,10)
			G.tube(key,brass,[Vector3(0,-.011,0),Vector3(0,-.128,0)],[.007,.006],8)
			for j in 2:
				G.tube(key,brass,[Vector3(0,-.103-j*.017,0),Vector3(.02+j*.005,-.103-j*.017,0)],[.005,.007],6)
	elif who in ["edward","ida","ada"] or job in ["潮位观察员","抄表员"]:
		hand_pose=Vector3(-1.55,-.55,.01)
		var a:=Vector3(-.29,.11,.009)
		var b:=Vector3(.131,-.048,.012)
		G.tube(prop,ivory,[a,b],[.035,.034],18)
		for i in [.08,.485,.89]:
			G.tube(prop,boot,[a.lerp(b,i),a.lerp(b,i+.032)],[.036,.036],18)
			G.tube(prop,brass,[a.lerp(b,i+.012),a.lerp(b,i+.021)],[.037,.037],18)
		G.tube(prop,cuff,[b,b+(b-a)*.007],[.022,.022],18)
	elif who in ["austin","finch","frost","lin","samuel","grace","iris","carter","arthur","howe","percy","opal","ruth"] or job in ["旧书贩","分拣员","收租员","跑版学徒"]:
		hand_pose=Vector3(-1.27,-.39,0)
		var book:=Node3D.new()
		prop.add_child(book)
		book.rotation=Vector3(-.51,-.26,.065)
		book.position=Vector3(-.084,.036,.008)
		var bind:=G.mat("53241e" if who in ["austin","lin","samuel","frost"] else "313b33")
		G.loft(book,ivory,[[-.098,.086,.018,0,0,.13],[.107,.086,.018,0,0,.13]],24)
		for side in [-1,1]:
			G.loft(book,bind,[[-.106,.09,.004,0,.021*side,.1],[.113,.09,.004,0,.021*side,.1]],18)
		G.tube(book,bind,[Vector3(-.088,-.105,0),Vector3(-.088,.111,0)],[.024,.024],12)
		for h in [-.084,-.069,.076,.091]:
			G.tube(book,brass,[Vector3(-.088,h,0),Vector3(-.088,h+.004,0)],[.0249,.0249],12)
		G.oval(book,brass,Vector3(-.008,.026,.024),Vector3(.02,.027,.003),Vector3.ZERO,12)
	elif who in ["nelly","agnes"] or job in ["教堂杂役","酒馆伙计","鱼贩","缝纫女工"]:
		hand_pose=Vector3(-.98,-.035,0)
		var wicker:=G.mat("8b502b")
		var binding:=G.mat("c18c4a")
		var arc:=[]
		var widths:=[]
		for i in 19:
			var a:=i*PI/18.
			arc.append(Vector3(.16*cos(a),.16*sin(a)-.162,.0))
			widths.append(.011)
		G.tube(prop,binding,arc,widths,9)
		G.loft(prop,wicker,[[-.306,.125,.085],[-.168,.172,.132]],28)
		for i in 9:
			var f:=i/8.
			var w:=lerpf(.13,.18,f)
			G.loft(prop,binding,[[-.303+.142*f,w,w-.04],[-.297+.142*f,w+.002,w-.038]],28)
		for i in 7:
			var a:=i*TAU/7.
			var centre:=Vector3(.108*cos(a),-.17+.014*sin(i*2.),.076*sin(a))
			if who=="nelly":
				G.oval(prop,G.mat(["b48e35","867e38","bd8541"][i%3]),centre,Vector3(.042,.053,.042),Vector3(.38*cos(i),0,.36*sin(i)),12)
				G.tube(prop,boot,[centre+Vector3.UP*.042,centre+Vector3(.01,.065,.003)],[.003,.002],5)
			else:G.oval(prop,ivory if i%2 else waistcoat,centre,Vector3(.048,.043,.041),Vector3.ZERO,10)
	if hand_pose==Vector3.ZERO:
		hand_prop=null
		prop.free()
	else:prop.basis=Basis.from_euler(hand_pose).inverse()

func pose(t:float,watching:bool,dt:float,stride:float,activity:String):
	interest=move_toward(interest,1. if watching else 0.,dt*2.9)
	doing=move_toward(doing,1. if activity in ["work","talk"] else 0.,dt*2.4)
	var local:=t+phase
	var nod:=sin(local*4.9)
	var breath:=sin(local*1.8)
	var blink:=fposmod(local,period)<.133
	open.visible=not blink
	closed.visible=blink
	var phrase:=smoothstep(-.4,.3,sin(local*2.3))
	var jaw:=.0044*phrase*(.57+.31*sin(local*19.)+.12*sin(local*33.)) if activity=="talk" else 0.
	lip.position.y=move_toward(lip.position.y,-jaw,.029*dt)
	var bow:=.108 if activity=="shelter" else (.255*doing if activity=="work" else 0.)
	if hand_prop and hand_pose.x< -1.22:bow+=.16*smoothstep(.57,.93,sin(local*.87))*(1.-interest)
	if activity=="listen":bow+=.06
	var cant:=.047 if activity=="listen" else -.042 if activity=="shelter" else 0.
	if who=="austin":bow-=.103
	if who=="hermann":bow+=.039
	head.rotation=Vector3(bow+.027*breath+.045*doing*nod,lerpf(.18*sin(local*.78),.013,interest),cant+.027*sin(local*1.1))
	torso.rotation=Vector3(.016*breath+.024*bow,.061*stride+.018*sin(.76*local),.017*stride)
	torso.position.y=.98+.002*breath-.016*stride*stride
	var walk:=.37*stride if male else .19*stride
	if lower:lower.rotation=Vector3(.049*stride,.048*stride,.018*stride)
	for i in 2:
		var sign0:=float(i*2-1)
		legs[i].rotation.x=sign0*walk
		arms[i].rotation.x=-sign0*.252*stride-.07*doing
		arms[i].rotation.z=.031*sign0+.024*doing
		var elbow:Node3D=elbows[i]
		if i==1 and hand_prop:
			arms[i].rotation.x*=.19
			elbow.rotation=hand_pose+Vector3(-.056*breath-(.14 if hand_pose.x> -1. else .37)*doing,-.051*doing,.027*sin(local))
		else:
			elbow.rotation.x=-.24-.08*breath-.068*sin(phase)
			var lean:=.27+.28*sin(phase) if who not in ["edward","ida","iris"] else .06
			if i==(0 if hand_prop else 1):
				elbow.rotation.x-=lean+(.68+.18*nod)*doing
				elbow.rotation.y=-sign0*(lean+.52*doing)
				arms[i].rotation.x+=.19*lean-.17*doing
				if who in ["edward","ida","iris"]:arms[i].rotation.z-=.135

func bake(branch:Node3D):
	# Flatten just the static leaves. Keep transform pivots and eye switches.
	var vertices:=PackedVector3Array()
	var normals:=PackedVector3Array()
	var colors:=PackedColorArray()
	var indices:=PackedInt32Array()
	for child in branch.get_children():
		if not child is MeshInstance3D:
			if child is Node3D:bake(child)
			continue
		var mesh:MeshInstance3D=child
		var data:=mesh.mesh.surface_get_arrays(0)
		var material:StandardMaterial3D=mesh.material_override
		var hue:=material.albedo_color
		var basis_n:=mesh.transform.basis.inverse().transposed()
		var shift:=vertices.size()
		for i in data[Mesh.ARRAY_VERTEX].size():
			vertices.append(mesh.transform*data[Mesh.ARRAY_VERTEX][i])
			normals.append((basis_n*data[Mesh.ARRAY_NORMAL][i]).normalized())
			colors.append(data[Mesh.ARRAY_COLOR][i] if material.vertex_color_use_as_albedo else hue)
		for idx in data[Mesh.ARRAY_INDEX]:indices.append(shift+idx)
		mesh.free()
	if vertices.is_empty():return
	var packed:=[]
	packed.resize(Mesh.ARRAY_MAX)
	packed[Mesh.ARRAY_VERTEX]=vertices
	packed[Mesh.ARRAY_NORMAL]=normals
	packed[Mesh.ARRAY_COLOR]=colors
	packed[Mesh.ARRAY_INDEX]=indices
	var surface:=ArrayMesh.new()
	surface.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,packed)
	var cloth:=G.mat("ffffff",.76)
	cloth.vertex_color_use_as_albedo=true
	cloth.vertex_color_is_srgb=true
	if branch in wool_nodes:
		cloth.uv1_triplanar=true
		cloth.uv1_scale=Vector3.ONE*4.6
		cloth.albedo_texture=wool_map
	G.place(branch,cloth,surface)
