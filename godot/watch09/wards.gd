extends RefCounted
const Map=preload("res://watch09/ward_chart.gd")
const Plan=preload("res://town09/plan.gd")
const PAGES=["streets","threshold","neighbour","waterbook"]
const KEYS=["east","market","north"]
const LOOK={
	"front":-1.57,"back":1.57,"pump":-2.16,"hearth":-.31,"seam":-.24,"wright":-1.53,"tailor":.454,
	"watch":.35,"guest":1.85,"stairs":-2.86,"print":-.42,"bake":-.21,"salt":.28,
	"slip":-2.99,"soup":.153,"net":.12,"row":.018,"loft":-.16,"boat":.244
}
var words:Dictionary
var points:Dictionary={}
var area:=0
var selected:="front"
var pin:=""
var reply:Dictionary={}
var who:=""
var back_page:=""
var ready:=false
var announced:=false
var response_to:=""
var last_spot:=""
var backup:=""
var confirm_short:=false

func _init():
	words=JSON.parse_string(FileAccess.get_file_as_string("res://../world/wards/text.json"))
	var raw:Dictionary=JSON.parse_string(FileAccess.get_file_as_string("res://../world/wards/points.json"))
	for id in raw:points[id]=Vector2(raw[id][0],raw[id][1])

func text(g,id:String)->String:
	return str(words.get(id,["",""])[1 if g.language.english else 0])

func reset():
	area=0
	selected="front"
	pin=""
	reply={}
	who=""
	last_spot=""
	back_page=""
	response_to=""
	ready=false
	announced=false

func enabled(g)->bool:
	return g.data.get("ward") is Dictionary and not g.lodgings.inside(g)

func choose(g,id:String)->void:
	if not id or not enabled(g):return
	for n in 3:
		if id in g.data.ward.lists[n]:
			area=n
			selected=id
			return

func directory(g,id:="")->void:
	if not enabled(g):return
	if not g.page in PAGES:
		back_page=g.page if g.page in ["map","notes"] else ""
	if id:choose(g,id)
	elif pin:choose(g,pin)
	elif g.data.ward.asked and not g.data.ward.checked and g.data.ward.target:
		choose(g,g.data.ward.target)
	elif g.field.feet.y< -62. and g.field.feet.x< -6.:choose(g,"slip")
	prepare(g,"streets")

func prepare(g,which:String)->void:
	confirm_short=false
	if g.yard.inside(g) or not enabled(g):return
	var d:Dictionary=g.data
	ready=g.field.feet.distance_to(Vector2(d.body.x,d.body.z))<=.08 and absf(g.visual_ms-d.nowMs)<400.
	g.open(which)
	if not ready:g.send({"type":"ward","op":"sync"})

func at(g,id:String)->bool:
	if not points.has(id) or not g.field.built:return false
	var place:Vector2=points[id]
	if place.distance_to(g.field.feet)>2.45:return false
	if id=="guest" and (not Plan.on_stair(g.field.feet) or g.field.town.floor_at(g.field.feet)<3.96):return false
	if id=="stairs" and Plan.on_stair(g.field.feet):return false
	return not g.field.town.occludes(g.field.feet,place)

func here(g)->String:
	if not enabled(g):return ""
	if pin and at(g,pin):return pin
	for key in LOOK:
		if at(g,key):return key
	return ""

func observe(g)->bool:
	var id:=here(g)
	if not id:return false
	choose(g,id)
	back_page=""
	prepare(g,"threshold")
	return true

func approach(g,id:String)->bool:
	if not enabled(g) or not g.field.walkers.legs.has(id):return false
	if g.field.people[id].get("story",false):return false
	who=g.field.people[id].name
	response_to=id
	g.send({"type":"ward","op":"passer","id":id})
	return true

func reset_others(g)->void:
	g.cape.pinned=false
	g.yard.pinned=false
	g.works.pinned=false
	g.tide.pinned=false

func mark(g)->void:
	pin="" if pin==selected else selected
	reset_others(g)
	g.open("")
	if pin:g.ui.notice(text(g,"common.selected"))

