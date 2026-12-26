extends SceneTree
# Run after npm run cast, or directly from either Windows build. This test
# churns the entire wardrobe twice. No network, player data or model service.
const Wardrobe=preload("res://field09/wardrobe.gd")
const Actor=preload("res://field09/actor.gd")
func _initialize():call_deferred("run")

func run()->void:
	var models:=Wardrobe.new()
	if models.catalog.size()!=220:
		printerr("Build the 220 resident and guest models with npm run cast first.")
		quit(1)
		return
	var seen:=0
	var keys=models.catalog.keys()
	await process_frame
	for lap in range(2):
		for id in keys:
			if not lap and FileAccess.get_sha256(models.VAULT+id+".scn")!=models.catalog[id]:
				printerr("Unexpected model ",id)
				quit(1)
				return
			models.begin_frame()
			if not lap:
				models.anticipate(Vector2.ZERO,{id:Vector2(.45,2.)})
				models.anticipate(Vector2.INF,{})
			var actor:=Actor.new({"id":id},0.,{},models)
			root.add_child(actor)
			if models.stock.size()>models.CAPACITY or not actor.head or not actor.eyes or not actor.shut or actor.body.get_script()!=null:
				printerr("Missing eye or head joint / cache overflow at ",id)
				actor.free()
				quit(1)
				return
			actor.free()
			seen+=1
			await process_frame
		print("WARDROBE LAP ",lap+1," live resources ",models.stock.size()," objects ",Performance.get_monitor(Performance.OBJECT_COUNT))
	if models.builds or models.errors or models.imports!=keys.size() or models.sync_reads!=keys.size():
		printerr("Unexpected fallback / read count ",models.builds," ",models.errors," ",models.imports," ",models.sync_reads)
		quit(1)
		return
	print("WARDROBE PASS ",seen," actors, zero procedural builds")
	quit()
