extends Node3D

# The room lives well above the streamed streets. It has a separate camera
# environment and local lights. No street collision or marker is re-used here.
const Kit=preload("res://town09/fabric.gd")
const WOOD="834c31"
const OAK="5a3227"
const DARK="301e20"
const BLACK="191c20"
const BRASS="dca354"
const IVORY="e6cea3"
const OLD="b19a70"
const BLUE="224749"
const OX="702e2b"
const LEAF="235854"
var cam:=Camera3D.new()
var kit:RefCounted
var flame:OmniLight3D
var moon:OmniLight3D
var lamp:OmniLight3D
var guard:Node3D
var ink:Node3D
var time:=0.
var rng:=RandomNumberGenerator.new()
var is_dark:=false
var loaded:=false
var markers:Dictionary={}
var proof_pages:Array[Node3D]=[]

func _t(x:float,y:float,z:float,yaw:=0.)->Transform3D:
	return Transform3D(Basis(Vector3.UP,yaw),Vector3(x,y,z))

func _box(t:Transform3D,x:float,y:float,z:float,w:float,h:float,d:float,c:String,m:=0,angle:=0.)->void:
	kit.box(t,Vector3(x,y,z),Vector3(w,h,d),c,m,Vector3(0,0,angle))

func _pole(t:Transform3D,x:float,y:float,z:float,w:float,h:float,c:String,m:=0,k:=1)->void:
	kit.pole(t,Vector3(x,y,z),w,h,c,m,k)

func _ball(t:Transform3D,x:float,y:float,z:float,w:float,h:float,d:float,c:String,m:=0)->void:
	kit.ball(t,Vector3(x,y,z),Vector3(w,h,d),c,m)

func _beam(t:Transform3D,a:Vector3,b:Vector3,d:float,c:String,m:=0)->void:
	kit.beam(t,a,b,d,c,m,0.,true)

func _light(p:Vector3,c:String,power:float,r:float,shade:=false)->OmniLight3D:
	var light:=OmniLight3D.new()
	light.position=p
	light.omni_range=r
	light.omni_attenuation=1.35
	light.light_energy=power
	light.light_color=Color(c)
	light.shadow_enabled=shade
	light.shadow_bias=.046
	light.shadow_normal_bias=.7
	add_child(light)
	return light

func build()->void:
	if loaded:return
	loaded=true
	name="DalesRooms"
	position=Vector3(0,550,0)
	add_child(cam)
	cam.position=Vector3(0,2.43,5.9)
	cam.fov=50.
	cam.near=.08
	cam.far=42.
	cam.rotation.x=-.176
	var env:=Environment.new()
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("a9c0ce")
	env.ambient_light_energy=.42
	env.background_mode=Environment.BG_COLOR
	env.background_color=Color("142830")
	env.tonemap_mode=Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure=.97
	cam.environment=env
	rng.seed=413
	kit=Kit.new(self)
	kit.material.shader=preload("res://watch09/lamproom.gdshader")
	_walls()
	_harbour()
	_library(_t(-2.93,0,-3.25))
	_door(_t(3.22,0,-3.51))
	_hearth(_t(-3.87,0,-.51,1.09))
	_desk(_t(-.39,0,-2.49,-.06))
	_bed(_t(2.66,0,-.48,-.12))
	_case(_t(1.48,0,1.26,-.21))
	_laboratory(_t(-.97,0,1.04,.13))
	kit.commit()
	# Separate batches for persistent changes in the physical room.
	var old=kit
	guard=_accent()
	var t:=_t(3.22,0,-3.51)
	_box(t,-.64,1.24,.168,.52,.062,.086,BRASS,7)
	_pole(t,-.7,1.29,.199,.051,.11,BRASS,7)
	kit.commit()
	ink=_accent()
	for side in [-1.,1.]:
		_box(t,.53*side,1.73,.146,.027,1.16,.015,"ffb560",9,side*.64)
	_ball(t,0,1.23,.162,.18,.19,.04,"e04629",11)
	kit.commit()
	for i in 6:
		var node:=_accent()
		proof_pages.append(node)
		var base:=_t(1.27+(i%2)*.4,2.19-floori(i/2.)*.40,-3.39+i*.006,.01)
		_box(base,0,0,0,.36,.44,.006,IVORY if i%2 else OLD,3,rng.randf_range(-.13,.13))
		for j in 7:_box(base,-.023,.112-.035*j,.006,rng.randf_range(.11,.26),.009,.004,OAK)
		_ball(base,0,.184,.014,.038,.038,.021,OX)
		kit.commit()
	kit=old
	flame=_light(Vector3(-3.25,.61,-.19),"ff8847",5.6,3.85,true)
	lamp=_light(Vector3(.45,1.42,-2.25),"ffbc63",5.6,4.15,true)
	moon=_light(Vector3(-.74,2.8,-2.73),"82cddd",2.6,5.85)
	_light(Vector3(-1.44,1.46,1.24),"ffbb70",1.71,2.86)
	_light(Vector3(4.16,1.93,-.35),"ffb872",1.49,3.3)
	_light(Vector3(1.8,3.5,2.8),"89b5bc",1.3,6.5)
	markers={"window":Vector3(-.48,2.36,-3.4),"chest":Vector3(1.49,.58,1.31),
		"desk":Vector3(-.62,1.13,-2.22),"bed":Vector3(2.61,.95,-.26),
		"door":Vector3(3.2,1.68,-3.33),"study":Vector3(-.94,1.12,1.07),
		"fire":Vector3(-3.51,.93,-.27),"books":Vector3(-2.88,1.74,-2.92)}

