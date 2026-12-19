extends Node3D

# Countertop exhibit for the Drowned Lantern. All furniture is fitted to the
# existing solids in Rooms._inn, with nothing added to the public floor.
const P=preload("res://field09/inn_points.gd")
const Fabric=preload("res://town09/fabric.gd")
const WOOD="79412b"
const WALNUT="48241c"
const GREEN="194343"
const INK="24262b"
const BRASS="daa356"
const GOLD="f3c475"
const IVORY="ead7ac"
const RED="9f2c1f"
const TOP=.93
const PAGE_SIZE=Vector2(.512,.656)
const TILT=-.225
const ROOM=Vector3(-19.,0.,-39.)

var stage:=0
var page:MeshInstance3D
var lamp:OmniLight3D
var flame:Node3D
var tab:Node3D
var packet:Node3D

func build(town)->void:
	if lamp:return
	var g:=Fabric.new(self)
	g.material=town.material
	g.detailed=true
	var room:=Transform3D(Basis.IDENTITY,ROOM)
	var reading:=Transform3D(Basis(Vector3.RIGHT,TILT),P.FACE)
	_lectern(g,reading)
	_invoice(reading)
	_counter(g,room.translated_local(Vector3(0,TOP,-8.645)))
	_backbar(g,room)
	_supper(g,room)
	g.commit()
	set_stage(stage)

func set_stage(value:int)->void:
	stage=clampi(value,0,4)
	if not lamp:return
	tab.visible=stage>0 and stage<4
	packet.visible=stage in [2,3]
	lamp.visible=stage<4
	flame.visible=lamp.visible

# Separately batched props can be put away on a return visit. No timers,
# network requests or case decisions live in this scene.
func _prop(g:Fabric,title:String)->Fabric:
	var holder:=Node3D.new()
	holder.name=title
	add_child(holder)
	var kit:=Fabric.new(holder)
	kit.material=g.material
	kit.detailed=true
	return kit

func _lectern(g:Fabric,t:Transform3D)->void:
	var base:=Transform3D(Basis.IDENTITY,Vector3(P.FACE.x,TOP,-47.344))
	g.box(base,Vector3(0,.022,0),Vector3(.697,.044,.424),WALNUT,4)
	g.box(base,Vector3(0,.055,0),Vector3(.665,.029,.401),WOOD,4)
	g.box(base,Vector3(0,.043,.204),Vector3(.68,.009,.009),BRASS,7)
	g.box(t,Vector3(0,0,-.039),Vector3(.648,.806,.061),WOOD,4)
	g.box(t,Vector3(0,0,-.009),Vector3(.595,.754,.01),GREEN)
	# Three leaves under the brass spring clip, the upper one slightly awry.
	for i in 2:
		g.box(t,Vector3(.002*i,0,-.003+i*.0016),Vector3(.52,.663,.0016),IVORY,11,Vector3(0,0,.014-.037*i))
	for s in [-1.,1.]:
		g.box(t,Vector3(s*.301,0,-.004),Vector3(.009,.764,.009),BRASS,7)
		g.box(t,Vector3(0,s*.383,-.004),Vector3(.61,.009,.009),BRASS,7)
		g.beam(base,Vector3(.262*s,.064,-.191),t.origin-base.origin+Vector3(.262*s,.221,-.108),.031,BRASS,7,0.,true)
		for h in [-.367,.367]:
			g.ball(t,Vector3(.284*s,h,.002),Vector3(.02,.02,.009),GOLD,7)
		g.box(t,Vector3(s*.114,.339,.006),Vector3(.033,.068,.022),BRASS,7)
		g.ball(t,Vector3(s*.114,.353,.02),Vector3(.012,.012,.009),INK,7)
	g.beam(t,Vector3(-.146,.311,.012),Vector3(.146,.311,.012),.024,BRASS,7,0.,true)
	g.box(t,Vector3(0,-.353,.012),Vector3(.615,.021,.044),WALNUT,4)
	g.box(t,Vector3(0,-.352,.034),Vector3(.603,.008,.006),BRASS,7)
	var marker:=_prop(g,"ReadingTab")
	tab=marker.root
	marker.box(t,Vector3(.289,-.054,.005),Vector3(.119,.069,.006),"17788e")
	marker.box(t,Vector3(.333,-.054,.009),Vector3(.007,.069,.004),IVORY)
	marker.box(t,Vector3(.314,-.054,.009),Vector3(.002,.069,.004),IVORY)
	marker.beam(t,Vector3(.246,-.054,.01),Vector3(.27,-.073,.01),.007,IVORY)
	marker.beam(t,Vector3(.27,-.073,.01),Vector3(.296,-.032,.01),.007,IVORY)
	marker.commit()