func goal(g)->Vector2:
	if not pin or not enabled(g):return Vector2.INF
	if pin=="guest" and not Plan.on_stair(g.field.feet):
		var v:Vector2=Plan.stair_local(g.field.feet)
		if absf(v.x-5.1)>.68 or v.y< -8.12 or v.y> -4.9:return points.stairs
	return points[pin]

func aim(g)->bool:
	if not pin or not enabled(g):return false
	if at(g,pin):
		g.field.cam.rotation=Vector3(-.085,LOOK[pin],0)
		return true
	if pin=="guest" and goal(g)==points.guest:
		var p:Vector2=points.guest-g.field.feet
		g.field.cam.rotation=Vector3(.24,atan2(-p.x,-p.y),0)
		return true
	return false

func neighbourhood(g)->String:
	if not enabled(g):return g.cape.district(g)
	var p:Vector2=g.field.feet
	if p.x>39. and p.x<94. and p.y> -31. and p.y<24.:return text(g,"area.east")
	if p.y< -61. and p.x< -8. and p.x> -56.:return text(g,"area.north")
	if p.x>= -28. and p.x<=33. and p.y>= -33. and p.y< -2.:return text(g,"area.market")
	return g.cape.district(g)

func display(g,ui)->void:
	if not enabled(g):return
	var id:=here(g)
	if pin:
		ui.goal.text=text(g,pin)
		if at(g,pin):ui.route.text=text(g,"common.atDoor")
	if id:
		ui.prompt.text="F   "+text(g,id)
	elif not announced and g.data.turn==2 and not g.has_appointment() and not g.data.ward.asked and not g.data.lamp.filed:
		announced=true
		ui.notice(text(g,"common.starter"),6.)

func clock(ms:int)->String:
	return "%02d:%02d"%[int(ms/3600000)%24,int(ms/60000)%60]

func price(g,id:String,short:=false)->String:
	var quote:Dictionary=g.data.ward.doors[id]
	if quote.minutes<0:return "—"
	if quote.minutes==0:return text(g,"common.home")
	var t:="%d %s"%[int(quote.minutes),text(g,"common.minutes")]
	if short:return t+"   ·   "+clock(int(quote.finish))
	var dist:="%d m"%int(quote.meters)
	return dist+"    /    "+t+"    /    "+text(g,"common.arrive")+" "+clock(int(quote.finish))

func change_area(g,n:int)->void:
	var page:Array=g.data.ward.lists[n]
	var target:String=g.data.ward.target
	select(g,target if target in page else page[0])

func select(g,id:String)->void:
	choose(g,id)
	g.ui.show_page("streets")

func follow(g)->void:
	var target:String=g.data.ward.target
	if not target:target=selected
	directory(g,target)

func journey(g)->void:
	var q:Dictionary=g.data.ward.doors[selected]
	if q.near and at(g,selected):
		g.open("threshold")
		return
	if not q.allowed:return
	g.send({"type":"ward","op":"travel","id":selected,"minutes":int(q.minutes)})

func do_action(g,id:String)->void:
	if id=="proxy" and not confirm_short:
		confirm_short=true
		g.ui.show_page("threshold")
		return
	confirm_short=false
	if id=="guest":
		pin=""
		g.lodgings.go(g,"enter",{"room":"guest"})
	elif id=="up":
		choose(g,"guest")
		pin=""
		mark(g)
		g.ui.notice("WASD    ·    "+text(g,"act.up"))
	elif id=="street":
		pin=""
		g.send({"type":"search"})
	else:g.send({"type":"ward","op":"door","id":selected,"choice":id})

func received(g,cmd:Dictionary)->void:
	ready=true
	if cmd.op=="sync":
		if g.page in PAGES or g.page in ["lodgings","travel","hours","clock"]:g.ui.show_page(g.page)
		return
	if cmd.op=="travel":
		reset_others(g)
		g.field.stand(Vector2(g.data.body.x,g.data.body.z))
		g.old_feet=g.field.feet
		g.field.cam.rotation=Vector3(.14 if selected=="stairs" else (-.155 if selected in ["pump","soup","slip"] else -.08),LOOK[selected],0)
		pin=selected
		g.open("")
		g.ui.notice(text(g,"common.arrival"),3.2)
		return
	reply=g.data.ward.get("reply",{})
	if not reply:
		g.open("")
		return
	if cmd.op=="door":
		last_spot=selected
		if pin==selected:pin=""
		g.cue("stamp" if cmd.choice in ["file","proxy"] else "tap")
	else:
		last_spot=""
		g.cue("answer")
	g.open("neighbour")

