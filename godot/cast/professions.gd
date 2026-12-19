extends RefCounted

# Greyhaven, 1897. The two coats share a pattern but differ in cut, sleeve,
# skirt, collar and props. All dimensions in metres; front is +Z.
const G = preload("res://study/form.gd")
const JACKET := [
	[.79,.230,.165,-.014],[.82,.224,.163,-.012],[.89,.211,.153,-.009],
	[.95,.193,.142,-.006],[1.023,.163,.124,0],[1.06,.154,.116,0],
	[1.119,.161,.124,0],[1.19,.184,.142,.005],[1.25,.202,.154,.014],
	[1.312,.207,.153,.014],[1.382,.201,.123,.006],[1.427,.208,.108,.004],
	[1.46,.142,.094,0],[1.479,.085,.077,0]
]
var doctor: bool
var coat: StandardMaterial3D
var lapel: StandardMaterial3D
var skirt: StandardMaterial3D
var trim: StandardMaterial3D
var piping: StandardMaterial3D
var gloves: StandardMaterial3D
var linen := G.mat("d7c299",.86)
var lace := G.mat("efddb6",.86)
var shadow := G.mat("988061",.89)
var leather := G.mat("36211e",.57)
var edge := G.mat("68402d",.69)
var gold := G.mat("d3a25b",.34,.49)
var bronze := G.mat("7b562e",.47,.44)
var dark := G.mat("1b181c",.56)

func dress(parent: Node3D, id: String) -> void:
	doctor = id=="lucia"
	coat=G.mat("354865" if doctor else "1c4545",.89)
	lapel=G.mat("465d7b" if doctor else "2c5657",.85)
	skirt=G.mat("253446" if doctor else "294345",.93)
	trim=G.mat("1b283f" if doctor else "162f34",.84)
	piping=G.mat("657894" if doctor else "847153",.71)
	gloves=G.mat("60402f" if doctor else "75452e",.68)
	weave()
	G.loft(parent,G.mat("b57d60" if doctor else "c88d67"),[
		[1.405,.074,.070],[1.498,.058,.064,0,.007],[1.54,.063,.070,0,.017],[1.58,.069,.076,0,.019]])
	petticoat(parent)
	jacket(parent)
	blouse(parent)
	for side in [-1,1]:
		boot(parent,side)
		sleeve(parent,side)
	if doctor:
		stethoscope(parent)
		bag(parent)
	else:
		notebook(parent)

func weave() -> void:
	var yarn := Image.create(96,96,false,Image.FORMAT_RGB8)
	var rng := RandomNumberGenerator.new()
	rng.seed=1897
	for y in 96:
		for x in 96:
			var stripe := posmod(x+(y if (x/12)%2==0 else -y),4)
			var value := rng.randf_range(.755,.972)+(.105 if stripe==0 else 0.)
			yarn.set_pixel(x,y,Color(value,value,value))
	yarn.generate_mipmaps()
	var fabric:=ImageTexture.create_from_image(yarn)
	for m in [coat,lapel,skirt]:
		m.albedo_texture=fabric
		m.uv1_triplanar=true
		m.uv1_scale=Vector3.ONE*6.0

func cord(p:Node3D,m:Material,pts:Array,r:float,sides:int=7) -> void:
	var sizes:=[]
	sizes.resize(pts.size())
	sizes.fill(r)
	G.tube(p,m,pts,sizes,sides)

func piping_loop(p:Node3D,m:Material,pts:Array,r:float) -> void:
	cord(p,m,pts+[pts[0]],r)

func petticoat(p: Node3D) -> void:
	# The cloth falls in deeper folds at the back to make room for a stride.
	var rows := []
	for row in [[.088,.297,.257],[.104,.296,.256],[.122,.294,.254],[.145,.289,.25],
			[.165,.285,.246],[.205,.278,.243],[.355,.251,.216],[.548,.226,.182],
			[.74,.209,.157],[.843,.202,.144],[.965,.175,.126],[1.05,.146,.105]]:
		var ring := []
		var y:float=row[0]
		var flare:=1.-smoothstep(.05,.97,y)
		for j in 100:
			var a:=j*TAU/100.
			var phase:=a+.093*flare*sin(4.*a)+(.18 if doctor else 0.)
			var pleat:=(.011*sin(11.*phase)+.0048*sin(22.*phase+.53)+.005*cos(7.*a))*flare
			var hem:=y+flare*(.012*sin(3.*a+.7)+.015*cos(a))
			var x:float=(row[1]+pleat)*sin(a)
			var z:float=(row[2]+pleat)*cos(a)-.012-.047*flare
			if not doctor:
				x*=1.0+.118*flare
				z+=.012*sin(a*3.0)*flare
			ring.append(Vector3(x,hem,z))
		rows.append(ring)
	G.patch(p,skirt,rows,true,false)
	G.patch(p,trim,[rows[1],rows[2],rows[3]],true,false)
	for j in [1,3,5]:
		piping_loop(p,piping if j==3 else lapel,rows[j],.0027 if j==3 else .002)
	for i in [8,24,40,60,76,92]:
		var seam:=[]
		for row in rows:
			seam.append(row[i])
		cord(p,trim,seam,.0017)

