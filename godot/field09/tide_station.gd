extends Node3D

# A float gauge on the existing east cargo box and a transit on the end rail.
# The level in the glass is read against the datum, not the moving sea shader.
const P = preload("res://field09/tide_points.gd")
const Fabric = preload("res://town09/fabric.gd")
const IRON := "263138"
const TEAL := "215051"
const LACQUER := "113033"
const WOOD := "794934"
const GOLD := "dc9c46"
const BRASS := "e8be73"
const HEMP := "ac8050"
const BONE := "f1dfb9"
const RED := "e24530"
const GREEN := "0ab544"
const GAUGE_X := -.39
const SPAN := 6.45
const INCH := .0254

var stage := 0
var work_light:OmniLight3D
var glass:MeshInstance3D
var keys:Array[MeshInstance3D]=[]
var chart:MeshInstance3D

func build(town)->void:
	if work_light:return
	var g:=Fabric.new(self)
	# The town owns the night/day switch on this shared material.
	g.material=town.material
	var table:=Transform3D(Basis(Vector3.UP,-PI*.5),P.FACE)
	_cabinet(g,table)
	_gauge(g,table)
	_chart(g,table)
	_work_lamp(g,table)
	_ring(g)
	_channel(g)
	_mooring(g)
	for place:Vector2 in [P.FRONT,P.BOW]:
		var foot:=Transform3D(Basis(Vector3.UP,-PI*.5 if place==P.FRONT else 0.),Vector3(place.x,.055,place.y))
		# Flush painted survey chevron. The unobstructed planks stay walkable.
		for s in [-1.,1.]:
			g.beam(foot,Vector3(s*.19,0,.09),Vector3(0,0,-.12),.043,BONE,4,.006)
	g.commit()
	set_stage(stage)

func set_stage(value:int)->void:
	stage=clampi(value,0,4)
	if not work_light:return
	for i in keys.size():keys[i].visible=i<stage
	glass.visible=stage<4
	work_light.visible=stage<4

func _cabinet(g:Fabric,t:Transform3D)->void:
	# East box top is 1.28 m. Face points west, left on the board is north.
	g.box(t,Vector3(0,-.458,-.52),Vector3(1.32,.084,1.08),WOOD,4)
	g.box(t,Vector3(0,-.412,-.52),Vector3(1.34,.018,1.1),GOLD,7)
	g.box(t,Vector3(0,.045,-.11),Vector3(1.26,.9,.193),TEAL,4)
	g.box(t,Vector3(0,.006,-.005),Vector3(1.19,.77,.034),LACQUER)
	for s in [-1.,1.]:
		var x:float=s*.589
		g.box(t,Vector3(x,.036,.017),Vector3(.041,.857,.046),GOLD,7)
		g.box(t,Vector3(x,.063,-.217),Vector3(.089,.923,.112),WOOD,4)
		g.beam(t,Vector3(x,.347,-.231),Vector3(x,-.374,-.925),.074,WOOD,4)
		for h in [-.331,.014,.376]:
			g.ball(t,Vector3(x,h,.038),Vector3.ONE*.027,BRASS,7)
	g.box(t,Vector3(0,.582,-.079),Vector3(1.376,.051,.45),IRON,7)
	g.box(t,Vector3(0,.561,.147),Vector3(1.38,.046,.018),BRASS,7)
	g.signboard(t,Vector3(0,.45,-.062),1.13,.216,"NORTH PIER   •   1897",LACQUER)
	# Four brass tally studs. Each reading leaves its own pin in the rail.
	g.box(t,Vector3(.189,-.347,.039),Vector3(.719,.067,.044),WOOD,4)
	for i in 4:
		var p:=Vector3(.189+(i-1.5)*.144,-.346,.067)
		g.ball(t,p,Vector3(.046,.046,.023),BRASS,7)
		g.ball(t,p+Vector3.BACK*.008,Vector3(.035,.035,.023),IRON)
		keys.append(_jewel(t*(p+Vector3.BACK*.021),Vector3.ONE*.013,"f3ae47"))