func _invoice(t:Transform3D)->void:
	var sheet:=Image.new()
	if sheet.load_svg_from_string(PLATE,1.5)!=OK:
		push_error("Inn invoice engraving unavailable")
		return
	sheet.generate_mipmaps()
	var paper:=StandardMaterial3D.new()
	paper.albedo_texture=ImageTexture.create_from_image(sheet)
	paper.roughness=.96
	paper.emission_enabled=true
	paper.emission_texture=paper.albedo_texture
	paper.emission=Color.WHITE
	paper.emission_energy_multiplier=.13
	var face:=QuadMesh.new()
	face.size=PAGE_SIZE
	face.material=paper
	page=MeshInstance3D.new()
	page.mesh=face
	page.name="BoilerInvoice"
	page.transform=t.translated_local(Vector3.BACK*.0012)
	page.visibility_range_end=22.
	add_child(page)
	# One ink surface for all letterpress type. The date and the Roman
	# numeral are engraved in the plate and independent of the system font.
	var font:=SystemFont.new()
	font.font_names=PackedStringArray(["Georgia","Cambria","Times New Roman"])
	font.font_weight=650
	var lines:=SurfaceTool.new()
	lines.begin(Mesh.PRIMITIVE_TRIANGLES)
	for line in [
		["G R E Y H A V E N",-.05,.268,.219],
		["REPAIR  INVOICE",0.,.202,.404],
		["BOILER  Nº",-.088,.087,.208],
		["Fire drawn",-.019,-.058,.195],
		["Bell tested",-.019,-.13,.195],
		["ENGINE  WORKS",-.089,-.25,.192]
	]:
		var type:=TextMesh.new()
		type.text=line[0]
		type.font=font
		type.font_size=72
		type.pixel_size=.001
		type.depth=0.
		var bounds:=type.get_aabb()
		if bounds.size.x<=0.:continue
		var scale_factor:float=line[3]/bounds.size.x
		var origin:=Vector3(line[1],line[2],.0023)-bounds.get_center()*scale_factor
		lines.append_from(type,0,Transform3D(Basis.IDENTITY.scaled(Vector3.ONE*scale_factor),origin))
	var text:=MeshInstance3D.new()
	var ink:=StandardMaterial3D.new()
	ink.albedo_color=Color("2b201d")
	ink.roughness=1.
	text.mesh=lines.commit()
	text.material_override=ink
	text.transform=t
	text.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	text.visibility_range_end=12.
	add_child(text)