func _accent()->Node3D:
	var node:=Node3D.new()
	add_child(node)
	var mat:ShaderMaterial=kit.material
	kit=Kit.new(node)
	kit.material=mat
	return node

func refresh(d:Dictionary)->void:
	is_dark=d.lamp.afterHours
	guard.visible=d.lamp.locked
	ink.visible=d.lamp.ward
	moon.light_energy=1.65 if is_dark else 5.9
	cam.environment.ambient_light_energy=.46 if is_dark else .66
	kit.material.set_shader_parameter("evening",1. if is_dark else 0.)
	for i in proof_pages.size():proof_pages[i].visible=i<d.lamp.notes

func _process(delta:float)->void:
	if not visible or not loaded:return
	time+=delta
	flame.light_energy=3.19+.21*sin(time*7.56)+.09*sin(time*16.1)
	lamp.light_energy=2.96+.06*sin(time*2.6)

func _walls()->void:
	var t:=Transform3D.IDENTITY
	_box(t,0,-.104,1,9.4,.19,11.8,DARK)
	for j in 39:
		for i in 4:
			var x:float=-5.25+i*3.11+(.74 if j%2 else -.27)
			_box(t,x,-.01,-3.54+j*.24,3.10,.02,.233,["7f4d39","794633","694333","895640"][(j+i*3)%4],10)
	for side in [-1.,1.]:
		var face:=_t(side*4.55,0,.68,-side*PI*.5)
		_box(face,0,2,0,8.75,4.75,.14,"244344",2)
		_box(face,0,.68,.12,8.74,1.36,.14,OAK,4)
		for k in 15:_box(face,k*.6-4.2,.7,.22,.073,1.42,.12,WOOD,4)
		_box(face,0,1.41,.22,8.74,.094,.15,WOOD,1)
	_box(t,0,4.09,.33,9.55,.24,9.25,DARK,10)
	for i in 7:_box(t,0,3.86,-3.52+i*1.37,9.18,.26,.18,WOOD,1)
	for span in [[-3.24,2.66],[2.68,3.8]]:
		_box(t,span[0],2.,-3.65,span[1],4.25,.16,"315556",2)
	_box(t,0,.51,-3.66,9.38,1.02,.22,OAK,4)
	_box(t,0,3.78,-3.66,9.38,.64,.22,"354949",2)
	for h in [.14,.98,3.54,3.7]:
		_box(t,0,h,-3.48,9.18,.113,.23,WOOD,1)
		_box(t,0,h+.064,-3.39,9.18,.018,.045,BRASS,7)
	for x in [-4.42,-1.92,.77,2.16,4.36]:_box(t,x,2,-3.49,.145,4,.19,OAK,4)
	# Turkish rug and rows of brass-coloured diamonds.
	for row in [[5.9,4.78,"301a1d"],[5.79,4.68,"b6854a"],[5.72,4.6,"66262b"],[5.43,4.29,"c98f55"],[5.34,4.22,"244144"],[5.13,4.0,"65282b"]]:
		_box(t,-.07,.014+(5.9-row[0])*.012,.25,row[0],.021,row[1],row[2],3)
	for i in 27:
		for z in [-1.94,2.45]:_box(t,-2.67+i*.20,.039,z,.089,.008,.089,"d5b779",3)
	for i in range(-5,6):
		for j in range(-4,5):
			var c:=_t(i*.46,.04,j*.44+.21,.785)
			_box(c,0,0,0,.18,.003,.18,"955138",3)
			_box(c,0,.003,0,.14,.003,.14,"273f3f",3)
			_box(c,0,.006,0,.044,.004,.044,"d49c60")

