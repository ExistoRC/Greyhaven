extends RefCounted

# Martha Reid. All shapes are in metres facing +Z.
const G=preload("res://study/form.gd")
var wool:=G.mat("892438",.96)
var welt:=G.mat("621628",.96)
var braid:=G.mat("a4404c",.94)
var twill:=G.mat("37303e",.92)
var bias:=G.mat("524252",.92)
var calico:=G.mat("bca581",.98)
var lace:=G.mat("ead6af",.9)
var shadow:=G.mat("251e26",.94)
var horn:=G.mat("60402b",.59)
var copper:=G.mat("c49460",.41,.45)
var skin:=G.mat("bd805d",.9)
var nail:=G.mat("d59b7b",.84)
var boot:=G.mat("382821",.57)

func dress(parent:Node3D) -> void:
	knit()
	stock(parent)
	skirt(parent)
	for side in [-1,1]:
		shoe(parent,side)
		arm(parent,side)
	shawl(parent)

func cord(p:Node3D, m:Material, line:Array, radius:float, n:=7)->void:
	var sizes:=[]
	sizes.resize(line.size())
	sizes.fill(radius)
	G.tube(p,m,line,sizes,n)

# The relief, colour and yarn direction use the same repeating stitch so that
# a distant view retains the colour, not aliased rows of high-contrast holes.
func knit()->void:
	var img:=Image.create(128,128,false,Image.FORMAT_RGB8)
	var rng:=RandomNumberGenerator.new()
	rng.seed=18840912
	for y in 128:
		for x in 128:
			var u:=float(x)/16.
			var v:=float(y)/16.
			var loop:=absf(fposmod(u+.045*sin(TAU*v),1.)-.5)
			var rib:=.5+.5*cos(TAU*(v-loop*1.45))
			var valley:=smoothstep(.35,.5,loop)
			var bump:=.69+.25*rib-.24*valley+rng.randf_range(-.07,.07)
			img.set_pixel(x,y,Color(bump,bump,bump))
	img.generate_mipmaps()
	var yarn:=ImageTexture.create_from_image(img)
	img.clear_mipmaps()
	img.bump_map_to_normal_map(1.85)
	img.generate_mipmaps()
	var bump_map:=ImageTexture.create_from_image(img)
	for m in [wool,welt,braid]:
		m.albedo_texture=yarn
		m.normal_enabled=true
		m.normal_texture=bump_map
		m.normal_scale=.88
		m.uv1_triplanar=true
		m.uv1_scale=Vector3.ONE*9.7
	# The work dress uses finer threads than the hand-knitted wrap.
	for m in [twill,bias,calico]:
		m.normal_enabled=true
		m.normal_texture=bump_map
		m.normal_scale=.35
		m.uv1_triplanar=true
		m.uv1_scale=Vector3.ONE*28

func stock(p:Node3D)->void:
	G.loft(p,skin,[[1.363,.087,.087],[1.457,.069,.072],[1.532,.064,.072,0,.012],[1.58,.072,.078,0,.012]])
	G.loft(p,twill,[[.855,.208,.153,0,-.01],[.986,.177,.139],[1.026,.168,.138],
		[1.074,.177,.14],[1.18,.197,.163,0,.006],[1.256,.214,.167,0,.01],
		[1.333,.209,.148,0,.01],[1.391,.219,.126],[1.437,.159,.089],[1.46,.089,.076]])
	G.loft(p,shadow,[[.984,.181,.145],[.992,.184,.148],[1.035,.176,.145],[1.043,.178,.146]])
	# Gathered ivory inset at the throat, with a placket for the horn buttons.
	var bib:=[]
	for row in [[1.161,.182,.084],[1.247,.189,.119],[1.308,.183,.127],[1.371,.155,.121],
			[1.401,.143,.116],[1.435,.127,.111],[1.451,.108,.10]]:
		var line:=[]
		for i in 25:
			var t:=(i-12)/12.
			line.append(Vector3(t*row[2], row[0],row[1]-.022*t*t+.0025*cos(t*PI*7)))
		bib.append(line)
	G.patch(p,calico,bib)
	for s in [-1,1]:
		var cord_line:=[]
		for line in bib:
			cord_line.append(line[12+s*2]+Vector3(0,0,.002))
		cord(p,lace,cord_line,.0015)
	G.loft(p,calico,[[1.406,.101,.116,0,.012],[1.434,.089,.099,0,.012],
		[1.467,.081,.084,0,.01],[1.474,.079,.083,0,.009]])
	var ruching:=[]
	for k in 4:
		var line:=[]
		for i in 160:
			var a:=TAU*i/160
			var fold:=k*.0022*sin(28*a)
			var r:=.082+k*.002+fold
			var front:=maxf(cos(a),0.)
			line.append(Vector3(r*sin(a),1.451+.014*k-.023*front*front+.0019*k*cos(28*a),.01+(r+.006+.009*front)*cos(a)))
		ruching.append(line)
	G.patch(p,calico,ruching,true)
	var edge:Array=ruching[-1].duplicate()
	edge.append(edge[0])
	cord(p,lace,edge,.0021,6)
	for center in [Vector3(0,1.418,.141),Vector3(0,1.354,.168),Vector3(0,1.29,.19)]:
		G.oval(p,horn,center,Vector3(.012,.012,.005),Vector3(.37,0,0),14)
		G.oval(p,copper,center+Vector3(0,.002,.004),Vector3(.006,.006,.002),Vector3(.37,0,0),12)
		G.oval(p,horn,center+Vector3(0,.003,.006),Vector3(.003,.003,.001),Vector3(.37,0,0),8)

