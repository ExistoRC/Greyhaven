extends RefCounted

# Metres, north = -Z. The public entrance is on the east side of the quay shed.
const LOT=Rect2(-9.3,-54.4,3.7,8.0)
const DOOR=Vector2(-5.6,-52.)
const STOP=Vector2(-4.3,-52.)
const FACE=Vector3(-6.12,1.46,-51.26)
const HIDE=Vector2(-7.3,-48.3)
const BOOK=Vector3(-7.3,.49,-46.88)

# Use actual wall dimensions. Town.block adds the walker's radius.
const WALLS=[
	Rect2(-9.3,-54.4,3.7,.16), Rect2(-9.3,-46.56,3.7,.16),
	Rect2(-9.3,-54.24,.16,7.68),
	Rect2(-5.76,-54.24,.16,1.16), Rect2(-5.76,-50.77,.16,4.21),
	# Sail hanging from the drying rack. Walk around its west end.
	Rect2(-7.68,-50.08,1.92,.18)
]
const FURNITURE=[
	# Inward opening door, split into two small rectangles along its diagonal.
	Rect2(-6.59,-51.58,.48,.43), Rect2(-6.17,-51.24,.53,.5),
	Rect2(-8.96,-54.24,2.49,.80), # sailmaker's bench
	Rect2(-8.61,-47.52,2.62,.96)  # low locker
]