func _counter(g:Fabric,t:Transform3D)->void:
	# The long table already carries a line of bottles. Add collars, labels,
	# a publican's panelled front and a foot rail inside its collision area.
	g.box(t,Vector3(0,-.491,.401),Vector3(9.25,.804,.175),WALNUT,4)
	for i in 9:
		var x:float=(i-4)*1.017
		g.box(t,Vector3(x,-.496,.492),Vector3(.959,.711,.021),GREEN,4)
		g.box(t,Vector3(x,-.496,.507),Vector3(.843,.588,.019),BRASS,7)
		g.box(t,Vector3(x,-.496,.519),Vector3(.826,.571,.016),"27473f",4)
		g.beam(t,Vector3(x,-.696,.502),Vector3(x,-.696,.599),.047,BRASS,7,0.,true)
	g.beam(t,Vector3(-4.601,-.696,.596),Vector3(4.601,-.696,.596),.043,BRASS,7,0.,true)
	for i in 25:
		var p:=Vector3((i-12)*.282,.118,-.152)
		g.box(t,p+Vector3(0,0,.069),Vector3(.083,.107,.008),IVORY,11)
		g.box(t,p+Vector3(0,.018,.075),Vector3(.058,.034,.005),[RED,GREEN,WOOD][i%3])
		g.pole(t,p+Vector3(0,.228,0),.076,.023,BRASS,7)
	_lamp(g,t.translated_local(Vector3(-.59,0,.308)))
	var records:=t.translated_local(Vector3(.749,0,.27)).rotated_local(Vector3.UP,-.091)
	for i in 2:
		var book:=records.translated_local(Vector3(0,i*.098,0)).rotated_local(Vector3.UP,.137*i)
		var leather:=GREEN if i==0 else RED
		g.box(book,Vector3(0,.049,0),Vector3(.432,.098,.313),leather,4)
		g.box(book,Vector3(.004,.049,0),Vector3(.436,.072,.304),IVORY,11)
		for x in [-.173,-.146,.146,.173]:
			g.box(book,Vector3(x,.049,.158),Vector3(.011,.088,.005),BRASS,7)
	g.pole(t,Vector3(.427,.059,.348),.11,.118,INK,7)
	g.pole(t,Vector3(.427,.128,.348),.075,.023,BRASS,7)
	g.beam(t,Vector3(.427,.111,.348),Vector3(.489,.41,.276),.014,WALNUT,4,0.,true)
	g.beam(t,Vector3(.489,.41,.276),Vector3(.493,.43,.271),.015,BRASS,7,0.,true)
	var copy:=_prop(g,"Copy")
	packet=copy.root
	var slip:=records.translated_local(Vector3(.02,.197,.006)).rotated_local(Vector3.UP,-.067)
	copy.box(slip,Vector3(0,.016,0),Vector3(.356,.032,.231),IVORY,11)
	for s in [-1.,1.]:
		copy.beam(slip,Vector3(s*.174,.034,-.106),Vector3(0,.034,.038),.005,WOOD)
		copy.box(slip,Vector3(s*.011,.018,0),Vector3(.012,.039,.238),RED)
	copy.box(slip,Vector3(0,.019,.013),Vector3(.362,.04,.018),RED)
	copy.pole(slip,Vector3(0,.047,.013),.089,.021,RED)
	copy.pole(slip,Vector3(0,.059,.013),.057,.007,"6b171c")
	copy.commit()

func _lamp(g:Fabric,t:Transform3D)->void:
	g.pole(t,Vector3(0,.022,0),.239,.044,BRASS,7)
	g.pole(t,Vector3(0,.071,0),.198,.063,GREEN,7,3)
	g.pole(t,Vector3(0,.134,0),.059,.142,BRASS,7)
	g.ball(t,Vector3(0,.223,0),Vector3(.209,.13,.209),BRASS,7)
	g.pole(t,Vector3(0,.295,0),.112,.049,WALNUT,7)
	for s in [-1.,1.]:
		g.beam(t,Vector3(.086*s,.248,0),Vector3(.145*s,.55,0),.014,BRASS,7,0.,true)
		g.pole(t,Vector3(0,.321 if s<0 else .537,0),.158,.018,GOLD,7)
	g.pole(t,Vector3(0,.598,0),.364,.129,GREEN,7,3)
	g.pole(t,Vector3(0,.534,0),.369,.015,GOLD,7)
	g.pole(t,Vector3(0,.672,0),.22,.019,BRASS,7)
	g.pole(t,Vector3(0,.703,0),.099,.056,WALNUT,7)
	g.pole(t,Vector3(0,.738,0),.123,.016,BRASS,7)
	g.ball(t,Vector3(0,.433,0),Vector3(.156,.233,.156),"a78e65",7)
	var light:=_prop(g,"LampGlass")
	flame=light.root
	light.ball(t,Vector3(0,.433,0),Vector3(.164,.241,.164),"ffcf80",9)
	light.commit()
	lamp=_light(t*Vector3(.112,.451,.217),.57,2.3)

func _light(p:Vector3,energy:float,radius:float)->OmniLight3D:
	var light:=OmniLight3D.new()
	light.position=p
	light.light_color=Color("ffcd8f")
	light.light_energy=energy
	light.omni_range=radius
	light.distance_fade_enabled=true
	light.distance_fade_begin=12.
	add_child(light)
	return light

