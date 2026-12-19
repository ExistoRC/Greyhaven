extends SceneTree

# Offline tests, with no requests to the host world or model APIs.
# --headless --path godot --script res://prologue09/test.gd
# To review selected rendered frames in a directory, use a real driver and
# --path godot --script res://prologue09/test.gd -- --frames <directory>
const Film=preload("res://prologue09/prologue.gd")
const Score=preload("res://prologue09/score.gd")
var done=0
var errors=[]
var film

func _initialize():
	call_deferred("run")

func verify(condition,detail):
	if not condition:
		errors.append(detail)
		push_error(detail)

func key(code):
	var input=InputEventKey.new()
	input.pressed=true
	input.keycode=code
	root.push_input(input,true)

func check_envelope():
	var letter=film.rooms.study.letter
	var seal=letter.get_node("ParishSeal")
	var address=letter.get_node("Address")
	var branches=seal.get_node("Wax/SevenBranches")
	verify(branches.get_child_count()==7,"parish lamp must have seven branches")
	verify(branches.get_child(0).get_aabb().size.z<branches.get_child(6).get_aabb().size.z,"broken left tooth")
	verify(address.get_children().any(func(n):return n is Label3D and n.text=="VOID   /   413"),"wrong municipal cancellation number")
	var hook=address.get_node("ReedHook")
	var tide=seal.get_node("LowLight")
	film.show_at(57.2)
	verify(address.global_basis.y.y>.99 and film.last_caption.contains("弯钩"),"hook insert on address")
	verify(film.camera.is_position_in_frustum(hook.global_position),"hook outside the shot")
	film.show_at(60.)
	verify(seal.global_basis.y.y>.99 and not tide.visible,"seal before lamp drops")
	film.show_at(62.)
	verify(tide.visible and film.camera.is_position_in_frustum(branches.global_position),"grazing light and imprint")
	film.show_at(66.)
	verify(address.global_basis.y.y>.99 and not tide.visible,"return to recipient")
	return true

func run():
	var mark=Time.get_ticks_msec()
	film=Film.new()
	root.add_child(film)
	film.finished.connect(func():done+=1)
	film.start()
	film.set_process(false)
	print("PROLOGUE build ",Time.get_ticks_msec()-mark,"ms. Screen ",DisplayServer.get_name()," ",root.size)
	key(KEY_P)
	film._process(1.)
	verify(film.held and film.elapsed==0. and film.audio.room.stream_paused,"pause")
	key(KEY_SPACE)
	film._process(2.)
	verify(not film.held and film.elapsed==2.,"resume")
	key(KEY_R)
	verify(film.part==0 and film.elapsed==0.,"replay")
	key(KEY_ENTER)
	verify(film.part==1 and film.elapsed==0.,"skip to second part")
	key(KEY_ESCAPE)
	film.finish()
	verify(done==1 and not film.playing and not film.canvas.visible,"finish is idempotent")
	verify(not film.audio.room.playing and not film.audio.room.stream,"ambience released")
	film.start(1)
	film.set_process(false)
	verify(check_envelope()==true,"envelope continuity suite did not finish")
	film.replay()
	film._process(Score.LENGTHS[1])
	verify(done==2,"second-part entry")
	film.start()
	film.set_process(false)
	for index in 2:
		verify(Score.LENGTHS[index]>60.,"duration > 60 s")
		verify(film.part==index and film.elapsed==0.,"opening position")
		var end=0.
		for span in Score.CAPTIONS[index]:
			verify(span[0]>=end and span[1]>span[0] and span[1]<=Score.LENGTHS[index],"caption order")
			end=span[1]
		var counts={}
		for step in int(Score.LENGTHS[index]*8):
			counts[film.last_cut]=true
			verify(film.camera.transform.is_finite(),"finite camera")
			if step==481:verify(film.playing and film.part==index,"no early cutoff")
			film._process(.125)
		verify(counts.size()==Score.CUTS[index].size(),"missing shot")
		print("PROLOGUE part ",index+1," duration=",Score.LENGTHS[index]," cuts=",counts.size()," subtitles=",Score.CAPTIONS[index].size())
	verify(done==3 and not film.playing,"both parts ended")
	var args=OS.get_cmdline_user_args()
	var pos=args.find("--frames")
	if pos>=0 and pos+1<args.size():
		verify(DisplayServer.get_name()!="headless","real display driver required for frames")
		if errors.is_empty():await render(args[pos+1])
	film.finish()
	# Let the host mixer consume the stop command before destroying the scene.
	await create_timer(.25).timeout
	film.queue_free()
	await process_frame
	await create_timer(.16).timeout
	print("PROLOGUE TEST errors=",errors.size())
	quit(0 if errors.is_empty() else 1)

func render(directory):
	for index in 2:
		film.start(index)
		film.set_process(false)
		var strip=Image.create(1440,4*225,false,Image.FORMAT_RGB8)
		strip.fill(Color("080e12"))
		for i in Score.CUTS[index].size():
			var row=Score.CUTS[index][i]
			var end=Score.CUTS[index][i+1][0] if i+1<Score.CUTS[index].size() else Score.LENGTHS[index]
			var t=lerpf(row[0],end,.54)
			if index==1 and row[2]=="order" and i==4:t=30.14
			film.show_at(t)
			await process_frame
			await RenderingServer.frame_post_draw
			var frame=film.viewport.get_texture().get_image()
			verify(frame!=null and frame.get_width()>0,"missing image")
			if not frame:continue
			frame.convert(Image.FORMAT_RGB8)
			var lo=1.
			var hi=0.
			for j in 44:
				for k in 24:
					var lum=frame.get_pixel(12+j*32,8+k*27).get_luminance()
					lo=minf(lum,lo)
					hi=maxf(lum,hi)
			verify(hi-lo>.06,"empty rendered shot "+str(index)+" / "+str(i))
			var image=root.get_texture().get_image()
			verify(image!=null,"missing subtitle layer")
			if not image:continue
			if i in [0,4,8,11] or (index==1 and i in [7,9,10]):
				verify(image.save_png(directory.path_join("screen-%s-%s.png"%[index,i]))==OK,"save screen")
			if index==1 and i==7:
				film.show_at(53.65)
				await process_frame
				await RenderingServer.frame_post_draw
				var address=root.get_texture().get_image()
				verify(address.save_png(directory.path_join("address.png"))==OK,"save address")
			image.convert(Image.FORMAT_RGB8)
			image.resize(360,225,Image.INTERPOLATE_LANCZOS)
			strip.blit_rect(image,image.get_used_rect(),Vector2i(360*(i%4),225*int(i/4.)))
		verify(strip.save_png(directory.path_join("part-%s.png"%(index+1)))==OK,"save shots")
