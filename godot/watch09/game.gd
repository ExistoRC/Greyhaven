extends Node3D
const Field=preload("res://field09/field.gd")
const Plan=preload("res://town09/plan.gd")
const Surface=preload("res://watch09/surface.gd")
const NAMES={"desk":"档案馆","post":"邮局","chapel":"圣维尔堂","hall":"市政厅","pier":"北堤","counter":"分拣窗","east":"东街三号","alley":"东街后巷","market":"梨市","mine":"旧井","gate":"厂门","inn":"酒馆","street":"石板街"}
const SEAL=Vector2(17.55,43.5)
var language:=preload("res://watch09/bilingual.gd").new()
var access:=preload("res://watch09/access.gd").new()
var field:=Field.new()
var yard=preload("res://watch09/yard.gd").new()
var lodgings=preload("res://watch09/lamplight.gd").new()
var wards=preload("res://watch09/wards.gd").new()
var cape=preload("res://watch09/cape.gd").new()
var works=preload("res://watch09/works.gd").new()
var tide=preload("res://watch09/tide.gd").new()
var ui:=Surface.new()
var score=preload("res://watch09/score.gd").new()
var archive=preload("res://watch09/archive.gd").new()
var saves=preload("res://watch09/saves.gd").new()
var req:=HTTPRequest.new()
var test:bool="--watch-test" in OS.get_cmdline_user_args()
var study:=0
var tide_trial:=false
var site_trial:=""
var slot:String="test_watch_%s"%Time.get_ticks_usec() if test else "watch_book"
var window_id:String="desk_%s_%s"%[OS.get_process_id(),Time.get_ticks_usec()]
var data:Dictionary={}
var elapsed:=0
var tick_at:=0
var pace:=1
var visual_ms:=0
var sight_time:=0.
var resume_look:=false
var sent_elapsed:=0
var last_pulse:=-5000
var busy:=false
var sent:Dictionary={}
var queued:Dictionary={}
var page:="boot"
var talking:=""
var travel:=""
var travel_from_mail:=false
var film
var focused:=true
var looking:=false
var active:=false
var closing:=false
var repeat_inside:=false
var notes_page:=0
var began:=false
var sounds=preload("res://prologue09/sound.gd").new()
var strides:=0.
var tide_in:=1.
var silent:=false
var knock_time:=0.
var old_feet:=Vector2.ZERO
var waypoint:=Vector2.INF
var route_goal:=Vector2.INF
var route_start:=Vector2.INF
var directions:=AStarGrid2D.new()
var map_built:=false
var bypass_yard:=false
var tower_minute:=-1
var stop_audio:=false
var council=preload("res://watch09/council.gd").new()
var shift_id:=""
var shift_grant:=""
var continuation=preload("res://watch09/continuation.gd").new()
var month:Dictionary={}
var month_busy:=false
var month_error:=""
var month_req:=HTTPRequest.new()
var month_sample:=""
var month_parent:=0
var month_pending:Dictionary={}
var month_back:="menu"
var month_authorizing:=false

func month_enter(sample:="")->void:
	if month_busy or study!=4 or page not in ["menu","credits","samples"]:return
	if not sample and not data.get("route",[]):return
	month_back=page
	month_sample=sample
	month_parent=int(data.revision)
	month={}
	month_error=""
	continuation.reset()
	open("continuation")
	month_send("open")

func month_exit()->void:
	if not month_busy:
		month={}
		month_error=""
		continuation.reset()
		open(month_back)

func month_send(op:String,value:String="")->void:
	if page!="continuation" or month_busy or closing:return
	if op=="live" and (test or not month.get("available",false)):return
	month_error=""
	month_busy=true
	month_authorizing=op=="live"
	month_pending={"op":op,"value":value,"slot":slot,"window":window_id,"sample":month_sample,"parent":month_parent,"rev":int(month.get("rev",0))}
	if op in ["ask","live"] and language.english:month_pending.lang="en"
	ui.show_page("continuation")
	if month_authorizing:
		_month_post("entry",{"mode":"continuation","accepted":true,"policy":"greyhaven-preview-1","slot":slot})
	else:_month_post("month",month_pending)

func _month_post(path:String,payload:Dictionary)->void:
	month_req.timeout=165. if payload.get("op")=="live" else 28.
	var url:="http://127.0.0.1:%s/%s"%[world_port(),path]
	if month_req.request(url,access.headers(),HTTPClient.METHOD_POST,JSON.stringify(payload))!=OK:
		_month_finish("未能连接值房。请重新读取进度。")

func _month_finish(reason:String)->void:
	month_busy=false
	month_authorizing=false
	month_pending={}
	month_error=reason
	if not closing and page=="continuation":ui.show_page("continuation")

func _month_result(result:int,status:int,_headers:PackedStringArray,body:PackedByteArray)->void:
	if closing:return
	var reply:Variant=JSON.parse_string(body.get_string_from_utf8()) if result==HTTPRequest.RESULT_SUCCESS and status not in [403,404] else null
	if month_authorizing:
		month_authorizing=false
		if page!="continuation" or status!=200 or not reply is Dictionary or reply.get("status")!="ready" or not reply.get("grant") is String or not reply.grant:
			_month_finish("未获本次许可，未发送卷宗。仍可用本机提议。")
			return
		month_pending.grant=reply.grant
		_month_post("month",month_pending)
		return
	if reply is Dictionary and reply.get("month") is Dictionary and reply.month.get("sample")==month_sample:
		month=reply.month
		if status==200 and month_pending.op in ["act","save","load","undo"]:cue("paper",-12.)
		_month_finish("")
		return
	var msg:String="未收到有效回执，请重新读取本页。"
	if month_pending.get("op")=="live":msg="先前的请求可能已计费，未自动重发。请先重读本页。"
	_month_finish(str(reply.get("error",msg)) if reply is Dictionary else msg)

func select_study(args:PackedStringArray)->void:
	for edition in [1,2,3,4]:
		if "--margin-%d"%edition in args:
			study=edition
			tide_trial=study==4 and "--tide-trial" in args
			if study==4 and not tide_trial:
				if "--works-trial" in args:site_trial="works"
				elif "--hall-trial" in args:site_trial="hall"
				elif "--cape-trial" in args:site_trial="cape"
			slot=("test_" if test else "")+"margin_v%d"%study+("_tide" if tide_trial else ("_"+site_trial if site_trial else ""))
			if study==4:
				for id in ["A","B","C"]:
					if "--council-"+id in args:
						shift_id=id
						slot=("test_" if test else "")+"margin_v4_council"+id
						break

