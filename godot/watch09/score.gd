extends Node
# Stereo game mixes live beside the source project. Missing assets never prevent play.
const RATE=24000
const DIRECTORY="res://../music/"
const LAST_TRACK={"public":12,"private":13,"echo":14}
const PLACES={"desk":1,"pier":3,"inn":15,"chapel":16,"hall":17,"post":17,"counter":17,"gate":19,"mine":19}
const PAUSE_PAGES=["pause","restart","ai","clock","saves","archive","save","load"]
const BED_DB={1:-12.,3:-14.,4:-18.,5:-15.,7:-10.,8:-10.,9:-18.,10:-14.,11:-16.,12:-10.,13:-10.,14:-10.,16:-15.,18:-15.,19:-15.,20:-16.,118:-19.}

var muted:=false
var catalog:Dictionary={}
var root_path:=""
var current:=0
var front:=0
var beds:Array[AudioStreamPlayer]=[]
var levels:=[0.,0.]
var trims:=[-14.,-14.]
var accent:=AudioStreamPlayer.new()
var recent:Dictionary={}
var unavailable:={}
var previous:Dictionary={}
var proposed:=0
var waiting:=0.
var quiet:=0.
var last_film:=-1.
var held_by_focus:=false
var syncing:=0.

func _ready()->void:
	root_path=ProjectSettings.globalize_path(DIRECTORY).simplify_path()
	var index:=root_path.path_join("catalog.json")
	if FileAccess.file_exists(index):
		var data=JSON.parse_string(FileAccess.get_file_as_string(index))
		if data is Dictionary:catalog=data
	for i in 2:
		var bed:=AudioStreamPlayer.new()
		add_child(bed)
		beds.append(bed)
	add_child(accent)

func _read(id:int)->AudioStreamWAV:
	if not catalog.has(str(id)) or unavailable.has(id):return null
	if recent.has(id):return recent[id]
	var spec=catalog[str(id)]
	# Only the fixed-header, 16-bit stereo PCM WAVs made by the packaging script.
	var stem:="GH18s" if id==118 else "GH%02d"%id
	if not spec is Dictionary or spec.get("name","")!=stem:return null
	var path:=root_path.path_join(stem+".wav")
	unavailable[id]=true
	var f:=FileAccess.open(path,FileAccess.READ)
	if not f:return null
	var frames:=int(spec.get("frames",0))
	var start:=int(spec.get("loop",-1))
	if frames<1 or frames>RATE*180 or start>=frames or f.get_length()!=44+frames*4:return null
	var h:=f.get_buffer(44)
	if h.size()!=44 or h.slice(0,4).get_string_from_ascii()!="RIFF" or h.slice(8,16).get_string_from_ascii()!="WAVEfmt ":return null
	if h.decode_u32(16)!=16 or h.decode_u16(20)!=1 or h.decode_u16(22)!=2 or h.decode_u32(24)!=RATE or h.decode_u16(34)!=16:return null
	if h.slice(36,40).get_string_from_ascii()!="data" or h.decode_u32(40)!=frames*4:return null
	var bytes:=f.get_buffer(frames*4)
	if bytes.size()!=frames*4:return null
	var stream:=AudioStreamWAV.new()
	stream.format=AudioStreamWAV.FORMAT_16_BITS
	stream.stereo=true
	stream.mix_rate=RATE
	stream.data=bytes
	if start>=0:
		stream.loop_begin=start
		stream.loop_end=frames
		stream.loop_mode=AudioStreamWAV.LOOP_FORWARD
	unavailable.erase(id)
	if recent.size()>=4:recent.erase(recent.keys()[0])
	recent[id]=stream
	return stream

func _stop_voice(v:AudioStreamPlayer)->void:
	v.stream_paused=false
	v.stop()
	v.stream=null

func stop_all()->void:
	for v in beds:_stop_voice(v)
	_stop_voice(accent)
	levels=[0.,0.]
	current=0
	proposed=0
	waiting=0.
	previous={}
	quiet=0.
	last_film=-1.
	held_by_focus=false
	syncing=0.

func _hold(flag:bool)->void:
	for v in beds:
		if v.stream and v.stream_paused!=flag:v.stream_paused=flag
	if accent.stream and accent.stream_paused!=flag:accent.stream_paused=flag

func _switch(id:int,hard:bool,offset:float=0.)->void:
	front=1-front
	_stop_voice(beds[front])
	levels[front]=0.
	trims[front]=float(BED_DB.get(id,-13.))
	if hard:
		_stop_voice(beds[1-front])
		_stop_voice(accent)
		levels[1-front]=0.
		quiet=0.
	current=id
	proposed=id
	waiting=0.
	var clip:=_read(id)
	if clip==null:return
	var bed:=beds[front]
	bed.stream=clip
	bed.volume_db=-80.
	bed.play(offset)