func boot(p:Node3D,s:int) -> void:
	var shoe:=Node3D.new()
	p.add_child(shoe)
	shoe.position=Vector3(.091*s,0,(.047 if doctor else -.043)*s)
	shoe.rotation.y=.135*s
	G.loft(shoe,dark,[[0,.043,.052,0,-.022,.78],[.04,.044,.052,0,-.022,.78]],18)
	G.loft(shoe,dark,[[.004,.052,.083,0,.111],[.017,.061,.142,0,.058],[.032,.062,.143,0,.058]],24)
	G.loft(shoe,leather,[[.032,.062,.142,0,.058],[.051,.061,.141,0,.058],
		[.063,.056,.128,0,.047],[.087,.052,.088,0,.023],[.127,.048,.064],
		[.173,.054,.059],[.31,.071,.074]],24)
	for j in 3:
		var z:=.104-.014*j
		var h:=.079+.015*j
		cord(shoe,edge,[Vector3(-.028,h,z-.008),Vector3(0,h,z+.008),Vector3(.028,h,z-.008)],.0023)

func jacket(p:Node3D) -> void:
	var body:=[]
	for line in JACKET:
		var ring:=[]
		for j in 48:
			var a:=TAU*j/48.
			var y:float=line[0]
			var x:float=line[1]*sin(a)
			var z:float=line[2]*cos(a)+line[3]
			# Shape a throat opening under the standing collar. The shell stays
			# behind the linen at each side, including the top of the shoulder.
			if z>0.:
				z-=.045*smoothstep(1.32,1.45,y)*(1.-smoothstep(.078,.126,absf(x)))
			# The doctor's fitted long coat, and a shorter scalloped riding jacket.
			if y<.95:
				var hem:=1.-smoothstep(.74,.95,y)
				if doctor:
					y-=.142*hem
					x*=1.+.062*hem
					z-=.011*hem
					z*=1.+.087*hem
				else:
					y+=.041*hem*(1.-cos(3.*a))*.5
			ring.append(Vector3(x,y,z))
		body.append(ring)
	G.patch(p,coat,body,true,true)
	piping_loop(p,trim,body[0],.0031)
	var opening:=[]
	for i in 8:
		opening.append(body[i][0]+Vector3(0,0,.002))
	cord(p,trim,opening,.0032)
	for k in [4,19,29,44]:
		var seam:=[]
		for line in body:
			seam.append(line[k])
		cord(p,trim,seam,.0017)
	for i in [1,2,3,4,6,7]:
		var at:Vector3=body[i][0]+Vector3(0,0,.003)
		G.oval(p,bronze,at,Vector3(.011,.011,.0055),Vector3.ZERO,12)
		G.oval(p,gold,at+Vector3(0,0,.004),Vector3(.008,.008,.004),Vector3.ZERO,12)
	if not doctor:
		G.loft(p,trim,[[1.036,.165,.126],[1.055,.162,.124],[1.083,.163,.125]],40)
		G.oval(p,bronze,Vector3(0,1.06,.127),Vector3(.034,.021,.005))
		G.oval(p,gold,Vector3(0,1.06,.133),Vector3(.027,.016,.004))
	for s in [-1,1]:
		var panel:=[]
		var border:=[]
		var roll:=[]
		for cut in [[.002,1.185,.159,.016,1.18,.154],[.018,1.228,.166,.073,1.222,.165],
				[.043,1.297,.174,.153,1.319,.136],[.062,1.334,.166,.107,1.348,.137],
				[.066,1.363,.149,.159,1.372,.099],[.072,1.409,.134,.136,1.425,.098],
				[.068,1.454,.104,.100,1.468,.068],[.067,1.474,.072,.087,1.486,.035]]:
			var a:=Vector3(cut[0]*s,cut[1],cut[2])
			var b:=Vector3(cut[3]*s,cut[4],cut[5])
			if doctor:
				b=b.lerp(a,.108)
			panel.append([a,a.lerp(b,.53)+Vector3(0,.002,.011),b])
			border.append(b)
			roll.append(a)
		G.patch(p,lapel,panel)
		cord(p,trim,roll,.0036)
		cord(p,piping,border,.0024)
		cord(p,trim,panel[3],.002)
		var pocket:=[]
		for j in 2:
			var row:=[]
			for i in 7:
				var u:=i/6.
				var x:=lerpf(.083,.176,u)-.005*j
				var y:=lerpf(.853,.887,u)+.028*j
				var z:=lerpf(.145,.085,u)+.018*sin(PI*u)+(.004 if doctor else 0.)
				row.append(Vector3(x*s,y,z))
			pocket.append(row)
		G.patch(p,trim,pocket)
		cord(p,lapel,pocket[1],.0025)