func _backbar(g:Fabric,t:Transform3D)->void:
	var wall:=t.translated_local(Vector3(0,0,-9.938))
	g.signboard(wall,Vector3(0,2.949,.048),4.83,.646,"THE DROWNED LANTERN","612d28")
	for s in [-1.,1.]:
		var rack:=wall.translated_local(Vector3(s*3.462,0,0))
		g.box(rack,Vector3(0,2.17,-.023),Vector3(1.761,2.17,.133),WALNUT,4)
		for side in [-1.,1.]:
			g.box(rack,Vector3(side*.847,2.198,.096),Vector3(.067,2.213,.182),WOOD,4)
		for k in 3:
			var shelf:=rack.translated_local(Vector3(0,1.419+k*.642,.102))
			g.box(shelf,Vector3.ZERO,Vector3(1.728,.079,.223),WOOD,4)
			g.box(shelf,Vector3(0,0,.115),Vector3(1.722,.016,.011),BRASS,7)
			for j in 7:
				if (k*5+j+int(s))%7==0:continue
				var p:=Vector3((j-3)*.226,.041,.013)
				var h:=.212+.027*((j*2+k)%4)
				var glass:String=[GREEN,"803c27","6c7032"][((j+k+int(s))+3)%3]
				g.pole(shelf,p+Vector3.UP*h*.5,.146,h,glass,7)
				g.pole(shelf,p+Vector3.UP*(h+.031),.146,.062,glass,7,3)
				g.pole(shelf,p+Vector3.UP*(h+.115),.079,.108,glass,7)
				g.pole(shelf,p+Vector3.UP*.121,.149,.091,IVORY)
				g.pole(shelf,p+Vector3.UP*(h+.17),.086,.023,BRASS,7)
	# Recess the keg heads into the wall to keep the narrow service aisle.
	g.box(wall,Vector3(0,1.623,.099),Vector3(4.48,.11,.218),WOOD,4)
	g.box(wall,Vector3(0,1.654,.211),Vector3(4.48,.009,.008),BRASS,7)
	for x in [-1.468,0.,1.468]:
		var cask:=wall.translated_local(Vector3(x,2.074,-.061)).rotated_local(Vector3.RIGHT,PI*.5)
		g.pole(cask,Vector3.ZERO,.787,.452,"784124",4)
		g.pole(cask,Vector3.UP*.221,.826,.046,INK,7)
		g.pole(cask,Vector3.UP*.248,.74,.024,"a96939",4)
		for groove in [-.216,-.073,.073,.216]:
			var length:=2.*sqrt(.344*.344-groove*groove)
			g.box(cask,Vector3(groove,.261,0),Vector3(.007,.008,length),WALNUT)
		for i in 12:
			var angle:=i*TAU/12.
			g.ball(cask,Vector3(.391*cos(angle),.247,.391*sin(angle)),Vector3(.024,.013,.024),BRASS,7)
		g.pole(cask,Vector3(0,.278,.211),.132,.046,BRASS,7)
		g.pole(cask,Vector3(0,.336,.211),.052,.083,BRASS,7)
		g.beam(cask,Vector3(0,.363,.298),Vector3(0,.363,.103),.037,BRASS,7,0.,true)
		g.ball(cask,Vector3(0,.363,.102),Vector3(.084,.084,.084),RED,4)