func world_port()->int:
	if test:return 47929
	if study==4:return 47847
	return 47844 if study else 47843

var visual_level:=2
const VISUAL_OPTIONS=["流畅","均衡","精细"]
const VISUAL_FILE="user://visual14.cfg"

func visual_title()->String:
	return "F8   /   "+( ["Economy","Balanced","Fine detail"][visual_level] if language.english else "画面 · "+VISUAL_OPTIONS[visual_level])

func cycle_visual()->void:
	visual_level=(visual_level+1)%3
	field.town.set_atmosphere(visual_level)
	if not test:
		var prefs:=ConfigFile.new()
		prefs.set_value("graphics","coast",visual_level)
		prefs.save(VISUAL_FILE)
	if page=="pause":ui.show_page(page)
	elif not page:ui.notice(visual_title(),1.9)

func _ready() -> void:
	add_child(language)
	add_child(access)
	if not test:
		var prefs:=ConfigFile.new()
		if prefs.load(VISUAL_FILE)==OK:
			var v=prefs.get_value("graphics","coast",2)
			if v is int:visual_level=clampi(v,0,2)
	field.town.set_atmosphere(visual_level)
	add_child(field)
	field.visible=false
	select_study(OS.get_cmdline_user_args())
	if not language.english:DisplayServer.window_set_title("灰港  /  第十三声钟     •     轮值官"+("  ·  页边 V%d"%study if study else ""))
	get_tree().auto_accept_quit=false
	var layer:=CanvasLayer.new()
	add_child(layer)
	add_child(sounds)
	add_child(score)
	layer.add_child(ui)
	ui.init(self)
	add_child(month_req)
	month_req.request_completed.connect(_month_result)
	add_child(req)
	req.timeout=110
	req.request_completed.connect(_returned)
	tick_at=Time.get_ticks_msec()
	open("boot")
	send({})
	if test and "--watch-drive" in OS.get_cmdline_user_args():
		var driver=load("res://watch09/play.gd").new()
		add_child(driver)
		driver.call_deferred("run",self)

func _notification(what:int) -> void:
	if what==NOTIFICATION_APPLICATION_FOCUS_OUT and not test:
		focused=false
		resume_look=looking
		release_mouse()
	elif what==NOTIFICATION_APPLICATION_FOCUS_IN:
		focused=true
		tick_at=Time.get_ticks_msec()
		if resume_look:capture_mouse()
		resume_look=false
	elif what==NOTIFICATION_WM_CLOSE_REQUEST:quit_game()

func cue(kind:String,volume:float=-7.)->void:
	if silent or not sounds.room:return
	var voice=sounds.pool[sounds.next]
	sounds.next=(sounds.next+1)%sounds.pool.size()
	voice.volume_db=volume
	voice.stream=sounds.buffers[kind]
	voice.play()

func footsteps(dt:float)->void:
	var stride:=field.feet.distance_to(old_feet)
	old_feet=field.feet
	if stride<1.:strides+=stride
	if strides>1.58:
		cue("step",-19. if field.crouched else -10.)
		strides=0.
	if field.feet.y < -56:
		tide_in-=dt
		if tide_in<=0.:
			cue("rush",-10.)
			tide_in=4.

func quit_game()->void:
	if closing:return
	closing=true
	score.stop_all()
	archive.clear()
	if sounds.room:sounds.silence()
	if is_instance_valid(film) and film.audio:film.audio.silence()
	release_mouse()
	if not busy and not data.is_empty():send({"type":"release"})
	# Allow the audio mixer to release the last in-flight WAV voices.
	await get_tree().create_timer(.28).timeout
	get_tree().quit()

func release_mouse()->void:
	yard.armed_until=0
	if looking:
		looking=false
		if not test:Input.mouse_mode=Input.MOUSE_MODE_VISIBLE

func capture_mouse()->void:
	if not active or not focused or closing or page:return
	looking=true
	# Automation feeds viewport events without taking over the desktop pointer.
	if not test:Input.mouse_mode=Input.MOUSE_MODE_CAPTURED

func toggle_cursor()->void:
	if looking:release_mouse()
	else:capture_mouse()

func choose_pace(speed:int)->void:
	if page!="clock":return
	# Settle any residual time at the previous rate before changing the gear.
	if not busy:send({"type":"pulse"})
	open("")
	pace=speed
	cue("tap")

func skip_to_event()->void:
	if page=="clock" and data.boundary:
		send({"type":"chime","until":data.boundary.kind})

func check_sight(dt:float)->void:
	if data.turn or data.marks.size()!=3 or data.tail.stage>=4 or not field.observing_noah():
		sight_time=0.
		return
	sight_time+=dt
	if sight_time>=.85 and not busy:
		sight_time=0.
		send({"type":"observe","stage":int(data.tail.stage)})

func frozen()->bool:
	if page in ["voice","friends"] or busy and sent.get("type") in ["voice","friends"]:return true
	if page in wards.PAGES or (busy and sent.get("type","")=="ward"):return true
	if lodgings.inside(self) or page in lodgings.BUSINESS or (busy and sent.get("type","")=="lodging"):return true
	if page in ["council","continuation","samples","access","hours","travel"]:return true
	return not active or not focused or page in ["clock","pause","restart","saves","archive","ai","offline","boot","menu","film","credits"] or (page=="margin" and data.get("route")) or closing or (busy and (sent.get("free",false) or sent.get("type") in ["ending","subq","rewind","bookmark"]))