func blouse(p:Node3D) -> void:
	G.loft(p,linen,[[1.41,.082,.101,0,.015],[1.456,.077,.085,0,.013],[1.489,.071,.077,0,.009]])
	var grid:=[]
	var middle:=[]
	for cut in [[1.209,.009,.159],[1.25,.029,.174],[1.313,.055,.174],[1.364,.075,.15],
			[1.42,.082,.129],[1.453,.082,.109],[1.474,.078,.09],[1.485,.065,.08]]:
		var row:=[]
		for j in 21:
			var u:=(j-10.)*.1
			var z:float=cut[2]-(.011+.018*smoothstep(1.43,1.48,cut[0]))*u*u+.0022*cos(u*PI*6.)
			row.append(Vector3(cut[1]*u,cut[0],z))
		grid.append(row)
		middle.append(row[10])
	G.patch(p,linen,grid)
	cord(p,lace,middle,.004)
	for k in [2,3,4]:
		G.oval(p,bronze if doctor else shadow,middle[k]+Vector3(0,0,.004),Vector3(.007,.007,.004),Vector3.ZERO,12)
	if doctor:
		for y in [1.458,1.481]:
			G.oval(p,gold,Vector3(0,y,.11 if y<1.46 else .09),Vector3(.008,.008,.005),Vector3.ZERO,12)
	else:
		var ruffle:=[]
		for k in 4:
			var band:=[]
			for j in 96:
				var a:=j*TAU/96.
				var r:=.074+.003*k+.0018*k*cos(a*24)
				band.append(Vector3(r*sin(a),1.458+.011*k+.001*k*sin(a*24),.011+(r+.004)*cos(a)))
			ruffle.append(band)
		G.patch(p,lace,ruffle,true)
		piping_loop(p,shadow,ruffle[1],.0022)
		G.oval(p,bronze,Vector3(0,1.431,.132),Vector3(.024,.030,.009))
		G.oval(p,gold,Vector3(0,1.431,.138),Vector3(.022,.028,.009))
		G.oval(p,G.mat("42716a",.22,.18),Vector3(0,1.431,.145),Vector3(.016,.021,.007))

