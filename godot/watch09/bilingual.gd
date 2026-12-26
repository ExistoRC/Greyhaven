extends Node

# English is a view of the existing save. Godot keeps the original strings on
# the controls, so selection, receipts, playback and the server use canonical IDs.
var english:=false
var words:Dictionary={}
var english_resource:=Translation.new()
var zh_resource:=Translation.new()
# Short forms used by the original bilingual ledger are still the wire values.
# Apply the new wording at the display boundary, including old saved receipts.
const TERMS={
	"联同轮值官具名申复":"和轮值官共同签名申请复查",
	"联名申复席":"共同签名的复查名额",
	"具名申复":"签字申请复查",
	"申复席":"正式复查名额",
	"申复":"申请复查",
	"联名":"共同签名",
	"联署":"共同签名",
	"具名借阅":"签字确认借阅",
	"具名抄送":"签字后抄送",
	"具名":"签字确认",
	"签收补核单":"拿回缺材料的通知",
	"签领回条":"收下核准凭据",
	"按 G 查看页边回执":"按 J 查看交接回条",
	"按 G 看是谁要你替他出面":"按 J 看答应过谁",
	"G   页边":"G   民间委托"
}
func plain(s:String)->String:
	if not s:return s
	var out:=s
	for k in TERMS:
		if out.contains(k):out=out.replace(k,TERMS[k])
	return out
var buckets:Dictionary={}
var formats:Array=[]
var han:=RegEx.create_from_string("[一-龥]")
var dates:=RegEx.create_from_string("(10|11)\\s*月\\s*([0-9]{1,2})\\s*日")
var day:=RegEx.create_from_string("第\\s*(\\d+)\\s*日")
var stamp:=RegEx.create_from_string("([23]\\d) 日\\s+([0-9]{2}:[0-9]{2})")
var cache:Dictionary={}
var controls:Array[WeakRef]=[]
var audit:=false
var interval:=0.
var test_mode:=false
var prefs:="user://greyhaven-language.cfg"

func _ready()->void:
	var args:=OS.get_cmdline_user_args()
	test_mode="--watch-test" in args
	audit="--audit-en" in args
	var cfg:=ConfigFile.new()
	if not test_mode and cfg.load(prefs)==OK:english=cfg.get_value("display","english",false)
	elif not test_mode:english=not OS.get_locale_language().begins_with("zh")
	if "--en" in args:english=true
	if "--zh" in args:english=false
	var table=JSON.parse_string(FileAccess.get_file_as_string("res://../localization/release-en.json"))
	if not table is Dictionary or table.size()<4000:
		english=false
		push_error("English display pack unavailable")
		return
	var night=JSON.parse_string(FileAccess.get_file_as_string("res://../localization/lamplight-en.json"))
	if night is Dictionary:table.merge(night,false)
	var ward=JSON.parse_string(FileAccess.get_file_as_string("res://../localization/wards-en.json"))
	if ward is Dictionary:table.merge(ward,true)
	var foot=JSON.parse_string(FileAccess.get_file_as_string("res://../localization/footsteps-en.json"))
	if foot is Dictionary:table.merge(foot,true)
	# The street UI selects its own language. Event receipts and replies in
	# the general journal reuse the exact same bilingual source strings.
	var first=JSON.parse_string(FileAccess.get_file_as_string("res://../localization/first-watch-en.json"))
	if first is Dictionary:table.merge(first,true)
	var voice=JSON.parse_string(FileAccess.get_file_as_string("res://../localization/second-voice-en.json"))
	if voice is Dictionary:table.merge(voice,true)
	var friends=JSON.parse_string(FileAccess.get_file_as_string("res://../localization/old-friends-en.json"))
	if friends is Dictionary:table.merge(friends,true)
	zh_resource.locale="zh_CN"
	var doors=JSON.parse_string(FileAccess.get_file_as_string("res://../world/wards/text.json"))
	if doors is Dictionary:
		for pair in doors.values():
			if pair is Array and pair.size()==2 and not table.has(pair[0]):table[pair[0]]=pair[1]
	words=table
	english_resource.locale="en"
	var spec:=RegEx.create_from_string("%(?:[0-9.]*)([sdf])|\\{\\w+\\}")
	for entry in words:
		var key:String=entry
		var val:String=words[key]
		english_resource.add_message(key,val)
		# Two consecutive string fields in the route have no delimiter. The
		# translation needs the entire direction, not the first character.
		if key.begins_with("%s%s  ·  %d 米"):
			key=key.replace("%s%s","%s")
			val=val.replace("%s%s","%s")
		var argspec:=spec.search_all(key)
		if not argspec.is_empty():
			var fmt:="^"
			var start:=0
			var tokens:Array=[]
			for m in argspec:
				fmt+="\\Q"+key.substr(start,m.get_start()-start)+"\\E"
				fmt+="(.{1,260}?)" if m.get_string(1) not in ["d","f"] else "([0-9.]+)"
				start=m.get_end()
				tokens.append(m.get_string())
			fmt+="\\Q"+key.substr(start)+"\\E$"
			formats.append([RegEx.create_from_string(fmt),tokens,val])
			continue
		if not han.search(key) or key.length()>900:continue
		if not buckets.has(key[0]):buckets[key[0]]=[]
		buckets[key[0]].append(key)
	for letter in buckets:
		buckets[letter].sort_custom(func(a,b):return a.length()>b.length())
	get_tree().node_added.connect(_bind)
	activate(english,false)

