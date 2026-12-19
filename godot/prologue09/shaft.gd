extends "res://prologue09/workshop.gd"

var thomas
var flood
var mine_light
var lantern
var cage
var rope
var floaters=[]
var buzzer

func build():
	box(self,coal,Vector3(0,2.8,-4),Vector3(4.7,.48,16))
	box(self,coal,Vector3(0,-.021,-4),Vector3(4.7,.21,16))
	box(self,rock,Vector3(0,1.,-10.9),Vector3(4.7,4,.46))
	for side in [-1,1]:
		box(self,coal,Vector3(1.87*side,1.2,-4),Vector3(.4,3.5,16.))
		for i in 57:
			var x=rng.randf_range(1.62,1.93)*side
			var at=Vector3(x,rng.randf_range(-.02,2.39),rng.randf_range(-10.,3.))
			G.oval(self,rock if i%3 else coal,at,Vector3(.34,.44,.61),Vector3(i,.18*i,.18),9)
		box(self,iron,Vector3(.48*side,.192,-4.),Vector3(.059,.081,16))
		for k in 3:
			rod(self,rust if k%2 else bronze,Vector3(side*1.13,1.64+.15*k,-10.),Vector3(side*1.13,1.64+.15*k,3.),.048)
	for i in 10:
		var z=3.-1.51*i
		for j in 3:box(self,oak,Vector3(0,.113,z-.503*j),Vector3(1.64,.126,.174))
		box(self,walnut,Vector3(0,2.413,z),Vector3(2.93,.222,.231))
		for side in [-1,1]:
			box(self,oak,Vector3(1.302*side,1.121,z),Vector3(.191,2.55,.197),Vector3(0,0,.035*side))
			box(self,walnut,Vector3(1.06*side,2.145,z),Vector3(.151,.684,.179),Vector3(0,0,side*.721))
			box(self,iron,Vector3(1.233*side,1.92,z),Vector3(.22,.134,.223))
			G.oval(self,bronze,Vector3(1.23*side,1.92,z+.119),Vector3.ONE*.037,Vector3.ZERO,8)
		cord(self,black,[Vector3(-.51,2.31,z),Vector3(-.5,2.13,z-.75),Vector3(-.51,2.31,z-1.51)],.014)
	for i in 3:
		var x=1.02 if i%2 else -.996
		var z=.2-3.55*i
		rod(self,iron,Vector3(x,2.35,z),Vector3(x,1.83,z),.012)
		var lantern_set=lamp(self,Vector3(x,1.42,z))
		lantern_set[2].omni_range=2.84
		lantern_set[2].light_energy=1.89
	flood=water(self,-.03,21.,.052)
	thomas=citizen(self,"thomas_reed","锅炉工",38,Vector3(.09,.196,-.21))
	lantern=lamp(thomas.elbows[1],Vector3(0,-.719,.017))
	mine_light=light(self,Vector3(.91,1.61,-2.47),"7dbde4",3.67,5.5)
	light(self,Vector3(-.39,1.72,1.62),"fed594",1.23,3.35,true)
	cage=pivot(self,Vector3(0,0,-4.49))
	box(cage,rust,Vector3(0,.24,0),Vector3(1.876,.14,1.32))
	for i in 11:rod(cage,iron,Vector3(-.9+.18*i,.22,.56),Vector3(-.9+.18*i,2.3,.56),.017)
	for i in 3:box(cage,iron,Vector3(0,.48+.8*i,.56),Vector3(1.84,.052,.071))
	buzzer=pivot(self,Vector3(-.83,1.48,.59))
	box(buzzer,walnut,Vector3.ZERO,Vector3(.338,.48,.164))
	box(buzzer,bronze,Vector3(0,0,.091),Vector3(.289,.42,.049))
	for k in 4:
		var x=.123 if k%2 else -.123
		G.oval(buzzer,brass,Vector3(x,.182 if k>1 else -.182,.124),Vector3.ONE*.012)
	G.oval(buzzer,brass,Vector3(0,.042,.12),Vector3(.127,.127,.076))
	G.oval(buzzer,black,Vector3(0,.042,.192),Vector3.ONE*.015)
	rope=pivot(buzzer,Vector3(0,-.158,.144))
	rod(rope,black,Vector3.ZERO,Vector3(.009,.089,.036),.008)
	G.oval(rope,iron,Vector3(.009,.089,.036),Vector3.ONE*.029)
	for i in 17:
		var part=box(self,oak if i%2 else walnut,Vector3.ZERO,Vector3(rng.randf_range(.073,.29),.043,.096))
		floaters.append(part)

func pose(key,t):
	thomas.visible=key=="miner"
	var progress=smoothstep(12.,18.1,t)
	thomas.position=Vector3(.126,.196,-1.91+progress*1.863)
	thomas.pose(t,false,.4,sin(t*7.)*(1.-smoothstep(16.6,18.2,t)),"talk" if t>16. else "walk")
	thomas.head.rotation.y+=.33-.73*smoothstep(17.5,20.,t)
	thomas.arms[1].rotation.x=-.24
	thomas.elbows[1].rotation.x=-1.06-.78*smoothstep(16.4,18.9,t)
	lantern[0].position=Vector3(0,-.346,0)+Basis(Vector3.RIGHT,-thomas.elbows[1].rotation.x+.24)*Vector3(0,-.399,0)
	lantern[0].rotation.x=-thomas.elbows[1].rotation.x+.24+.123*sin(t*4.9)
	lantern[0].rotation.y=-thomas.elbows[1].rotation.y
	lantern[2].light_energy=.29+.041*sin(t*13.2)
	rope.rotation.x=.31-1.06*exp(-pow((t-23.1)/.09,2.))-1.06*exp(-pow((t-23.53)/.09,2.))-1.06*exp(-pow((t-23.96)/.09,2.))
	cage.position.y=-.12*smoothstep(26.,27.2,t)
	var surge=smoothstep(25.,33.5,t)
	flood.position.y=.036+1.58*surge
	flood.material_override.set_shader_parameter("seconds",t*2.5)
	mine_light.light_energy=3.67+surge*3.7
	buzzer.visible=key=="buzzer"
	for i in floaters.size():
		var obj=floaters[i]
		obj.visible=surge>.08
		obj.position=Vector3(.98*sin(i*41.+t*.62),flood.position.y+.036*sin(t*4.+i),-7.+fposmod(i*.721+surge*14.,9.6))
		obj.rotation=Vector3(.17*sin(t*3.+i),t*.91+i,.13*cos(t*5.1+i))
