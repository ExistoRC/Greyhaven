extends "res://prologue09/workshop.gd"

var subjects={}
var sweep
var chart
var ledger_leaf
var order
var stamp
var imprint
var letter
var volume
var pages=[]
var halo=[]
var drop
var candle
var pendulum
var edmund
var clerk
var droplets=[]
var motes=[]
var shaft_light

func build():
	# Oak desk in the foreground, a rain-lit side window and ranks of docket boxes.
	for i in 9:
		box(self,oak if i%2 else teak,Vector3(0,-.041,-.525+.131*i),Vector3(2.36,.08,.13))
	for s in [-1,1]:
		box(self,walnut,Vector3(1.148*s,-.027,0),Vector3(.066,.108,1.21))
		for z in [-1,1]:
			cylinder(self,walnut,Vector3(s*1.07,-.49,z*.49),.06,.88,.089)
	box(self,walnut,Vector3(0,-.959,0),Vector3(6,.12,6))
	box(self,finish("263739",.9,0.,3),Vector3(0,.86,-2.54),Vector3(6.,3.8,.12))
	box(self,finish("334141",.87,0.,3),Vector3(2.468,.91,0),Vector3(.149,3.9,5.1))
	for j in 8:
		box(self,walnut,Vector3(2.375,.95,-2.12+j*.597),Vector3(.166,3.9,.062))
	for j in 3:
		box(self,oak,Vector3(2.37,-.3+1.07*j,0),Vector3(.143,.08,5.))
	var backing=glow("789696",.6)
	box(self,backing,Vector3(-2.337,.9,-.29),Vector3(.1,3.6,4.5))
	for j in 11:box(self,walnut,Vector3(-2.19,.9,j*.4-2.38),Vector3(.21,3.82,.044))
	for j in 8:box(self,walnut,Vector3(-2.18,j*.48-.85,-.28),Vector3(.24,.052,4.34))
	for j in 42:
		var drop=box(self,glow("a9bfbd",.48),Vector3(-2.261,0,rng.randf_range(-2.46,1.7)),Vector3(.004,.17,.007),Vector3(-.1,0,0))
		droplets.append(drop)
	var cabinet=finish("38201a",.58,0.,1)
	for i in 4:
		var x=-1.62+1.13*i
		for j in 6:
			var level=j*.551-.79
			box(self,cabinet,Vector3(x,level,-2.157),Vector3(1.125,.068,.58))
			if j>4:continue
			if (i+j)%3==0:
				for k in 3:
					var xx=x+(k-1)*.349
					box(self,oak,Vector3(xx,level+.27,-2.12),Vector3(.34,.431,.42))
					box(self,bronze,Vector3(xx,level+.29,-1.89),Vector3(.19,.104,.029))
					box(self,vellum,Vector3(xx,level+.29,-1.874),Vector3(.144,.069,.008))
					ring(self,brass,Vector3(xx,level+.15,-1.86),.044,.009,PI/2)
			else:
				for k in 10:
					var hh=rng.randf_range(.305,.466)
					var xx=x+(k-4.5)*.097
					box(self,[hide,walnut,iron,bronze,black][rng.randi()%5],Vector3(xx,level+.034+hh*.5,-2.11),Vector3(.094,hh,.342))
					for y in [.097,hh-.024]:
						box(self,brass,Vector3(xx,level+y,-1.934),Vector3(.091,.009,.012))
		box(self,walnut,Vector3(x-.529,.581,-2.07),Vector3(.074,3.17,.622))
	# The clock ticks above the report, initially visible only in reflection.
	pendulum=pivot(self,Vector3(.91,1.08,-1.68))
	rod(pendulum,brass,Vector3.ZERO,Vector3(0,-.85,0),.013)
	G.oval(pendulum,brass,Vector3(0,-.85,0),Vector3(.119,.119,.034))
	var face=pivot(self,Vector3(.91,1.23,-1.66),Vector3(PI/2,0,0))
	cylinder(face,bronze,Vector3.ZERO,.334,.089)
	cylinder(face,vellum,Vector3.UP*.05,.307,.026)
	for j in 12:
		var a=j*PI/6
		box(face,ink,Vector3(.258*sin(a),.065,.258*cos(a)),Vector3(.014,.005,.061),Vector3(0,a,0))
	rod(face,black,Vector3.UP*.075,Vector3(.155,.075,.135),.012)
	rod(face,black,Vector3.UP*.079,Vector3(-.15,.079,-.01),.014)
	candle=lamp(self,Vector3(-.365,.002,-.135))
	for i in 2:
		var base=Vector3(.475,.041+.087*i,-.036)
		var spine=pivot(self,base,Vector3(0,-.13+.27*i,0))
		box(spine,vellum,Vector3.ZERO,Vector3(.251,.064,.32))
		for s in [-1,1]:box(spine,hide,Vector3.UP*.035*s,Vector3(.274,.008,.345))
		box(spine,hide,Vector3(-.128,0,0),Vector3(.025,.08,.344))
		for z in [-.113,-.105,.107,.115]:
			box(spine,brass,Vector3(-.141,0,z),Vector3(.005,.081,.006))
	var blot=pivot(self,Vector3(-.324,0,.16))
	cylinder(blot,iron,Vector3.UP*.033,.042,.063,.032)
	cylinder(blot,brass,Vector3.UP*.067,.032,.009,.021)
	cylinder(blot,black,Vector3.UP*.072,.016,.003)
	rod(blot,walnut,Vector3.UP*.061,Vector3(-.059,.242,.067),.005)
	var powder=glow("e2ac61",.31)
	for i in 36:
		motes.append(G.oval(self,powder,Vector3(rng.randf_range(-.99,.96),0,rng.randf_range(-1.4,.17)),Vector3.ONE*rng.randf_range(.00068,.0026),Vector3.ZERO,6))
	for key in ["watch","ledger","map","order","letter","book"]:
		subjects[key]=pivot(self)
	sweep=watch(subjects.watch)
	ledger_leaf=ledger(subjects.ledger)
	chart=report(subjects.map,"SOUNDINGS   /   PARISH ROUTES")
	draw_chart()
	make_order()
	letter=envelope(subjects.letter)
	make_volume()
	edmund=citizen(self,"edmund_vale","档案轮值官",47,Vector3(.03,-.895,-.741),.04)
	clerk=citizen(self,"finch","市政理事",55,Vector3(.16,-.897,-.75),-.28)
	# Cool morning fill and a narrow edge of sun on the dust above the folio.
	light(self,Vector3(-1.71,1.38,-1.17),"7fc4ec",1.86,4.)
	light(self,Vector3(.43,1.06,-1.64),"ffb86b",.65,2.3)
	shaft_light=SpotLight3D.new()
	add_child(shaft_light)
	shaft_light.position=Vector3(.86,1.49,.56)
	shaft_light.light_color=Color("ffe2bd")
	shaft_light.spot_range=3.4
	shaft_light.spot_angle=42
	shaft_light.shadow_enabled=true
	shaft_light.shadow_normal_bias=.65
	shaft_light.shadow_bias=.034
	shaft_light.light_energy=.346
	shaft_light.look_at(Vector3(0,.2,-.12))

