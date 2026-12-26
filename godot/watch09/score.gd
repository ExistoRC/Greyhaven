extends Node
# Stereo game mixes live beside the source project. Missing assets never prevent play.
const RATE=24000
const DIRECTORY="res://../music/"
const LAST_TRACK={"public":12,"private":13,"echo":14}
const PLACES={"desk":1,"pier":3,"inn":15,"chapel":16,"hall":17,"post":17,"counter":17,"gate":19,"mine":19}
const PAUSE_PAGES=["pause","restart","ai","clock","saves","archive","save","load"]
const BED_DB={1:-12.,3:-14.,4:-18.,5:-15.,7:-10.,8:-10.,9:-18.,10:-14.,11:-16.,12:-10.,13:-10.,14:-10.,16:-15.,18:-15.,19:-15.,20:-16.,118:-19.,
	25:-15.,26:-16.,27:-14.,28:-16.,30:-12.,31:-17.,32:-15.,33:-18.}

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
var positions:={}
var reader:=Thread.new()
var warming:=0
const HUSH=["bank","rail","compare","correct","heard","hearing","wait","identify","listen","incident"]
const PLACES_FADE=[1,2,3,15,16,17,18,19,27]
const NEW_BEDS=[25,26,27,28,30,31,32,33]
const ENDINGS=[12,13,14]
var between_banks:=false
var ending_spent:=false
var page_gap:=0.
var pending_note:=0
var reading_note:=0
var note_level:=0.
var accent_id:=0
var pending_open:=false
var prompt_tail:=0.

func _exit_tree()->void:
	if reader.is_started():reader.wait_to_finish()

# Disk and PCM decoding can take several frames on removable drives. Only the
# main thread touches the cache, players and mixer. One speculative read at a time.
func _prepare(id:int)->void:
	if reader.is_started() or not catalog.has(str(id)) or unavailable.has(id) or recent.has(id):return
	if reader.start(_decode.bind(id,catalog[str(id)],root_path),Thread.PRIORITY_LOW)==OK:warming=id

func _collect()->void:
	if not reader.is_started() or reader.is_alive():return
	var clip=reader.wait_to_finish()
	_remember(warming,clip)
	warming=0

func _remember(id:int,clip:AudioStreamWAV)->void:
	if not clip:
		unavailable[id]=true
		return
	if recent.has(id):return
	if recent.size()>=4:recent.erase(recent.keys()[0])
	recent[id]=clip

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
	var clip=_decode(id,catalog[str(id)],root_path)
	_remember(id,clip)
	return clip

static func _decode(id:int,spec,folder:String)->AudioStreamWAV:
	# Only the fixed-header, 16-bit stereo PCM WAVs made by the packaging script.
	var stem:="GH18s" if id==118 else "GH%02d"%id
	if not spec is Dictionary or spec.get("name","")!=stem:return null
	var path:=folder.path_join(stem+".wav")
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
	positions.clear()
	quiet=0.
	last_film=-1.
	held_by_focus=false
	syncing=0.
	between_banks=false
	ending_spent=false
	page_gap=0.
	pending_note=0
	reading_note=0
	note_level=0.
	accent_id=0
	pending_open=false
	prompt_tail=0.

func _hold(flag:bool)->void:
	for v in beds:
		if v.stream and v.stream_paused!=flag:v.stream_paused=flag
	if accent.stream and accent.stream_paused!=flag:accent.stream_paused=flag

func _switch(id:int,hard:bool,offset:float=0.)->void:
	var prev:=beds[front]
	if (current in PLACES_FADE or current in NEW_BEDS) and prev.playing:positions[current]=prev.get_playback_position()
	front=1-front
	_stop_voice(beds[front])
	levels[front]=0.
	trims[front]=float(BED_DB.get(id,-13.))
	if hard:
		_stop_voice(beds[1-front])
		_stop_voice(accent)
		reading_note=0
		levels[1-front]=0.
		quiet=0.
	current=id
	proposed=id
	waiting=0.
	if not id:return
	var clip:=_read(id)
	if clip==null:return
	var bed:=beds[front]
	bed.stream=clip
	bed.volume_db=-80.
	if not hard and positions.has(id) and clip.loop_mode==AudioStreamWAV.LOOP_FORWARD:
		offset=clampf(float(positions[id]),0.,maxf(0.,clip.get_length()-.04))
	bed.play(offset)

func _pick(id:int,legacy:int)->int:
	# Also supports the earlier score pack and the effects-only edition.
	return id if catalog.has(str(id)) and not unavailable.has(id) else legacy

func _table(d:Dictionary)->Dictionary:
	return d.get("folio",{}).get("friends",{}).get("table",{})