func _gauge(g:Fabric,t:Transform3D)->void:
	var old:=P.OLD_LINE-P.FACE.y
	var now:=P.NEW_LINE-P.FACE.y
	var scale:=t.translated_local(Vector3(GAUGE_X,0,.028))
	g.box(scale,Vector3.ZERO,Vector3(.344,.731,.028),BRASS,7)
	g.box(scale,Vector3(0,0,.019),Vector3(.313,.704,.016),BONE)
	# Dark sight glass with a blue float; one minor division is one inch.
	g.box(scale,Vector3(.084,0,.031),Vector3(.092,.67,.012),IRON)
	g.box(scale,Vector3(.084,(now-.325)*.5,.04),Vector3(.065,now+.325,.008),"208395")
	g.box(scale,Vector3(.064,.002,.047),Vector3(.008,.643,.005),"8cc7c8")
	for i in range(-4,21):
		var w:=.146 if i%12==0 else (.087 if i%3==0 else .048)
		g.box(scale,Vector3(.038-w*.5,old+i*INCH,.034),Vector3(w,.006,.006),IRON)
	for y:float in [old,now]:
		var ink:=RED if y==old else "14707b"
		g.box(scale,Vector3(.009,y,.055),Vector3(.26,.014,.014),ink)
		for s in [-1.,1.]:
			g.beam(scale,Vector3(-.107,y,.061),Vector3(-.066,y+s*.026,.061),.011,ink)
	# Enamel 0 and 1 above their matching horizontal reference rules.
	g.box(scale,Vector3(-.12,now+.061,.038),Vector3(.014,.072,.01),IRON)
	g.beam(scale,Vector3(-.145,now+.074,.038),Vector3(-.12,now+.096,.038),.013,IRON)
	_loop(g,scale.translated_local(Vector3(-.116,old+.064,.038)),.031,.011,IRON,16)
	# Cast FT unit legend on the enamel.
	for x in [-.127,-.069]:
		g.box(scale,Vector3(x,.277,.036),Vector3(.009,.066,.008),IRON)
		g.box(scale,Vector3(-.113 if x<-.1 else x,.308,.036),Vector3(.044,.009,.008),IRON)
	g.box(scale,Vector3(-.114,.279,.036),Vector3(.028,.009,.008),IRON)
	for h in [-.316,.319]:
		g.box(scale,Vector3(.086,h,.061),Vector3(.114,.036,.045),GOLD,7)

func _chart(g:Fabric,t:Transform3D)->void:
	# The printed north-up pilot chart precedes the incident. The port-side
	# red bars and starboard green triangle deliberately disagree with the bay.
	var frame:=t.translated_local(Vector3(.187,.017,.028))
	g.box(frame,Vector3.ZERO,Vector3(.721,.629,.029),GOLD,7)
	var page:=Image.new()
	var err:=page.load_svg_from_string(CHART)
	if err!=OK:
		push_error("Cannot read pier chart")
		return
	page.generate_mipmaps()
	var ink:=StandardMaterial3D.new()
	ink.albedo_texture=ImageTexture.create_from_image(page)
	ink.albedo_color=Color("aca799")
	ink.roughness=.93
	ink.emission_enabled=true
	ink.emission_texture=ink.albedo_texture
	ink.emission=Color.WHITE
	ink.emission_energy_multiplier=.12
	var paper:=QuadMesh.new()
	paper.size=Vector2(.688,.6)
	paper.material=ink
	chart=MeshInstance3D.new()
	chart.mesh=paper
	chart.transform=frame.translated_local(Vector3.BACK*.016)
	chart.visibility_range_end=32.
	add_child(chart)
	for s in [-1.,1.]:
		for k in [-1.,1.]:
			g.ball(frame,Vector3(s*.33,k*.284,.018),Vector3(.023,.023,.012),BRASS,7)

func _jewel(p:Vector3,r:Vector3,colour:String)->MeshInstance3D:
	var gem:=MeshInstance3D.new()
	var lens:=SphereMesh.new()
	lens.radial_segments=12
	lens.rings=6
	var mat:=StandardMaterial3D.new()
	mat.albedo_color=Color(colour)
	mat.emission_enabled=true
	mat.emission=Color(colour)
	mat.emission_energy_multiplier=2.2
	lens.material=mat
	gem.mesh=lens
	gem.scale=r*2.
	gem.position=p
	gem.visibility_range_end=36.
	add_child(gem)
	return gem

