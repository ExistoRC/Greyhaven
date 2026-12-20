import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {create,command,view,settle,action,zone,upgradeSurvey,stops} from '../world/watch.mjs'
import {at,MINUTE} from '../world/schedule.mjs'
import {bookshelf} from '../world/bookmarks.mjs'
import {areaSample,calendar,activity,interpolate} from '../social-core/ward-time.mjs'
import {rota,points,price,lanes,jobs,streetSlots,pointNow,motionChanged,shifts,cast} from '../world/wards/routine.mjs'
import {lists,validWards} from '../world/wards/service.mjs'
const full=()=>create('test_margin_v4')
const cmd=(w,type,payload={})=>command(w,{type,...payload})
const visit=(w,op,payload={})=>cmd(w,'ward',{op,x:w.watch.pos[0],z:w.watch.pos[1],...payload})
async function go(w,id){
 const {minutes,allowed}=view(w).ward.doors[id]
 assert(allowed,'Trip blocked: '+id)
 const start=w.clock.nowMs
 await visit(w,'travel',{id,minutes})
 assert.equal(w.clock.nowMs,start+minutes*MINUTE)
 assert.deepEqual(w.watch.pos,points[id])
 assert.equal(w.where,zone(points[id]))
}
async function choose(w,id,choice){
 assert(view(w).ward.doors[id].options.includes(choice),id+' '+choice)
 await visit(w,'door',{id,choice})
 assert(validWards(w))
 return w.wardReply.key
}
async function receipt(early=true,until=early?at(10,26):at(16,20)){
 const w=full()
 for(const part of ['wax','tide','number'])await cmd(w,'letter',{...view(w).body,part})
 await settle(w,view(w).boundary.atMs)
 await cmd(w,'infer',{answer:'void'})
 await cmd(w,'advance',{choice:early?0:1})
 await settle(w,until)
 return w
}
async function asked(){
 const w=await receipt()
 await go(w,'pump')
 assert.equal(await choose(w,'pump','take'),'case.listen')
 return w
}
async function signed(){
 const w=await asked()
 await go(w,'seam')
 assert.equal(await choose(w,'seam','ask'),'case.talkseam')
 await go(w,'slip')
 assert.equal(await choose(w,'slip','wright'),'case.talkwright')
 await go(w,'watch')
 assert.equal(await choose(w,'watch','file'),'case.file')
 return w
}
test('Three wards • reviewed rosters, meals and day/night boundaries',()=>{
 assert.deepEqual(areaSample(561).map(x=>[x.homes,x.residents]),[[193,781],[111,479],[89,424]])
 assert.equal(calendar.length,1684)
 for(const row of calendar){
  assert.equal(row[3].length,3)
  for(const [wake,sleep,periods,portions] of row[3]){
   assert(wake>=0&&wake<=1440&&(!sleep||sleep<=1440))
   for(const [a,b] of periods)assert(a>=0&&a<b&&b<=1440)
   for(const [m,type] of portions)assert(m>=0&&m<1440&&type>=0&&type<9)
  }
 }
 assert(activity(calendar[cast.r047.row],10*60).asleep)
 assert(activity(calendar[cast.r047.row],23*60).working)
 assert(!activity(calendar[cast.hermann.row],2*1440+1439).asleep)
 assert.notDeepEqual(areaSample(610),areaSample(680))
 assert.equal(lists.flat().length,new Set(lists.flat()).size)
})
test('Three wards • calibrated stations and all shift segments stay on the surveyed grid',()=>{
 assert.equal(Object.keys(jobs).length,30)
 for(const id of Object.keys(points))assert(Number.isFinite(lanes.meters(points.desk,id)),id)
 for(const swap of [false,true])for(const meal of ['','held','served']){
  for(const [id,legs] of Object.entries(rota(swap,meal))){
   assert(shifts(id).length===3)
   for(const [i,leg] of legs.entries()){
    if(i)assert(leg.start>=legs[i-1].end&&leg.from===legs[i-1].to)
    const path=lanes.path(leg.from,leg.to)
    assert.deepEqual(interpolate(path,0),points[leg.from])
    assert.deepEqual(interpolate(path,1),points[leg.to])
    assert(path.at(-1)[2]/(leg.end-leg.start)<1.95)
    for(const [x,z] of path)assert(x<33||x>37.45||z<15.5||z>28.5,'Guarded yard')
   }
  }
 }
})
test('Three wards • isolated from rehearsals, no extra person or private schedule in UI',async()=>{
 assert(!view(create('test_margin_v4_cape')).ward)
 const w=full()
 assert.equal(w.people.length,200)
 const state=view(w)
 assert(!JSON.stringify(state.ward).includes('E004-101'))
 const ids=state.people.concat(state.ward.walkers).map(p=>p.id)
 assert.equal(ids.length,new Set(ids).size)
 assert(!state.ward.walkers.some(x=>x.id==='martha'))
 assert.equal(state.ward.walkers.find(p=>p.id==='r105').activity,'work')
 assert(!state.ward.doors.pump.options.includes('take'))
 const side=create('test_margin_v4_hall')
 await assert.rejects(visit(side,'sync'))
})
test('Three wards • distance, time and signing are server owned',async()=>{
 const w=await receipt()
 const start=w.clock.nowMs
 const q=view(w).ward.doors.pump
 assert(q.minutes>0)
 await assert.rejects(visit(w,'travel',{id:'pump',minutes:0}))
 await assert.rejects(visit(w,'door',{id:'pump',choice:'take'}))
 await assert.rejects(visit(w,'passer',{id:'r105'}))
 await assert.rejects(visit(w,'door',{id:'pump',choice:'file',result:'signed'}))
 assert(!action.safeParse({type:'ward',op:'door',choice:'file',id:'__proto__',x:0,z:0}).success)
 assert.equal(start,w.clock.nowMs)
 assert(!w.wards)
 await go(w,'slip')
 await visit(w,'passer',{id:'r105'})
 assert.equal(w.wardReply.key,'say.wood')
 assert(!JSON.stringify(w).includes('wardReply'))
})
test('Three wards • workbench, signatures, next morning, no extra ink or fabricated evidence',async()=>{
 const w=await signed()
 assert.equal(w.wards.result,'signed')
 assert.equal(w.act.ink,2)
 assert.equal(w.signed.length,0)
 assert(!w.hasName&&!w.sawBell&&!w.act.pledge)
 const snapshot=JSON.parse(JSON.stringify(w))
 assert(validWards(snapshot))
 assert(!validWards({...w,wards:{...w.wards,wright:0}}))
 assert(!validWards({...w,wards:{...w.wards,branch:'another'}}))
 for(const [m,id] of [[20,'b1176'],[40,'r105'],[50,'b1195']]){
  const time=at(6,m,1)
  await settle(w,time)
  assert.deepEqual(pointNow(w,id),points.tap)
  assert.equal(streetSlots(w)[id].activity,'water')
  assert.equal(Object.values(streetSlots(w)).filter(s=>s?.activity==='water').length,1)
 }
 await settle(w,at(6,57,1))
 await go(w,'pump')
 assert.equal(await choose(w,'pump','result'),'case.success')
 assert(view(w).ward.checked)
 assert.equal(snapshot.wards.checked,0)
})
test('Three wards • unsigned, expired, and late doorstep alternatives do not backdate',async()=>{
 const w=await asked()
 await go(w,'watch')
 assert.equal(await choose(w,'watch','proxy'),'case.missing')
 await assert.rejects(visit(w,'door',{id:'watch',choice:'proxy'}))
 await settle(w,at(6,50,1))
 assert(!streetSlots(w).b1195)
 await settle(w,at(15,19,1))
 assert.equal(streetSlots(w).b1195.activity,'latewater')
 const v=await asked()
 await settle(v,at(16,45))
 await go(v,'slip')
 assert.equal(await choose(v,'slip','wright'),'case.shipaway')
 await settle(v,at(17,1))
 await go(v,'wright')
 assert.equal(await choose(v,'wright','wright'),'case.talkwright')
 await settle(v,at(21))
 assert.equal(view(v).ward.result,'late')
 assert(!view(v).ward.doors.seam.options.includes('ask'))
 assert(!view(v).ward.doors.watch.options.includes('file'))
})
test('Three wards • a single supper reservation changes two actual walks',async()=>{
 for(const mode of ['soup','quick']){
  const w=await receipt()
  await go(w,'soup')
  await choose(w,'soup',mode)
  await assert.rejects(visit(w,'door',{id:'soup',choice:'quick'}))
  await settle(w,at(16,40,0,1))
  assert.equal(streetSlots(w).r007.to,mode==='soup'?'salt':'soup')
  await settle(w,at(18,37))
  assert.deepEqual(pointNow(w,'r047'),mode==='soup'?points.soup:points.salt)
 }
})
test('Three wards • a note travels only on the next available shift and is answered after delivery',async()=>{
 for(const [start,day] of [[at(10,26),0],[at(13),1]]){
  const w=await receipt(true,start)
  const untouched=JSON.parse(JSON.stringify(w))
  await go(w,'loft')
  assert.equal(await choose(w,'loft','message'),day?'case.tomorrow':'case.outgoing')
  assert.equal(view(w).ward.note,'sent')
  assert(!validWards({...w,wards:{...w.wards,collected:w.clock.nowMs}}))
  await go(w,'net')
  assert.equal(await choose(w,'net','collect'),'case.notyet')
  await settle(w,at(12,25,day))
  await settle(untouched,at(12,25,day))
  assert(!streetSlots(untouched).b0115)
  assert.equal(streetSlots(w).b0115.activity,'carry')
  assert.deepEqual(pointNow(w,'b0115'),points.net)
  assert.equal(await choose(w,'net','collect'),'case.ontheway')
  await settle(w,at(12,30,day))
  assert.equal(await choose(w,'net','collect'),'case.collected')
  assert.equal(view(w).ward.note,'read')
  assert.equal(w.wards.log.filter(x=>x.id==='case.collected').length,1)
  assert(!w.hasName&&!w.sawBell)
  assert.equal(w.signed.length,0)
 }
})
test('Three wards • seal time still blocks unsigned travel and the new guest door has real cost',async()=>{
 const w=full()
 assert.equal(price(points.desk,'guest').minutes,2)
 await cmd(w,'lodging',{op:'enter',room:'guest'})
 assert.equal(w.clock.nowMs,at(9,23))
 await cmd(w,'lodging',{op:'leave'})
 assert.equal(zone(w.watch.pos),'market')
 assert.deepEqual(w.watch.pos,points.guest)
 assert.equal(view(w).ward.doors.guest.minutes,0)
 await cmd(w,'lodging',{op:'enter',room:'guest'})
 assert.equal(w.clock.nowMs,at(9,23))
 await cmd(w,'lodging',{op:'leave'})
 await settle(w,at(9,40))
 const state=JSON.stringify(w)
 assert.equal(view(w).ward.doors.hearth.allowed,false)
 await assert.rejects(visit(w,'travel',{id:'hearth',minutes:1}))
 assert.equal(JSON.stringify(w),state)
})
test('Three wards • postman and Martha travel continuously before their timed handoffs',async()=>{
 const w=await receipt(true,at(9,43))
 const p=pointNow(w,'noah')
 assert(p&&!view(w).people.some(x=>x.id==='noah'))
 assert(motionChanged(w,at(9,40)))
 await settle(w,at(9,44))
 assert.notDeepEqual(pointNow(w,'noah'),p)
 await settle(w,at(10,20))
 assert(pointNow(w,'martha'))
 await settle(w,at(10,26))
 assert(!pointNow(w,'martha'))
 assert.equal(view(w).people.find(p=>p.id==='martha').place,'desk')
 const late=await receipt(false,at(15,54))
 assert(pointNow(late,'noah'))
 await settle(late,at(16,20))
 assert.equal(late.act.delivery,'absent')
})
test('Three wards • meeting the carrier keeps both delivery choices, with one physical body',async()=>{
 for(const [match,result] of [['悄悄给她','accepted'],['找个替班','refused']]){
  const w=await receipt(true,at(9,41))
  await cmd(w,'travel',{where:'east'})
  const v=view(w),noah=v.people.find(p=>p.id==='noah')
  assert(noah?.journey)
  assert.equal(zone(pointNow(w,'noah')),'east')
  assert(!v.ward.walkers.some(p=>p.id==='noah'))
  const text=noah.options.find(t=>t.includes(match))
  assert(text)
  await cmd(w,'talk',{id:'noah',text})
  await settle(w,at(10,26))
  assert.equal(w.act.delivery,result)
 }
 const control=create('test_margin_v4',{council:true})
 assert(!view(control).ward)
 assert.equal(control.watch.postings.dale,'inn')
})
test('Three wards • migration preserves the street when an old footing is usable',()=>{
 const w=full()
 w.watch.mapVersion=2;w.watch.pos=[...points.stairs];w.where=zone(w.watch.pos)
 assert(upgradeSurvey(w))
 assert.deepEqual(w.watch.pos,points.stairs)
 const p=points.stairs
 assert.equal(lanes.snap([p[0]+5000,p[1]]),-1)
 assert(!lanes.nearest([p[0],p[1]+5000]))
})
test('Three wards • old lamp save is upgraded once, new and old story clocks stay independent',async()=>{
 const w=await signed()
 const old=JSON.parse(JSON.stringify(w))
 delete old.wards
 old.watch.mapVersion=2
 old.watch.postings.dale='inn'
 const time=old.clock.nowMs
 assert(upgradeSurvey(old));assert(!upgradeSurvey(old))
 assert.equal(old.clock.nowMs,time)
 assert.equal(old.watch.postings.dale,'market')
 assert(!view(old).ward.asked)
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE timeline(slot TEXT,revision INTEGER,content TEXT)')
 const shelf=bookshelf(db,stops)
 const slot=w.watch.studySlot
 // The ordinary bookshelf validates the new state, not the transient UI.
 db.prepare('INSERT INTO timeline VALUES(?,?,?)').run(slot,1,JSON.stringify(w))
 const record=db.prepare('SELECT * FROM timeline WHERE slot=?').get(slot)
 const saved=shelf.current(slot,record)
 assert.equal(saved.world.wards.result,'signed')
 assert(!saved.recovered)
 db.close()
})
test('Three wards • every street card has an English and a Chinese reading',()=>{
 const dictionary=JSON.parse(readFileSync(new URL('../world/wards/text.json',import.meta.url),'utf8'))
 for(const [key,pair] of Object.entries(dictionary)){
  assert.equal(pair.length,2,key)
  assert(pair[0]&&pair[1]&&!/\p{Script=Han}/u.test(pair[1]),key)
 }
 for(const id of lists.flat())for(const key of [id,'intro.'+id])assert(dictionary[key])
})
