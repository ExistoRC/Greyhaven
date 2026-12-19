extends Node

# The bell's partials are deliberately inharmonic. Each cue belongs to a
# precise point in the timeline. Pausing never restarts the ambience.
const CUES=[
[[.61,"bell"],[4.69,"bell"],[7.03,"tap"],[12.51,"hum"],[15.51,"step"],[16.02,"step"],[17.01,"tap"],
 [23.10,"signal"],[23.53,"signal"],[23.96,"signal"],[25.8,"rush"],[29.5,"rush"],[33.04,"bell"],[36.7,"bell"],
 [42.32,"hum"],[49.3,"paper"],[54.27,"paper"],[62.5,"hum"],[77.1,"tap"],[77.2,"answer"]],
[[.71,"hum"],[6.83,"paper"],[10.22,"tap"],[14.16,"answer"],[21.13,"hum"],[27.08,"paper"],[30.,"stamp"],
 [32.1,"paper"],[41.05,"bell"],[42.69,"step"],[43.16,"step"],[43.63,"step"],[44.1,"step"],[44.57,"step"],
 [45.04,"step"],[45.51,"step"],[45.98,"step"],[46.45,"step"],[46.92,"step"],[47.39,"step"],[48.21,"paper"],
 [54.46,"hum"],[60.1,"answer"],[64.8,"tap"],[69.78,"paper"],[70.43,"paper"],[71.02,"paper"],[72.53,"answer"],
 [77.18,"bell"],[78.25,"step"],[78.72,"step"],[79.19,"step"],[79.66,"step"],[80.13,"step"],[80.6,"step"],[81.07,"step"],
 [81.54,"step"],[82.01,"step"],[82.48,"step"],[82.95,"step"]]
]
const RATE=16000
var buffers={}
var room
var pool=[]
var next=0
var seed_rng=RandomNumberGenerator.new()

func build():
	seed_rng.seed=18841897
	for pair in [["room",6.0],["bell",4.2],["hum",5.4],["answer",2.96],["rush",4.5],["signal",1.39],["tap",.21],["paper",.87],["step",.35],["stamp",.61]]:
		buffers[pair[0]]=waveform(pair[0],pair[1])
	room=AudioStreamPlayer.new()
	add_child(room)
	room.volume_db=-7.
	for i in 7:
		var voice=AudioStreamPlayer.new()
		pool.append(voice)
		add_child(voice)

func waveform(kind,seconds):
	var sample=AudioStreamWAV.new()
	sample.mix_rate=RATE
	sample.format=AudioStreamWAV.FORMAT_16_BITS
	var n=int(RATE*seconds)
	var pcm=PackedByteArray()
	pcm.resize(n*2)
	var slow=0.
	var mist=0.
	for i in n:
		var t=float(i)/RATE
		var a=t*TAU
		var wind=seed_rng.randf_range(-1.,1.)
		slow+=.022*(wind-slow)
		mist+=.31*(wind-mist)
		var value=0.
		match kind:
			"room":
				# The tonal bed completes whole cycles at the loop boundary.
				value=(.059*sin(a*73.5)+.044*sin(a*110.)+.035*sin(a*147.))*(.82+.15*sin(a/6.))
				value+=(.94*slow+.065*mist)*(.62+.19*sin(a*.5)+.12*sin(a*.3333))*minf(1.,minf(t,seconds-t)*5.)
			"bell","answer","signal":
				var f=153. if kind=="bell" else (661. if kind=="signal" else 294.)
				var q=f*a
				value=(sin(q)*.32+sin(q*1.005)*.18+sin(q*2.011)*.092+sin(q*2.408)*.126*exp(-3.*t)+sin(q*4.236)*.066*exp(-8.*t))
				value*=(1.-exp(-134.*t))*exp(-3.95*t/seconds)
				if kind=="answer":value*=.61
			"underpier","pipe":
				# Two knocks close together, one late. The pilings ring after
				# the attack. Low partials and a short reflection travel further.
				var u:float=t-(1.93 if t>=1.93 else (.86 if t>=.86 else .44))
				if u>=0.:
					var phase:=TAU*u
					var thud:float=(.39*sin(phase*114.)+.24*sin(phase*231.5)+.13*sin(phase*491.))*exp(-8.*u)
					var tail:float=.095*sin(phase*171.)*exp(-3.8*u)
					var echo:float=.11*sin(TAU*114.*(u-.123))*exp(-11.*(u-.123)) if u>.123 else 0.
					if kind=="pipe":
						thud=.33*sin(phase*228.)*exp(-6.*u)+.22*sin(phase*674.)*exp(-8.*u)
						tail=.12*sin(phase*937.)*exp(-3.5*u)
					value=(thud+tail+echo+.31*mist*exp(-43.*u))*(1.-exp(-240.*u))*(.83 if t<1.93 else 1.)
			"rush":
				value=(slow*1.98+mist*.17+.04*sin(42.*a))*sin(PI*t/seconds)
			"hum":
				value=(sin(98.*a)+.57*sin(146.83*a)+.5*sin(196.5*a)+.42*sin(246.92*a))*.093*sin(PI*t/seconds)
			"paper":
				value=(wind-mist)*.091*sin(PI*t/seconds)*(.5+.5*sin(43.*t+sin(21.*t)))
			"step","stamp":
				value=(.47*sin(a*(121.-t*189.))+.21*mist+.66*slow)*exp(-18.*t)
				if kind=="step":value*=.33
			"tap":
				value=(sin(a*2011.)*.49+wind*.29)*exp(-63.*t)
		if kind!="room":value*=minf(1.,minf(t,seconds-t)*864.)
		pcm.encode_s16(i*2,clampi(roundi(value*29100.),-32767,32767))
	if kind=="room":
		sample.loop_mode=AudioStreamWAV.LOOP_FORWARD
		sample.loop_end=n
	sample.data=pcm
	return sample

func reset():
	silence()
	room.stream=buffers.room
	room.play()

func silence():
	set_hold(false)
	room.stop()
	room.stream=null
	for voice in pool:
		voice.stop()
		voice.stream=null

func set_hold(flag):
	for voice in pool:voice.stream_paused=flag
	room.stream_paused=flag

func advance(index,prior,now,gain):
	room.volume_db=linear_to_db(maxf(.0001,.48*gain))
	for voice in pool:voice.volume_db=linear_to_db(maxf(.0001,.73*gain))
	for cue in CUES[index]:
		if cue[0]>prior and cue[0]<=now:
			var voice=pool[next]
			next=(next+1)%pool.size()
			voice.stream=buffers[cue[1]]
			voice.play()
