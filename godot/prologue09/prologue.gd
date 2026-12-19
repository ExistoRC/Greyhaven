extends Node
# Add to the tree, connect finished, then call start(0). This node never takes
# ownership of the host camera, global time scale, save slot or world clock.
signal finished
const Score=preload("res://prologue09/score.gd")
const Study=preload("res://prologue09/study.gd")
const Shaft=preload("res://prologue09/shaft.gd")
const Quay=preload("res://prologue09/quay.gd")
const Sound=preload("res://prologue09/sound.gd")
const Grade=preload("res://prologue09/stock.gdshader")
const LENGTHS=Score.LENGTHS
var part=0
var elapsed=0.
var held=false
var playing=false
var viewport:SubViewport
var camera:Camera3D
var canvas:CanvasLayer
var stage:Node3D
var environment:Environment
var sun:DirectionalLight3D
var rooms={}
var audio
var image:TextureRect
var plate:ColorRect
var strip:Control
var caption:Label
var heading:Label
var when:Label
var counter:Label
var progress:ColorRect
var toggle:Button
var skip:Button
var controls=[]
var serif=SystemFont.new()
var sans=SystemFont.new()
var lit_set=""
var last_cut=-1
var last_caption=""
var hover=4.
var prepared=false

func _ready():
	set_process(false)
	set_process_input(false)

func start(index:int=0):
	if not prepared:prepare()
	playing=true
	part=clampi(index,0,1)
	canvas.show()
	set_process_input(true)
	set_process(true)
	replay()

func prepare():
	serif.font_names=PackedStringArray(["STZhongsong","SimSun","Songti SC","Noto Serif CJK SC"])
	sans.font_names=PackedStringArray(["Microsoft YaHei","PingFang SC","Noto Sans CJK SC"])
	canvas=CanvasLayer.new()
	canvas.layer=91
	add_child(canvas)
	plate=ColorRect.new()
	plate.color=Color("070d11")
	plate.mouse_filter=Control.MOUSE_FILTER_STOP
	canvas.add_child(plate)
	plate.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	viewport=SubViewport.new()
	viewport.own_world_3d=true
	viewport.size=Vector2i(1440,664)
	viewport.msaa_3d=Viewport.MSAA_2X
	viewport.render_target_update_mode=SubViewport.UPDATE_ALWAYS
	add_child(viewport)
	stage=Node3D.new()
	viewport.add_child(stage)
	camera=Camera3D.new()
	stage.add_child(camera)
	camera.current=true
	camera.near=.009
	camera.far=85.
	var weather=WorldEnvironment.new()
	environment=Environment.new()
	environment.background_mode=Environment.BG_COLOR
	environment.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	environment.tonemap_mode=Environment.TONE_MAPPER_FILMIC
	environment.tonemap_white=3.
	environment.tonemap_exposure=1.17
	environment.fog_enabled=true
	weather.environment=environment
	stage.add_child(weather)
	sun=DirectionalLight3D.new()
	sun.light_color=Color("f1e3d4")
	sun.light_energy=.43
	sun.rotation_degrees=Vector3(-33,-42,0)
	sun.shadow_enabled=true
	sun.directional_shadow_max_distance=29.
	stage.add_child(sun)
	for pair in [["study",Study.new()],["shaft",Shaft.new()],["quay",Quay.new()]]:
		var scene=pair[1]
		rooms[pair[0]]=scene
		stage.add_child(scene)
		scene.visible=false
		scene.build()
	audio=Sound.new()
	add_child(audio)
	audio.build()
	image=TextureRect.new()
	image.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	image.texture=viewport.get_texture()
	image.material=ShaderMaterial.new()
	image.material.shader=Grade
	image.mouse_filter=Control.MOUSE_FILTER_IGNORE
	plate.add_child(image)
	strip=Control.new()
	strip.mouse_filter=Control.MOUSE_FILTER_IGNORE
	plate.add_child(strip)
	heading=label(strip,42,Color("ffedc6"),true)
	when=label(strip,18,Color("d4ba89"),false)
	counter=label(strip,15,Color("bfa779"),false)
	caption=label(strip,26,Color("f4e6ce"),true)
	caption.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	caption.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	progress=ColorRect.new()
	progress.color=Color("a17b46")
	progress.mouse_filter=Control.MOUSE_FILTER_IGNORE
	strip.add_child(progress)
	toggle=button("暂停   P",pause_or_play)
	button("重播本段   R",replay)
	skip=button("下一段    ↵",advance_part)
	button("跳过序章   Esc",finish)
	plate.resized.connect(layout)
	layout()
	prepared=true

