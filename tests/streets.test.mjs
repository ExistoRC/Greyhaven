import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {bookshelf} from '../world/bookmarks.mjs'
import {command,create,view,settle,zone,stops} from '../world/watch.mjs'
import {at,MINUTE} from '../world/schedule.mjs'
import {placeOf,memory} from '../world/evolution.mjs'
import {streetSlots,streetRoster,shiftList,points,lanes,pointNow,linked} from '../world/wards/routine.mjs'
import {validRelay} from '../world/wards/relay.mjs'
import {validBell} from '../world/wards/bell.mjs'
import {shiftsById} from '../world/wards/neighbours.mjs'
import {derive} from '../world/continuation/bridge.mjs'
import {start,present,step} from '../world/continuation/engine.mjs'
const newBook=()=>create('test_margin_v4')
const act=(w,type,body={})=>command(w,{type,...body})
const go=(w,where)=>act(w,'travel',{where})
const decide=(w,choice)=>act(w,'advance',{choice})
const person=(w,id)=>w.people.find(p=>p.id===id)
const option=(w,id,part)=>view(w).people.find(p=>p.id===id)?.options.find(q=>q.includes(part))
async function ask(w,id,part){
 const text=option(w,id,part)
 assert(text,id+' '+part+' at '+view(w).time)
 await act(w,'talk',{id,text})
}
const restored=w=>JSON.parse(JSON.stringify(w))
async function open(early=true){
 const w=newBook()
 for(const part of ['wax','tide','number'])await act(w,'letter',{...view(w).body,part})
 await settle(w,view(w).boundary.atMs)
 await act(w,'infer',{answer:'void'})
 await decide(w,early?0:1)
 await act(w,'wait',{until:'seal'})
 await go(w,'east')
 return w
}
test('Footsteps • public shifts have one occupation, one body and a reachable street entrance',()=>{
 const w=newBook()
 assert(linked(w))
 assert.equal(Object.keys(streetRoster()).length,156)
 assert.equal(Object.keys(shiftsById).length,168)
 const posts=new Set()
 for(const [id,shift] of Object.entries(shiftsById)){
  assert.equal(person(w,id).job,shift.job)
  const list=shiftList(w,id)
  for(const [i,part] of list.entries()){
   const prior=list[i-1]
   if(prior){assert(prior.end<=part.start);assert.equal(prior.to,part.from)}
   assert(Number.isFinite(lanes.meters(points[part.from],part.to)))
  }
  const stop=list.find(p=>!p.indoor&&p.activity==='work'&&p.to.startsWith('station'))
  if(stop){assert(!posts.has(points[stop.to].join()));posts.add(points[stop.to].join())}
 }
 assert(posts.size>=35)
 for(const [id,[x,z]] of Object.entries(points))if(id.startsWith('station')&&x>=30&&x<=37)assert(Math.abs(z-31.35)>1,id+' blocks the yard approach')
 const output=view(w),ids=[...output.people,...output.ward.walkers].map(x=>x.id)
 assert.equal(ids.length,new Set(ids).size)
 for(const [id,part] of Object.entries(streetSlots(w)))if(part?.indoor||!part)assert(!ids.includes(id))
 assert(!linked(create('test_margin_v3')))
 delete w.watch.routeEdition
 assert(!linked(w))
 assert(!Object.hasOwn(streetSlots(w),'r120'))
})
for(const [label,m,s,outcome,named,heard] of [
 ['early',42,0,'refused',true,true],
 ['one second left',48,29,'refused',true,true],
 ['same second',48,30,'accepted',true,false],
 ['arrives late',48,40,'accepted',true,false],
 ['missed the name',49,0,'accepted',false,false],
 ['no time to ask at stall',56,0,'accepted',false,false]
])test('Footsteps • '+label+' • movement, watch, reloading agree',async()=>{
 const w=await open()
 await settle(w,at(9,m,0,s))
 await ask(w,'noah','找个替班')
 assert.equal(w.relay.ordered,at(9,m+3,0,s))
 const fast=restored(w)
 await act(fast,'wait',{until:'knock'})
 while(w.clock.nowMs<at(10)){
  await settle(w,Math.min(at(10),w.clock.nowMs+33000))
  assert(validRelay(w))
  const x=streetSlots(w).grace
  if(x?.to==='front'&&x.from!==x.to)assert(named)
 }
 const saved=restored(w)
 await settle(saved,at(10,26))
 await settle(fast,at(10,26))
 assert.deepEqual(saved.relay,fast.relay)
 assert.equal(saved.relay.named,named)
 assert.equal(!!saved.relay.heard,heard)
 assert.equal(saved.knock.outcome,outcome)
 assert.equal(fast.act.delivery,outcome)
 assert.equal(saved.act.gossip,heard)
 assert.equal(memory(saved,'grace').some(row=>row.object==='private-heard-at-stall'),named)
 if(heard)assert(saved.relay.heard<saved.knock.atMs)
 if(named&&!heard)assert(saved.relay.complete>=saved.knock.atMs)
 assert(validRelay(saved))
 saved.relay.branch='a different branch'
 assert(!validRelay(saved))
})
test('Footsteps • silence, rejection at last call and the unanswered door',async()=>{
 const w=await open()
 await settle(w,at(9,57))
 await assert.rejects(ask(w,'noah','找个替班'),/来不及/)
 assert.equal(w.clock.nowMs,at(9,57))
 assert.equal(w.relay,undefined)
 await settle(w,at(10,26))
 assert.equal(w.act.delivery,'accepted')
 const u=await open(false)
 await settle(u,at(16,20))
 assert.equal(u.knock.outcome,'absent')
})
const when=[at(9,21),at(9,41),at(16,20),at(8,10,1),at(16,40,1),at(21,0,1)]
async function commission(owner,i,{privateAsk=false,trust=0,occupied=false,agreed=true}={}){
 const w=newBook()
 await settle(w,when[i])
 await go(w,owner==='nelly'?'market':'chapel')
 if(owner==='hermann'&&agreed)await ask(w,owner,'为什么每年都要点名')
 assert(!option(w,owner,'海边有口'))
 await ask(w,owner,'听说什么怪事')
 if(owner==='nelly')person(w,owner).trust=trust
 if(occupied)for(const id of Object.keys(shiftsById))w.watch.postings[id]='hall'
 await ask(w,owner,privateAsk?'私下查查':'街坊，谁')
 assert(validBell(w))
 assert(w.thread?.plan)
 return w
}
for(const owner of ['nelly','hermann'])for(let i=0;i<6;i++)
test('Footsteps • '+owner+' public enquiry '+i+' has a reachable contact and sealed answer',async()=>{
 const w=await commission(owner,i)
 const b=w.thread.plan
 assert.equal(b.kind,'visit')
 assert(!view(w).bell.result)
 await settle(w,b.due-1)
 assert(!w.thread.other)
 const save=restored(w)
 await settle(w,b.due)
 assert.equal(w.thread.other,b.target)
 assert.equal(b.met,w.clock.nowMs)
 assert.equal(placeOf(w,person(w,b.target)),w.where)
 assert.equal(zone(pointNow(w,b.target)),w.where)
 assert(option(w,b.target,'小钟'))
 assert(!view(w).bell.read)
 assert(!b.sent)
 await settle(w,b.due)
 assert(b.finished)
 assert(!view(w).bell.result)
 assert(!view(w).bell.detail.includes(person(w,b.target).threadReply))
 const face=restored(w)
 if(option(face,b.target,'小钟')){
  await ask(face,b.target,'小钟')
  assert(view(face).bell.read)
 }
 await settle(w,b.pickup)
 assert(!view(w).bell.canRead)
 await assert.rejects(act(w,'readBell'),/档案馆/)
 await go(w,'desk')
 assert(view(w).bell.canRead)
 await act(w,'readBell')
 const receipt=view(w).bell
 assert(receipt.read)
 assert.equal(receipt.detail,person(w,b.target).threadReply)
 assert(['found','declined'].includes(receipt.result))
 assert(!w.signed.includes(b.target))
 assert(validBell(w))
 await assert.rejects(act(w,'readBell'))
 await settle(save,b.pickup)
 assert.equal(save.thread.other,b.target)
 assert.equal(save.thread.plan.result,b.result)
 assert(validBell(save))
 save.thread.plan.branch='another'
 assert(!validBell(save))
})
test('Footsteps • discreet enquiries respect trust, opportunity and the origin of the knot',async()=>{
 for(const [id,opts,expected] of [['nelly',{privateAsk:true,trust:2},'private'],['hermann',{privateAsk:true},'private'],['nelly',{occupied:true},'missed'],['hermann',{agreed:false},'declined']]){
  const w=await commission(id,1,opts)
  const p=w.thread.plan
  await settle(w,p.due+15*MINUTE)
  assert.equal(p.result,expected)
  assert(!w.thread.other)
  await go(w,'desk');await act(w,'readBell')
  if(expected==='private')assert.match(view(w).bell.detail,id==='nelly'?/外甥.*纸结/:/祭台.*钟舌/)
 }
 const low=await commission('nelly',1,{privateAsk:true})
 assert(low.thread.quiet)
 assert.equal(low.thread.plan.kind,'visit')
 await settle(low,low.thread.plan.due)
 assert(low.thread.other)
 const p=person(low,low.thread.other)
 assert.equal(low.thread.leak,p.temper!=='讲规矩'&&p.nature[0]>p.nature[4])
 p.nature[4]=0;p.trust=0;p.temper='胆小'
 await settle(low,low.thread.plan.due)
 assert.equal(low.thread.plan.result,'declined')
})
test('Footsteps • an errand in motion and a sealed note restore without early information or duplicate arrivals',async()=>{
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE timeline(slot TEXT,revision INTEGER,content TEXT)')
 const shelf=bookshelf(db,stops)
 function save(w,id){
  const slot=w.watch.studySlot
  shelf.commit(slot,w,w,{type:'bookmark',id})
  const page=shelf.all(slot).find(p=>p.id===id)
  return ()=>shelf.restore(slot,page)
 }
 const w=await open()
 await ask(w,'noah','找个替班')
 await settle(w,at(9,55))
 const midway=save(w,'hand1')
 await settle(w,at(10,26))
 const r=midway()
 assert(!r.relay.heard)
 assert.equal(streetSlots(r).grace.to,'front')
 await settle(r,at(10,26))
 assert.deepEqual(w.relay,r.relay)
 assert.equal(r.events.filter(e=>e.text.includes('隔门回她')).length,1)
 const u=await commission('hermann',1)
 await settle(u,u.thread.plan.due+50*MINUTE)
 await go(u,'desk')
 const letter=save(u,'hand2')
 await act(u,'readBell')
 const t=letter()
 assert(view(t).bell.canRead&&!view(t).bell.result)
 await act(t,'readBell')
 await settle(t,t.clock.nowMs+2*MINUTE)
 assert.equal(t.events.filter(e=>e.text.includes('的便条送到档案馆')).length,1)
 assert.equal(t.events.filter(e=>e.text.includes('的便条随手记收好')).length,1)
 assert.equal(view(t).bell.detail,view(u).bell.detail)
 db.close()
})
test('Footsteps • the watch can stop for the agreed delivery before the encounter begins',async()=>{
 const w=await commission('hermann',1)
 assert(!w.thread.plan.met)
 const estimate=w.thread.plan.due+50*MINUTE
 for(let i=0;i<12&&!w.thread.plan.sent;i++){
  const b=view(w).boundary
  assert(b.atMs<=estimate)
  await act(w,'chime',{until:b.kind})
 }
 assert.equal(w.thread.plan.sent,estimate)
 assert(!w.thread.plan.read)
})
test('Footsteps • the keeper walks to the roll call and the late worker leaves through the front door',async()=>{
 const w=await open()
 await settle(w,at(10,59))
 assert.equal(placeOf(w,person(w,'martha')),'desk')
 await settle(w,at(11,1))
 assert.equal(streetSlots(w).martha.from,'visitor')
 assert.equal(placeOf(w,person(w,'martha')),'in-transit')
 await settle(w,at(23,55,2))
 assert.equal(streetSlots(w).hermann.from,'warden')
 assert.equal(placeOf(w,person(w,'hermann')),'in-transit')
 await settle(w,at(23,58,2))
 assert.equal(placeOf(w,person(w,'hermann')),'desk')
})
async function door(w,id,choice){
 const v=view(w),{minutes,allowed}=v.ward.doors[id]
 assert(allowed)
 await act(w,'ward',{op:'travel',id,minutes,...v.body})
 assert(view(w).ward.doors[id].options.includes(choice),id)
 await act(w,'ward',{op:'door',id,choice,...view(w).body})
}
async function seal(w){
 await go(w,'desk')
 await ask(w,'lin','愿意替我核实工钱')
 await act(w,'lodging',{op:'file',turn:2,choice:1})
 await settle(w,at(8,10,1));await go(w,'chapel')
 await ask(w,'hermann','为什么每年都要点名')
 await decide(w,1);await go(w,'inn');await ask(w,'grace','汤是给谁')
 for(const c of [1,1,0])await decide(w,c)
 await go(w,'desk');await decide(w,0)
 return derive('test_margin_v4',w)
}
test('Footsteps • water, soup and a sealed reply carry over without changing the verdict',async()=>{
 const w=await open()
 await settle(w,at(10,26))
 const baseline=await seal(restored(w))
 for(const [id,c] of [['pump','take'],['seam','ask'],['slip','wright'],['watch','file'],['soup','soup'],['loft','message']])await door(w,id,c)
 const revised=await seal(w)
 assert.equal(revised.seed.route,baseline.seed.route)
 assert.notEqual(revised.key,baseline.key)
 assert.deepEqual(revised.seed.neighbourhood,{water:'signed',bowl:'held',letter:'left'})
 const n=start(revised.seed)
 assert(present(n).actions.some(a=>a.id==='pumpMail'))
 assert(!present(start(baseline.seed)).actions.some(a=>a.id==='pumpMail'))
 const sent=step(n,'pumpMail')
 assert(!sent.ward)
 assert.equal(sent.tickets,n.tickets)
 assert(!present(sent).actions.some(a=>a.id==='shelter'))
 const next=step(sent,'wait')
 assert(next.ward)
 assert.throws(()=>step(next,'pumpMail'))
 assert.throws(()=>step(step(step(step(n,'wait'),'wait'),'wait'),'pumpMail'))
 w.wards.seam=0
 assert.throws(()=>derive('test_margin_v4',w))
})
