extends Control
# Vale's window, field tracing and roll book. Shapes follow what has actually
# been inspected. No private sheet is drawn on the public route.
var mode:="post"
var family:=false
var lined:=false
var muted:=false
var english:=false
var chosen:=""
var pen:=0.
var playing:=0.
var live:=false
var wave_source
var waiting_wave:=true
var gridfont:Font
var rng:=RandomNumberGenerator.new()
var drag:=false
var handle:=0.
var start:=0.
var changed:=Callable()
const BROWN=Color("492e24")
const NIGHT=Color("14262b")
const WARM=Color("dbaf72")
const PALE=Color("f1e3bd")
const RUST=Color("994139")
const TEAL=Color("73bdaf")
func _ready()->void:
	mouse_filter=MOUSE_FILTER_STOP if mode=="trace" else MOUSE_FILTER_IGNORE
	size=Vector2(667,450)
	clip_contents=true
	mouse_default_cursor_shape=Control.CURSOR_DRAG if mode=="trace" else Control.CURSOR_ARROW

func _process(dt:float)->void:
	if mode=="trace" and not drag:
		var q:=move_toward(pen,1. if lined else 0.,dt*1.52)
		if pen!=q:
			pen=q
			queue_redraw()
	if mode=="wave" and wave_source:
		if waiting_wave and not wave_source.prepared.is_empty():
			waiting_wave=false
			queue_redraw()
		if not live or not get_window().has_focus() and wave_source.stream_paused:return
	if live:
		playing+=dt
		queue_redraw()
		if playing>=2.5:live=false

func _gui_input(e:InputEvent)->void:
	if mode!="trace":return
	if e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT:
		if e.pressed:
			drag=true
			start=e.position.x
			handle=pen
		elif drag:
			drag=false
			lined=not lined if absf(e.position.x-start)<4 else pen>.61
			if changed.is_valid():changed.call(lined)
		accept_event()
	if e is InputEventMouseMotion and drag:
		pen=clampf(handle+(start-e.position.x)/256.,0.,1.)
		queue_redraw()

func _line(a:Vector2,b:Vector2,c:Color,w:float=1.)->void:
	draw_line(a,b,c,w,true)
func _text(s:String,x:float,y:float,px:int,c:Color)->void:
	draw_string(gridfont,Vector2(x,y),s,HORIZONTAL_ALIGNMENT_LEFT,-1,px,c)
func _box(r:Rect2,c:Color,w:float=1.)->void:
	draw_rect(r,c,false,w,true)
func _paper(w:float,h:float,c:Color)->void:
	draw_rect(Rect2(-w*.5+5.,-h*.5+10.,w+3.,h),Color(0,0,0,.19))
	var edge:=PackedVector2Array()
	for side in 2:
		for j in 31:
			var x:float=(j/30.-.5)*w
			edge.append(Vector2(x if side==0 else -x,h*(side-.5)+rng.randf_range(-1.4,1.4)))
	draw_colored_polygon(edge,c)
	for j in 330:
		var p:=Vector2(rng.randf_range(3.-w*.5,w*.5-3.),rng.randf_range(3.-h*.5,h*.5-3.))
		_line(p,p+Vector2(rng.randf_range(.1,5.),rng.randf_range(-1.,1.)),Color(.36,.17,.089,rng.randf_range(.026,.138)))
	_box(Rect2(12.-.5*w,11.-.5*h,w-24.,h-22.),Color(.25,.17,.12,.45))
func _three(c:Color,other:bool)->void:
	var knots:=[[Vector2(-52,-74),Vector2(-33,-122),Vector2(81,-93),Vector2(-5,-14)],
		[Vector2(-5,-14),Vector2(106,-54),Vector2(45,102),Vector2(-47,70)],
		[Vector2(-47,70),Vector2(-78,56),Vector2(-46,19),Vector2(-32,49)]]
	var p:=Vector2.ZERO
	for j in knots.size():
		var k:Array=knots[j]
		for i in 37:
			var t:=i/36.
			var b:Vector2=k[0].bezier_interpolate(k[1],k[2],k[3],t)
			if i>0:_line(p,b,c,3.2+4.5*pow(sin(t*PI+.1),2.))
			p=b
	# A fibre torn out of the old bag, an inked outline on the envelope.
	var poly:=PackedVector2Array([Vector2(49,15),Vector2(32,22),Vector2(36,27),Vector2(26,35),Vector2(35,32),Vector2(39,44),Vector2(42,33),Vector2(55,30),Vector2(46,26),Vector2(49,15)])
	if not other:draw_colored_polygon(poly,Color("fff4ca"))
	draw_polyline(poly,c,1.57 if other else 1.,true)
