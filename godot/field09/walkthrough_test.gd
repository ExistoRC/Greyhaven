extends SceneTree

# Optional integration check against a new, disposable in-memory volume.
# No listener, .env, saved slot, user preferences or scripted game startup.
const Field = preload("res://field09/field.gd")
const Plan = preload("res://town09/plan.gd")
const Round = preload("res://field09/round.gd")
var level := Field.new()
var failures: Array[String] = []

func _initialize():
	call_deferred("run")

func check(ok: bool, label: String):
	if not ok:failures.append(label)

func fixture() -> Dictionary:
	var script := """
import {pathToFileURL} from 'node:url'
delete process.env.SUBQ_API_KEY
globalThis.fetch=()=>{throw Error('Offline fixture')}
const m=await import(pathToFileURL(process.argv[1]))
const w=m.create()
const first=m.view(w)
const letter=part=>m.command(w,{type:'letter',part,x:19,z:44.5})
for(const part of ['wax','tide','number'])await letter(part)
await m.command(w,{type:'travel',where:'post'})
const rounds=[m.view(w)]
for(let stage=0;stage<=3;stage++){
 const [x,z]=m.stations[stage]
 await m.settle(w,w.clock.nowMs+30000)
 await m.command(w,{type:'observe',stage,x,z})
 rounds.push(m.view(w))
}
await m.command(w,{type:'infer',answer:'void'})
await m.command(w,{type:'advance',choice:0})
await m.command(w,{type:'wait',until:'seal'})
await m.command(w,{type:'travel',where:'east'})
const east=m.view(w)
await m.command(w,{type:'wait',until:'knock'})
await m.command(w,{type:'wait',until:'receipt'})
await m.command(w,{type:'travel',where:'desk'})
const archive=m.view(w)
console.log(Buffer.from(JSON.stringify({first,rounds,east,archive})).toString('base64'))
"""
	var out := []
	var path := ProjectSettings.globalize_path("res://../world/watch.mjs").simplify_path()
	if OS.execute("node",["--input-type=module","-e",script,path],out,true)!=0 or out.is_empty():
		push_error(str(out))
		return {}
	return JSON.parse_string(Marshalls.base64_to_utf8(out[0].strip_edges()))

func face(p: Vector2):
	var direction := p-level.feet
	level.cam.rotation = Vector3(-.07,atan2(-direction.x,-direction.y),0)
	for i in 8:level.tick(0.)

func capture(key: String):
	if not "--capture" in OS.get_cmdline_user_args() or DisplayServer.get_name()=="headless":return
	for i in 3:await process_frame
	await RenderingServer.frame_post_draw
	var path := ProjectSettings.globalize_path("res://field09/view-"+key+".png")
	check(root.get_texture().get_image().save_png(path)==OK,"capture "+key)

func run():
	var data := fixture()
	if data.is_empty():
		quit(2)
		return
	root.add_child(level)
	level.build()
	level.update_state(data.first)
	await process_frame
	var wax := Vector3(17.55,3.708,43.5)
	check((wax-level.cam.position).normalized().dot(-level.cam.basis.z)>.999,"wax in center")
	check(level.target_id().is_empty(),"no accidental conversation over desk letter")
	await capture("archive")
	var missing := []
	for p in data.first.people:
		if Plan.STOPS.has(p.place) and not level.positions.has(p.id):missing.append(p.id+" "+p.place)
	check(missing.is_empty(),"unplaced cast "+str(missing))
	var beginnings := level.positions.duplicate()
	for i in 31:level.tick(.15)
	var moved := 0
	for id in level.errands:
		var here: Vector2 = level.positions[id]
		if here.distance_to(beginnings[id])>.15:moved+=1
		check(level.town.can_walk(here) and Plan.zone(here)==level.people[id].place,"errand constrained to district")
	check(moved>0,"incidental street movement")
	level.warp("post")
	for i in 4:
		var snapshot: Dictionary = data.rounds[i]
		level.update_state(snapshot)
		if i==1:
			for j in 71:level.tick(.1)
			var courier := level.courier.position
			level.stand(courier+Vector2(3.8,.86))
			face(courier)
			for j in 14:level.tick(.016)
			check(level.tail_status().visible and not level.tail_ready(),"still walking west")
			check(level.actors.has("noah") and absf(level.actors.noah.hips[0].rotation.x)>.02,"animated postman")
			await capture("follow")
		level.tick(30.)
		var p: Vector2 = Round.STATIONS[i]
		if i>0:
			var approach: Vector2 = [Vector2.ZERO,Vector2.UP,Vector2.DOWN,Vector2.DOWN][i]
			level.stand(p+approach*2.1)
		face(p)
		check(level.tail_ready(),"station "+str(i))
		check(level.target_id()=="noah","Noah unobstructed "+str(i))
		if level.actors.has("noah"):check(level.actors.noah.letter.visible,"letter returned")
		await capture("station-"+str(i))
	level.update_state(data.rounds[4])
	check(not level.tail_ready(),"round closed")
	level.update_state(data.east)
	level.warp("east")
	check(level.positions.has("noah"),"old delivery schedule restored")
	if level.positions.has("noah"):
		face(level.positions.noah)
		check(level.target_id()=="noah","east street conversation")
		check(level.people.noah.options.size()>0,"east street options")
		await capture("east")
	level.update_state(data.archive)
	level.warp("desk")
	check(level.positions.has("martha"),"Martha in the archive")
	if level.positions.has("martha"):
		face(level.positions.martha)
		check(level.target_id()=="martha","Martha in reach of desk")
		level.speaking("martha")
		level.tick(.2)
		await capture("martha")
	print("FIELD WALKTHROUGH ",data.first.people.size()," residents, ",level.wardrobe.builds," models built, errors ",failures)
	quit(0 if failures.is_empty() else 1)