func _harbour()->void:
	var t:=_t(-.59,0,-3.5)
	# A real aperture with miniature roofs, stacks, mooring lines and lanterns.
	_box(t,0,2.,-9.55,19.,11.,.16,"040604",8)
	for i in 23:
		var h:=rng.randf_range(.14,.93)
		var x:=rng.randf_range(-4.4,4.)
		var z:=rng.randf_range(-7.2,-4.)
		_box(t,x,1.01,z,.59,h,.64,"263944",12)
		_box(t,x+.1,1.1+h*.5,z,.1,.32,.12,"1f393f",12)
		for j in 3:
			if (j+i)%3:_box(t,x-.15+j*.15,1+h*.25,z+.332,.062,.081,.018,"fdac55",9)
	_pole(t,-1.27,2.04,-6.42,.38,1.23,"668084",12,3)
	_pole(t,-1.27,2.714,-6.42,.28,.17,"ffd678",9)
	_pole(t,-1.27,2.86,-6.42,.43,.15,BLACK,0,2)
	for x in [.21,1.41,2.32]:
		var h:float=2.16+x*.31
		_pole(t,x,1.12,-4.1,.036,h,BLACK)
		for s in [-1.,1.]:_beam(t,Vector3(x,1.12+h*.44,-4.1),Vector3(x+s*.76,1.08,-4.1),.014,DARK)
	for x in [-1.35,-.68,0.,.68,1.35]:_box(t,x,2.17,0,.096 if x==0 else .047,2.54,.11,OAK,4)
	for h in [1.,1.62,2.22,2.84,3.44]:_box(t,0,h,0,2.7,.047,.13,OAK,1)
	_box(t,0,.98,.07,3.1,.12,.38,WOOD,1)
	_box(t,0,3.49,.22,3.86,.12,.24,BRASS,7)
	for side in [-1.,1.]:
		for i in 8:
			var x:float=side*(1.09+i*.071)
			var z:float=.204+.039*sin(i*1.75)
			var a:=Vector3(x,3.46,z)
			var b:=Vector3(x+side*.185,1.77,z+.08)
			var c:=Vector3(x-.12*side,.36,z+.08)
			var shade:String=["64262a","792f32","853337","4b2127"][i%4]
			kit.beam(t,a,b,.119,shade,3,.116,true)
			kit.beam(t,b,c,.119,shade,3,.116,true)
		_box(t,side*1.5,1.77,.345,.55,.069,.071,BRASS,7)
		var x:float=side*1.242
		_pole(t,x,1.63,.432,.031,.32,BRASS,7)
		_pole(t,x,1.43,.432,.103,.147,"cb8f44",3,3)