func _process(dt:float)->void:
	score.tick(self,dt)
	ui.sv.frame(dt)
	if field.built:
		var warm:=Vector2.INF
		if page=="travel" and Plan.STOPS.has(travel):warm=Plan.STOPS[travel]
		elif page=="voice" and ui.sv.stage=="travel":
			var dest:Dictionary=ui.sv.spot(ui.sv.preview)
			if dest:warm=Vector2(dest.x,dest.z)
		field.wardrobe.anticipate(warm,field.positions)
	var now:=Time.get_ticks_msec()
	var delta:=maxi(0,now-tick_at)
	tick_at=now
	if not closing and sounds.room and stop_audio!=(frozen() or silent):
		stop_audio=frozen() or silent
		sounds.set_hold(stop_audio)
	if not frozen():
		elapsed+=delta
		visual_ms+=delta*pace
		if pace>1 and data.boundary:visual_ms=mini(visual_ms,int(data.boundary.atMs))
		var clock_ms:=visual_ms
		if tower_minute!=int(clock_ms/60000):
			field.town.set_clock(clock_ms)
			var hour:=int(clock_ms/3600000)%24
			var night:=hour>=18 or hour<6
			if field.town.night!=night:field.town.set_night(night)
			tower_minute=int(clock_ms/60000)
		if not field.walkers.legs.is_empty():field.walkers.advance(field,visual_ms)
		yard.tick(self)
		works.tick(self)
		if page=="":
			field.winded=data.get("lamp",{}).get("body",0)>=80
			if looking:field.walk(dt,pace)
			else:field.tick(dt,pace)
			footsteps(dt)
			if field.zone()!=data.where and not busy:send({"type":"step"})
			if looking:check_sight(dt)
		else:
			field.tick(dt)
			if page=="door":
				for knock in [.79,1.25,1.71]:
					if knock_time<knock and knock_time+dt>=knock:cue("stamp",-3.)
				knock_time+=dt
				if not field.knocking():open("report")
		if page=="":ui.tick()
	ui.tick_notice(dt)
	# Keep the local window's five-second lease while the council clock is paused.
	if not busy and not data.is_empty() and not closing:
		var interval:=3500 if page in ["council","continuation","samples"] else (155 if pace>1 or yard.nearby(self) else 1100)
		if now-last_pulse>interval:send({"type":"pulse"})

func send(cmd:Dictionary)->void:
	if cmd.get("type")=="talk" and cmd.get("free",false) and language.english:
		cmd=cmd.duplicate()
		cmd.lang="en"
	if busy:
		if sent.get("type")=="pulse" or sent.get("type")=="step":queued=cmd
		elif cmd.get("type")!="step":ui.notice("上一笔还在登记。")
		return
	var key:String=cmd.get("type","")
	var shift_live:bool=key=="council" and cmd.get("mode","")=="live"
	if shift_live and not shift_grant:
		if test or page!="council" or not data.get("council",{}).get("available",false):return
		busy=true
		sent={"type":"shift_consent"}
		req.timeout=25.
		var entry={"slot":slot,"mode":"council","policy":"greyhaven-preview-1","accepted":true}
		var url_entry="http://127.0.0.1:%s/entry"%world_port()
		if req.request(url_entry,access.headers(),HTTPClient.METHOD_POST,JSON.stringify(entry))!=OK:
			shift_failed("未能取得本次授权，未发送档案。")
		return
	req.timeout=255. if shift_live else 110.
	if key in ["step","search","observe","letter","yard","tide","works","cape","bookmark","ward","voice","friends"]:
		cmd.x=field.feet.x
		cmd.z=field.feet.y
	busy=true
	sent=cmd
	last_pulse=Time.get_ticks_msec()
	sent_elapsed=elapsed
	var obj:={"window":window_id,"slot":slot,"elapsed":elapsed}
	if shift_live:
		obj.grant=shift_grant
		shift_grant=""
	if key=="subq":obj.grant=archive.take_grant()
	if pace>1:obj.rate=pace
	if not lodgings.inside(self) and yard.nearby(self):obj.motion=yard.motion(self)
	if not data.is_empty():obj.revision=int(data.revision)
	if key in ["release","pulse"]:obj[key]=true
	elif key:obj.cmd=cmd
	if cmd.get("free",false):ui.reply_status()
	if key=="ending":ui.notice("正在整理见证者的手记……",75.)
	var url:="http://127.0.0.1:%s/world"%world_port()
	if req.request(url,access.headers(),HTTPClient.METHOD_POST,JSON.stringify(obj))!=OK:
		if shift_live:
			reread_shift()
			return
		if key=="council":
			shift_failed("会商未送达。可以选择已录答卷。")
			return
		if key=="subq":
			busy=false
			archive.failed(self,"服务未响应。仍可手动核账。")
		else:connection("无法连接灰港服务。")

func shift_failed(message:String)->void:
	busy=false
	shift_grant=""
	queued={}
	data.error=message
	if page=="council":ui.show_page("council")

func shift_locked()->bool:
	return page=="council" and busy and sent.get("type","") in ["council","shift_consent","shift_read"]

func reread_shift()->void:
	# A lost receipt may already have committed. Never replay a command or grant.
	var waiting:bool=sent.get("type")=="shift_read"
	shift_grant=""
	queued={}
	sent={"type":"shift_read"}
	busy=true
	if waiting:
		await get_tree().create_timer(3.).timeout
		if closing:return
	else:ui.show_page("council")
	req.timeout=8.
	var body:={"window":window_id,"slot":slot,"elapsed":elapsed}
	var url:="http://127.0.0.1:%s/world"%world_port()
	if req.request(url,access.headers(),HTTPClient.METHOD_POST,JSON.stringify(body))!=OK:
		connection("暂时无法核对本机进度。重新连接只会读取案卷，不会再次请求推演。")

func connection(message:String)->void:
	busy=false
	queued={}
	if closing:return
	active=false
	data={}
	open("offline")
	ui.notice(message,9.)