func _note_for(card:Dictionary)->int:
	match card.get("result",""):
		"paid","helped":return 35
		"missed","declined","shut":return 36
	var marks:Array=card.get("marks",[])
	if "reply" in marks and "correct" not in marks and "signed" not in marks and "promise" not in marks and "covered" not in marks:return 34
	return 0

func _on_receipt(g)->bool:
	if g.page!="friends" or g.data.get("route",[]):return false
	var journal=g.ui.watch.friends
	return journal.tab=="case" and not journal.confirm and not journal.reviewing

func _two_accounts(g,card:Dictionary)->bool:
	var journal=g.ui.watch.friends
	if journal.tab!="pairs":return false
	var rows:Array=card.get("pairs",[])
	var i:int=journal.pair
	return i>=0 and i<rows.size() and rows[i].get("sides",[]).size()>=2

func _counter_talk(g,card:Dictionary)->bool:
	if not card or card.get("result","") or g.data.get("where","")!="inn":return false
	if g.talking not in ["grace","r139"]:return false
	# The visible exchange, not just standing next to the innkeeper.
	if g.ui.watch.meeting.promise.get("cmd",{}).get("type","")=="friends":return true
	var lines:Array=g.data.get("chat",[])
	for i in range(lines.size()-1,-1,-1):
		if lines[i].get("id","")==g.talking:return lines[i].get("source","") in ["table","old-friends"]
	return false

func _receipt(g,dt:float,blocked:bool)->void:
	if not reading_note and not pending_note:return
	var open:=_on_receipt(g)
	if reading_note:
		if not accent.playing:
			reading_note=0
		elif blocked or not open or reading_note!=int(previous.get("note",0)):
			note_level=move_toward(note_level,0.,dt*4.)
			accent.volume_db=-12.+linear_to_db(maxf(.00001,note_level))
			if note_level<=0. or blocked:
				_stop_voice(accent)
				reading_note=0
		else:
			note_level=move_toward(note_level,1.,dt*5.)
			accent.volume_db=-12.+linear_to_db(maxf(.00001,note_level))
	if not pending_note:return
	if not _pick(pending_note,0):
		pending_note=0
		return
	if not open:
		if pending_open:
			pending_note=0
			if prompt_tail>0. and accent_id in [6,21]:_stop_voice(accent)
			return
		_prepare(pending_note)
		return
	# A fast clock jump may leave an earlier rewrite or signature playing.
	# Release that tail, but never crossfade across an actual warning.
	pending_open=true
	if blocked or not g.active:
		pending_note=0
		return
	if accent.playing:
		if accent_id not in [6,21]:return
		prompt_tail+=dt
		if prompt_tail<.12:
			accent.volume_db=-9.+linear_to_db(1.-prompt_tail/.12)
			return
		_stop_voice(accent)
	var code:=pending_note
	pending_note=0
	var clip:=_read(code)
	if not clip:return
	reading_note=code
	accent_id=code
	note_level=.35
	accent.stream=clip
	accent.volume_db=-12.+linear_to_db(note_level)
	accent.play()

func _event(data:Dictionary)->int:
	var flags:Dictionary=data.get("score",{})
	var snap:={"now":data.get("nowMs",0),"order":data.get("order",""),"signed":data.get("contacts",0),
		"blocked":data.get("yard",{}).get("blocked",false),"salt":flags.get("salt",0),
		"joint":flags.get("joint",false),"yielded":flags.get("yielded",false),"choice":data.get("cape",{}).get("choice",""),
		"note":_note_for(_table(data)),
		"delivered":data.get("yard",{}).get("delivered",false),"amber":data.get("lamp",{}).get("prompt")!=null}
	var old:=previous
	previous=snap
	# Loading a saved state establishes a baseline. No backlog of missed rewards.
	if old.is_empty() or snap.now<old.now:
		pending_note=0
		return 0
	if snap.note!=old.note:
		pending_note=snap.note
		pending_open=false
		prompt_tail=0.
	if data.get("route",[]):pending_note=0
	if not old.yielded and snap.yielded or snap.salt>old.salt and snap.salt>=2:return 24
	if not old.blocked and snap.blocked:return 22
	if not old.amber and snap.amber:return 23
	if snap.salt>old.salt:return 23
	if not old.order and snap.order=="early":return 6
	if snap.signed>old.signed or not old.joint and snap.joint or not old.choice and snap.choice or not old.delivered and snap.delivered:return 21
	return 0

func _continuation(g,dt:float)->int:
	# Keep the three possible closing cues intact even on a very fast page turn.
	var leaf:Dictionary=g.month
	var ready:bool=int(leaf.get("day",0))>=4 and not leaf.get("ending","")
	if current in ENDINGS and beds[front].playing:
		if ready:_prepare(31)
		return current
	if not ready:
		page_gap=0.
		return 0
	if current==31:return 31
	page_gap+=dt
	_prepare(31)
	return _pick(31,1) if page_gap>=.55 else 0