func skirt(p:Node3D)->void:
	# The front hem lifts over the forward toe. Pleats ease out towards the belt.
	var shell:=[]
	for row in [[.073,.323,.287,-.035,1.],[.089,.324,.285,-.035,1.],[.12,.319,.28,-.034,.98],
		[.143,.319,.279,-.034,.97],[.154,.316,.276,-.034,.96],[.19,.312,.27,-.032,.94],
		[.265,.296,.253,-.03,.92],[.407,.268,.228,-.031,.78],[.574,.241,.205,-.032,.72],
		[.746,.226,.184,-.025,.56],[.865,.218,.166,-.017,.48],
		[.953,.193,.148,-.006,.31],[.985,.18,.142,0,.25],[1.007,.172,.14,0,.22]]:
		var line:=[]
		for i in 120:
			var a:=i*TAU/120
			var s:=sin(a)
			var c:=cos(a)
			var wave:float=a+.058*sin(3*a+.67*row[0])+.046*cos(1.7*row[0]+a*4)
			var crease:=.013*sin(12*wave)+.006*sin(24*wave)+.005*cos(18*wave)
			var r:float=row[4]*crease
			var y:float=row[0]+pow(row[4],5)*(.022*c+.008*sin(5*a)+.006*sin(9*a))
			var toe:float=pow(row[4],2.5)*.022*pow(maxf(cos(a-.39),0),18)
			line.append(Vector3(s*(row[1]+r),y,row[3]+c*(row[2]+r)+toe))
		shell.append(line)
	G.patch(p,twill,shell,true,true)
	for i in [1,3,4]:
		var line:Array=shell[i].duplicate()
		line.append(line[0])
		cord(p,bias if i!=4 else shadow,line,.004 if i==1 else .002,6)

func shoe(p:Node3D, s:int)->void:
	var frame:=Node3D.new()
	p.add_child(frame)
	frame.position=Vector3(s*.097,0,s*.068)
	frame.rotation.y=.148*s
	G.loft(frame,shadow,[[.001,.058,.131,0,.053,.75],[.026,.059,.132,0,.053,.75]],22)
	G.loft(frame,boot,[[.025,.058,.129,0,.053,.75],[.046,.058,.126,0,.052,.77],
		[.065,.056,.118,0,.051],[.078,.056,.095,0,.036],[.108,.051,.061,0,.009],
		[.139,.047,.056],[.198,.052,.064]],24)
	for i in 3:
		var z:=.09-i*.012
		var y:=.097+i*.012
		cord(frame,horn,[Vector3(-.025,y,z-.008),Vector3(0,y,z+.002),Vector3(.025,y,z-.008)],.002)