func back(g)->bool:
	if not g.page in PAGES:return false
	if g.busy and g.sent.get("type","")=="ward":return true
	if g.page=="waterbook":
		g.open(backup if backup in ["streets","notes"] else "")
	elif g.page=="streets":
		g.open(back_page if back_page in ["map","notes"] else "")
	else:g.open("")
	return true

func book(g)->void:
	backup=g.page
	g.open("waterbook")

func page(g,ui)->void:
	match g.page:
		"streets":_directory(g,ui)
		"threshold":_door(g,ui)
		"neighbour":_answer(g,ui)
		"waterbook":_log(g,ui)

func _directory(g,ui)->void:
	var d:Dictionary=g.data.ward
	ui.panel(text(g,"common.street"),"I    /    GREYHAVEN     ·     1897     /     "+clock(g.visual_ms),78,1284)
	for n in 3:
		ui.btn(text(g,"area."+KEYS[n]),121+n*401,253,394,change_area.bind(g,n),n==area,45,20)
	var rows:Array=d.lists[area]
	for i in rows.size():
		var id:String=rows[i]
		var title:="%02d    "%(i+1)+text(g,id)
		if (id==d.target and d.asked and not d.checked) or (id=="net" and d.note=="sent"):title+="  ◆"
		ui.btn(title,121,317+i*52,325,select.bind(g,id),id==selected,45,18)
	var chart:=Map.new()
	var holder:=Control.new()
	holder.clip_contents=true
	holder.position=Vector2(461,317)
	holder.size=Vector2(422,357)
	ui.body.add_child(holder)
	chart.size=holder.size
	chart.ward=area
	chart.ids=rows
	chart.type=ui.font
	chart.selected=selected
	chart.doors=points
	chart.feet=g.field.feet
	chart.picked.connect(func(id:String):select(g,id))
	holder.add_child(chart)
	var v:Dictionary=d.areas[area]
	ui.label("%d %s    ·    %d %s"%[v.homes,text(g,"common.people"),v.residents,text(g,"common.ward")],907,309,408,33,16,ui.SEA)
	ui.label(text(g,selected),907,345,410,43,24,ui.GOLD)
	ui.label(text(g,"intro."+selected),907,394,412,116,19,ui.PAPER)
	var q:Dictionary=d.doors[selected]
	var near:bool=q.near and at(g,selected)
	ui.label((price(g,selected) if q.allowed or near else text(g,"common.declare")) if ready else "…",907,512,413,52,17,ui.SEA)
	var label:=text(g,"common.stood" if near else "act.fast")
	ui.btn(label,907,570,409,journey.bind(g),true,47,19).disabled=not ready or not (q.allowed or near)
	ui.btn(text(g,"act.clear" if pin==selected else "act.foot"),907,627,409,mark.bind(g),false,47,18)
	ui.rect(121,691,1193,1,Color("345154"))
	if d.asked or d.hint:
		ui.label(text(g,d.hint),122,704,853,70,18,ui.SEA)
		ui.btn(text(g,"common.journal" if d.asked else "common.pump"),988,711,328,book.bind(g),d.asked,54,18)
	else:
		ui.label(text(g,"areaNote."+KEYS[area]),122,702,884,78,18,ui.GREY)
		ui.label(text(g,"common.shift")+"  %d     /    "%v.onShift+text(g,"common.food")+"  %d"%v.eating,1037,707,278,58,17,ui.SEA,true)