func _library(t:Transform3D)->void:
	_box(t,0,1.57,0,1.89,3.14,.55,DARK,4)
	for x in [-.93,.93]:
		_box(t,x,1.55,.219,.123,3.1,.45,WOOD,4)
		_box(t,x,1.55,.45,.028,2.88,.011,BRASS,7)
	for h in [.11,.86,1.29,1.72,2.15,2.58,3.03]:
		_box(t,0,h,.2,2.04,.069,.48,WOOD,1)
		_box(t,0,h+.019,.447,1.9,.013,.02,OLD)
		if h<.81 or h>3.:continue
		var x:=-.82
		while x<.78:
			var height:=rng.randf_range(.236,.369)
			var w:=rng.randf_range(.054,.117)
			var tint:String=[BLUE,"48242a","88563a","535b41","937751","713730"][rng.randi_range(0,5)]
			var z:=rng.randf_range(.38,.416)
			_box(t,x,h+.044+height*.5,z,w,height,.14,tint,3)
			for ch in [.24,.77,.86]:
				_box(t,x,h+.044+height*ch,z+.071,w*.88,.011,.004,BRASS,7)
			x+=w+.012
	for x in [-.425,.425]:
		_box(t,x,.46,.35,.82,.68,.12,WOOD,4)
		_box(t,x,.46,.43,.69,.55,.08,OAK,4)
		_ball(t,x*.38,.55,.49,.065,.065,.065,BRASS,7)
	_box(t,0,3.13,.21,2.15,.113,.6,OAK,1)
	_pole(t,.45,3.24,.24,.32,.144,BRASS,7)
	_ball(t,.45,3.45,.24,.417,.417,.417,LEAF,7)

func _door(t:Transform3D)->void:
	_box(t,0,1.42,.03,1.72,2.85,.14,OAK,4)
	for side in [-1.,1.]:
		_box(t,side*.86,1.46,.02,.16,2.94,.27,WOOD,4)
		for y in [.69,2.04]:
			_box(t,side*.374,y,.102,.679,1.16,.043,WOOD,4)
			_box(t,side*.374,y,.123,.56,1.04,.025,OAK,4)
	_box(t,0,2.934,.1,2.05,.11,.33,WOOD,1)
	_box(t,0,1.39,.165,.411,.102,.092,BRASS,7)
	_box(t,0,1.39,.215,.34,.028,.01,BLACK)
	_ball(t,-.716,1.04,.199,.13,.125,.14,BRASS,7)
	_box(t,-1.75,1.87,.005,1.15,1.47,.185,OAK,1)
	_box(t,-1.75,1.87,.109,1.05,1.37,.023,"9c7149",3)
	for i in 5:
		_box(t,-1.75,1.46+i*.21,.125,.91,.006,.012,BRASS)