func activate(enabled:bool,save:=true)->void:
	english=enabled
	if english:
		TranslationServer.remove_translation(zh_resource)
		TranslationServer.add_translation(english_resource)
	else:
		TranslationServer.remove_translation(english_resource)
		TranslationServer.add_translation(zh_resource)
	TranslationServer.set_locale("en" if english else "zh_CN")
	DisplayServer.window_set_title("Greyhaven  /  The Thirteenth Bell" if english else "灰港  /  第十三声钟")
	if not test_mode and save:
		var cfg:=ConfigFile.new()
		cfg.set_value("display","english",english)
		cfg.save(prefs)
	set_process(true)

func render(s:String)->String:
	if not english or s.is_empty():return s
	if words.has(s):return words[s]
	if cache.has(s):return cache[s]
	if not han.search(s):return s
	var result:=_convert(s)
	if cache.size()>3500:cache.clear()
	cache[s]=result
	if result!=s:english_resource.add_message(s,result)
	if audit and han.search(result):print("EN_MISS ",s.left(160).replace("\n","|")," = ",result.left(180).replace("\n","|"))
	return result

func _convert(s:String)->String:
	if s.contains("\n"):
		var out:=PackedStringArray()
		for item in s.split("\n"):out.append(render(item))
		return "\n".join(out)
	if words.has(s.strip_edges()):return words[s.strip_edges()]
	for rule in formats:
		var found:RegExMatch=rule[0].search(s)
		if not found:continue
		var response:String=rule[2]
		for i in rule[1].size():
			var param:String=found.get_string(i+1)
			var token:String=rule[1][i]
			var pos:=response.find(token)
			if pos>=0:response=response.substr(0,pos)+render(param)+response.substr(pos+token.length())
		return response
	var t:=day.sub(s,"Day $1",true)
	t=stamp.sub(t,"Oct $1   $2",true)
	for m in dates.search_all(t):
		t=t.replace(m.get_string(),("Oct " if m.get_string(1)=="10" else "Nov ")+m.get_string(2))
	var out:=""
	var pos:=0
	while pos<t.length():
		var hit:=""
		for key in buckets.get(t[pos],[]):
			# “ 分” is a unit only after a number. It must not eat the
			# opening of a place name such as “ · 分拣窗”.
			if key==" 分" and (pos==0 or not t[pos-1].is_valid_int()):continue
			if t.substr(pos,key.length())==key:
				hit=key
				break
		if hit.is_empty():
			out+=t[pos]
			pos+=1
		else:
			var en:String=words[hit]
			if out.length() and out[-1] in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.!?)" and en[0] in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789(":out+=" "
			out+=en
			pos+=hit.length()
	return out.replace("，",", ").replace("。",". ").replace("：",": ").replace("！","! ").replace("「","“").replace("」","”").replace("　","  ").strip_edges()

func _bind(node:Node)->void:
	if node is Label or node is Button or node is Label3D or node is LineEdit:
		controls.append(weakref(node))
		if english:
			node.auto_translate_mode=Node.AUTO_TRANSLATE_MODE_ALWAYS
			_refresh(node)

func _process(dt:float)->void:
	interval-=dt
	if interval>0:return
	interval=.06
	var active:Array[WeakRef]=[]
	for weak in controls:
		var c=weak.get_ref()
		if c==null or not c.is_inside_tree():continue
		active.append(weak)
		if c.is_visible_in_tree():
			if english:_refresh(c)
			else:_clear_words(c)
	controls=active

func _clear_words(c)->void:
	if not (c is Button or c is Label):return
	var s:String=c.text
	if not s or c.get_meta("plain_src","")==s:return
	c.set_meta("plain_src",s)
	var readable:=plain(s)
	if s==readable:return
	zh_resource.add_message(s,readable)
	c.auto_translate_mode=Node.AUTO_TRANSLATE_MODE_ALWAYS
	c.notification(NOTIFICATION_TRANSLATION_CHANGED)
	if c.has_meta("box_height") and c.get_meta("box_height")>0:fit(c,readable)

func _refresh(c)->void:
	var s:String=c.placeholder_text if c is LineEdit else c.text
	if not s or c.get_meta("last_src","")==s:return
	c.set_meta("last_src",s)
	var text:=render(s)
	if text!=s:
		c.auto_translate_mode=Node.AUTO_TRANSLATE_MODE_ALWAYS
		c.notification(NOTIFICATION_TRANSLATION_CHANGED)
	if c is Button or c is Label:
		if c.has_meta("box_height") and c.get_meta("box_height")>0:
			fit(c,text)

func fit(c,text:String)->void:
	var size0:int=c.get_meta("point")
	var pt:=size0
	var w:float=c.get_meta("box_width")
	var h:float=c.get_meta("box_height")
	var f:Font=c.get_theme_font("font")
	if c is Button:
		if c.autowrap_mode!=TextServer.AUTOWRAP_OFF:return
		while pt>12 and f.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,pt).x>w-21:pt-=1
		if pt==12 and h>=40:c.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	elif h>0:
		while pt>12:
			var ext:=f.get_multiline_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,w-3,pt)
			var line_count:=maxi(1,ceili(ext.y/f.get_height(pt)-.12))
			if ext.y+(line_count-1)*c.get_theme_constant("line_spacing")<=h+3:break
			pt-=1
	c.add_theme_font_size_override("font_size",pt)