# Sleeves bend towards the body. Martha pulls the shawl shut with her right
# hand while the left hand shields the softer cloth below the waist.
func arm(p:Node3D,s:int)->void:
	var elbow:=Vector3(.254*s,1.045 if s<0 else 1.037,.102 if s<0 else .065)
	G.loft(p,twill,[
		[elbow.y-.059,.02,.022,elbow.x,elbow.z],
		[elbow.y-.04,.055,.054,elbow.x,elbow.z],
		[elbow.y,.072,.068,elbow.x,elbow.z],
		[1.084,.073,.075,elbow.x,elbow.z*.83],
		[1.102,.077,.072,elbow.x,elbow.z*.73],
		[1.129,.07,.068,s*.25,elbow.z*.52],
		[1.184,.076,.084,s*.245,.023],[1.233,.079,.088,s*.239,.011],
		[1.282,.08,.091,s*.23,0],[1.368,.079,.083,s*.207,0],
		[1.405,.067,.071,s*.191,0],[1.419,.04,.037,s*.18,0]],24)
	var wrist:=Vector3(-.106,1.209,.273) if s<0 else Vector3(.067,.981,.212)
	var path:=[elbow-Vector3(0,0,.018),elbow]
	var offset:=Vector3(s*.024,-.015,.044) if s<0 else Vector3(.019,-.007,.026)
	for t in [.22,.31,.34,.42,.61,.75,.86,.92]:
		path.append(elbow.lerp(wrist,t)+offset*sin(t*PI))
	G.tube(p,twill,path,[.047,.066,.072,.078,.073,.075,.068,.055,.05,.047],22)
	var tangent:Vector3=(wrist-path[-2]).normalized()
	var seam:=wrist-.053*tangent
	G.tube(p,bias,[seam,seam+.005*tangent,wrist-.012*tangent],[.056,.058,.052],20)
	G.tube(p,shadow,[seam+.005*tangent,seam+.009*tangent],[.0585,.0585],20)
	G.tube(p,calico,[wrist-.02*tangent,wrist-.004*tangent,wrist+.003*tangent],[.045,.044,.043],20)
	G.tube(p,lace,[wrist-.003*tangent,wrist+.001*tangent],[.045,.045],20)
	var snap:=wrist-.032*tangent+Vector3(0,0,.056)
	G.oval(p,horn,snap,Vector3(.009,.009,.005),Vector3.ZERO,14)
	G.oval(p,copper,snap+Vector3(0,0,.004),Vector3(.004,.004,.002),Vector3.ZERO,10)
	hand(p,s,wrist)

func hand(p:Node3D,side:int,wrist:Vector3)->void:
	var hand_root:=Node3D.new()
	p.add_child(hand_root)
	hand_root.position=wrist
	# In this local frame +Y points towards the knuckles, +Z out of the palm.
	hand_root.rotation=Vector3(-.245,0,-.73) if side<0 else Vector3(-.16,0,1.53)
	G.loft(hand_root,skin,[
		[-.017,.029,.022],[.008,.033,.023],[.028,.037,.021,.002*side],
		[.063,.042,.016],[.082,.038,.013],[.088,.031,.010]],18)
	for j in 4:
		var x:float=side*(.029-.019*j)
		var top:float=[.153,.161,.153,.138][j]
		var out:=x*(1.24 if side<0 else 1.07)
		var rise:=.003 if side<0 else -.003
		var tip:=Vector3(out,top,rise)
		var joint:=Vector3(x*1.09,.119 if j!=3 else .112,.005)
		G.tube(hand_root,skin,[
			Vector3(x*.83,.064,0),Vector3(x,.086,.002),joint,
			tip-Vector3(0,.011,-.003),tip,tip+Vector3(0,.005,-.001)],
			[.011,.0105,.0098,.0087,.0075,.0038],10)
		G.oval(hand_root,nail,tip+Vector3(0,-.005,.0085),Vector3(.005,.0065,.0017),Vector3.ZERO,10)
		if j==2 and side>0:
			G.tube(hand_root,copper,[Vector3(x,.087,.002),Vector3(x,.094,.0025)],[.012,.012],12)
	G.tube(hand_root,skin,[Vector3(.019*side,.014,0),Vector3(.035*side,.039,0),
		Vector3(.052*side,.064,-.002),Vector3(.054*side,.085,-.009),Vector3(.053*side,.092,-.014)],
		[.017,.018,.014,.011,.005],12)

