extends SceneTree

const Wardrobe=preload("res://field09/wardrobe.gd")
const OUT="res://cache14/"
func _initialize()->void:
	call_deferred("build")

func build()->void:
	var profiles=JSON.parse_string(FileAccess.get_file_as_string(OUT+"profiles.json"))
	if not profiles is Array or profiles.size()!=220:
		quit(1)
		return
	var suit=Wardrobe.new()
	var index:={}
	for p in profiles:
		var key:String=p.id
		if not key.is_valid_identifier() or index.has(key):
			quit(1)
			return
		var item:PackedScene=suit._make(p)
		if not item or ResourceSaver.save(item,OUT+key+".scn",ResourceSaver.FLAG_COMPRESS)!=OK:
			quit(2)
			return
		var path:=OUT+key+".scn"
		var readback:=ResourceLoader.load(path,"PackedScene",ResourceLoader.CACHE_MODE_IGNORE) as PackedScene
		if not readback or not readback.can_instantiate():
			quit(3)
			return
		var model:=readback.instantiate()
		if not model.find_child("Skull",true,false) or model.get_script()!=null:
			quit(4)
			return
		model.free()
		index[key]=FileAccess.get_sha256(path)
		if index.size()%50==0:print("Cast ",index.size())
	var out:=FileAccess.open(OUT+"index.json",FileAccess.WRITE)
	out.store_string(JSON.stringify(index))
	out.close()
	print("WARDROBE READY ",index.size())
	quit(0)