func _returned(result:int,status:int,_headers:PackedStringArray,body:PackedByteArray)->void:
	if closing:return
	busy=false
	var res=JSON.parse_string(body.get_string_from_utf8()) if result==HTTPRequest.RESULT_SUCCESS else null
	if sent.get("type")=="shift_consent":
		queued={}
		if page!="council" or status!=200 or not res is Dictionary or res.get("status")!="ready" or not res.get("grant") is String or not res.grant:
			shift_failed("暂时无法确认模型，未发送全镇档案。仍可使用本地回放。")
			return
		shift_grant=res.grant
		send({"type":"council","mode":"live"})
		return
	var reading:bool=sent.get("type")=="shift_read"
	if reading or (sent.get("type")=="council" and sent.get("mode")=="live"):
		# The local service holds the slot until it commits or rejects the paid request.
		if reading and status==409 and res is Dictionary and res.get("error")=="正在结算，请稍后。" and Time.get_ticks_msec()-last_pulse<260000:
			reread_shift()
			return
		if not res is Dictionary or not res.has("nowMs") or not res.has("revision") or not res.get("council") is Dictionary or res.council.get("case")!=shift_id:
			if reading:connection("本机进度尚未确认。请重新连接读取案卷，先前的请求可能已计费。")
			else:reread_shift()
			return
		last_pulse=Time.get_ticks_msec()
		if reading and not res.council.get("active",""):
			res.error="本机未采用实时提议。先前的请求可能已计费，仍可选择本地回放。"
	if not res is Dictionary or not res.has("nowMs"):
		if sent.get("type")=="council":
			shift_failed("未收到有效回执。离开后重新查看本班进度。")
			return
		if sent.get("type")=="subq":
			queued={}
			archive.failed(self,"没有收到核准回执。可以继续手动核账。")
			return
		if test:print("request diagnostic ",result," ",status," ",str(res).left(150))
		connection(res.get("error","无法读取案卷。") if res is Dictionary else "本地服务未连接。请运行 Chinese.cmd 重新启动。")
		return
	var key:String=sent.get("type","")
	var pending:=queued
	queued={}
	visual_ms=int(res.nowMs)+(elapsed-sent_elapsed)*(1 if res.get("stopped") else pace)
	if res.has("correctFooting") and field.built:
		field.stand(Vector2(res.correctFooting[0],res.correctFooting[1]))
	if res.get("pulse",false):
		data.nowMs=res.nowMs
		if res.has("fatigue") and data.has("lamp"):
			data.lamp.body=res.fatigue.body
			data.lamp.mind=res.fatigue.mind
		if res.has("yard"):data.yard=res.yard
		if res.has("margin") and res.margin!=data.get("margin",{}):
			data.margin=res.margin
			ui.refresh_margin()
		if res.has("ai") and res.ai!=data.get("ai",{}):
			data.ai=res.ai
			ui.refresh_service()
		if res.get("boundary"):
			var next:bool=res.boundary.kind!=data.boundary.kind
			data.boundary=res.boundary
			if page=="clock":
				if next:ui.show_page("clock")
				else:ui.watch_face.refresh(visual_ms)
		if pending:send(pending)
		return
	if page in ["continuation","samples"] and key=="pulse":
		data=res
		return
	var old:=data
	data=res
	if key=="council" or reading:
		if data.get("conflict",false):data.error="时辰或手续已变，请重新查看。"
		if status==200 and not data.get("error",""):cue("stamp")
		if field.built:refresh_field()
		if page=="council":ui.show_page("council")
		return
	if key=="subq":
		archive.complete(self,status)
		return
	if key in ["bookmark","rewind"]:
		var ok:bool=status==200 and not data.get("conflict",false)
		if key=="bookmark" or not ok:
			saves.received(self,ok)
			return
		reset_playback()
		begin()
		ui.notice("已读档。要撤回这次读取，可在存档中选择「上次读档前」。",5.)
		return
	if data.has("margin") and old.get("margin",{})!=data.margin:
		if key=="margin" and page=="margin":ui.margin_page.enter(data.margin)
		ui.refresh_margin()
	if data.get("stopped","") or old.get("turn",0)!=data.turn:pace=1
	var complete:bool=not data.turn and old.get("tail",{}).get("stage",4)<4 and data.tail.stage==4
	if complete:pace=1
	# A confirmed map ride installs the new snapshot before the camera warp.
	# Do not create a fresh crowd at the departed location in between.
	if field.built:refresh_field(key=="travel" and not data.conflict and not data.get("ejected",false) and data.where in Plan.STOPS)
	if key!="pulse" and key!="step":ui.notice("")
	if field.built:
		tide.update(self)
		works.update(self)
		cape.update(self)
	if key and key!="restart" and not lodgings.inside(self) and yard.response(self,old):return
	if not key:
		if "--month" in OS.get_cmdline_user_args() and study==4 and not shift_id and not site_trial and not tide_trial:
			open("samples")
			return
		open("menu")
		if data.get("recoveredVolume",false):ui.notice("本机原卷无法读取，已打开独立恢复卷。原文件已保留。",9.)
		elif data.get("recovered",false):ui.notice("最近一页损坏，已恢复较早的可读记录。",9.)
		return
	if key=="friends" and not data.route:
		if status>=400 or data.get("stopped","") or data.conflict or not data.has("folio"):
			open("report" if data.turn!=old.get("turn",0) else "")
			ui.notice(data.get("error","时辰或地点变了。请翻开手记，看看谁还在当班。"),6.)
		else:ui.watch.friends.new_result(sent.op)
		return
	if key=="voice" and not data.route:
		if status>=400 or data.get("stopped","") or data.conflict or not data.has("voice"):
			open("report" if data.turn!=old.get("turn",0) else "")
			ui.notice(data.get("error","交接有变，请再看一下时间。"),5.)
		else:ui.sv.result(sent)
		return
	if key=="folio" and status<400 and not data.conflict and data.has("folio"):
		cue("paper")
		ui.watch.result(sent)
		return
	if key=="ward":
		if status>=400 or data.conflict or data.get("stopped",""):
			wards.ready=false
			open("report" if data.turn!=old.get("turn",0) else "")
			ui.notice(data.get("error","交接有变，请再看一下时间。"),5.)
		else:wards.received(self,sent)
		return
	if (status>=400 or data.conflict) and not data.get("stopped","") and not complete:
		if key=="lodging":
			open("room" if lodgings.inside(self) else "")
			ui.notice(data.get("error","交接有变，请再看一下时间。"),6.)
			return
		if key=="observe" and data.tail.stage!=sent.stage:return
		if page in ["talk","agency","ai","offers","notes","cover","chapters","hours","travel"]:ui.show_page(page)
		elif page=="listening" or data.conflict and page!="margin":open("")
		ui.notice(data.get("error","钟响了。先核对最新的见闻。"),6.)
		return
	if key=="lodging":
		lodgings.response(self,sent)
		return
	if key=="cape":
		if data.get("stopped","") or data.conflict:
			open("")
			ui.notice("钟响了。请重新核对原件。")
		else:cape.respond(self,sent.op)
		return
	if key=="works":
		if data.get("stopped","") or data.conflict:
			open("")
			ui.notice("钟响了，请核对现在的值班簿。")
		else:works.respond(self,sent.op)
		return
	if key=="tide":
		tide.respond(self,sent.op)
		return
	if sent.get("free",false):ui.accept_question(sent)
	if key=="restart":
		reset_playback()
		if shift_id:
			began=false
			begin()
		elif tide_trial or site_trial:begin()
		else:play_film(0)
		return
	if key=="travel" and not data.conflict:
		ui.sv.aim=""
		wards.pin=""
		field.warp(data.where)
	if key=="letter":cue("answer" if sent.part=="tide" else "paper")
	if key=="observe":cue("tap")
	if key=="infer":cue("answer")
	if key=="advance":cue("stamp")
	if key=="margin":
		cue("paper")
		if page in ["chapters","book"] and data.has("folio"):ui.watch.writing.refreshed()
		if page=="margin" and data.margin.edition==4 and ui.margin_page.unread(data.margin):
			ui.notice("新回执    /    "+data.margin.history.back().title)
	var changed:bool=old.get("turn",-1)!=data.turn or old.get("knock","")!=data.knock
	var old_table:Dictionary=old.get("folio",{}).get("friends",{}).get("table",{})
	var new_table:Dictionary=data.get("folio",{}).get("friends",{}).get("table",{})
	if new_table and old_table and new_table.status!=old_table.status and not changed and not key in ["chime","rewind"]:
		ui.notice(new_table.status+"    ·    J",6.)
	if data.has("bell") and data.bell.delivered and not data.bell.read and not old.get("bell",{}).get("delivered",false):
		ui.notice("小钟的回话已送到档案馆。按 J 查看口信。",5.)
	if key=="readBell":
		cue("paper")
		open("thread")
	elif key=="ai":
		if page=="ai":back()
		else:ui.refresh_service()
	elif key=="pulse" and not changed and not complete and not data.get("stopped",""):
		# Mail and dialogue can arrive while reading the book or writing a question.
		# Never switch the player to the conversation that produced the reply.
		if data.has("folio") and page in ["notes","agency","offers","cover","chapters","history"] and (old.get("folio",{}).get("tasks",[])!=data.folio.tasks or old.get("folio",{}).get("warning",{})!=data.folio.warning):
			ui.show_page(page)
		elif data.has("folio") and not page and old.get("folio",{}).get("lesson",[])!=data.folio.lesson:ui.show_page("")
		elif page=="clock":
			if old.boundary!=data.boundary:ui.show_page("clock")
			else:ui.watch_face.refresh(visual_ms)
		elif page=="thread" and old.get("bell",{})!=data.get("bell",{}):ui.show_page("thread")
		elif page=="talk" and (old.chat!=data.chat or old.suggestion!=data.suggestion or old.visit!=data.visit or old_table!=new_table):
			ui.show_page("talk")
		elif page=="agency" and old.get("agency",{})!=data.get("agency",{}):
			ui.show_page("agency")
		elif old.get("ai",{})!=data.get("ai",{}):ui.refresh_service()
	elif data.knock and not old.get("knock","") and data.turn==1:
		knock_time=0.
		open("door")
		field.play_knock(data.knock)
	elif data.route:
		open("credits")
	elif complete:
		cue("bell",-13.)
		if page in ["","clock","book","travel"]:open("deduce")
		else:ui.notice("交接手续已办完。按 B 比对记录。",5.)
	elif (key=="chime" or data.get("stopped","")) and not changed:
		open("")
		var stop:String=data.get("stopped",sent.get("until",""))
		ui.notice({"tableReply":new_table.get("status",""),"tableEnd":new_table.get("status",""),"tableHost":"格蕾丝已到北堤酒馆。","tableWorker":"克莱尔回到后柜了。","tableSupper":"夜校散课。去北堤酒馆收桌，按 J 翻开这件事。","tableLast":"还剩五分钟可以开始收桌。","fileReady":"存根已备妥。回馆按 R 领取。","bellPost":"小钟的回话已送到档案馆。按 J 查看口信。","lastCall":"九点三十八分。距封袋还剩三分钟。","visit":"约见还有六分钟。","shiftStart":"厂车已经开走。","shiftEnd":"工厂下班了。","deskClosing":"值房五分钟后收班。按 R 查看回音。","deskOpening":"值房开门了。按 R 查看昨日积压的回音。","hearingCall":"复查快截止了。按 C 看路程，另留六分钟问本人。" if data.has("folio") else "还有八分钟。按 G 看是谁要你替他出面。","marginBell":"交接的钟响了。按 G 查看页边回执。"}.get(stop,"已恢复正常走时。"))
	elif key=="respond" and sent.choice=="listen" and talking:
		open("talk")
	elif changed or key in ["wait","case","search","advance","ledger","respond"]:
		open("report")
	elif key=="letter":
		if data.marks.size()==3:open("report")
		else:ui.letter_update()
	elif key=="observe":
		ui.notice(data.traces.back().text,6.)
	elif key=="agency":
		if page=="agency":
			if data.has("folio"):
				ui.watch.pick(sent.id)
				if ui.watch.get_task(sent.id).get("status","")=="open":ui.notice("交接已登记。")
			ui.show_page("agency")
		cue("paper")
	elif key=="infer":open("book")
	elif key in ["talk","confirm","cancel"]:
		if page=="talk" and talking==sent.id:open("talk")
	elif key=="travel":open("agency" if travel_from_mail and page=="travel" else "")
	if pending and not changed:send(pending)