func _hearth(t:Transform3D)->void:
	_box(t,0,2.,-.26,1.95,4.12,.54,"4f4e45",2)
	_box(t,0,.082,.132,2.46,.118,1.22,"494044",1)
	_box(t,0,.693,.056,2.14,1.32,.42,BLACK)
	for s in [-1.,1.]:
		_box(t,.89*s,.73,.23,.47,1.38,.45,"775345",1)
		_box(t,.865*s,.776,.49,.27,1.29,.17,"975e41",4)
		for y in [.18,1.32]:
			_box(t,.868*s,y,.44,.43,.17,.345,WOOD,1)
		for x in [.791,.862,.93]:_box(t,x*s,.771,.581,.016,1.03,.012,OAK)
	_box(t,0,1.401,.302,2.42,.193,.742,OAK,1)
	_box(t,0,1.535,.302,2.53,.103,.821,WOOD,1)
	_box(t,0,1.48,.672,2.38,.019,.05,BRASS,7)
	for i in 7:
		_box(t,0,.22+i*.107,.315,1.3,.095,.053,"5b352a",1)
	_box(t,0,.672,.451,1.18,.814,.009,"f68b36",13)
	for i in 19:
		var x:=rng.randf_range(-.542,.542)
		_ball(t,x,rng.randf_range(.205,.37),.528,.166,.096,.105,"ff601c" if i%3 else "ffb330",11)
	for i in [-1.,1.]:
		_box(t,.182*i,.33,.599,.77,.106,.095,"391d19",1,.23*i)
		_box(t,.182*i,.384,.589,.69,.018,.084,"df5725",11,.23*i)
	for i in 3:_box(t,0,.245+i*.119,.669,1.4,.043,.05,BLACK,7)
	for i in 7:_box(t,(i-3)*.208,.375,.665,.027,.578,.049,BLACK,7)
	# Framed silhouette of the old mine and its twelve brass plates.
	_box(t,0,2.509,.073,1.79,1.41,.142,OAK,1)
	_box(t,0,2.509,.156,1.69,1.31,.049,BRASS,7)
	_box(t,0,2.509,.198,1.602,1.221,.049,BLUE)
	_ball(t,.23,2.7,.234,.467,.467,.052,"cab07e")
	for i in 18:
		var h:=rng.randf_range(.12,.389)
		_box(t,(i-8.5)*.086,1.95+h*.5,.268,.09,h,.03,"17232a")
	_box(t,-.3,2.425,.272,.078,.887,.028,BLACK)
	_box(t,-.26,2.81,.274,.48,.064,.032,BLACK)
	_box(t,-.034,2.44,.274,.054,.876,.032,BLACK,0,.469)
	for s in [-1.,1.]:
		_pole(t,s*.7,1.62,.47,.2,.045,BRASS,7)
		_pole(t,s*.7,1.776,.47,.042,.28,BRASS,7)
		_pole(t,s*.7,1.97,.47,.066,.19,IVORY)
		_ball(t,s*.7,2.119,.47,.043,.108,.043,"ffbc6a",9)

func _desk(t:Transform3D)->void:
	for x in [-1.01,1.01]:
		for z in [-.337,.337]:
			_box(t,x,.44,z,.11,.829,.119,WOOD,4)
			for y in [.095,.639]:_pole(t,x,y,z,.14,.056,BRASS,7)
		_box(t,x*.837,.567,.016,.56,.474,.727,OAK,4)
		for y in [.42,.59,.76]:
			_box(t,x*.837,y,.393,.541,.142,.063,WOOD,1)
			_ball(t,x*.837,y,.439,.084,.052,.052,BRASS,7)
	_box(t,0,.844,0,2.47,.128,1.04,WOOD,10)
	_box(t,0,.858,.523,2.43,.019,.013,BRASS,7)
	_box(t,-.139,.921,0,1.334,.019,.773,LEAF,3)
	var open_book:=t.translated_local(Vector3(-.19,.945,.09)).rotated_local(Vector3.UP,.21)
	for side in [-1.,1.]:
		var x:float=.154*side
		_box(open_book,x,.04,0,.341,.024,.461,"5b2e1e",4,-.145*side)
		_box(open_book,x,.081,0,.308,.065,.428,IVORY,3,-.145*side)
		for j in 10:_box(open_book,x,.117,-.132+j*.032,.23,.003,.009,OX if j==3 else OAK,0,-.145*side)
	_box(open_book,0,.138,.158,.021,.006,.264,OX)
	for i in 4:
		var page:=t.translated_local(Vector3(-.895,.944+i*.074,-.01)).rotated_local(Vector3.UP,.113-i*.137)
		_box(page,0,0,0,.404,.068,.292,BLUE if i%2 else OX)
		_box(page,0,0,.128,.382,.041,.046,OLD)
	# Oil lamp with a stem, chimney and wide amber shade.
	_pole(t,.817,.94,-.107,.34,.049,BRASS,7)
	_pole(t,.817,1.143,-.107,.059,.36,BRASS,7)
	_ball(t,.817,1.039,-.107,.206,.14,.206,"297466",7)
	_pole(t,.817,1.48,-.107,.472,.292,"ffda87",9,3)
	for y in [1.346,1.616]:_pole(t,.817,y,-.107,.48 if y<1.4 else .303,.023,BRASS,7)
	_pole(t,.817,1.654,-.107,.099,.14,BLACK,7)
	_ball(t,.378,.972,.26,.129,.133,.133,BLACK,7)
	_beam(t,Vector3(.38,1,.26),Vector3(.56,1.313,.18),.021,BRASS,7)
	for side in [-1.,1.]:
		_beam(t,Vector3(.527,1.228,.2),Vector3(.62+side*.048,1.435,.153),.045,IVORY)
	# Chair, pulled out and turned to the side.
	var seat:=t.translated_local(Vector3(-1.14,0,1.088)).rotated_local(Vector3.UP,.592)
	for x in [-.263,.263]:
		for z in [-.22,.22]:_box(seat,x,.292,z,.055,.56,.066,WOOD,4)
		_box(seat,x,.877,.265,.058,.803,.064,WOOD,4)
		_ball(seat,x,1.266,.265,.078,.1,.08,BRASS,7)
	_box(seat,0,.546,0,.655,.105,.62,WOOD,1)
	_box(seat,0,.624,0,.594,.087,.571,OX,3)
	_box(seat,0,1.12,.265,.579,.226,.085,WOOD,1)
	for j in 4:_box(seat,-.18+j*.12,.842,.265,.034,.415,.041,OAK,4)

