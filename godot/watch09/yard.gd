extends RefCounted

# Input and wayfinding for the sorting yard. Knowledge, time costs, sight
# and possession are resolved by world/yard.mjs on the normal world clock.
const RackScene=preload("res://field09/returns.gd")
const COUNTER=Vector2(30.,31.35)
const RACK=Vector2(33.88,17.3)
const CENTRE=Vector2(36.,22.)
const SENSE={"seen":"他看见你了","heard":"脚步惊动了他","cover":"视线受阻","dark":"暗处","lit":"亮处","permit":"已登记"}
var scene
var pinned:=false
var hint:Label
var street_buttons:Array[Button]=[]
var in_lane:=false
var bounds:=Rect2(33.,15.5,4.45,13.)
var threshold:Button
var registration:Button
var warning:Label
var armed_until:=0
var restricted:=false
var may_risk:=false

func distance_to_line(p:Vector2)->float:
	return p.distance_to(p.clamp(bounds.position,bounds.end))

func armed()->bool:
	return Time.get_ticks_msec()<armed_until

func can_step(old:Vector2,p:Vector2)->bool:
	if not restricted or not lane(p) or lane(old):return true
	if may_risk and armed():
		armed_until=0
		return true
	return false

func crosses(a:Vector2,b:Vector2)->bool:
	# A direct sightline can still be an illegal shortcut. The player must
	# never need a trespass confirmation just to follow a street waypoint.
	var prism:=AABB(Vector3(bounds.position.x,-1.,bounds.position.y),Vector3(bounds.size.x,2.,bounds.size.y))
	return prism.intersects_segment(Vector3(a.x,0.,a.y),Vector3(b.x,0.,b.y))!=null

func sign_up(g)->void:
	if g.page or not g.focused or not restricted or not is_instance_valid(registration) or not registration.visible:return
	armed_until=0
	g.ui.choose("counter")

func accept_risk(g)->void:
	if g.page or not g.focused or not may_risk or inside(g) or distance_to_line(g.field.feet)>2.2:return
	if not is_instance_valid(threshold) or not threshold.visible:return
	armed_until=0 if armed() else Time.get_ticks_msec()+5000
	if armed():
		g.pace=1
		g.field.set_crouched(true)
		g.cue("tap")
		if not g.looking:g.capture_mouse()

func warn(g,ui,y:Dictionary)->void:
	if not is_instance_valid(warning):return
	var near:=distance_to_line(g.field.feet)
	var show:bool=y.active and not inside(g) and near<4.75 and g.field.feet.x>=bounds.position.x-.20
	warning.visible=show
	registration.visible=show and not y.permit and near<=2.2
	threshold.visible=registration.visible and not y.blocked
	if not show:return
	var colour:Color=ui.SEA if y.permit else Color("ffcb87")
	warning.add_theme_color_override("font_color",colour)
	if y.permit:
		warning.text="✓    分拣侧院  ·  已登记借阅，可通行"
	elif y.blocked:
		warning.text="×    禁止再入  ·  须在分拣窗具名借阅"
	elif armed():
		warning.text="已确认潜入  ·  %d 秒内越线有效，离开后需重新确认"%ceili((armed_until-Time.get_ticks_msec())/1000.)
	else:
		warning.text="!    分拣侧院  ·  未经许可禁止入内，越线可能惊动看守"
	if registration.visible:
		registration.text="Y    去分拣窗登记" if y.desk else "Y    找到分拣窗  ·  已打烊"
		registration.position.x=417 if threshold.visible else 558
	if threshold.visible:
		threshold.text="X    取消越线" if armed() else "X    确认潜入"

func build(g)->void:
	if not g.data.has("yard"):return
	armed_until=0
	if g.data.yard.has("boundary"):
		var b:Array=g.data.yard.boundary
		bounds=Rect2(b[0],b[1],b[2]-b[0],b[3]-b[1])
	g.field.entry_gate=can_step
	if not scene:
		scene=RackScene.new()
		g.field.add_child(scene)
		scene.build(g.field.town)
		scene.mark_bounds(bounds,g.ui.font)
	pinned=g.data.yard.inside or (g.data.yard.active and g.data.yard.item!="")
	g.field.set_crouched(false)
	tick(g)

func nearby(g)->bool:
	return scene!=null and g.active and g.data.get("yard",{}).get("active",false) and (g.data.yard.inside or g.field.feet.distance_to(CENTRE)<13.)