func reset_playback()->void:
	ui.sv.reset()
	ui.watch.reset()
	wards.reset()
	lodgings.reset()
	score.stop_all()
	archive.clear()
	ui.seen_echoes.clear()
	ui.margin_page=ui.MarginPage.new()
	ui.mail_id=""
	ui.echo_id=""
	ui.reading_echoes=false
	pace=1
	active=false
	began=false
	tower_minute=-1
	route_start=Vector2.INF
	route_goal=Vector2.INF
	waypoint=Vector2.INF
	knock_time=0.
	if field.built:field.stop_knock()
	if sounds.room:
		sounds.reset()
		stop_audio=false
	visual_ms=int(data.nowMs)

func refresh_field(moving:=false)->void:
	field.update_state(data,moving)
	field.town.show_letter(data.turn==0 and data.marks.size()<3)

func play_film(index:int)->void:
	repeat_inside=active
	open("film")
	field.visible=false
	ui.visible=false
	film=load("res://prologue09/prologue.gd").new()
	add_child(film)
	film.finished.connect(finish_film,CONNECT_ONE_SHOT)
	film.start(index)

func finish_film()->void:
	film.audio.silence()
	film.queue_free()
	film=null
	ui.visible=true
	if repeat_inside:
		field.visible=true
		open("pause")
	else:begin()