func _bed(t:Transform3D)->void:
	_box(t,0,.42,0,1.91,.219,2.698,OAK,1)
	for side in [-1.,1.]:
		for m in [-1.,1.]:
			var h:=1.055 if m>0 else 1.543
			_pole(t,side*.915,h*.5,m*1.303,.126,h,WOOD,4)
			_ball(t,side*.915,h,m*1.303,.172,.186,.172,BRASS,7)
			_pole(t,side*.915,h-.119,m*1.303,.161,.07,BRASS,7)
	_box(t,0,.942,-1.31,1.74,.91,.09,WOOD,1)
	_box(t,0,1.12,-1.237,1.62,.453,.088,"264243",3)
	_box(t,0,.613,0,1.829,.238,2.566,"e9dabc",3)
	for x in [-.423,.423]:
		_ball(t,x,.834,-.892,.883,.346,.756,IVORY,3)
		_ball(t,x,.912,-1.013,.852,.321,.472,"f1dfbe",3)
	for i in 21:
		var y:=.743+.018*sin(i*5.17)
		_box(t,(i-10)*.09,y,.3,.093,.136,1.934,BLUE if i%4 else "365853",3)
	for side in [-1.,1.]:_box(t,side*.935,.548,.31,.065,.44,1.94,BLUE,3)
	_box(t,0,.879,-.479,1.92,.101,.35,IVORY,3)
	_box(t,0,.851,.893,1.939,.094,.712,OX,3)
	for z in [.65,.701,1.123,1.174]:
		_box(t,0,.904,z,1.941,.012,.023,"d0ad68",3)
	for y in [.32,.92]:
		_box(t,0,y,1.328,1.92,.097,.116,WOOD,1)
	for k in 13:_pole(t,k*.136-.816,.604,1.33,.033,.592,BRASS,7)
	_box(t,1.27,.322,-.899,.573,.643,.591,WOOD,1)
	_box(t,1.27,.66,-.899,.613,.092,.641,OAK,1)
	_pole(t,1.27,.772,-.899,.248,.12,BRASS,7)
	_pole(t,1.27,.971,-.899,.134,.305,"ffc16a",9)
	_pole(t,1.27,1.141,-.899,.311,.191,BRASS,7,3)

