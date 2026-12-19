extends RefCounted
# Opt-in HTTP integration check driven from release_play's two real verdicts.
var host
var g

func ready()->bool:
	var since:=Time.get_ticks_msec()
	while g.month_busy or g.busy:
		if not host.check(Time.get_ticks_msec()-since<14500,"Slow local request"):return false
		await host.process_frame
	return host.check(g.page!="offline" and not g.month_error,"Continuation error: "+g.month_error)

func click(label:String)->bool:
	if not await ready():return false
	for b in g.ui.body.find_children("*","Button",true,false):
		if b.text.contains(label) and not b.disabled:
			b.pressed.emit()
			return await ready()
	return host.check(false,"Missing: "+label)

func direct(driver)->bool:
	host=driver
	g=driver.g
	if not host.check(g.page=="samples","Expected direct sample selection"):return false
	if not await click("闭门点名"):return false
	if not host.check(g.month.day==4 and g.month.sample=="private","Direct launch must begin a sample"):return false
	if not await click("贴近纸背"):return false
	if not host.check(g.month.time=="10:20" and g.month.scene.contains("回执"),"Observation feedback missing"):return false
	await host.shot("D04-trace")
	if not await click("旧事"):return false
	await host.shot("D04-history")
	if not await click("资源"):return false
	await host.shot("D04-resources")
	if not await click("回到正文") or not await click("合卷") or not await click("返回"):return false
	if not host.check(g.page=="menu","Expected game menu"):return false
	if not await click("文字续篇") or not await click("闭门点名"):return false
	if not host.check(g.month.time=="10:20","Sample did not persist"):return false
	print("MONTH DIRECT PASS sample, observe, journal, resources, menu, resume")
	return true

func bridge(driver,route:String)->bool:
	host=driver
	g=driver.g
	var before:int=g.data.revision
	if not await click("翻到下一页"):return false
	if not host.check(g.page=="continuation" and g.month.day==4 and g.month.route==route and not g.month.sample and not g.month.available,"Expected inherited history"):return false
	await host.shot("D04-"+route)
	if route=="private":
		if not await click("保存与读取") or not await click("保存此页"):return false
		if not host.check(g.month.saveDay==4 and g.month.canLoad,"Save"):return false
		if not await click("另写一句") or not await click("本机提议"):return false
		if not host.check(g.month.has("offer"),"Missing lead"):return false
		await host.shot("D04-letter")
		var rev:int=g.month.rev
		if not await click(g.month.offer.action.label):return false
		if not host.check(g.month.rev>rev and not g.month.get("offer"),"Lead must commit once"):return false
		await host.shot("D05-reply")
		if not await click("保存与读取") or not await click("读取存档") or not await click("确认读取"):return false
		if not host.check(g.month.day==4,"Loading the saved page"):return false
		if not await click("保存与读取") or not await click("撤回上一步") or not await click("确认撤回"):return false
	else:
		if not host.check(not g.month.canLoad and not g.month.canUndo,"Leaked a save from private"):return false
	if not await click("合卷"):return false
	if not host.check(g.page=="credits" and g.data.revision==before and g.data.score.route==route,"3D verdict changed"):return false
	print("MONTH REAL PARENT PASS ",route)
	return true

func samples(driver)->bool:
	host=driver
	g=driver.g
	if not await click("返回卷首") or not await click("文字续篇"):return false
	await host.shot("samples")
	if not await click("余响未止"):return false
	if not host.check(g.month.sample=="echo" and g.month.day==4,"Independent echo"):return false
	for day in range(4,31):
		if not host.check(g.month.day==day and not g.month.ending,"Day "+str(day)):return false
		if day in [4,9,18,27,30]:await host.shot("D%02d-echo"%day)
		var options:Array=g.month.actions.filter(func(a):return a.id=="wait")
		if not host.check(options.size()==1,"Missing wait") or not await click(options[0].label):return false
	if not host.check(g.month.ending=="ordinary" and g.month.day==30,"Unexpected ending "+g.month.ending):return false
	await host.shot("D30-ending")
	if not await click("合上《未定稿》") or not await click("余响未止"):return false
	if not host.check(g.month.day==30 and g.month.ending=="ordinary","Reopen ending"):return false
	print("MONTH SAMPLE PASS echo D04..D30 ordinary and reopen")
	return true