func begin()->void:
	if not sounds.room:
		sounds.build()
		sounds.room.volume_db=-14.
		sounds.reset()
	if not field.built:
		field.build()
	cape.build(self)
	works.build(self)
	refresh_field()
	field.visible=true
	field.warp(data.where)
	field.stand(Vector2(data.body.x,data.body.z))
	yard.build(self)
	tide.build(self)
	prepare_directions()
	field.tick(0.)
	active=true
	tick_at=Time.get_ticks_msec()
	open("credits" if data.route else "")
	if shift_id and not data.route and not began:open("council")
	if not began and site_trial=="cape" and cape.active(self):
		cape.pin(self)
		ui.notice("借绳单从哪儿来？按 Q 转向，F 查验。    ·    L 收起蓝线",6.)
	elif not began and site_trial in ["works","hall"] and works.active(self) and not tide.pinned and not yard.pinned:
		works.pinned=true
		ui.notice(works.intro(self),7.)
	if not began and tide_trial and tide.active(self):
		tide.pinned=true
		if not data.tide.stage:ui.notice("诺拉的封件到了。先按 Q 朝向测标台，走到尺前再按 Q、F 查读。",7.)
	if not began and not data.turn and not data.marks:ui.notice("托马斯，我亲手替你扶过棺。谁还会写信给你？",6.)
	began=true

func open(which:String)->void:
	if which=="" and lodgings.inside(self):which="room"
	if which=="room" and data.get("lamp",{}).get("prompt"):which="dream"
	if which=="lodgings" and yard.inside(self):
		ui.notice("先离开分拣侧院。")
		return
	if page=="voice" and which!="voice":ui.sv.leave()
	if page=="access" and which!="access":access.leave()
	if (which in wards.PAGES or which in ["map","travel","agency","book","deduce","margin","clock","overlook","talk","notes","thread","cases","tide","works","listening","copy","cape"]) and yard.inside(self):
		ui.notice("先回到街上。侧院里可以按 Esc 暂停。")
		return
	release_mouse()
	sight_time=0.
	if which and which!="clock":pace=1
	if which=="agency" and page not in ["travel","agency"]:ui.start_mail()
	if which=="margin":ui.margin_page.enter(data.margin)
	if page=="overlook":
		field.cam.current=true
		field.distant_view=false
		field.town.set_night(field.town.night)
		field.tick(0.)
	if which=="overlook":
		field.distant_view=true
		field.tick(0.)
	if page=="listening" and which!="listening":works.release(self)
	if page=="works" and which!="works":works.portrait(self,false)
	if which=="works" and page!="works":works.portrait(self,true)
	if page=="tide" and which!="tide":tide.portrait(self,false)
	if which=="tide" and page!="tide":tide.portrait(self,true)
	ui.watch.enter(which,page)
	ui.watch.timepiece.from_page(which,page)
	page=which
	lodgings.page_change(self,which)
	if which in ["book","notes","letter","map","agency","margin"]:cue("paper",-12.)
	if which=="notes":notes_page=0
	if which!="talk":talking=""
	if field.built:field.speaking("otto" if which=="works" else ("ada" if which=="tide" else talking))
	if (which=="lodgings" or data.has("folio") and which in ["travel","hours","clock"]) and wards.enabled(self):
		wards.ready=field.feet.distance_to(Vector2(data.body.x,data.body.z))<=.08 and absf(visual_ms-data.nowMs)<400.
		if not wards.ready:send({"type":"ward","op":"sync"})
	ui.show_page(which)
	if not which:capture_mouse()

func back()->void:
	if ui.watch.cancel():return
	if page=="primer":
		open("agency")
		return
	if wards.back(self):return
	if lodgings.back(self):return
	if page=="access":
		if access.waiting in ["clear","save","use","default"]:return
		open(access.prior)
		return
	if page=="continuation":
		continuation.back(self)
		return
	if page=="samples":
		open("menu")
		return
	if shift_locked():return
	if page=="saves":
		saves.back(self)
		return
	if page=="archive":
		archive.back(self)
		return
	if page in ["offline","boot","film","menu"]:return
	if page=="door":
		field.stop_knock()
		open("report")
		return
	if page=="clock":
		open("")
		return
	if page=="credits":
		open("menu")
		active=false
		return
	if page=="margin" and data.route:
		open("credits")
		return
	if page in ["restart","ai"]:
		open("pause" if active else "menu")
		return
	if page=="travel":
		open("agency" if travel_from_mail else "map")
		return
	open("pause" if page=="" else "")

func contact()->void:
	var id:=field.target_id()
	if id.is_empty():
		ui.notice("靠近并看向一个人，再开口。")
		return
	if wards.approach(self,id):return
	if id=="noah" and data.tail.stage in [1.,2.,3.]:
		ui.notice("他还在办事。看向他会自动记下细节，也可按 C 拨表等候。")
		return
	talking=id
	open("talk")

func in_reach()->bool:
	return not data.turn and data.marks.size()<3 and field.zone()=="desk" and field.feet.distance_to(SEAL)<3.25