func _sheet(center:Vector2,tilt:float,other:bool,angle:float)->void:
	draw_set_transform(center,tilt)
	var c:=Color("d2ab73") if not other else Color(.997,.918,.724,.975-.71*angle)
	_paper(232.,311.,c)
	var ink:=BROWN if not other else Color("9b382a")
	if other or angle<.1:_text("EAST    ·    413" if other else "EAST    ·    III",-86,-107,17,ink)
	_line(Vector2(-88,-100),Vector2(88,-100),ink)
	if family:_three(ink,other)
	else:
		_text("III",-61,41,112,ink)
		for i in 4:
			var p:=Vector2(40+i*7,52-i*5)
			draw_circle(p,3.1 if i!=2 else 1.7,ink)
			_line(p,p+Vector2(-5,-2),ink)
	for i in 8:_line(Vector2(-80+i*20,105),Vector2(-70+i*20,105),ink,1.3)
	if other or angle<.1:_text(("413    /   29 X" if other else ("T. R.      1884" if family else "E      /    28 X")),-82,132,16,ink)

func _trace()->void:
	draw_rect(Rect2(6,9,655,432),Color("536663"))
	for x in [15,230,445]:
		draw_rect(Rect2(x,18,206,411),Color("91ada7"))
		for j in 20:_line(Vector2(x,24+j*20),Vector2(x+203,24+j*20),Color(1.,.98,.87,.097))
	var k:=smoothstep(.0,1.,pen)
	_sheet(Vector2(182+115*k,224),-.069*(1.-k),false,k)
	_sheet(Vector2(485-188*k,227-3*k),.082*(1.-k),true,k)
	draw_set_transform(Vector2.ZERO)
	if k>.87:
		var point:=Vector2(337,252) if family else Vector2(347,271)
		draw_arc(point,33.,0.,TAU,54,RUST,2.,true)
		_line(point+Vector2(28,19),Vector2(470,325),RUST,1.7)
		draw_circle(Vector2(523,328),69.,Color("3b413a"))
		draw_circle(Vector2(523,328),64.,Color("efd9a3"))
		var offset:=Vector2(40,28) if family else Vector2(50,47)
		draw_set_transform(Vector2(523,328)-offset*2.68,0.,Vector2(2.68,2.68))
		if family:
			var mark:=PackedVector2Array([Vector2(49,15),Vector2(32,22),Vector2(36,27),Vector2(26,35),Vector2(35,32),Vector2(39,44),Vector2(42,33),Vector2(55,30),Vector2(46,26),Vector2(49,15)])
			draw_colored_polygon(mark,Color("fff7d4"))
			draw_polyline(mark,RUST,1.6,true)
		else:
			for i in 4:draw_circle(Vector2(40+i*7,52-i*5),2.4,RUST)
	else:
		_line(Vector2(321,225),Vector2(352,225),PALE,2.)
		_line(Vector2(321,225),Vector2(330,219),PALE,2.)
		_line(Vector2(321,225),Vector2(330,231),PALE,2.)

func _map()->void:
	draw_rect(Rect2(0,0,667,450),Color("163139"))
	for j in 19:_line(Vector2(j*38,0),Vector2(j*38,450),Color("658f8645"))
	for j in 13:_line(Vector2(0,j*38),Vector2(667,j*38),Color("658f8645"))
	for j in 5:
		var coast:=PackedVector2Array()
		for i in 50:
			coast.append(Vector2(0+i*14,47+8*j+13*sin(i*.35)+.045*i*i))
		draw_polyline(coast,Color("659995"),.93,true)
	for j in 7:
		var p:=Vector2(119+j*61,231)
		draw_rect(Rect2(p,Vector2(59,15)),Color("927861"))
		_line(p,p+Vector2(16,14),WARM)
	for p in [Vector2(165,326),Vector2(418,143)]:
		draw_circle(p,51,NIGHT)
		draw_arc(p,49,0,TAU,70,PALE,2.,true)
		draw_arc(p,40,0,TAU,70,PALE,1.,true)
		_text("VI",p.x-21,p.y+13,39,PALE)
		_text("C7" if p.x<180 else "1897",p.x+59,p.y+5,17,WARM)
	var pts:=PackedVector2Array([Vector2(221,323),Vector2(578,323),Vector2(578,144),Vector2(521,144)])
	draw_polyline(pts,TEAL,2.,true)
	for p in pts:draw_circle(p,4.,WARM)
	if chosen:
		var a:=Vector2(165,326) if chosen=="mine" else Vector2(418,143)
		draw_arc(a,58,0,TAU,76,WARM,3.,true)
	_text("N",61,44,16,PALE)
	_line(Vector2(68,88),Vector2(68,51),PALE,2.)
	_line(Vector2(68,51),Vector2(60,65),PALE,2.)
	_line(Vector2(68,51),Vector2(76,65),PALE,2.)
	_text("NORTH  BANK       /       No. 6",39,425,15,WARM)