func lane(p:Vector2)->bool:
	return p.x>bounds.position.x and p.x<bounds.end.x and p.y>bounds.position.y and p.y<bounds.end.y

func inside(g)->bool:
	return nearby(g) and (g.data.yard.inside or lane(g.field.feet))

func tick(g)->void:
	if not scene or not g.data.has("yard"):return
	var y:Dictionary=g.data.yard
	restricted=y.active and not y.permit
	may_risk=restricted and not y.blocked
	if g.page or not may_risk or distance_to_line(g.field.feet)>2.2:armed_until=0
	if restricted and distance_to_line(g.field.feet)<4.75:g.pace=1
	scene.boundary_art.visible=y.active
	if not y.active:pinned=false
	scene.visible=g.field.feet.distance_to(CENTRE)<42. or g.field.distant_view
	scene.watch.visible=y.active
	scene.set_open(y.active)
	if not y.active or not scene.visible:
		g.field.guard_feet=Vector2.INF
		return
	if inside(g):g.pace=1
	# The patrol turns every ten seconds, including the dwell at each end.
	var t:=fposmod(float(g.visual_ms),20000.)/1000.
	var z:=26.-8.5*minf((t if t<10. else 20.-t)/8.,1.)
	g.field.guard_feet=Vector2(37.6,z)
	scene.update_watch(g.field.guard_feet,Vector2.UP if t<10. else Vector2.DOWN,y.night)

func motion(g)->Dictionary:
	var dir:Vector3=-g.field.cam.basis.z

	return {"x":g.field.feet.x,"z":g.field.feet.y,"fx":dir.x,"fy":dir.y,"fz":dir.z,
		"hold":g.page=="" and g.looking and Input.is_key_pressed(KEY_F),"low":g.field.crouched}

func toggle(g)->void:
	pinned=not pinned
	if pinned:g.cape.pinned=false
	if pinned:
		g.works.pinned=false
		g.tide.pinned=false
	if g.page in ["margin","offers"]:g.open("")
	if pinned:
		g.ui.notice("退件 413。去分拣窗具名借阅，或绕过邮局东墙，查看字盘背面。" if not g.data.yard.item else "把纸交给梨市的诺拉。",6.)
	else:g.ui.notice("已转回原先的调查。")

func at_counter(g)->bool:
	return g.field.zone()=="counter" and g.field.feet.distance_to(COUNTER)<=2.65

func at_rack(g)->bool:
	return g.field.feet.x>=34.4 and g.field.feet.distance_to(RACK)<2.05

func at_nora(g)->bool:
	return g.field.zone()=="market" and g.field.target_id()=="nora" and g.field.feet.distance_to(g.field.positions.nora)<=3.25

func goal(g)->Vector2:
	var y:Dictionary=g.data.yard
	var p:Vector2=g.field.feet
	if y.item:
		if inside(g):
			if not y.permit and p.x<=35.85:
				if p.y<18.74:return Vector2(34.95,18.9)
				if p.x>33.68:return Vector2(33.52,18.9)
				return Vector2(33.52,29.55)
			return Vector2(38.8,17.35)
		return g.field.positions.get("nora",Vector2(19,-17))
	if not y.permit and (y.blocked or (not inside(g) and not armed())):return COUNTER
	if p.y>28.5 and p.x<33.:return Vector2(33.52,30.)
	# A person can just squeeze through between the high crate and the wall.
	if p.y>19.1 and p.x<34. and p.x>=33.:return Vector2(33.52,18.9)
	if p.y>19.1 and p.x>=34.:return Vector2(36.9,18.9)
	if p.x<34.45 and p.y>18.2:return Vector2(34.96,18.9)
	if p.x>35.7:return Vector2(35.1,17.3)
	return RACK

func observe(g)->bool:
	if not g.data.get("yard",{}).get("active",false):return false
	var y:Dictionary=g.data.yard
	if y.item and at_nora(g):
		g.send({"type":"yard","op":"show"})
	elif inside(g):
		if not y.item and at_rack(g):
			if not g.looking:g.ui.notice("按 Tab 恢复转向，看向红绳字盘，按住 F 一秒半。",2.)
		else:g.ui.notice("先离开侧院。" if y.item else "红绳在北头。按 Ctrl 蹲行，别让他听见。")
	elif not y.permit and not y.item and at_counter(g):
		if y.desk:g.send({"type":"yard","op":"permit"})
		else:g.ui.notice("分拣窗已经落锁，明早八点十分再来。")
	else:return false
	return true