func label(parent,pt,hue,book):
	var l=Label.new()
	l.auto_translate_mode=Node.AUTO_TRANSLATE_MODE_DISABLED
	l.mouse_filter=Control.MOUSE_FILTER_IGNORE
	l.add_theme_font_override("font",serif if book else sans)
	l.add_theme_font_size_override("font_size",pt)
	l.add_theme_color_override("font_color",hue)
	l.add_theme_color_override("font_shadow_color",Color("000000be"))
	l.add_theme_constant_override("shadow_offset_y",2)
	l.add_theme_constant_override("shadow_outline_size",3)
	l.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	parent.add_child(l)
	return l

func button(text,callback):
	var b=Button.new()
	b.auto_translate_mode=Node.AUTO_TRANSLATE_MODE_DISABLED
	b.flat=true
	b.text=text
	b.focus_mode=Control.FOCUS_NONE
	b.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
	b.add_theme_font_override("font",sans)
	b.add_theme_font_size_override("font_size",16)
	b.add_theme_color_override("font_color",Color("cfbf9e"))
	b.add_theme_color_override("font_hover_color",Color("ffdf95"))
	b.pressed.connect(callback)
	strip.add_child(b)
	controls.append(b)
	return b

func layout():
	if not is_instance_valid(strip):return
	var size=plate.size
	if size.x<1 or size.y<1:return
	var width=minf(size.x,size.y*1.75)
	var scale_factor=width/1440.
	var top=(size.y-664.*scale_factor)*.5
	var margin=top/scale_factor
	image.position=Vector2((size.x-width)*.5,top)
	image.size=Vector2(width,664.*scale_factor)
	strip.position=image.position
	strip.size=Vector2(1440.,664.)
	strip.scale=Vector2.ONE*scale_factor
	heading.position=Vector2(86,397)
	heading.size=Vector2(850,78)
	when.position=Vector2(91,478)
	when.size=Vector2(780,43)
	counter.position=Vector2(76,-margin*.5-21)
	counter.size=Vector2(486,42)
	caption.position=Vector2(78,664.+margin*.5-40.)
	caption.size=Vector2(1284,80)
	progress.position=Vector2(0,665)
	for i in controls.size():
		controls[i].position=Vector2(768+148*i,-margin*.5-25)
		controls[i].size=Vector2(148,50)

func settings(room):
	lit_set=room
	for name_ in rooms:rooms[name_].visible=name_==room
	var outside=room=="quay"
	var pit=room=="shaft"
	sun.visible=outside
	environment.background_color=Color("436072" if outside else "141b22")
	environment.ambient_light_color=Color("b1c9df" if outside else "a3adbb")
	environment.ambient_light_energy=.32 if outside else (.20 if pit else .23)
	environment.fog_density=.05 if outside else (.106 if pit else .016)
	environment.fog_light_color=Color("567687" if outside else ("344a53" if pit else "635046"))
	environment.fog_light_energy=.71 if outside else .49
	environment.fog_sun_scatter=.1
	image.material.set_shader_parameter("chill",1. if outside or pit else .12)
	camera.near=.009 if room=="study" else .036

func replay():
	if not playing:return
	elapsed=0.
	held=false
	hover=3.9
	last_cut=-1
	last_caption=""
	caption.text=""
	heading.text=Score.TITLES[part]
	when.text=Score.DATES[part]
	toggle.text="暂停   P"
	skip.text="下一段    ↵" if part==0 else "进入灰港    ↵"
	audio.reset()
	viewport.render_target_update_mode=SubViewport.UPDATE_ALWAYS
	show_at(0.)