func draw_chart():
	for i in 13:
		var x=-.138+i*.023
		box(chart,ink,Vector3(x,.00324,.012),Vector3(.00026,.0002,.248))
		box(chart,ink,Vector3(0,.00324,x+.024),Vector3(.274,.0002,.00026))
	for i in 9:
		var path=[]
		for j in 33:
			var x=-.14+.0087*j
			var z=.042*sin(x*18.)+.017*cos(x*57.)+.002*sin(j*5.)
			path.append(Vector3(x,.0041,z+.003*i+.00013*i*i))
		cord(chart,ink,path,.0006 if i==0 else .00029)
	var pins=[Vector3(-.105,.004,.076),Vector3(-.044,.004,-.054),Vector3(.098,.004,-.018),Vector3(.045,.004,.105)]
	for i in pins.size():
		var at=pins[i]
		rod(chart,bronze,at,at+Vector3.UP*.027,.0015)
		G.oval(chart,wax,at+Vector3.UP*.027,Vector3.ONE*.0058)
		var next=pins[(i+1)%4]
		cord(chart,wine,[at+Vector3.UP*.018,(at+next)*.5+Vector3.UP*.011,next+Vector3.UP*.019],.00136)
		lettering(chart,["QUAY","PARISH","POST","PIER"][i],at+Vector3(0,.001,-.014),.0098)
	lettering(chart,"THE  ECHO  SOCIETY",Vector3(0,.004,.169),.019,"803b2d",true,style)
	var disk=pivot(chart,Vector3(-.092,.007,-.091))
	cylinder(disk,bronze,Vector3.ZERO,.044,.004)
	ring(disk,brass,Vector3.UP*.002,.038,.0018)
	for j in 7:
		var a=j*TAU/7.
		var b=(j+3)*TAU/7.
		rod(disk,gold,Vector3(.035*sin(a),.0024,.035*cos(a)),Vector3(.035*sin(b),.0024,.035*cos(b)),.00066)
	lettering(disk,"VII",Vector3.UP*.0038,.011,"ffdd89")