func _wave()->void:
	var n:=preload("res://watch09/second_acoustics.gd").BINS
	var side:="north" if chosen.ends_with("north") else "south"
	_text("VI    /    "+("N" if side=="north" else "S"),40,51,21,WARM)
	if muted:
		_text("Before" if english else "遮住之前",355,51,17,Color("b6bdba"))
		_line(Vector2(325,45),Vector2(345,45),Color("757f7d"),4.)
		_text("Covered" if english else "遮住之后",505,51,17,TEAL)
		_line(Vector2(475,45),Vector2(495,45),TEAL,4.)
	if not wave_source or wave_source.prepared.is_empty():return
	var levels:PackedFloat32Array=wave_source.prepared[chosen+"_peaks"]
	var prior:PackedFloat32Array=wave_source.prepared[side+"_peaks"]
	for k in 2:
		var axis:=163.+k*132.
		_line(Vector2(43,axis),Vector2(627,axis),Color("668079"))
		_text("L" if k==0 else "R",40,axis-55,15,TEAL)
		for j in n:
			var t:=float(j)/(n-1)
			var y:=.65+115.*levels[j+k*n]
			var x:=46.+t*575.
			if muted:
				var d:=.65+115.*prior[j+k*n]
				_line(Vector2(x,axis-d),Vector2(x,axis+d),Color("697577"),1.72)
			_line(Vector2(x,axis-y),Vector2(x,axis+y),WARM if t*2.5<=playing else TEAL,1.7)
	if live:
		var x:=46.+minf(1.,playing/2.5)*575.
		_line(Vector2(x,89),Vector2(x,363),PALE,1.)
# A closed wage envelope and the foundry case keep the hearing book out of
# earlier scenes. After the inspection only two material details are recalled.
func _cover()->void:
	draw_set_transform(Vector2(331,224),-.09)
	_paper(501,288,Color("d2ad78"))
	for s in [-1.,1.]:
		_line(Vector2(s*238,130),Vector2(0,-22),Color("98663b"),1.3)
		_line(Vector2(s*238,-129),Vector2(0,30),Color("70492d"),1.6)
	draw_colored_polygon(PackedVector2Array([Vector2(-239,-129),Vector2(240,-129),Vector2(2,31)]),Color("eed3a1"))
	for i in 4:
		draw_circle(Vector2(2,28),[32.,28.,23.,20.][i],Color(["743328","a95036","762d22","974238"][i]))
	_text("G", -8,37,27,Color("df9d64"))
	for j in 2:
		_line(Vector2(-208,76+j*6),Vector2(-42,76+j*6),BROWN,1.)
	_text("413",147,96,38,BROWN)

func _fibre()->void:
	for i in 2:
		draw_set_transform(Vector2(181+305*i,225),-.06+.12*i)
		draw_circle(Vector2(4,7),132.,Color("0c191b"))
		draw_circle(Vector2.ZERO,130.,Color("96754c"))
		draw_circle(Vector2.ZERO,125.,Color("e3c182"))
		draw_circle(Vector2.ZERO,121.,Color("432e29"))
		draw_circle(Vector2.ZERO,116.,Color("efd5a9"))
		for j in 190:
			var a:=Vector2.from_angle(rng.randf()*TAU)*rng.randf_range(5.,103.)
			_line(a,a+Vector2(8,rng.randf_range(-4.,3.)),Color("ac7b4859"))
		var hole:=PackedVector2Array([Vector2(24,-65),Vector2(-39,-37),Vector2(-29,-12),Vector2(-72,18),Vector2(-38,12),Vector2(-15,65),Vector2(-3,18),Vector2(62,12),Vector2(17,-11),Vector2(24,-65)])
		draw_colored_polygon(hole,Color("fffdeb") if i==0 else Color("7f492f"))
		if i==0:
			draw_polyline(hole,Color("fff8cf"),4.,true)
			for j in 9:
				var edge:=hole[j]
				_line(edge,edge+Vector2(-7.,9.),Color("ffffffbf"),1.7)
		else:
			for j in 16:
				var pt:=Vector2(-10.,-21.)+Vector2.from_angle(rng.randf()*TAU)*rng.randf_range(4.,27.)
				draw_circle(pt,rng.randf_range(.6,1.7),Color("5c382c"))
		draw_arc(Vector2.ZERO,106.,3.87,5.24,40,Color("ffffff74"),4.,true)
		_line(Vector2(80,103),Vector2(138,177),BROWN,18.)
		_text("I" if not i else "II",-4.,-155.,20,WARM)

