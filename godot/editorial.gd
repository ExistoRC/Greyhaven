extends Node

# Localized display only. A choice still submits the original command and wording.
var messages:=Translation.new()
var patterns:=[]
var entries:={}
const LANGS={
	"zh-Hans":"简体中文","zh-Hant":"繁體中文","en":"English",
	"ja":"日本語","ko":"한국어","fr":"Français",
	"de":"Deutsch","es":"Español","pt":"Português",
	"it":"Italiano","ru":"Русский","ar":"العربية",
	"vi":"Tiếng Việt","th":"ไทย","id":"Bahasa Indonesia",
	"uk":"Українська","pl":"Polski","cs":"Čeština",
	"nl":"Nederlands","sv":"Svenska","tr":"Türkçe"
}
var current=""
var root=ProjectSettings.globalize_path("res://").path_join("../localization").simplify_path()
var arrival:Dictionary={}
var prefs=ProjectSettings.globalize_path("res://").path_join("../data/reader-language.cfg").simplify_path()
var reverse:={}

func _ready():
	arrival=load_table("entry.json")
	select_language("zh-Hans")

func load_table(name:String)->Dictionary:
	var path=root.path_join(name)
	if not FileAccess.file_exists(path):return {}
	var table=JSON.parse_string(FileAccess.get_file_as_string(path))
	if name=="notebook.json" and table is Dictionary:
		for file in ["inquiry.json","visit.json","intent.json"]:
			var extra=load_table(file)
			for code in table:
				table[code].merge(extra.get(code,{}))
	return table if table is Dictionary else {}

func preferred():
	var cfg=ConfigFile.new()
	if cfg.load(prefs)==OK:
		var saved=cfg.get_value("reader","language","")
		if LANGS.has(saved):return saved
	return "zh-Hans"

func remember():
	var cfg=ConfigFile.new()
	cfg.set_value("reader","language",current)
	if cfg.save(prefs)!=OK:push_warning("Language preference not saved.")

func word(key:String)->String:
	return arrival.get(current,{}).get(key,arrival.get("en",{}).get(key,key))

func faces(serif=false)->PackedStringArray:
	if current=="th":return PackedStringArray(["Leelawadee UI","Tahoma","Segoe UI","Microsoft YaHei"])
	var local={"zh-Hans":["SimSun" if serif else "Microsoft YaHei"],"zh-Hant":["MingLiU" if serif else "Microsoft JhengHei"],"ja":["Yu Mincho" if serif else "Yu Gothic","MS Gothic"],"ko":["Malgun Gothic"],"ar":["Arial","Segoe UI"]}
	return PackedStringArray(local.get(current,["Georgia" if serif else "Segoe UI"])+["Segoe UI","Microsoft YaHei","Yu Gothic","Malgun Gothic","Arial"])

func select_language(code:String)->bool:
	if not LANGS.has(code):return false
	if code==current:return true
	var parsed=load_table("display-zh-Hans.json" if code=="zh-Hans" else "runtime/"+code+".json")
	if parsed.size()<400:return false
	if code!="zh-Hans":
		var aliases=load_table("source-aliases.json")
		for changed in aliases:
			var legacy=aliases[changed]
			if parsed.has(legacy) and not parsed.has(changed):parsed[changed]=parsed[legacy]
		var story=load_table("town-story.json")
		for supplement in ["town-story-central.json","town-story-extra.json"]:
			if not story.has(code):story.merge(load_table(supplement))
		parsed.merge(story.get(code,{}))
		parsed.merge(story.get("en",{}))
	# Receipts are saved in the timeline in the original language like other events.
	var visits=load_table("visit.json")
	for key in visits.get("zh-Hans",{}):
		if key.begins_with("b_slip_"):parsed[visits["zh-Hans"][key]]=visits.get(code,{}).get(key,"")
	for k in parsed:
		if not parsed[k] is String or parsed[k].is_empty():return false
	if current!="":TranslationServer.remove_translation(messages)
	current=code
	patterns.clear()
	reverse.clear()
	messages=Translation.new()
	entries=parsed
	var fields:=RegEx.create_from_string("\\{([a-zA-Z][a-zA-Z0-9_]*)\\}")
	messages.locale={"zh-Hans":"zh_CN","zh-Hant":"zh_TW"}.get(code,code)
	for key in entries:
		messages.add_message(key,entries[key])
		reverse[entries[key]]=key
		# Some observations arrive as complete sentences with a resident's name
		# already filled in. Only apply full, bounded source patterns to those.
		var found=fields.search_all(key)
		if found.is_empty():continue
		var pattern="^"
		var used={}
		var start=0
		for field in found:
			var token=field.get_string(1)
			pattern+="\\Q"+key.substr(start,field.get_start()-start)+"\\E"
			pattern+=("\\k<"+token+">") if used.has(token) else ("(?<"+token+">.{1,180}?)")
			used[token]=true
			start=field.get_end()
		pattern+="\\Q"+key.substr(start)+"\\E$"
		patterns.append([RegEx.create_from_string(pattern),entries[key]])
	TranslationServer.add_translation(messages)
	TranslationServer.set_locale(messages.locale)
	return true

func read(s:String)->String:
	if entries.has(s):return entries[s]
	for rule in patterns:
		var found=rule[0].search(s)
		if found:
			var text:String=rule[1]
			for field in found.names:
				var val=found.get_string(field)
				text=text.replace("{"+field+"}",entries.get(val,val))
			return text
	return s

# Only an option available to this person in this scene may be mapped back.
func question_source(msg:String,options:Array)->String:
	var typed=msg.strip_edges().to_lower()
	for option in options:
		if typed==tr(option).strip_edges().to_lower():return option
	return msg

# Scale a fixed block to its printed area. Scrolling panels are sized separately.
func fit_label(l:Label,w:float,h:float,pt:int,minimum=13):
	var font=l.get_theme_font("font")
	var txt=tr(l.text)
	var space=l.get_theme_constant("line_spacing")
	while pt>minimum:
		var extent=font.get_multiline_string_size(txt,HORIZONTAL_ALIGNMENT_LEFT,w-3,pt)
		var lines=maxi(1,ceili(extent.y/font.get_height(pt)-.1))
		if extent.y+space*(lines-1)<=h and extent.x<=w:break
		pt-=1
	l.add_theme_font_size_override("font_size",pt)
	l.size=Vector2(w,h)

func fit_button(b:Button,w:float,h:float,pt:int):
	var txt=tr(b.text)
	var font=b.get_theme_font("font")
	b.clip_text=true
	while pt>13 and font.get_string_size(txt,HORIZONTAL_ALIGNMENT_LEFT,-1,pt).x>w-22:pt-=1
	b.add_theme_font_size_override("font_size",pt)
	if font.get_string_size(txt,HORIZONTAL_ALIGNMENT_LEFT,-1,pt).x>w-16:
		b.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	b.size=Vector2(w,h)