func _track(g,dt:=0.)->int:
	if g.page=="menu":return 1
	if g.page=="film" and is_instance_valid(g.film):return 7+int(g.film.part)
	var d:Dictionary=g.data
	if current in ENDINGS and not beds[front].playing:ending_spent=true
	if not d.get("route",[]):ending_spent=false
	if g.page=="continuation":
		# A click can open the written days before the first credits tick.
		if d.get("route",[]) and not ending_spent and g.month_back=="credits" and current not in ENDINGS and current!=31:
			return LAST_TRACK.get(d.get("score",{}).get("route",""),14)
		return _continuation(g,dt)
	page_gap=0.
	if d.get("route",[]):
		if ending_spent:return 0
		return LAST_TRACK.get(d.get("score",{}).get("route",""),14)
	if g.page=="voice":
		var stage:String=g.ui.sv.stage
		if stage in ["paper","post"] and g.ui.sv.lining:return _pick(25,5)
		if stage in ["paper","permission"]:return 1
		if stage in ["post","handler","handler_reply"]:return 17
		if stage in ["carbon","copy"]:return _pick(25,5)
		if stage=="boat":return 9
		if stage in ["challenge","tomorrow","rescue","child","cade","memory","statement"]:return _pick(28,9)
		if stage in ["gates","hearing","heard","wait","identify","incident"]:return 11
		if stage=="supply":return 3
		if stage in ["site","chart","bank","rail","compare","correct"]:return _pick(26,19)
		if current in PLACES_FADE:return current
		return PLACES.get(d.get("where","street"),2)
	var room:String=d.get("lamp",{}).get("room","")
	if room:
		if g.page in ["study","dream"] or d.lamp.get("prompt"):return 5
		return _pick(30,1 if room=="duty" else 16 if room=="shelter" else 15)
	if g.page=="cape":return 20
	if g.page=="friends" and _two_accounts(g,_table(d)):return _pick(33,5)
	if g.page=="talk" and _counter_talk(g,_table(d)):return _pick(32,9)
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
	if site=="market":return _pick(27,2)
	return 2

func _clue(g)->bool:
	# A bank switch also shows a journey and an arrival between the two plays.
	# Do not leak a burst of music through those intermediate screens.
	if g.page=="voice":
		var stage:String=g.ui.sv.stage
		if stage in ["bank","rail","compare","correct"]:between_banks=true
		elif stage not in ["site","arrival","travel","route","chart"]:between_banks=false
		if between_banks or stage in HUSH:return true
	else:between_banks=false
	if g.page in ["door","listening"]:return true
	for v in g.sounds.pool:
		if v.playing and v.stream and (v.stream==g.sounds.buffers.get("pipe") or v.stream==g.sounds.buffers.get("underpier")):return true
	return false

func _gain(g,dt:float)->void:
	var duck:=1.
	if accent.playing:duck=.105
	elif g.page in ["talk","tide","works","copy","notes","report","voice"]:duck=.55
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
	_collect()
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
	var id:=_track(g,dt)
	var film_at:=float(g.film.elapsed) if movie else 0.
	var restart:bool=movie and film_at+.1<last_film
	last_film=film_at if movie else -1.
	var change_now:=movie or current==0 or current in [7,8,12,13,14] or id in ENDINGS
	if id!=proposed:
		proposed=id
		waiting=0.
	waiting+=dt
	# Brief overlays and street crossings should not restart any music.
	var passing:bool=g.page=="" and current in PLACES_FADE and id in PLACES_FADE
	var delay:=1.7 if passing else .38
	if id!=current and not change_now and waiting>=.12 and waiting<delay:_prepare(id)
	if id in NEW_BEDS and id!=current and not recent.has(id):_prepare(id)
	if restart or id!=current and (change_now or waiting>=delay):
		if id not in NEW_BEDS or recent.has(id):_switch(id,change_now,film_at)
	if movie:
		syncing+=dt
		var v:=beds[front]
		if syncing>.5 and v.playing:
			syncing=0.
			if absf(v.get_playback_position()-film_at)>.3:v.seek(film_at)
	var event:=_event(g.data)
	var hush:=_clue(g)
	if muted or hush:
		quiet=.14
		if accent.playing:_stop_voice(accent)
		reading_note=0
	else:quiet=maxf(0.,quiet-dt)
	if event in [6,21] and (pending_note or reading_note) and _on_receipt(g):event=0
	_receipt(g,dt,muted or quiet>0. or movie or event!=0)
	if event and not movie and not g.data.get("route",[]) and g.active and quiet<=0.:
		var clip:=_read(event)
		if clip:
			_stop_voice(accent)
			reading_note=0
			accent_id=event
			accent.stream=clip
			accent.volume_db=-9. if event!=23 else -12.
			accent.play()
	_gain(g,dt)