func _work_lamp(g:Fabric,t:Transform3D)->void:
	var arm:=Vector3(.023,.692,.266)
	g.pole(t,Vector3(.023,.662,-.172),.036,.25,GOLD,7)
	g.beam(t,Vector3(.023,.776,-.172),Vector3(.023,.776,.266),.036,GOLD,7,0.,true)
	g.pole(t,arm+Vector3.UP*.051,.045,.12,GOLD,7)
	g.pole(t,arm,.243,.101,TEAL,7,3)
	g.pole(t,arm-Vector3.UP*.051,.25,.014,BRASS,7)
	glass=_jewel(t*(arm-Vector3.UP*.076),Vector3(.05,.064,.05),"ffdc92")
	work_light=OmniLight3D.new()
	work_light.position=t*(arm+Vector3(0,-.162,.262))
	work_light.omni_range=2.72
	work_light.light_color=Color("ffe3b3")
	work_light.light_energy=.75
	work_light.distance_fade_enabled=true
	work_light.distance_fade_begin=16.
	add_child(work_light)

func _loop(g:Fabric,t:Transform3D,r:float,w:float,paint:String,n:int)->void:
	for i in n:
		var a:=TAU*i/n
		var b:=TAU*(i+1)/n
		g.beam(t,Vector3(cos(a),sin(a),0)*r,Vector3(cos(b),sin(b),0)*r,w,paint,7,0.,true)

func _ring(g:Fabric)->void:
	var t:=Transform3D(Basis.IDENTITY,P.NEAR_MARK)
	g.box(t,Vector3(0,-.718,0),Vector3(.61,.078,.202),TEAL,7)
	g.pole(t,Vector3(0,-.524,0),.108,.36,IRON,7)
	for s in [-1.,1.]:
		g.beam(t,Vector3(s*.236,-.696,0),Vector3(s*.047,-.457,0),.039,GOLD,7)
	g.pole(t,Vector3(0,-.409,0),.15,.119,GOLD,7)
	_loop(g,t,.34,.082,TEAL,40)
	_loop(g,t.translated_local(Vector3.BACK*.033),.343,.034,BRASS,40)
	_loop(g,t.translated_local(Vector3.BACK*.02),.302,.017,GOLD,40)
	for i in 4:
		var a:=t.rotated_local(Vector3.BACK,i*PI*.5)
		g.box(a,Vector3(0,.3,.045),Vector3(.024,.156,.018),BONE)
		g.ball(a,Vector3(0,.344,.054),Vector3.ONE*.031,GOLD,7)

func _channel(g:Fabric)->void:
	var centre:=Transform3D(Basis.IDENTITY,P.FAR_MARK)
	g.pole(centre,Vector3(0,-2.438,0),.29,3.935,IRON,7)
	g.box(centre,Vector3.ZERO,Vector3(1.28,1.28,.11),IRON,7)
	g.box(centre,Vector3(0,0,.063),Vector3(1.167,1.167,.031),BONE,9)
	g.box(centre,Vector3(0,0,.094),Vector3(.708,.708,.028),"172026",0,Vector3(0,0,PI*.25))
	g.ball(centre,Vector3(0,0,.111),Vector3.ONE*.135,"ffcd6e",9)
	for side in [-1.,1.]:
		var a:=centre.translated_local(Vector3(side*SPAN,0,0))
		var paint:=GREEN if side<0 else RED
		g.pole(a,Vector3(0,-2.261,0),.52,4.624,IRON,7)
		g.pole(a,Vector3(0,-2.955,0),1.97,1.177,TEAL,7,3)
		g.pole(a,Vector3(0,-2.38,0),1.42,.224,paint)
		for y in [-1.822,-1.121]:
			g.pole(a,Vector3(0,y,0),.548,.31,BONE)
		g.box(a,Vector3.ZERO,Vector3(1.75,1.71,.41),LACQUER,7)
		g.box(a,Vector3(0,0,.21),Vector3(1.62,1.58,.02),IRON)
		if side<0:
			var apex:=Vector3(0,.62,.236)
			for d in [-1.,1.]:
				g.beam(a,Vector3(d*.632,-.502,.236),apex,.19,paint,9)
			g.box(a,Vector3(0,-.509,.236),Vector3(1.413,.181,.166),paint,9)
		else:
			for j in 3:
				g.box(a,Vector3(0,(j-1)*.466,.236),Vector3(1.347,.232,.128),paint,9)
		g.pole(a,Vector3(0,.933,0),.734,.192,IRON,7)
		g.pole(a,Vector3(0,1.251,0),.492,.488,paint,9)
		g.pole(a,Vector3(0,1.598,0),.842,.316,IRON,7,2)