func sleeve(p:Node3D,s:int) -> void:
	var elbow:=Vector3(.27*s,1.094,.035)
	var wrist:Vector3
	if doctor:
		if s>0:
			elbow=Vector3(.276,1.099,.0)
			wrist=Vector3(.337,.861,.049)
		else:
			wrist=Vector3(-.132,1.104,.170)
	else:
		wrist=Vector3(-.133,1.036,.199) if s<0 else Vector3(.171,1.201,.222)
	var puff:=.082 if doctor else .098
	G.loft(p,coat,[
		[elbow.y-.057,.029,.033,elbow.x,elbow.z],[elbow.y-.043,.057,.057,elbow.x,elbow.z],
		[elbow.y,.066,.069,elbow.x,elbow.z],[1.13,.068,.069,.264*s,elbow.z*.75],
		[1.146,.060,.063,.258*s,elbow.z*.59],[1.164,.066,.066,.253*s,elbow.z*.55],
		[1.223,.062,.067,.244*s,elbow.z*.44],[1.287,puff*.88,puff,.235*s,0],
		[1.348,puff,puff*1.12,.227*s,0],[1.406,puff*.92,puff,.215*s,0],
		[1.439,puff*.73,puff*.78,.203*s,0],[1.457,puff*.45,puff*.54,.193*s,0],
		[1.461,puff*.22,puff*.24,.192*s,0],[1.462,.004,.004,.192*s,0]],24)
	var d:=(wrist-elbow).normalized()
	G.tube(p,coat,[elbow-d*.025,elbow,elbow+d*.045,elbow+d*.067,elbow+d*.10,wrist-d*.035,wrist],
		[.047,.060,.064,.060,.061,.045,.041],18)
	G.tube(p,lapel,[wrist-d*.061,wrist-d*.058,wrist-d*.006,wrist],[.05,.052,.049,.046],18)
	G.tube(p,trim,[wrist-d*.062,wrist-d*.056],[.051,.0525],18)
	G.tube(p,linen,[wrist-d*.008,wrist+d*.014,wrist+d*.017],[.041,.042,.041],18)
	G.oval(p,gold,wrist-d*.035+Vector3(.045*s,0,0),Vector3.ONE*.0085,Vector3.ZERO,12)
	if s<0:
		var palm:=Vector3(-.079,1.078,.147) if doctor else Vector3(-.087,1.027,.222)
		G.tube(p,gloves,[wrist,wrist.lerp(palm,.6),palm],[.035,.038,.032],14)
		G.oval(p,gloves,palm,Vector3(.046,.042,.027),Vector3(0,0,-.11),16)
		for j in 4:
			var a:=palm+Vector3(.015,.024-.015*j,.004)
			var b:=a+Vector3(.069-.007*absf(j-1),.019-.004*j,-.015)
			G.tube(p,gloves,[a,a.lerp(b,.49)+Vector3(0,.002,.010),b,b+Vector3(.004,0,-.004)],[.011,.01,.008,.005])
		G.tube(p,gloves,[palm+Vector3(-.022,.011,.002),palm+Vector3(-.009,.047,.002),
			palm+Vector3(.021,.067,-.009),palm+Vector3(.031,.067,-.015)],[.019,.014,.011,.008])
	elif doctor:
		G.tube(p,gloves,[wrist,Vector3(.349,.827,.051),Vector3(.35,.794,.051)],[.036,.041,.031],16)
		for i in 4:
			var z:=.022+.018*i
			G.tube(p,gloves,[Vector3(.354,.812,z),Vector3(.36,.787,z),Vector3(.341,.774,z),Vector3(.324,.791,z)],
				[.012,.011,.010,.008])
		G.tube(p,gloves,[Vector3(.334,.834,.061),Vector3(.318,.814,.082),Vector3(.325,.79,.085)],[.016,.013,.009])
	else:
		var palm:=Vector3(.135,1.210,.254)
		G.tube(p,gloves,[wrist,palm,palm+Vector3(-.026,.012,.006)],[.034,.039,.027],16)
		for i in 4:
			var a:=palm+Vector3(.012,.026-.015*i,.010)
			G.tube(p,gloves,[a,a+Vector3(-.033,.0,.016),a+Vector3(-.052,-.006,.006),a+Vector3(-.047,-.014,-.011)],
				[.011,.01,.009,.005])
		G.tube(p,gloves,[palm+Vector3(-.002,-.021,.009),palm+Vector3(-.022,-.016,.032),
			palm+Vector3(-.041,.015,.032),palm+Vector3(-.04,.022,.024)],[.017,.014,.012,.008])

func notebook(p:Node3D) -> void:
	var ledger:=Node3D.new()
	ledger.name="ReportersBook"
	p.add_child(ledger)
	ledger.position=Vector3(-.026,1.108,.188)
	ledger.rotation=Vector3(.092,-.072,.168)
	var morocco:=G.mat("64322c",.59)
	G.loft(ledger,linen,[[-.104,.075,.015,0,0,.12],[.104,.075,.015,0,0,.12]],24)
	for s in [-1,1]:
		G.loft(ledger,morocco,[[-.109,.08,.004,0,.018*s,.14],[.109,.08,.004,0,.018*s,.14]],20)
	G.loft(ledger,leather,[[-.108,.011,.022,-.077],[.108,.011,.022,-.077]],12)
	for y in [-.087,-.071,.071,.087]:
		G.loft(ledger,bronze,[[y-.002,.012,.023,-.077],[y+.002,.012,.023,-.077]],12)
	cord(ledger,bronze,[Vector3(-.06,-.098,.022),Vector3(-.06,.098,.022),
		Vector3(.068,.098,.022),Vector3(.068,-.098,.022),Vector3(-.06,-.098,.022)],.0015)
	G.oval(ledger,bronze,Vector3(.052,-.002,.024),Vector3(.009,.009,.003),Vector3.ZERO,12)
	var point:=Vector3(.072,1.138,.257)
	var axis:=Vector3(.052,.156,.002).normalized()
	G.tube(p,dark,[point,point+axis*.005],[.0005,.0017],6)
	G.tube(p,linen,[point+axis*.005,point+axis*.018],[.0017,.005],6)
	cord(p,G.mat("ba762d"),[point+axis*.018,point+axis*.167],.005,6)
	cord(p,gold,[point+axis*.152,point+axis*.161],.0055,8)