func show_at(seconds):
	elapsed=clampf(seconds,0.,LENGTHS[part])
	var shots=Score.CUTS[part]
	var index=0
	while index+1<shots.size() and shots[index+1][0]<=elapsed:index+=1
	var row=shots[index]
	var end=shots[index+1][0] if index+1<shots.size() else LENGTHS[part]
	var u=(elapsed-row[0])/(end-row[0])
	var ease=lerpf(u,smoothstep(0.,1.,u),.36)
	if lit_set!=row[1]:settings(row[1])
	var room=rooms[lit_set]
	room.pose(row[2],elapsed)
	var eye=row[3].lerp(row[4],ease)
	var focus=row[5].lerp(row[6],ease)
	var scale_=eye.distance_to(focus)
	var arc=sin(u*PI)*scale_*(.011 if lit_set=="study" else .027)
	eye+=Vector3(.51*arc,.56*arc,.17*arc)
	camera.position=eye
	camera.look_at(focus,Vector3.UP)
	camera.fov=lerpf(row[7],row[8],ease)
	last_cut=index
	var iris=smoothstep(.0,.72,elapsed)*(1.-smoothstep(LENGTHS[part]-.69,LENGTHS[part],elapsed))
	image.material.set_shader_parameter("t",elapsed)
	image.material.set_shader_parameter("iris",iris)
	heading.modulate.a=smoothstep(.16,.98,elapsed)*(1.-smoothstep(4.27,5.74,elapsed))
	when.modulate.a=heading.modulate.a
	var words=""
	for span in Score.CAPTIONS[part]:
		if span[0]<=elapsed and elapsed<span[1]:
			words=span[2]
			caption.modulate.a=smoothstep(span[0],span[0]+.14,elapsed)*(1.-smoothstep(span[1]-.13,span[1],elapsed))
			break
	if words!=last_caption:
		caption.text=words
		last_caption=words
	counter.text="%s     /     %02d:%02d    ·    %02d:%02d"%[Score.TITLES[part],int(elapsed)/60,int(elapsed)%60,int(LENGTHS[part])/60,int(LENGTHS[part])%60]
	progress.size=Vector2(1440.*elapsed/LENGTHS[part],1.)
	var brightness=1. if held else .41+.59*smoothstep(0.,.63,hover)
	counter.modulate.a=brightness
	for b in controls:b.modulate.a=brightness

func _process(delta):
	if not playing or held:return
	var old=elapsed
	hover=maxf(0.,hover-delta)
	show_at(elapsed+delta)
	audio.advance(part,old,elapsed,1.-smoothstep(LENGTHS[part]-.82,LENGTHS[part],elapsed))
	if elapsed>=LENGTHS[part]:advance_part()

func pause_or_play():
	if not playing:return
	held=not held
	toggle.text="继续   P" if held else "暂停   P"
	audio.set_hold(held)
	viewport.render_target_update_mode=SubViewport.UPDATE_DISABLED if held else SubViewport.UPDATE_ALWAYS
	hover=3.9
	for b in controls:b.modulate.a=1.
	counter.modulate.a=1.

func advance_part():
	if not playing:return
	if part==0:
		part=1
		replay()
	else:finish()

func finish():
	if not playing:return
	playing=false
	set_process(false)
	set_process_input(false)
	audio.silence()
	canvas.hide()
	viewport.render_target_update_mode=SubViewport.UPDATE_DISABLED
	finished.emit()

func _input(event):
	if not playing:return
	if event is InputEventMouseMotion:hover=3.7
	if not event is InputEventKey:return
	get_viewport().set_input_as_handled()
	if not event.pressed or event.echo:return
	match event.keycode:
		KEY_ESCAPE:finish()
		KEY_P,KEY_SPACE:pause_or_play()
		KEY_R:replay()
		KEY_ENTER,KEY_KP_ENTER:advance_part()