func _case()->void:
	draw_set_transform(Vector2(302,203),-.036)
	_paper(467,305,Color("ebd6a3"))
	_text("G. P. O.     /     413",-198,-90,23,BROWN)
	for j in 5:
		var y:float=-63.+j*32.
		_line(Vector2(-202,y),Vector2(190,y),Color("b4865e"))
		if j<4:
			_text("%02d    /    X"%(26+j),-191,y+24,16,BROWN)
			for k in 2:
				var strokes:=PackedVector2Array()
				for h in 25:
					strokes.append(Vector2(-91+k*127+h*3,y+17+rng.randf_range(-7.,6.)))
				draw_polyline(strokes,BROWN,1.2,true)
	draw_set_transform(Vector2(343,317),.097)
	for i in 3:
		draw_rect(Rect2(-205+5*i,-59+5*i,410-10*i,127-10*i),Color(["543f31","815536","332923"][i]))
	for i in 8:
		draw_rect(Rect2(-189+i*48,-46,43,97),Color("6b6453"))
		draw_rect(Rect2(-187+i*48,-45,38,90),Color("b1a488"))
	for i in 8:
		draw_set_transform(Vector2(343,317)+Vector2(179-i*48,0).rotated(.097),.097,Vector2(-1,1))
		_text(["E","A","S","T","·","I","I","I"][i],0,14,36,BROWN)
		draw_set_transform(Vector2(343,317),.097)

func _ledger()->void:
	draw_set_transform(Vector2(330.,229.),-.044)
	_paper(557,380,Color("e2cb9e"))
	_text("31    /     OCT.    1897",-210,-125,20,BROWN)
	_line(Vector2(-228,-107),Vector2(235,-107),RUST,1.9)
	_line(Vector2(-147,-104),Vector2(-147,157),RUST)
	for i in 4:
		var y:float=-58.+58*i
		_text("%02d"%(i+10),-202,y,19,BROWN)
		_line(Vector2(-231.,y+15),Vector2(236,y+15),BROWN)
		if i<3:
			for j in 2:
				var marks:=PackedVector2Array()
				for k in 36:
					marks.append(Vector2(-104+j*95+k*2.2,y-6.+(rng.randf()-.68)*17.*sin(k*1.4)))
				draw_polyline(marks,BROWN,1.6,true)
		else:
			draw_circle(Vector2(-190,y-5),20.,Color("88312624"))
			draw_arc(Vector2(-190,y-5),23.,0.,TAU,36,RUST,1.8,true)
			_line(Vector2(-34,y-18),Vector2(128,y-18),Color("92554465"),1.)
	var end:=Vector2(74,72)
	_line(Vector2(294,-132),end+Vector2(12,-12),NIGHT,17.)
	draw_colored_polygon(PackedVector2Array([end,end+Vector2(6,-25),end+Vector2(22,-23),end+Vector2(26,-9)]),Color("8b5527"))
	_line(end+Vector2(1,0),end+Vector2(14,-12),PALE,2.)
	draw_circle(end+Vector2(15,-13),3.,BROWN)

func _draw()->void:
	rng.seed=1103897
	draw_rect(Rect2(Vector2.ZERO,size),NIGHT)
	match mode:
		"trace":_trace()
		"wave":_wave()
		"roll":_ledger()
		"cover":_cover()
		"case":_case()
		"fibre":_fibre()
		_:_map()
	draw_set_transform(Vector2.ZERO)
	_box(Rect2(1,1,665,448),Color("a0885f"),1.5)
	for p in [Vector2(10,10),Vector2(657,10),Vector2(657,440),Vector2(10,440)]:
		draw_circle(p,3.,WARM)