func response(g,old:Dictionary)->bool:
	if not g.data.has("yard"):return false
	var y:Dictionary=g.data.yard
	if g.data.get("ejected"):
		g.field.warp("counter")
		g.field.set_crouched(false)
		g.pace=1
		g.cape.pinned=false
		pinned=true
		if g.page!="pause":g.open("")
		g.ui.notice(y.route,7.)
		g.cue("stamp")
		return true
	if y.route and y.route!=old.get("yard",{}).get("route",""):
		g.cape.pinned=false
		pinned=y.active
		g.ui.notice(y.route,8.)
		g.cue("paper")
	return false

func hud(g,ui)->void:
	if not g.data.has("yard"):return
	in_lane=false
	street_buttons.clear()
	for node in ui.body.get_children():
		if node is Button and node!=ui.prompt and node.text!="Ⅱ":street_buttons.append(node)
	hint=ui.label("",44,191,530,44,18,ui.PAPER,true)
	hint.add_theme_stylebox_override("normal",ui.box(Color("0c1c20df")))
	warning=ui.label("",391,555,658,54,21,ui.GOLD,true)
	warning.add_theme_stylebox_override("normal",ui.box(Color("201619f2"),Color("ee924e")))
	registration=ui.btn("",417,615,324,sign_up.bind(g),false,46,18)
	threshold=ui.btn("",751,615,272,accept_risk.bind(g),false,46,18)
	threshold.add_theme_stylebox_override("normal",ui.box(Color("391d1df2"),Color("da7650")))

func paint(g,ui)->void:
	if not g.data.has("yard") or not is_instance_valid(hint):return
	var y:Dictionary=g.data.yard
	var low:bool=g.field.crouched
	var within:=inside(g)
	warn(g,ui,y)
	if within or in_lane:
		in_lane=within
		for button in street_buttons:
			if within or button!=ui.mail_button:button.visible=not within
	if within:
		ui.location.text=ui.location.text.replace("石板街","分拣侧院")
		ui.pointer.text="Esc 暂停" if g.looking else "Tab 恢复转向"
	var text:="蹲行    ·    Ctrl 起身" if low else ""
	var tint:Color=ui.PAPER
	if y.active and (pinned or inside(g)):
		ui.goal.text="退件 413    /    "+("去梨市找诺拉" if y.item else ("邮局东墙的红绳字盘" if y.permit or inside(g) else "分拣窗与侧院"))
		text="V 返回主线    ·    Q 转向    ·    Ctrl "+("起身" if low else "蹲行")
		if inside(g):
			if y.item:ui.goal.text="退件 413    /    把纸带回街上"
			var cue:String=SENSE.get(y.cue,"侧院")
			var risk:int=int(y.alert)
			if not y.permit and risk>=35:tint=Color("ffc973") if risk<70 else Color("ff8a77")
			text=("蹲行" if low else "站立")+"    ·    "+cue+("    /    警觉 %d%%"%risk if not y.permit else "")+"    ·    Ctrl 换姿势"
			if y.item:ui.prompt.text="带纸离开侧院"
			elif at_rack(g):
				if y.read:ui.prompt.text="查验字盘   ·   %d%%"%mini(100,int(y.read/15.))
				else:ui.prompt.text="Q 对准    /    按住 F 查验"
			else:ui.prompt.text="靠近红绳字盘"
		elif y.item and at_nora(g):ui.prompt.text="F   递纸认字   ·   2 分钟"
		elif at_counter(g) and not y.item and not y.permit:
			ui.prompt.text="F   具名借阅   ·   6 分钟" if y.desk else "明早 08:10 开窗"
			text="登记留名，查正面" + ("    /    侧院禁止再入" if y.blocked else "    /    向东绕行，查背面")
	elif y.active and at_counter(g) and not y.item and not y.permit:
		ui.prompt.text="F   具名借阅   ·   6 分钟" if y.desk else "明早 08:10 开窗"
		text="登记留名，查正面。未登记切勿进入侧院。"
	elif y.active and (g.in_reach() and "number" in g.data.marks):
		text="V    追查退件 413    ·    分拣窗与侧院"
	elif y.active and y.item and at_nora(g):ui.prompt.text="F   递纸认字   ·   2 分钟"
	hint.visible=not text.is_empty()
	hint.text=text
	hint.add_theme_color_override("font_color",tint)