func _door(g,ui)->void:
	var d:Dictionary=g.data.ward
	var q:Dictionary=d.doors[selected]
	ui.panel(text(g,selected),text(g,"area."+KEYS[area])+"    /    "+clock(g.visual_ms),194,1052)
	ui.label(text(g,"intro."+selected),237,254,961,105,23,ui.PAPER)
	var opts:Array=q.options
	var note:=text(g,"common.minute")
	if selected in ["loft","net"] and d.note=="sent":note=text(g,"case.noteReturn")
	elif "proxy" in opts:note=text(g,"case.warn")
	elif "soup" in opts:note=text(g,"case.ration")
	elif selected=="guest" or selected=="stairs":note=text(g,"common.plain")
	elif not q.near and ready:note=text(g,"common.foot")
	ui.label(note,238,358,959,78,18,ui.SEA)
	ui.rect(238,444,960,1,Color("365458"))
	if ready:
		for i in opts.size():
			var key:String=opts[i]
			var caption:="confirmProxy" if key=="proxy" and confirm_short else ("takeNote" if key=="take" and selected=="pump" else key)
			var k:Button=ui.btn(text(g,"act."+caption),238,461+i*55,962,do_action.bind(g,key),i==0 and key!="proxy",47,20)
			k.disabled=not q.near or not at(g,selected)
	else:ui.label("…",238,474,937,70,26,ui.GOLD)
	if not g.data.inspected.has(g.field.zone()) and g.field.zone() in ["alley","east","market"]:
		ui.btn("勘查"+g.NAMES[g.field.zone()],238,702,300,do_action.bind(g,"street"),false,52,17)
	ui.btn(text(g,"act.back"),559,702,316,directory.bind(g,selected),false,52,17)
	ui.btn(text(g,"act.done"),891,702,309,g.open.bind(""),false,52,17)

func _answer(g,ui)->void:
	var title:=text(g,last_spot) if last_spot else who
	var note:bool=last_spot=="pump" and reply.get("key","")=="case.listen"
	ui.panel(title,text(g,"common.note") if note else text(g,"common.turn")+"     /     "+clock(g.visual_ms),194,1052)
	ui.rect(243,272,3,165,ui.GOLD)
	var line:=text(g,reply.get("key",""))
	if reply.get("more",""):line+="\n\n"+text(g,reply.more)
	ui.label(line,272,259,897,216,23,ui.PAPER)
	var d:Dictionary=g.data.ward
	var note_route:bool=last_spot in ["loft","net"] and d.note=="sent"
	var water:bool=last_spot in ["pump","hearth","seam","watch","slip","wright"]
	if note_route:
		ui.label(text(g,"case.noteReturn"),272,509,886,90,20,ui.SEA)
	elif d.asked and water:
		ui.label(text(g,"common.check"),272,495,890,34,17,ui.GOLD)
		ui.label(text(g,d.hint),272,538,886,90,20,ui.SEA)
	if note_route:
		ui.btn(text(g,"case.noteTarget"),242,674,575,directory.bind(g,"net"),true,60,18)
	elif d.target and d.asked and not d.checked and water:
		ui.btn(text(g,"common.track")+"    /    "+text(g,d.target),242,674,575,follow.bind(g),true,60,19)
	elif last_spot:ui.btn(text(g,"act.back"),242,674,575,directory.bind(g,last_spot),false,60,19)
	ui.btn(text(g,"act.done"),835,674,359,g.open.bind(""),false,60,19)

func _log(g,ui)->void:
	var d:Dictionary=g.data.ward
	ui.panel(text(g,"common.pump"),text(g,"common.opt")+"    /    "+clock(g.visual_ms),151,1138)
	ui.label(text(g,d.hint),194,248,1049,76,23,ui.SEA)
	var lines:Array=d.log.filter(func(item):return not item.id in ["case.now","case.keep","case.outgoing","case.tomorrow","case.collected"])
	if lines.is_empty():
		ui.label(text(g,"case.peek"),195,340,1038,214,21,ui.PAPER)
	for i in mini(5,lines.size()):
		var line:Dictionary=lines[i]
		ui.label("%02d   %s"%[29+int(line.ms/86400000),clock(int(line.ms))],196,330+i*65,139,57,17,ui.GOLD)
		ui.label(text(g,line.id),326,326+i*65,905,63,17,ui.PAPER)
	ui.btn(text(g,"common.track") if d.target else text(g,"act.back"),195,697,690,follow.bind(g),true,59,20)
	ui.btn(text(g,"act.done"),901,697,340,g.open.bind(""),false,59,19)