func observe()->void:
	if cape.observe(self) or works.observe(self) or tide.observe(self) or yard.observe(self):return
	if wards.observe(self):return
	if in_reach():open("letter")
	elif data.cases:open("cases")
	elif data.marks.size()==3 and data.tail.stage<4 and field.tail_status().distance<4.5:
		ui.notice("靠近看清交接时会自动记录。按 C 可以等候交接副联。")
	elif field.zone()=="desk" and not data.turn and data.marks.size()<3:ui.notice("靠近桌上的信。按 Q 转向。")
	elif field.zone() not in data.inspected:send({"type":"search"})
	else:ui.notice("这处已经记过了。按 J 翻看见闻。")

func point_at()->Vector2:
	if ui.sv.aim and ui.sv.goal().is_finite():return ui.sv.goal()
	if wards.pin and wards.enabled(self):return wards.goal(self)
	if cape.pinned and cape.active(self):return cape.goal(self)
	if works.pinned and works.active(self):return works.target(self)
	if tide.pinned and tide.active(self):return tide.target(self)
	if yard.pinned and data.get("yard",{}).get("active",false):return yard.goal(self)
	if data.get("folio",{}).get("tracked",""):
		var flagged:Vector2=ui.watch.tracked_goal()
		if flagged.is_finite():return flagged
	if data.get("lamp",{}).get("plan") and data.turn>=2 and data.turn<7:
		var pin:Dictionary=data.lamp.plan
		if pin.place==data.where:return field.positions.get(pin.get("actor",pin.id),Plan.STOPS[pin.place])
		return Plan.STOPS[pin.place]
	if not data.turn:
		if data.marks.size()<3:return SEAL
		if data.tail.stage<4:
			var status:=field.tail_status()
			return Vector2(status.x,status.z)
		if not data.order:return Vector2.INF
	if data.turn==1 and data.deadline.kind!="receipt" and data.where=="east" and field.people.get("noah",{}).get("story",false):
		return field.positions.noah
	if data.turn<=1:return Plan.STOPS.east if data.deadline.kind!="receipt" else Vector2.INF
	if has_appointment():
		if data.visit.local:return field.positions.get(data.visit.actorId,Plan.STOPS[data.visit.place])
		return Plan.STOPS[data.visit.place]
	if data.get("lamp",{}).get("filed",false):
		return Plan.STOPS.desk if data.turn==6 else wards.points.stairs
	var lead:Dictionary=data.get("guide",{})
	if lead.get("id",""):
		if lead.place==data.where:return field.positions.get(lead.id,Plan.STOPS[lead.place])
		return Plan.STOPS[lead.place]
	if data.turn==2 and data.visit and data.visit.status not in ["heard","checked"]:
		if data.visit.local:return field.positions.get(data.visit.actorId,Plan.STOPS[data.visit.place])
		return Plan.STOPS[data.visit.place]
	if data.turn in [2.,7.]:return Plan.STOPS.desk
	return Vector2.INF

func has_appointment()->bool:
	if not data.has("lamp") or data.turn!=2 or not data.visit:return false
	var visit:Dictionary=data.visit
	return visit.status in ["pending","deferred"] and visual_ms<visit.get("expiresAtMs",0) and visit.place in Plan.STOPS

# Build once, after all permanent foreground obstacles have been placed and
# before the watch is running. Closing or permitting the yard only changes
# its own cells. The first trip must not survey the whole town in a live frame.
func prepare_directions()->void:
	if map_built:return
	directions.region=Rect2i(-81,-100,181,174)
	directions.diagonal_mode=AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	directions.update()
	for x in range(-81,100):
		for z in range(-100,74):
			if not field.town.can_walk(Vector2(x,z)):directions.set_point_solid(Vector2i(x,z))
	map_built=true

# Guide the player to the next visible turn or doorway, without giving
# control of their movements to the quest. Reuse the survey collision grid.
func bearing()->Vector2:
	var goal:=point_at()
	var avoid:bool=yard.restricted and not yard.lane(field.feet) and not yard.armed()
	if field.feet==route_start and goal==route_goal and avoid==bypass_yard:return waypoint
	if not goal.is_finite() or not field.town.occludes(field.feet,goal) and not (avoid and yard.crosses(field.feet,goal)):return goal
	if avoid==bypass_yard and waypoint.is_finite() and goal.distance_to(route_goal)<1.2 and field.feet.distance_to(route_start)<1.25 and field.feet.distance_to(waypoint)>1. and not (avoid and yard.crosses(field.feet,waypoint)):return waypoint
	if not map_built:prepare_directions()
	if avoid!=bypass_yard:
		bypass_yard=avoid
		for x in range(floori(yard.bounds.position.x),ceili(yard.bounds.end.x)+1):
			for z in range(floori(yard.bounds.position.y),ceili(yard.bounds.end.y)+1):
				var p:=Vector2(x,z)
				directions.set_point_solid(Vector2i(x,z),not field.town.can_walk(p) or (avoid and yard.bounds.grow(.05).has_point(p)))
	var start:=Vector2i(field.feet.round())
	if avoid and yard.bounds.grow(.05).has_point(Vector2(start)):
		start=Vector2i((field.feet+field.feet.direction_to(yard.bounds.get_center())*-.85).round())
	var path:=directions.get_point_path(start,Vector2i(goal.round()),true)
	route_goal=goal
	route_start=field.feet
	waypoint=Vector2.INF if avoid and yard.crosses(field.feet,goal) else goal
	for n in range(path.size()-1,0,-1):
		if not field.town.occludes(field.feet,path[n]) and not (avoid and yard.crosses(field.feet,path[n])):
			waypoint=path[n]
			break
	return waypoint

func book()->void:
	if data.has("folio"):ui.watch.writing.reset()
	if data.get("lamp",{}).get("filed",false):
		open("filed")
		return
	open("deduce" if data.turn==0 and data.tail.stage==4 and not data.inferred else "book")

func switch_language()->void:
	language.activate(not language.english)
	ui.show_page(page)