func shawl(p:Node3D)->void:
	# Height and depth vary independently along the drape. The back falls to a
	# long point. At the breast the two selvages meet just below her fingers.
	var bands:=[
		[1.080,.331,.211,0.,1.152,.823],
		[1.094,.334,.215,0.,1.17,.851],
		[1.113,.333,.208,0.,1.187,.884],
		[1.148,.337,.222,0.,1.215,.944],
		[1.168,.33,.219,0.,1.234,.981],
		[1.213,.332,.226,0.,1.271,1.07],
		[1.238,.327,.219,.058,1.294,1.11],
		[1.266,.319,.229,.125,1.319,1.172],
		[1.299,.319,.222,.181,1.357,1.225],
		[1.333,.299,.198,.232,1.393,1.265],
		[1.358,.289,.188,.275,1.412,1.298],
		[1.385,.27,.174,.347,1.436,1.344],
		[1.409,.233,.161,.403,1.453,1.383],
		[1.429,.198,.15,.476,1.466,1.406],
		[1.45,.164,.141,.566,1.48,1.441],
		[1.461,.135,.132,.683,1.505,1.476],
		[1.47,.112,.119,.775,1.511,1.502],
		[1.453,.09,.104,.818,1.482,1.49]]
	var grid:=[]
	var colors:=PackedColorArray()
	const N=112
	for i in bands.size():
		var row:Array=bands[i]
		var line:=[]
		for j in range(N+1):
			# Match exact edge vertices below the clasp. Reflecting a tiny
			# negative sine at 2π through a fractional power opens the seam.
			if j==N and row[3]==0.:
				line.append(line[0])
				colors.append(colors[colors.size()-N])
				continue
			var t:=j/float(N)
			var a:=lerpf(row[3],TAU-row[3],t)
			var s:=sin(a)
			var c:=cos(a)
			var y:float=lerpf(row[4],row[0] if c>=0 else row[5],pow(absf(c),1.65))
			var drape:=sin(3*a+.17*i)*.0054+cos(5*a+.43*i)*.0046
			var fold:=.006*sin(12*a+.16*i)+.003*sin(19*a-.15*i)+.0026*cos(26*a)
			fold*=1.-smoothstep(11,17,i)
			var x:float=(row[1]+fold)*G.spow(s,.88)
			var z:float=(row[2]+fold)*G.spow(c,.79)+.006
			if c<0:
				# Ease over the bustle, then bring the top back against her neck.
				z-=.006*(1.-smoothstep(5,14,i))
			elif i<6:
				x+=.018*(1.-smoothstep(3,6,i))*(1.-absf(s))
			y+=drape+.014*s*sin(i*.21)-.004*sin(7*a)
			line.append(Vector3(x,y,z))
			var fiber:=clampf(.86+fold*11.+.06*sin(.71*i)+.06*sin(8*a),.53,1.)
			if i in [0,2,4,6,10,14]:fiber*=.81
			colors.append(Color(fiber,fiber,fiber))
		grid.append(line)
	wool.vertex_color_use_as_albedo=true
	G.patch(p,wool,grid,false,false,colors)
	var clasp:Vector3=grid[5][0]+Vector3(0,.002,.013)
	G.oval(p,horn,clasp,Vector3(.018,.015,.006))
	G.oval(p,copper,clasp+Vector3(0,0,.004),Vector3(.016,.013,.004))
	G.oval(p,shadow,clasp+Vector3(0,0,.007),Vector3(.012,.009,.004))
	for j in [0,N]:
		var edge:=[]
		var turn_under:=[]
		for i in range(5,18):
			var point:Vector3=grid[i][j]
			edge.append(point+Vector3(0,0,.004))
			var side:=1 if j==0 else -1
			turn_under.append([point,point+Vector3(.005*side,-.005,-.014),
				point+Vector3(.009*side,-.017,-.049)])
		G.patch(p,welt,turn_under)
		cord(p,welt,edge,.013,10)
		var ridge:=[]
		for i in range(1,edge.size()):
			for step in 7:
				var pt:Vector3=edge[i-1].lerp(edge[i],step/7.)
				var a:=step*TAU/7
				ridge.append(pt+Vector3(.006*cos(a),.004*cos(a),.011+.003*sin(a)))
		cord(p,braid,ridge,.0029)
	cord(p,welt,grid[0],.007)
	cord(p,braid,grid[1],.0045)
	cord(p,welt,grid[2],.007)
	cord(p,welt,grid[16],.007)
	# Tied fringe at the hem. All strands share one material.
	for j in range(1,N,2):
		var root:Vector3=grid[0][j]
		var twist:=Vector3(.007*sin(j*1.4),0,.006*cos(j*1.3))
		var knot:=root-Vector3.UP*.018+twist*.52
		var tip:=root-Vector3.UP*(.06+.014*sin(j*1.82))+twist*1.3
		G.tube(p,welt,[root,knot+Vector3.UP*.006,knot,knot-Vector3.UP*.007,tip],
			[.0055,.0045,.008,.004,.007],6)
