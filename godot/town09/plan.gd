extends RefCounted

# Survey in metres. Godot Y is up, map north is -Z. Building faces are
# modelled in local +Z. PORTALS give the threshold and its outward yaw.
# The parcel list is the common survey for extruded buildings, collision,
# and the town chart. x, z, width, depth, yaw degrees, storeys, street use.
# Portals are fixed by the ledger. The land behind them is free to change.
const LOTS=[
	[62,-43,26,16,0,2,"gate"],[56,-62,15,14,0,1,"mine"],
	[-19,-46,17,14,0,2,"inn"],[57,-17,28,12,0,2,"east"],
	[-19,22,22,14,0,3,"hall"],[-19,51,22,24,0,3,"chapel"],
	[19,22,28,14,0,2,"post"],[19,46,17,14,0,3,"desk"],
	# Coal tram quay, smokehouse, bonded stores and chandlers' lane.
	[-69,-43,9,12,-13,1,"shed"],[-30,-57,13,9,-16,2,"warehouse"],
	[-13,-59,13,8,11,1,"shed"],[5,-57,11,7,16,2,"shop"],
	[17,-53,10,8,22,2,"shop"],[29,-49,10,9,25,3,"warehouse"],
	[42,-44,10,9,8,1,"shed"],[71,-61,9,7,13,2,"pit"],
	# Old river cottages and traders along the west return.
	[-71,-21,9,8,16,1,"pit"],[-61,-8,9,7,28,2,"pit"],
	[-51,-6,9,7,10,1,"pit"],[-39,-13,6,9,-26,2,"pit"],
	[-28,-12,6,7,-18,1,"pit"],[-23,-22,10,8,-12,2,"shop"],
	[-10,-25,9,8,12,2,"shop"],[-6,-11,8,12,16,3,"shop"],
	# Pear market and the terraced houses flanking East Street.
	[9,-34,9,7,-24,2,"shop"],[28,-31,10,7,20,3,"shop"],
	[46,-30,9,6,-13,2,"fisher"],[64,-29,9,5,0,1,"fisher"],
	[49,-7,9,8,8,3,"house"],[63,-6,9,8,-14,2,"house"],
	[49,12,12,9,-18,2,"house"],[61,10,8,7,26,2,"fisher"],
	[59,24,11,8,22,2,"house"],[47,28,8,7,29,3,"shop"],
	[32,9,10,10,10,1,"shed"],[19,8,12,9,-6,2,"shop"],
	# Civic wings, church transept and the old charity garden.
	[-26,11,10,9,0,2,"stone"],[-11,10,9,11,0,2,"stone"],
	[-19,54,34,8,0,2,"stone"],[-43,17,11,9,21,3,"shop"],
	[-55,22,8,8,31,2,"house"],[-55,39,8,8,-28,2,"house"],
	[-43,47,10,8,-13,1,"pit"],[22,57,11,8,0,1,"stone"],
	[37,47,8,7,-26,2,"house"],[47,42,8,7,-31,1,"house"],
	# The west wharf keeps its working sheds. C7 is on the eastern cape.
	[-54,-51,18,15,0,1,"warehouse"],[-57,-22,14,13,0,1,"shed"],
	[67,-81,10,7,0,1,"pump"],[72,-69,8,6,6,1,"pit"]
]

static func _line(points:Array)->PackedVector2Array:
	var result:=PackedVector2Array()
	for p in points:result.append(Vector2(p[0],p[1]))
	return result

static func shore()->PackedVector2Array:
	return _line([[-80,-36],[-77,-58],[-67,-65],[-67,-82],[-58,-87],[-54,-68],
		[-39,-67],[-33,-73],[-25,-73],[-24,-66],[-10,-68],[-4.7,-73],[-4.7,-100],
		[4.7,-100],[4.7,-73],[15,-68],[25,-67],[32,-83],[39,-80],[34,-65],
		[43,-62],[46,-77],[55,-81],[60,-89],[69,-91],[77,-97],
		[84,-91],[81,-75],[85,-65],[82,-51],[85,-39],[80,-23],
		[79,-9],[75,3],[69,15],[66,32],[52,49],[40,57],[30,66],[4,70],
		[-9,68],[-18,73],[-34,70],[-50,62],[-63,48],[-69,34],[-65,17],
		[-59,10],[-72,7],[-80,-9]])

static func footprints()->Array[PackedVector2Array]:
	var result:Array[PackedVector2Array]=[]
	for lot in LOTS:
		var ring:=PackedVector2Array()
		for v in [Vector2(-1,-1),Vector2(1,-1),Vector2(1,1),Vector2(-1,1)]:
			ring.append(Vector2(lot[0],lot[1])+(v*Vector2(lot[2],lot[3])*.5).rotated(-deg_to_rad(lot[4])))
		result.append(ring)
	return result