func _supper(g:Fabric,t:Transform3D)->void:
	for s in [-1.,1.]:
		var wall:=t.translated_local(Vector3(6.476*s,2.273,-5.992)).rotated_local(Vector3.UP,-s*PI*.5)
		_salvage(g,wall,s<0.)
		for z in [-2.8,-5.864]:
			var table:=t.translated_local(Vector3(s*3.915,TOP,z))
			var dye:=RED if s<0 else GREEN
			g.box(table,Vector3(0,.006,0),Vector3(.484,.012,1.344),dye,11)
			for edge in [-1.,1.]:
				g.box(table,Vector3(0,-.161,.677*edge),Vector3(.484,.34,.014),dye,11)
				g.box(table,Vector3(.198*edge,.014,0),Vector3(.013,.005,1.33),IVORY)
				g.box(table,Vector3(0,-.279,.688*edge),Vector3(.479,.023,.005),IVORY)
				var place:=table.translated_local(Vector3(edge*.544,0,0)).rotated_local(Vector3.UP,edge*PI*.5)
				_bowl(g,place)
				_mug(g,place.translated_local(Vector3(.344,0,-.082)))
			for j in 3:
				var p:=Vector3(-.034+j*.032,.077,.137*j-.117)
				g.ball(table,p,Vector3(.254,.12,.124),"d79456",11)
				for dx in [-.048,0.,.048]:
					g.ball(table,p+Vector3(dx,.053,0),Vector3(.019,.013,.052),IVORY)
			var candle:=table.translated_local(Vector3(0,.012,.424*s))
			g.pole(candle,Vector3(0,.026,0),.204,.052,BRASS,7)
			g.pole(candle,Vector3(0,.157,0),.08,.21,IVORY)
			g.ball(candle,Vector3(0,.301,0),Vector3(.047,.093,.047),"ffc475",9)
			# Keep room in the compatibility renderer's per-object light
			# budget for both ceiling lamps and the counter. The front pair
			# of tables already sits beside the lit window panes.
			if z< -4.:_light(candle*Vector3(0,.314,0),.245,1.62)

# Reclaimed wheel and lifebuoy on the two walls above the supper tables.
func _salvage(g:Fabric,t:Transform3D,wheel:bool)->void:
	for i in 32:
		var segment:=t.rotated_local(Vector3.BACK,TAU*i/32.)
		var paint:=WOOD if wheel else (RED if i%8<3 else IVORY)
		g.box(segment,Vector3(0,.508,.063),Vector3(.108,.086 if wheel else .144,.091),paint,4)
		if not wheel or i%4:continue
		g.beam(segment,Vector3(0,.067,.068),Vector3(0,.677,.068),.063,WOOD,4,0.,true)
		g.ball(segment,Vector3(0,.694,.068),Vector3(.083,.146,.083),WOOD,4)
		g.ball(segment,Vector3(0,.506,.113),Vector3(.036,.036,.024),GOLD,7)
		g.box(segment,Vector3(0,.587,.068),Vector3(.071,.043,.072),BRASS,7)
	if wheel:
		var hub:=t.rotated_local(Vector3.RIGHT,PI*.5)
		g.pole(hub,Vector3.UP*.067,.342,.134,WOOD,4)
		g.pole(hub,Vector3.UP*.14,.224,.038,BRASS,7)
		g.pole(hub,Vector3.UP*.167,.122,.041,INK,7)
	else:
		for s in [-1.,1.]:
			g.beam(t,Vector3(0,.763,.062),Vector3(.382*s,.392,.06),.024,"ba986c",4,0.,true)
		g.ball(t,Vector3(0,.757,.052),Vector3(.083,.083,.112),BRASS,7)

func _bowl(g:Fabric,t:Transform3D)->void:
	g.pole(t,Vector3(0,.012,0),.372,.024,"d4c3a4")
	g.pole(t.rotated_local(Vector3.RIGHT,PI),Vector3(0,-.081,0),.336,.12,IVORY,0,3)
	g.pole(t,Vector3(0,.141,0),.341,.014,GREEN)
	g.pole(t,Vector3(0,.149,0),.308,.005,"c27b35")
	for i in 5:
		g.ball(t,Vector3(.085*cos(i*2.),.148,.086*sin(i*2.)),Vector3(.059,.024,.042),"ebbd6a")
	g.beam(t,Vector3(-.223,.027,-.024),Vector3(-.248,.029,.209),.019,BRASS,7,0.,true)
	g.ball(t,Vector3(-.22,.028,-.059),Vector3(.069,.026,.108),BRASS,7)

func _mug(g:Fabric,t:Transform3D)->void:
	g.pole(t,Vector3(0,.101,0),.142,.202,"96603a",4)
	for h in [.023,.187]:
		g.pole(t,Vector3(0,h,0),.152,.025,"a4a497",7)
		g.beam(t,Vector3(.069,h,0),Vector3(.132,h,0),.023,"a4a497",7)
	g.beam(t,Vector3(.132,.023,0),Vector3(.132,.187,0),.023,"a4a497",7)
	g.pole(t,Vector3(0,.205,0),.134,.006,"54281b")