func make_order():
	order=report(subjects.order,"OFFICE OF THE TOWN CLERK")
	lettering(order,"Edmund Vale",Vector3(0,.004,-.087),.031,"482e24",true,style)
	lettering(order,"DUTY OFFICER    /    MUNICIPAL ARCHIVES",Vector3(0,.004,-.058),.0111,"502820",true,typewriter)
	ruled(order,Vector3(-.127,.0036,-.026),.27,.111,10)
	lettering(order,"29 OCT 1897",Vector3(-.056,.004,.135),.014,"412619",true,typewriter)
	imprint=pivot(order,Vector3(.083,.004,.131))
	ring(imprint,wine,Vector3.ZERO,.047,.0011)
	ring(imprint,wine,Vector3.ZERO,.042,.0006)
	lettering(imprint,"GRANTED",Vector3.UP*.0008,.0137,"792321",true,typewriter)
	stamp=pivot(order,Vector3(.083,.005,.131))
	cylinder(stamp,iron,Vector3.UP*.008,.048,.016)
	G.loft(stamp,brass,[[.016,.049,.049],[.023,.047,.047],[.03,.023,.023],[.061,.012,.012],[.064,.016,.016]])
	G.loft(stamp,walnut,[[.063,.014,.014],[.087,.021,.021],[.121,.038,.038],[.135,.041,.041],[.148,.033,.033],[.158,.01,.01]])
	# Gloved digits curl around the handle. The paper takes ink only on contact.
	var glove=finish("623827",.73,0.,3)
	var grip=pivot(stamp,Vector3(.043,.126,.016),Vector3(-.16,.2,.1))
	G.oval(grip,glove,Vector3(.013,.006,0),Vector3(.034,.063,.052))
	for i in 4:
		var y=.044-.02*i
		cord(grip,glove,[Vector3(.014,y,.018),Vector3(-.024,y,.035),Vector3(-.064,y-.005,.021),Vector3(-.082,y,-.007)],.011)
	rod(grip,glove,Vector3(.01,0,-.03),Vector3(-.045,.014,-.057),.015)
	rod(grip,paper,Vector3(.041,.022,0),Vector3(.085,.032,0),.044)
	rod(grip,iron,Vector3(.079,.032,0),Vector3(.37,.111,-.114),.052)

