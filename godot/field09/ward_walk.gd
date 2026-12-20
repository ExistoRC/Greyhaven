extends RefCounted
# Street tracks use absolute world time. A camera change, a save, or the
# disappearance of a model outside the frustum cannot rewind a journey.
const Plan=preload("res://town09/plan.gd")
var legs:={}
var ms:=0

func attach(field,data:Dictionary)->void:
	legs.clear()
	ms=int(data.get("nowMs",0))
	if not data.get("ward") is Dictionary:return
	var routes:Array=data.ward.get("walkers",[]).duplicate()
	var speaking:={}
	for resident in data.get("people",[]):
		if resident.has("journey"):
			routes.append(resident.journey)
			speaking[resident.id]=resident
	for p in routes:
		if field.people.has(p.id) or p.path.is_empty():continue
		var item:Dictionary=p.duplicate()
		item["options"]=speaking.get(p.id,{}).get("options",[])
		item["story"]=speaking.has(p.id)
		field.people[p.id]=item
		legs[p.id]={"track":p,"moving":p.path.size()>1,"heading":0.,"distance":0.}
	advance(field,ms)

func advance(field,now:int)->void:
	ms=now
	for id in legs:
		var state:Dictionary=legs[id]
		var track:Dictionary=state.track
		var path:Array=track.path
		var ratio:float=clampf(float(now-track.start)/maxf(1.,track.end-track.start),0.,1.)
		var distance:float=path.back()[2]*ratio
		var point:=Vector2(path[0][0],path[0][1])
		if path.size()>1:
			var i:=1
			while i<path.size()-1 and path[i][2]<distance:i+=1
			var a:=Vector2(path[i-1][0],path[i-1][1])
			var b:=Vector2(path[i][0],path[i][1])
			point=a.move_toward(b,maxf(0.,distance-path[i-1][2]))
			state.heading=atan2(b.x-a.x,b.y-a.y)
			state.moving=ratio<1.
		state.distance=distance
		field.positions[id]=point
		field.people[id]["place"]=Plan.zone(point)

func direction(id:String,p:Vector2,player:Vector2,watching:bool)->float:
	var state:Dictionary=legs[id]
	if state.moving:return state.heading
	var to:=player-p
	if watching or to.length_squared()<9.:
		return atan2(to.x,to.y)
	var key:String=state.track.activity
	if key in ["water","latewater","queue","linen"]:
		var dest:=Vector2(82.43,-13.38)-p
		return atan2(dest.x,dest.y)
	if p.y< -66. and p.y> -75.:
		return 0. if p.y< -69. else PI
	if key=="post":return -PI*.5
	return float(hash(id)%59)/10.