static func routes()->Array[PackedVector2Array]:
	# Unbroken lanes used for the road mesh, chart and swept route tests.
	var lines:Array[PackedVector2Array]=[]
	for points in [
		[[0,-97],[0,-71],[-3,-63],[-2,-51],[-1,-39],[1,-26],[2,-11],[0,0],[-1,14],[2,27],[1,34],[4,46],[4,60]],
		[[-59,33],[-44,31],[-34,34],[-19,34],[19,34],[31,34],[40,38],[51,34],[59,32]],
		[[-57,-34],[-44,-36],[-36,-35],[-19,-34],[-7,-34],[-1,-39],[12,-43],[22,-42],[39,-34],[38,-17],[39,-4],[37,3],[39,20],[38,29],[40,39]],
		[[-62,-78],[-61,-63],[-43,-63],[-38,-58],[-38,-51],[-36,-35],[-41,-27],[-48,-18],[-44,-7],[-34,1],[-23,2],[-7,2],[0,0],[12,-2],[19,-5],[19,-17],[19,-34],[22,-42]],
		[[-57,-34],[-69,-31],[-78,-25],[-78,-15],[-69,-7],[-62,1],[-50,3],[-34,1],[-35,19],[-34,34],[-34,42],[-33,46]],
		[[-44,31],[-37,38],[-34,42]],
		[[0,-71],[16,-63],[27,-58],[39,-54],[53,-53],[69,-54],[78,-52],[79,-43],[78,-33],[74,-28],[76,-17],[73,-5],[68,4],[68,10],[62,17],[49,21],[39,20]],
		[[19,-17],[19,-20],[31,-20],[38,-17],[40,-25],[54,-25],[56,-29],[57,-33],[69,-33],[74,-28]],
		[[37,3],[44,4],[52,3],[60,2],[68,4]],
		[[4,60],[14,64],[28,63],[32,57],[30,47],[31,34]],
		[[-59,33],[-64,39],[-56,48],[-43,56],[-31,64],[-18,67],[4,60]],
		[[27,-58],[30,-66],[32,-73],[33,-79]],
		[[-43,-63],[-31,-66],[-24,-65],[-11,-65],[-8,-66],[-3,-63]],
		# The mine and Pump VI share a ledger but not a gate. Follow the
		# wall east, then turn north around the old pump house.
		[[39,-54],[45,-58],[46,-69],[49,-74],[56,-74],[65,-74],[75,-75],[75,-86],[67,-87]],
		[[75,-75],[79,-66],[78,-52]],
		[[69,-33],[78,-33]],
		[[-2,-51],[-4.3,-52]]
	]:lines.append(_line(points))
	return lines
const STOPS={
	"desk":Vector2(19,44.5), "post":Vector2(19,24),
	"counter":Vector2(30,31.35), "east":Vector2(40.8,-17),
	"alley":Vector2(73.3,-17), "gate":Vector2(77.3,-43),
	"pier":Vector2(0,-82), "chapel":Vector2(-19,44),
	"hall":Vector2(-19,24), "market":Vector2(19,-17),
	"mine":Vector2(56,-71.4), "inn":Vector2(-19,-44),
	"street":Vector2(0,0)
}
const PORTALS={
	"desk":[19.,39.,PI], "post":[19.,29.,0.],
	"chapel":[-19.,39.,PI],"hall":[-19.,29.,0.],"inn":[-19.,-39.,0.]
}
# Width of the floor behind each threshold is 13m, depth is 10m.
# There is a band of public street between any two named districts.
const DISTRICTS={
	"desk":Rect2(11.9,36.2,14.2,13.4),
	"post":Rect2(11.9,18.5,14.2,12.95),
	"counter":Rect2(27.25,28.55,5.7,4.05),
	"east":Rect2(38.5,-21.7,5.,9.4),
	"alley":Rect2(70.5,-21.7,5.,9.4),
	"gate":Rect2(74.5,-48.,5.,10.),
	"pier":Rect2(-5.,-100.,10.,25.),
	"chapel":Rect2(-26.1,36.2,14.2,13.4),
	"hall":Rect2(-26.1,18.5,14.2,12.95),
	"market":Rect2(5.,-29.,28.,24.),
	"mine":Rect2(51.,-73.,10.,5.),
	"inn":Rect2(-26.1,-49.5,14.2,12.95)
}

static func zone(p:Vector2)->String:
	for key in DISTRICTS:
		if DISTRICTS[key].has_point(p):return key
	return "street"

static func yaw(key:String)->float:
	match key:
		"desk":return 0.
		"post","hall","chapel","inn","mine":return PI
		"east":return -PI*.5
		"gate","alley":return PI*.5
		"market":return -.68
		"pier":return .22
	return 0.