func make_volume():
	volume=pivot(subjects.book,Vector3(0,.043,.015))
	box(volume,hide,Vector3(0,-.038,0),Vector3(.556,.014,.363))
	for i in [-1,1]:
		var leaf=pivot(volume,Vector3(.132*i,0,0),Vector3(0,0,.051*i))
		box(leaf,vellum,Vector3(0,-.011,0),Vector3(.258,.049,.329))
		box(leaf,paper,Vector3(0,.015,0),Vector3(.258,.004,.329))
		for k in 5:
			box(leaf,oak,Vector3(0,-.029+k*.008,.1647),Vector3(.255,.00062,.0005))
		lettering(leaf,"THE  UNFINISHED" if i<0 else "29   /   OCTOBER",Vector3(0,.0176,-.132),.015,"79442a")
		ruled(leaf,Vector3(-.109,.0176,-.098),.22,.179,14)
		if i==1:
			lettering(leaf,"Four o’clock",Vector3(0,.0177,.114),.024,"6e291f",true,style)
			drop=G.oval(leaf,ink,Vector3(-.082,.019,.114),Vector3(.004,.011,.004))
			for j in 3:
				halo.append(ring(leaf,wine,Vector3(-.082,.018,.114),.009+j*.006,.00072))
	for i in 3:
		var sheet=pivot(volume,Vector3(0,.024+i*.003,0))
		box(sheet,paper,Vector3(.127,.001,0),Vector3(.249,.0016,.326))
		ruled(sheet,Vector3(.024,.0021,-.131),.203,.264,14)
		pages.append(sheet)

func pose(key,t):
	for item in subjects:subjects[item].visible=item==key
	edmund.visible=key!="order"
	clerk.visible=key=="order"
	var person=edmund if edmund.visible else clerk
	person.pose(t,false,.5,0.,"listen" if key!="order" else "talk")
	person.head.rotation.y+=.36*sin(t*.63)
	person.head.rotation.x+=.26-.21*smoothstep(.22,.85,sin(t*.57))
	person.arms[0].rotation.x=-.37+.06*sin(t*1.1)
	person.elbows[0].rotation.x=-1.22+.11*sin(t)
	person.elbows[0].rotation.y=.33
	pendulum.rotation.z=sin(t*3.14)*.15
	for k in droplets.size():droplets[k].position.y=2.62-fposmod(k*.449+t*(1.42+.062*k),3.34)
	for k in motes.size():
		motes[k].position.y=.58+.469*sin(k*1.3+t*.43)+.119*sin(k*17.+t*.96)
	candle[1].scale.y=.052+.009*sin(t*11.)+.005*sin(t*31.)
	candle[2].light_energy=.203+.013*sin(t*11.)+.008*sin(t*31.)
	# Match the reverse insert to the address shots on either side of it.
	# The three faint ridges become visible as the lamplight rakes the wax.
	var reverse=key=="letter" and t>=59.7 and t<64.3
	letter.rotation.z=PI if reverse else 0.
	letter.position.y=.003 if reverse else .0096
	letter.get_node("ParishSeal/LowLight").visible=reverse and t>=60.86
	if reverse:
		var lowering=smoothstep(59.89,61.49,t)
		candle[2].position.y=.179-.112*lowering
		candle[2].light_energy*=1.+.22*lowering
	else:candle[2].position.y=.179
	sweep.rotation.y=-TAU/60.*(43+int(t>=77.1))
	var hit=smoothstep(29.67,30.,t)-smoothstep(30.33,31.01,t)
	stamp.position.y=.005+.24*(1.-hit)
	stamp.position.x=.083+.44*smoothstep(30.6,31.8,t)
	stamp.rotation.z=-.08*(1.-hit)
	stamp.visible=t<32.
	imprint.visible=t>=30.
	for j in pages.size():
		var begin=69.5+j*.63
		pages[j].rotation.z=.062+(PI-.125)*smoothstep(begin,begin+1.29,t)
	drop.position.y=.022+4.9*pow(maxf(0.,72.45-t),2.)
	drop.visible=t>72.11
	drop.scale=Vector3(.005,.011,.005).lerp(Vector3(.009,.001,.009),smoothstep(72.42,72.53,t))
	for j in halo.size():
		var age=t-72.45-j*.31
		halo[j].visible=age>0.
		halo[j].scale=Vector3.ONE*(.15+1.16*smoothstep(.0,1.54,age))