# Two findings on the ruled lines, with a crossed-out flame and a test bell.
# The original stays on the stand. No invented sum or exact time of day.
const PLATE="""<svg xmlns="http://www.w3.org/2000/svg" width="512" height="656" viewBox="0 0 512 656">
<defs>
<linearGradient id="paper" x2="1" y2=".25">
<stop stop-color="#c1a072"/><stop offset=".1" stop-color="#efd4a0"/><stop offset=".47" stop-color="#f2dfb4"/>
<stop offset=".5" stop-color="#dfc291"/><stop offset=".52" stop-color="#ead2a4"/><stop offset="1" stop-color="#d3b17c"/>
</linearGradient>
<radialGradient id="soot"><stop stop-color="#3f301f" stop-opacity=".47"/><stop offset="1" stop-color="#3f301f" stop-opacity="0"/></radialGradient>
</defs>
<path d="M0 0H512V656H0Z" fill="url(#paper)"/>
<g stroke="#69462e" fill="none">
<rect x="18" y="26" width="476" height="607" stroke-width="2"/>
<rect x="25" y="33" rx="19" width="462" height="593" stroke-width="3"/>
<path stroke-width="2" d="M41 87H471M41 164H471M41 171H471M41 307H471M41 314H471M41 349H471M41 421H471M41 493H471M41 544H471M41 550H471M302 171V307M121 349V493M353 349V493"/>
<path d="M41 60H91M421 60H471M41 336H471M41 511H471M41 523H471M48 604H277"/>
</g>
<g fill="#62412c">
<path d="M68 50l10 10-10 10-10-10zM444 50l10 10-10 10-10-10z"/>
<path d="M77 280H153L167 274L181 280H257V282H181L167 288L153 282H77Z"/>
</g>
<g transform="translate(330 49) scale(.83)" stroke="#522f24" fill="none" stroke-width="4">
<path d="M0 6L10 0V25M0 26H20 M69 12C50 22 47-2 62 0Q78 3 65 23Q60 28 54 25M83 8V0H102L90 27"/>
<ellipse cx="35" cy="6" rx="8" ry="6"/><ellipse cx="35" cy="19" rx="9" ry="7"/>
</g>
<g stroke="#992d23" fill="none">
<circle cx="387" cy="239" r="61" stroke-width="4"/><circle cx="387" cy="239" r="55" stroke-width="1.7"/>
<path d="M358 206H382M392 206H416M358 272H382M392 272H416" stroke-width="8"/>
<path d="M370 206V272M404 206V272" stroke-width="12"/>
</g>
<g fill="#3c4038">
<path d="M82 357C105 373 112 394 97 407Q81 421 65 404Q54 393 67 373Q67 386 76 386Q85 381 82 357Z"/>
<path d="M56 469Q66 466 66 449A15 15 0 0 1 96 449Q96 466 106 469V474H56Z"/>
<circle cx="81" cy="431" r="4"/><circle cx="81" cy="477" r="5"/>
</g>
<g fill="none" stroke="#94251b" stroke-width="5">
<path d="M51 409L110 362M376 386L396 403L437 363M376 458L395 474L437 431"/>
</g>
<g transform="translate(391 562) rotate(-12)" stroke="#922e21" fill="#e0bc83">
<ellipse rx="69" ry="45" stroke-width="4"/><ellipse rx="63" ry="39" stroke-width="1.5"/>
<g fill="none" stroke-width="5">
<circle cy="-19" r="6"/><path d="M0-13V27M-19-7H19M-32 5Q0 48 32 5M-32 18V5L-21 7M32 18V5L21 7"/>
</g></g>
<ellipse cx="6" cy="449" rx="44" ry="89" fill="url(#soot)"/>
<ellipse cx="481" cy="129" rx="64" ry="32" fill="url(#soot)"/>
<ellipse cx="184" cy="617" rx="83" ry="36" fill="url(#soot)"/>
<path d="M466 656L512 610V656Z" fill="#a57d50"/>
<path d="M466 656L512 610L471 616Z" fill="#e7cca2"/>
</svg>"""
