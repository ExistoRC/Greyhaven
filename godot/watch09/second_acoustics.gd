extends AudioStreamPlayer
# The loud return and the soft mechanical source coincide on mono devices.
# Their decays, onset and the subtitles still separate them in that case.
const RATE=24000
const BINS=232
var prepared:={}
var thread:=Thread.new()
var pending:=""

func _ready()->void:
	volume_db=-5.
	thread.start(_prepare,Thread.PRIORITY_LOW)

func _exit_tree()->void:
	if thread.is_started():thread.wait_to_finish()

static func _prepare()->Dictionary:
	var sounds:={}
	for key in ["south","north","shut_north","shut_south","wake"]:
		var clip:=_clip(key)
		sounds[key]=clip
		if key!="wake":sounds[key+"_peaks"]=peaks(clip.data)
	return sounds

# Measure each stereo channel after the same mix and quantisation that reaches
# the listener. No visual-only event or direction is added to the drawing.
static func peaks(bytes:PackedByteArray)->PackedFloat32Array:
	var levels:=PackedFloat32Array()
	levels.resize(BINS*2)
	var span:=bytes.size()/4
	for i in span:
		var j:=mini(BINS-1,floori(float(i)*BINS/span))
		levels[j]=maxf(levels[j],absi(bytes.decode_s16(i*4))/32768.)
		levels[j+BINS]=maxf(levels[j+BINS],absi(bytes.decode_s16(i*4+2))/32768.)
	return levels

static func _clip(key:String)->AudioStreamWAV:
	var clip:=AudioStreamWAV.new()
	clip.mix_rate=RATE
	clip.format=AudioStreamWAV.FORMAT_16_BITS
	clip.stereo=true
	var n:=int(RATE*2.5)
	var bytes:=PackedByteArray()
	bytes.resize(n*4)
	var random:=RandomNumberGenerator.new()
	random.seed=18971030
	var hiss:=0.
	var covered:=key.begins_with("shut_")
	var reverse:=key.ends_with("north")
	for i in n:
		var t:=float(i)/RATE
		var h:=random.randf_range(-1.,1.)
		hiss+=.18*(h-hiss)
		var a:=0.
		var b:=0.
		for j in 2:
			var bar:=t-.204-.61*j
			if bar<0.:continue
			var r:=bar*TAU
			if key=="wake":
				# An inharmonic breath of the contract. Spoken words only
				# appear in the text, never synthesized from an actor's voice.
				if j>0:continue
				a=(.16*sin(181.*r+1.71*sin(r*4.))+.058*sin(356.2*r)+hiss*.084)*smoothstep(0.,.14,bar)*exp(-bar*3.)
				b=sin(420.1*r)*.09*exp(-bar*2.74)*smoothstep(.15,.3,bar)
				continue
			var k:=8.9 if j==0 else 6.8
			a+=(.135*sin(r*449.)+.052*sin(r*982.)+.041*sin(r*1433.)+h*.077)*exp(-k*bar)*smoothstep(0.,.002,bar)
			var d:=bar-.179
			if covered or d<0.:continue
			var angle:=TAU*d
			b+=(.221*sin(angle*449.)+.119*sin(angle*887.)+.097*sin(angle*222.6)+.08*hiss)*exp(-(11. if j==0 else 2.8)*d)*smoothstep(0.,.01,d)
		var l:=a+.42*b
		var rch:=b+.45*a
		var c:=32760.*(1.-smoothstep(2.13,2.49,t))
		bytes.encode_s16(i*4,roundi((rch if reverse else l)*c))
		bytes.encode_s16(i*4+2,roundi((l if reverse else rch)*c))
	clip.data=bytes
	return clip

func end()->void:
	pending=""
	stream_paused=false
	stop()
	stream=null

func sound(key:String)->void:
	end()
	pending=key

func tick(focused:bool,muted:bool)->void:
	if thread.is_started() and not thread.is_alive():prepared=thread.wait_to_finish()
	if muted:
		if pending or stream:end()
		return
	if prepared.has(pending) and focused:
		stream=prepared[pending]
		pending=""
		play()
	if stream:stream_paused=not focused