func _input(event:InputEvent)->void:
	if event is InputEventKey and event.keycode==KEY_F8 and event.pressed and not event.echo and (page=="pause" or (not page and active)) and not closing:
		get_viewport().set_input_as_handled()
		cycle_visual()
		return
	if page in ["talk","overlook"] and data.has("folio") and event is InputEventKey and event.keycode==KEY_ESCAPE and event.pressed and not event.echo and ui.get_viewport().gui_get_focus_owner() is LineEdit:
		get_viewport().set_input_as_handled()
		ui.watch.cancel()
		return
	if page in ["menu","pause","samples"] and event is InputEventKey and event.keycode==KEY_F2 and event.pressed and not event.echo:
		get_viewport().set_input_as_handled()
		switch_language()
		return
	if not active or not focused or page or closing:return
	if event is InputEventKey and event.keycode==KEY_TAB and event.pressed and not event.echo:
		toggle_cursor()
		get_viewport().set_input_as_handled()
	elif event is InputEventMouseMotion and looking:
		field.look(event.relative)
		get_viewport().set_input_as_handled()

func _unhandled_input(event:InputEvent)->void:
	if page in ["continuation","samples","access"]:
		if event is InputEventKey and event.pressed and not event.echo and event.keycode==KEY_ESCAPE:
			back()
			get_viewport().set_input_as_handled()
		return
	if (not active and page not in ["restart","ai","saves"]) or page=="film":return
	if event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT and not page and event.pressed:
		if not looking:capture_mouse()
		elif field.target_id():contact()
		else:observe()
		return
	if not event is InputEventKey or not event.pressed or event.echo:return
	if page=="voice":
		match event.keycode:
			KEY_ESCAPE,KEY_Z:back()
			KEY_ENTER,KEY_KP_ENTER:ui.sv.action()
			KEY_J:open("notes")
			KEY_C:open("hours")
		get_viewport().set_input_as_handled()
		return
	if event.keycode==KEY_Z and page in ["","notes","map","book","report","talk"] and data.has("voice") and not get_viewport().gui_get_focus_owner() is LineEdit:
		ui.sv.enter()
		get_viewport().set_input_as_handled()
		return
	if page=="council":
		if shift_locked():return
		if event.keycode in [KEY_ESCAPE,KEY_U]:back()
		elif data.council.active and event.keycode==KEY_R:open("agency")
		elif data.council.active and event.keycode==KEY_G:open("margin")
		return
	if event.keycode==KEY_ESCAPE:
		back()
		return
	if ui.get_viewport().gui_get_focus_owner() is LineEdit:return
	if data.has("folio") and page in ["","book","chapters","map","notes","agency","offers","history","primer","thread","report","hours","cover","overlook","margin","clock"] and not yard.inside(self):
		var keys:={KEY_M:"map",KEY_T:"overlook",KEY_J:"notes",KEY_R:"agency",KEY_G:"offers",KEY_C:"clock",KEY_N:"lodgings"}
		if event.keycode==KEY_B:
			if page=="book":back()
			else:book()
			return
		if keys.has(event.keycode):
			if page==keys[event.keycode] or (page=="hours" and event.keycode==KEY_C):back()
			else:open(keys[event.keycode])
			return
	if event.keycode==KEY_I and page in ["","map","notes","streets","threshold","waterbook"] and wards.enabled(self):
		if page=="streets":back()
		else:wards.directory(self)
		return
	if page in wards.PAGES and event.keycode in [KEY_F,KEY_E,KEY_ENTER]:
		if page=="neighbour":back()
		return
	if not ui.get_viewport().gui_get_focus_owner() is LineEdit and lodgings.key(self,event.keycode):return
	if event.keycode==KEY_L and page in ["","margin","map"] and cape.active(self):
		cape.toggle(self)
		return
	if event.keycode==KEY_K and page in ["","margin"] and works.active(self):
		works.toggle(self)
		return
	if event.keycode==KEY_H and page in ["","margin"] and tide.active(self):
		tide.toggle(self)
		return
	if data.has("yard") and page=="" and event.keycode==KEY_CTRL:
		field.set_crouched(not field.crouched)
		return
	if data.has("yard") and page=="" and event.keycode==KEY_X:
		yard.accept_risk(self)
		return
	if data.has("yard") and page=="" and event.keycode==KEY_Y:
		yard.sign_up(self)
		return
	if event.keycode==KEY_V and page in ["","margin","offers"] and data.get("yard",{}).get("active",false):
		yard.toggle(self)
		return
	var from_agency:bool=page=="agency" and data.get("margin",{}).get("edition",0)==4
	if event.keycode==KEY_G and data.has("margin") and (from_agency or page in ["","book","notes","report","credits","margin"] or page=="tide" and data.tide.stage==3 or page=="works" and data.works.stage==3 or page=="cape" and data.cape.choice):
		if ui.get_viewport().gui_get_focus_owner() is LineEdit:return
		if page=="margin":back()
		elif data.margin.edition or not data.margin.closed:open("margin")
		return
	if page in ["report","book","thread"] and event.keycode==KEY_J and not data.route:
		open("notes")
		return
	if page:
		if page=="margin" and not data.route:
			if event.keycode==KEY_C:open("clock")
			elif event.keycode==KEY_M:open("map")
			elif event.keycode==KEY_R and data.margin.edition==4:open("agency")
			return
		if page=="clock" and event.keycode==KEY_C:back()
		elif page in ["report","book","notes"] and event.keycode==KEY_C:open("clock")
		if page=="overlook" and event.keycode==KEY_T:back()
		if page=="agency" and event.keycode==KEY_R:back()
		elif page=="notes" and event.keycode==KEY_R:open("agency")
		if (page=="map" and event.keycode==KEY_M) or (page=="notes" and event.keycode==KEY_J) or (page=="pause" and event.keycode==KEY_P):back()
		return
	match event.keycode:
		KEY_U:
			if shift_id and not yard.inside(self):open("council")
		KEY_C:open("clock")
		KEY_M:open("map")
		KEY_T:open("overlook")
		KEY_J:open("notes")
		KEY_R:open("agency")
		KEY_E:contact()
		KEY_F:observe()
		KEY_B, KEY_SPACE:book()
		KEY_P:open("pause")
		KEY_Q:
			if ui.sv.point():return
			if wards.aim(self):return
			if not wards.pin and (cape.aim(self) or works.aim(self) or tide.aim(self)):return
			var p:=bearing()
			if p.is_finite() and p.distance_to(field.feet)>.05:
				var dir:=p-field.feet
				field.cam.rotation=Vector3((-.06 if field.crouched else -.43) if p==yard.RACK else (-.27 if in_reach() else -.055),atan2(-dir.x,-dir.y),0)