func _event(data:Dictionary)->int:
	var flags:Dictionary=data.get("score",{})
	var snap:={"now":data.get("nowMs",0),"order":data.get("order",""),"signed":data.get("contacts",0),
		"blocked":data.get("yard",{}).get("blocked",false),"salt":flags.get("salt",0),
		"joint":flags.get("joint",false),"yielded":flags.get("yielded",false),"choice":data.get("cape",{}).get("choice",""),
		"delivered":data.get("yard",{}).get("delivered",false),"amber":data.get("lamp",{}).get("prompt")!=null}
	var old:=previous
	previous=snap
	# Loading a saved state establishes a baseline. No backlog of missed rewards.
	if old.is_empty() or snap.now<old.now:return 0
	if not old.yielded and snap.yielded or snap.salt>old.salt and snap.salt>=2:return 24
	if not old.blocked and snap.blocked:return 22
	if not old.amber and snap.amber:return 23
	if snap.salt>old.salt:return 23
	if not old.order and snap.order=="early":return 6
	if snap.signed>old.signed or not old.joint and snap.joint or not old.choice and snap.choice or not old.delivered and snap.delivered:return 21
	return 0

func _track(g)->int:
	if g.page=="menu":return 1
	if g.page=="film" and is_instance_valid(g.film):return 7+int(g.film.part)
	var d:Dictionary=g.data
	if d.get("route",[]):return LAST_TRACK.get(d.get("score",{}).get("route",""),14)
	var room:String=d.get("lamp",{}).get("room","")
	if room:
		if g.page in ["study","dream"]:return 5
		return 1 if room=="duty" else 16 if room=="shelter" else 15
	if g.page=="cape":return 20
	if g.page in ["talk","works","tide"]:return 9
	if d.get("turn",0)==7:return 11
	if g.page in ["deduce","overlook","book","margin"]:return 5
	if g.page=="letter":return 1
	if g.page=="agency":return 17
	if d.get("yard",{}).get("inside",false):return 4
	if not d.get("turn",0) and d.get("marks",[]).size()>=3 and d.get("tail",{}).get("stage",4)<4:return 10
	if d.get("turn",0)==1 and not d.get("knock",""):return 10
	var site:String=d.get("where","street")
	if PLACES.has(site):return PLACES[site]
	var hour:=int(g.visual_ms/3600000)%24
	if hour<6 or hour>=18:return 118 if g.field.crouched else 18
	return 2

func _clue(g)->bool:
	if g.page in ["door","listening"]:return true
	for v in g.sounds.pool:
		if v.playing and v.stream and (v.stream==g.sounds.buffers.get("pipe") or v.stream==g.sounds.buffers.get("underpier")):return true
	return false

func _gain(g,dt:float)->void:
	var duck:=1.
	if accent.playing:duck=.105
	elif g.page in ["talk","tide","works","copy","notes","report"]:duck=.55
	elif g.data.get("lamp",{}).get("room",""):duck=.48
	elif current==4 and g.field.crouched:duck=.19
	if quiet>0.:duck=0.
	for i in beds.size():
		var voice:=beds[i]
		if not voice.stream:continue
		var level:=float(levels[i])
		var speed:=.62 if i==front else .85
		if current in [7,8,12,13,14]:speed=5.
		if i==front and (accent.playing or duck<level):speed=3.
		level=move_toward(level,duck if i==front else 0.,dt*speed)
		if quiet>0.:level=0.
		levels[i]=level
		if i!=front and level<=0.:
			_stop_voice(voice)
			continue
		var base:=float(trims[i])
		voice.volume_db=linear_to_db(maxf(.00001,level))+base

func tick(g,dt:float)->void:
	if g.study!=4 or g.closing:return
	if g.page in ["boot","offline"]:
		if current:stop_all()
		return
	var movie:bool=g.page=="film" and is_instance_valid(g.film)
	if movie:
		if not g.focused and not g.film.held:
			g.film.pause_or_play()
			held_by_focus=true
		elif g.focused and held_by_focus:
			if g.film.held:g.film.pause_or_play()
			held_by_focus=false
	else:held_by_focus=false
	var pause:bool=not g.focused or g.page in PAUSE_PAGES or (movie and g.film.held)
	_hold(pause)
	if pause:return
	var id:=_track(g)
	var film_at:=float(g.film.elapsed) if movie else 0.
	var restart:bool=movie and film_at+.1<last_film
	last_film=film_at if movie else -1.
	var change_now:=movie or current==0 or current in [7,8,12,13,14] or id in [12,13,14]
	if id!=proposed:
		proposed=id
		waiting=0.
	waiting+=dt
	# Brief overlays and street crossings should not restart any music.
	if restart or id!=current and (change_now or waiting>.38):
		_switch(id,change_now,film_at)
	if movie:
		syncing+=dt
		var v:=beds[front]
		if syncing>.5 and v.playing:
			syncing=0.
			if absf(v.get_playback_position()-film_at)>.3:v.seek(film_at)
	var event:=_event(g.data)
	if muted or _clue(g):
		quiet=.14
		if accent.playing:_stop_voice(accent)
	else:quiet=maxf(0.,quiet-dt)
	if event and not movie and not g.data.get("route",[]) and g.active and quiet<=0.:
		var clip:=_read(event)
		if clip:
			_stop_voice(accent)
			accent.stream=clip
			accent.volume_db=-9. if event!=23 else -12.
			accent.play()
	_gain(g,dt)