func _mooring(g:Fabric)->void:
	# The east bollards are already part of Bay. Lash the last two to an
	# outboard floating fender. All hanging rope stays outside the walkway.
	var t:=Transform3D(Basis.IDENTITY,Vector3(4.481,0,-96.04))
	for dz in [0.,3.74]:
		var coil:=t.translated_local(Vector3(0,.603,dz)).rotated_local(Vector3.RIGHT,PI*.5)
		for i in 3:
			_loop(g,coil.translated_local(Vector3.BACK*(-i*.049)),.255,.052,HEMP,18)
		g.beam(t,Vector3(.222,.629,dz),Vector3(.626,-1.13,.75+dz*.6),.046,HEMP,4,0.,true)
	g.box(t,Vector3(.623,-1.398,1.87),Vector3(.536,.531,3.58),WOOD,4)
	for dz in [.294,.766,2.974,3.448]:
		g.box(t,Vector3(.623,-1.398,dz),Vector3(.565,.572,.116),IRON,7)

# Hand-drawn plate, including the compass letter as strokes for font independence.
const CHART := """<svg xmlns="http://www.w3.org/2000/svg" width="688" height="600" viewBox="0 0 688 600">
<rect width="688" height="600" fill="#d9ca9e"/>
<rect x="15" y="15" width="658" height="570" fill="#adc5b8" stroke="#4b4839" stroke-width="4"/>
<path d="M15 325L81 301 116 328 125 359 192 329 217 357 211 397 276 428 287 543 353 549 398 438 492 349 550 357 599 316 673 297V585H15Z" fill="#d8c89b" stroke="#385855" stroke-width="4"/>
<g stroke="#976948" stroke-width="5" fill="none">
<path d="M15 426L118 462 167 437 259 472 281 560 397 562 474 445 680 378 M207 461L186 532 111 510 76 446 M474 444L589 507 554 574 M529 413L624 453 678 430"/>
<path d="M279 456L335 467 396 446 M294 483L337 506 369 479 M467 555L522 466 578 482"/>
</g>
<g stroke="#3c665f" stroke-width="2" fill="none" opacity=".68">
<path d="M15 274Q78 255 155 289T243 325L290 357Q367 404 402 374L496 292 548 314 611 269 673 235"/>
<path d="M23 235Q99 202 153 260T274 293L360 324 425 295Q549 184 565 241L673 175"/>
<path d="M40 108L648 474 M49 489L651 65 M15 267H673 M123 17V576 M535 17V576 M342 17V578"/>
</g>
<g stroke="#2e4c4c" stroke-width="3" fill="none">
<circle cx="108" cy="139" r="61"/><circle cx="108" cy="139" r="48"/>
<path d="M28 139H186 M108 70V219 M58 89L158 189 M58 189L158 89"/>
</g>
<path d="M108 69L131 168 108 152 85 168Z" fill="#a33c2e"/>
<path d="M108 69L108 152 85 168Z" fill="#632b25"/>
<path d="M94 63V33L120 63V33" fill="none" stroke="#182924" stroke-width="7"/>
<path d="M309 528V393H378V528 M310 452H381" fill="#976948" stroke="#4a3c36" stroke-width="8"/>
<path d="M344 430V115 M344 118L315 190 M344 118L373 190" fill="none" stroke="#82392c" stroke-width="7"/>
<g fill="#f7e9bd" stroke="#314449" stroke-width="6"><rect x="191" y="109" width="91" height="92"/>
<rect x="406" y="109" width="91" height="92"/><circle cx="344" cy="405" r="27"/></g>
<path d="M204 130H269 M204 155H269 M204 180H269" stroke="#be3321" stroke-width="14"/>
<path d="M452 125L482 182H421Z" fill="none" stroke="#047346" stroke-width="13"/>
<path d="M344 70L381 107 344 144 307 107Z" fill="#172527"/>
<circle cx="344" cy="107" r="7" fill="#f7ebca"/>
<g fill="#805438"><path d="M41 534H199V545H41Z M41 521H45V560H41Z M116 524H120V557H116Z M195 521H199V560H195Z"/>
<path d="M572 55H647V60H572Z M551 71H647V76H551Z M584 87H647V92H584Z"/></g>
</svg>"""

