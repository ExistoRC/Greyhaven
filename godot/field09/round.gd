extends RefCounted

# The server owns the sequence of observations. This client only interpolates
# the walk between two confirmed stops. Losing sight does not pause it.
const STATIONS = [Vector2(19,26.3),Vector2(-19,37.3),Vector2(-19,30.5),Vector2(19,26.3)]
const PLACES = ["post","chapel","hall","post"]
const JUNCTIONS = [[],[Vector2(19,34),Vector2(-19,34)],[Vector2(-19,34)],[Vector2(-19,34),Vector2(19,34)]]
const PACE = 2.08
var stage := -1
var position := Vector2.ZERO
var heading := PI
var metres := 0.
var seconds_walked := 0.
var path := PackedVector2Array()
var index := 0

func active() -> bool:
	return stage >= 0 and stage < STATIONS.size()

func moving() -> bool:
	return index < path.size()

func sync(next: int, seconds := -1.) -> void:
	if next == stage:
		# A one-minute fast journey can overtake the postman while the player
		# is elsewhere. Apply only forward progress, never stale heartbeats.
		if moving() and seconds > seconds_walked:step(seconds-seconds_walked)
		return
	var previous := stage
	stage = next
	path.clear()
	index = 0
	seconds_walked = 0.
	if not active():return
	# Opening a save at a checkpoint must not replay a completed street.
	if stage == 0 or (previous != stage - 1 and seconds < 0.):
		position = STATIONS[stage]
		heading = 0. if stage == 1 else PI
		metres = 0.
		return
	position = STATIONS[stage-1]
	for corner in JUNCTIONS[stage]:path.append(corner)
	path.append(STATIONS[stage])
	if seconds>0.:step(seconds)

func step(delta: float) -> void:
	seconds_walked += maxf(0.,delta)
	var distance := maxf(0.,delta)*PACE
	while distance > 0. and moving():
		var to := path[index] - position
		var length := to.length()
		if length > 0.:
			var stride := minf(distance,length)
			heading = atan2(to.x,to.y)
			position += to * (stride/length)
			distance -= stride
			metres += stride
			if stride < length:break
		position = path[index]
		index += 1