func stethoscope(p:Node3D) -> void:
	# Binaural acoustic instrument. The flexible tube lies over the lapels.
	var steel:=G.mat("bac0bf",.33,.62)
	var arc:=[]
	for i in 23:
		var a:=PI*i/22.
		arc.append(Vector3(-.112*cos(a),1.479,-.095*sin(a)))
	cord(p,dark,arc,.008,10)
	for s in [-1,1]:
		var path:=[Vector3(.112*s,1.479,0),Vector3(.124*s,1.465,.062),
			Vector3(.129*s,1.422,.116),Vector3(.126*s,1.377,.142),
			Vector3(.121*s,1.337,.16),Vector3(.119*s,1.288,.173)]
		cord(p,dark,path,.0085,12)
	cord(p,bronze,[Vector3(-.119,1.288,.173),Vector3(-.119,1.264,.173)],.0093)
	var center:=Vector3(-.119,1.242,.174)
	for item in [[bronze,.036,.0],[gold,.033,.006],[dark,.028,.009],[steel,.022,.011]]:
		G.oval(p,item[0],center+Vector3(0,0,item[2]),Vector3(item[1],item[1],.006),Vector3.ZERO,20)
	cord(p,bronze,[Vector3(.119,1.288,.173),Vector3(.119,1.264,.173)],.01)
	for s in [-1,1]:
		var path:=[Vector3(.119,1.264,.173),Vector3(.119+.027*s,1.229,.174),
			Vector3(.119+.041*s,1.177,.176),Vector3(.119+.039*s,1.146,.176),
			Vector3(.119+.025*s,1.133,.174)]
		cord(p,steel,path,.0058)
		G.oval(p,dark,path[-1],Vector3(.014,.009,.009),Vector3.ZERO,12)

func bag(p:Node3D) -> void:
	var case:=Node3D.new()
	case.name="MedicalBag"
	p.add_child(case)
	case.position=Vector3(.352,.591,.051)
	case.rotation.y=-.198
	G.loft(case,leather,[
		[-.105,.070,.154,0,0,.27],[-.098,.084,.169,0,0,.29],[-.084,.087,.172,0,0,.30],
		[-.010,.089,.169,0,0,.41],[.041,.083,.158,0,0,.49],[.067,.061,.153,0,0,.4],
		[.096,.022,.155,0,0,.21],[.113,.015,.153,0,0,.2]],36)
	G.loft(case,bronze,[[.103,.021,.161,0,0,.2],[.116,.021,.161,0,0,.2]],20)
	for s in [-1,1]:
		var handle:=[]
		for i in 17:
			var a:=PI*i/16.
			handle.append(Vector3(.011*s,.118+.082*pow(maxf(0,sin(a)),.54),.091*cos(a)))
		cord(case,edge,handle,.009)
		G.oval(case,gold,Vector3(0,.112,.132*s),Vector3(.028,.016,.016),Vector3.ZERO,12)
		var welt:=[]
		for row in [[.082,-.095,.127],[.085,-.029,.128],[.076,.039,.12],[.059,.068,.119],[.022,.101,.125]]:
			welt.append(Vector3(s*row[0],row[1],row[2]))
		cord(case,edge,welt,.004)
	G.loft(case,edge,[[-.104,.085,.171,0,0,.28],[-.091,.088,.174,0,0,.28]],32)
	G.oval(case,bronze,Vector3(0,.041,.16),Vector3(.029,.021,.005))
	G.oval(case,gold,Vector3(0,.041,.164),Vector3(.022,.015,.004))