func _case(t:Transform3D)->void:
	_box(t,0,.28,0,1.36,.49,.754,"723e26",4)
	_box(t,0,.589,0,1.383,.136,.786,"844831",1)
	for i in [-1.,1.]:
		_box(t,i*.464,.362,0,.093,.622,.792,DARK,3)
		for j in [-1.,1.]:
			_box(t,i*.65,.59,j*.376,.111,.142,.061,BRASS,7)
			_box(t,i*.65,.109,j*.367,.116,.122,.058,BRASS,7)
		_box(t,i*.464,.509,.409,.134,.056,.013,BRASS,7)
		_ball(t,i*.464,.374,.409,.027,.027,.021,BRASS,7)
	_box(t,0,.503,.409,.137,.176,.047,BRASS,7)
	_ball(t,0,.486,.439,.031,.042,.009,BLACK)
	_box(t,0,.326,.433,.338,.063,.047,"ad8151")
	for i in 3:
		var p:=t.translated_local(Vector3(-.096,.674+i*.009,.053)).rotated_local(Vector3.UP,.226-i*.25)
		_box(p,0,0,0,.423,.008,.227,IVORY,3)
		_ball(p,.062,.009,0,.043,.012,.043,"982619",7)

func _laboratory(t:Transform3D)->void:
	_pole(t,0,.14,0,.79,.129,OAK,1,3)
	_pole(t,0,.42,0,.363,.521,WOOD,4)
	_pole(t,0,.592,0,.438,.076,BRASS,7)
	_pole(t,0,.708,0,2.04,.142,OAK,1)
	_pole(t,0,.767,0,2.054,.028,BRASS,7)
	_pole(t,0,.804,0,2.12,.058,WOOD,1)
	_pole(t,0,.839,0,1.978,.015,"1c4443",3)
	for r in [.64,.684,.915]:
		for i in 44:
			var a:=i*TAU/44.
			var b:=(i+1)*TAU/44.
			_beam(t,Vector3(cos(a)*r,.853,sin(a)*r),Vector3(cos(b)*r,.853,sin(b)*r),.009,BRASS,7)
	for i in 12:
		var r:=t.rotated_local(Vector3.UP,TAU*i/12.)
		_box(r,0,.855,.798,.018,.014,.163,OLD)
		_ball(r,0,.856,.73,.041,.023,.041,BRASS,7)
	for i in 3:
		var p:=t.translated_local(Vector3(.042,.867+i*.014,.163)).rotated_local(Vector3.UP,.59-i*.34)
		_box(p,0,0,0,.561,.012,.372,IVORY if i!=1 else OLD,3)
		for j in 6:_box(p,-.039,.008,-.132+j*.043,.271+.124*sin(i+j),.004,.011,"6d4c33")
		_ball(p,.171,.018,.085,.068,.018,.073,OX,7)
	for i in 3:
		var x:float=.48+i*.107
		var z:float=-.418+i*.242
		var h:float=.16+i*.066
		var col:String=["224b35","884129","2a525b"][i]
		_ball(t,x,.86+h*.46,z,.165,h,.165,col,7)
		_pole(t,x,.871+h,z,.053,.113,col,7)
		_pole(t,x,.864+h+.063,z,.062,.043,OLD)
		_pole(t,x,.849+h*.46,z,.171,.069,IVORY,3)
	# Armillary with three intersecting brass rings and a suspended bob.
	_pole(t,.067,.891,-.44,.32,.065,BRASS,7)
	_pole(t,.067,1.,-.44,.052,.214,BRASS,7)
	for i in 3:
		var ring:=t.translated_local(Vector3(.067,1.343,-.44)).rotated_local(Vector3.UP,.41+i*.94).rotated_local(Vector3.RIGHT,.17+i*.73)
		var radius:=.274-i*.041
		for j in 32:
			var a:=j*TAU/32.
			var b:=(j+1)*TAU/32.
			_beam(ring,Vector3(cos(a)*radius,sin(a)*radius,0),Vector3(cos(b)*radius,sin(b)*radius,0),.016,BRASS,7)
	_ball(t,.067,1.343,-.44,.112,.112,.112,"66c1c2",11)
	_pole(t,-.622,.88,-.065,.261,.054,BRASS,7)
	_pole(t,-.622,.985,-.065,.07,.184,BRASS,7)
	_pole(t,-.622,1.078,-.065,.157,.052,BRASS,7)
	_pole(t,-.622,1.205,-.065,.083,.256,IVORY)
	_ball(t,-.622,1.421,-.065,.054,.139,.048,"ffca66",9)
