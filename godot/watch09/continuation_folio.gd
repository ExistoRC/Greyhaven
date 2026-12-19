extends Control

# The same binding stays in place when a note or the register replaces
# the right-hand page. No textures or additional font files to export.
const RULE=Color("8a8056")
const THREAD=Color("ab9766")
const SEA=Color("426664")
var day:=0

func _init(n:int)->void:
	day=n
	size=Vector2(1440,900)
	mouse_filter=MOUSE_FILTER_IGNORE

func _draw()->void:
	draw_rect(Rect2(0,0,1440,900),Color("081517"))
	draw_rect(Rect2(48,36,1344,834),Color("040d10"))
	draw_rect(Rect2(44,30,1352,834),Color("233b39"))
	draw_rect(Rect2(51,37,1338,820),Color("837554"),false)
	for i in 3:
		draw_rect(Rect2(60+i*3,47+i*2,1320-i*6,801-i*4),Color("716346").darkened(i*.17))
	draw_rect(Rect2(68,52,680,789),Color("14282a"))
	draw_rect(Rect2(748,52,624,789),Color("102124"))
	for i in 24:
		draw_rect(Rect2(747-i,52,2+i*2,789),Color("0410110d"))
	for x in [86,720,776,1354]:
		draw_line(Vector2(x,66),Vector2(x,827),Color("536355"),1.)
	for y in [66,763,827]:
		draw_line(Vector2(86,y),Vector2(720,y),Color("536355"))
		draw_line(Vector2(776,y),Vector2(1354,y),Color("536355"))
	for i in 8:
		var y:=113.+95*i
		draw_circle(Vector2(748,y),4.,Color("050f10"))
		draw_circle(Vector2(748,y+11),4.,Color("050f10"))
		draw_line(Vector2(748,y),Vector2(748,y+11),THREAD,2.,true)
	if day<=0:return
	# A cloth bookmark and a thirty-day printer's rule.
	draw_colored_polygon(PackedVector2Array([Vector2(112,29),Vector2(184,29),Vector2(184,153),Vector2(148,137),Vector2(112,153)]),Color("763d32"))
	for x in [118,178]:
		draw_line(Vector2(x,31),Vector2(x,141),RULE)
	for i in 30:
		var x:=112.+19.7*i
		var y:=746.-(10. if (i+1)%5==0 else 5.)
		draw_line(Vector2(x,y),Vector2(x,746),THREAD if i<day else SEA,1.5)
		if i+1==day:draw_circle(Vector2(x,730),3.5,Color("edc889"))
	draw_line(Vector2(111,164),Vector2(694,164),SEA)
	draw_line(Vector2(801,143),Vector2(1329,143),SEA)

# An engraved harbour at the foot of short entries. Long passages have
# priority, so it occupies only the space still available after typesetting.
static func harbour(mark:Control)->void:
	if mark.size.y<120:return
	mark.draw_set_transform(Vector2(0,mark.size.y-126))
	var ink:=Color("52736c")
	var wash:=Color("355451")
	var lamp:=Color("c1a36f")
	var base:=Vector2(0,79)
	mark.draw_line(base+Vector2(22,0),base+Vector2(548,0),wash)
	for i in 64:
		var x:=54.+fmod(i*71.8,453.)
		var y:=83.+fmod(i*17.,31.)
		mark.draw_line(Vector2(x,y),Vector2(x+6.+fmod(i*13.,32.),y),wash)
	# A single mast and two furled sails beyond the breakwater.
	mark.draw_polyline(PackedVector2Array([Vector2(155,77),Vector2(166,86),Vector2(226,86),Vector2(236,77),Vector2(155,77)]),ink,1.,true)
	mark.draw_line(Vector2(197,77),Vector2(197,25),ink)
	mark.draw_line(Vector2(197,29),Vector2(157,77),ink,1.,true)
	mark.draw_line(Vector2(197,31),Vector2(232,77),ink,1.,true)
	mark.draw_line(Vector2(197,45),Vector2(216,71),ink,1.,true)
	mark.draw_line(Vector2(197,71),Vector2(216,71),ink)
	# Watch light and its reflection.
	mark.draw_polyline(PackedVector2Array([Vector2(335,79),Vector2(352,72),Vector2(376,72),Vector2(391,68),Vector2(436,68),Vector2(474,79)]),ink,1.,true)
	for side in [-1.,1.]:
		mark.draw_line(Vector2(410+11*side,68),Vector2(410+7*side,29),ink,1.,true)
		mark.draw_line(Vector2(410+10*side,17),Vector2(410,9),ink,1.,true)
		mark.draw_line(Vector2(410+12*side,23),Vector2(410+97*side,42),RULE,1.,true)
	mark.draw_rect(Rect2(403,17,14,12),ink,false)
	mark.draw_line(Vector2(397,29),Vector2(423,29),ink)
	mark.draw_circle(Vector2(410,23),3.,lamp)
	for i in 4:
		mark.draw_line(Vector2(398.+i*2,84.+7*i),Vector2(422.-i*2,84.+7*i),RULE)
