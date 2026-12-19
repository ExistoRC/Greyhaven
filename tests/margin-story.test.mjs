import test from 'node:test'
import assert from 'node:assert/strict'
import {playStory} from '../experiments/watch-consequences/story.mjs'
import {playMarginStory} from '../experiments/margin/story.mjs'
import {boundary,view} from '../world/watch.mjs'
import {at,MINUTE} from '../world/schedule.mjs'
import {memory} from '../world/evolution.mjs'

const bells=[at(17,30),at(15,30,1),at(20,30,2)]
const original={
 A:['accepted','closed','private',4],
 B:['absent','checked','public',2],
 C:['refused','closed','private',3],
 D:['absent','expired','echo',0]
}

for(const [route,expected] of Object.entries(original)){
 test(`页边主线 ${route} · 三版原行程都能完成，保留原投递、查访、证词与结局`,async()=>{
  const {world:old}=await playStory(route)
  for(const edition of [1,2,3]){
   const {world:w,log}=await playMarginStory(route,edition)
   assert.equal(w.margin.edition,edition)
   assert.equal(w.turn,8)
   assert.equal(w.clock.nowMs,at(7,20,3))
   assert.equal(boundary(w),null)
   assert(view(w).margin.closed)
   assert.equal(w.ending,null)
   assert.deepEqual([w.act.delivery,w.visit.status,w.verdict.route,w.verdict.confidence],expected)
   for(const key of ['act','knock','chat','caseFile','deliveryWitnessed','signed','verifiedBy',
    'sawBell','hasName','exposed','invited','privateHearing','missedHearing','verdict']){
    assert.deepEqual(w[key],old[key],`V${edition} ${route} · ${key}`)
   }
   assert.equal(w.visit.sorterId,old.visit.sorterId)
   assert.deepEqual(w.margin.rounds.map(r=>r.atMs),bells)
   assert(w.margin.rounds.every(r=>!r.diverted&&!r.seen))
   assert.equal(w.margin.rounds[2].assurance,0)
   if(route==='C'||route==='D'){
    assert.deepEqual(log.filter(a=>['marginBell','visit'].includes(a.until)).map(a=>a.end),
     [bells[0],at(17,54)])
   }
   // Repeat with the same story choices. Of the three successful hearings,
   // only B is exactly at Edward's threshold before the two interventions.
   const {world:changed}=await playMarginStory(route,edition,{days:{1:['divert'],2:['divert']}})
   assert.equal(changed.act.ink,w.act.ink-2)
   assert.equal(changed.margin.rounds[2].assurance,-1)
   assert.equal(changed.verdict.confidence,w.verdict.confidence-1)
   assert.equal(changed.verdict.proof,w.verdict.proof)
   assert.equal(changed.verdict.route,route==='B'?'echo':w.verdict.route)
  }
 })
}

const noMap=(edition,waitAt,days)=>playMarginStory('B',edition,{omit:['map'],waitAt,days})
const hearing=w=>[w.act.ink,w.verdict.confidence,w.verdict.route]

test('B · 不点亮页边，少问一句旧图，单靠去圣维尔堂不能补回信心',async()=>{
 const {world:w}=await noMap(0,'chapel')
 assert.equal(w.margin,undefined)
 assert(!w.act.survey)
 assert.deepEqual(hearing(w),[2,1,'echo'])
})

for(const edition of [1,2,3]){
 test(`V${edition} · B 不借图，只有亲见试铃封套才补回一点信心`,async()=>{
  const {world:pier}=await noMap(edition,'pier')
  const {world:chapel}=await noMap(edition,'chapel')
  assert.deepEqual(hearing(pier),[2,1,'echo'])
  assert.deepEqual(hearing(chapel),[2,2,'public'])
  assert.deepEqual(pier.chat,chapel.chat)
  assert.deepEqual(pier.act,chapel.act)
  for(const w of [pier,chapel]){
   assert(!w.act.survey&&w.exposed&&w.invited&&w.verdict.proof)
   assert.deepEqual(w.signed,['lin'])
   const r=w.margin.rounds[2]
   assert.equal(r.seen,w===chapel)
   assert.equal(r.assurance,w===chapel?1:0)
   assert(memory(w,'edward').some(m=>m.object==='margin-bell'&&m.status==='confirmed'))
  }
 })

 test(`V${edition} · B 同在厂门等到 20:30，改送多花一墨两分钟，既能验封也能保薪`,async()=>{
  const {world:before}=await noMap(edition,'gate')
  const {world:after,log}=await noMap(edition,'gate',{3:['divert']})
  const {world:missed}=await noMap(edition,'chapel',{3:['divert']})
  assert.deepEqual(hearing(before),[2,1,'echo'])
  assert.deepEqual(hearing(after),[1,2,'public'])
  assert.deepEqual(hearing(missed),[1,1,'echo'])
  const edit=log.find(a=>a.op==='divert')
  assert.equal(edit.end-edit.start,2*MINUTE)
  assert.deepEqual([before,after,missed].map(w=>{
   const r=w.margin.rounds[2]
   return [r.to,r.where,r.seen,r.loss]
  }),[['chapel','gate',false,0],['gate','gate',true,0],['gate','chapel',false,0]])
  assert.match(JSON.stringify(view(after).margin.history),/亲见 · 试铃封套/)
  assert.match(JSON.stringify(view(missed).margin.history),/回条 · 试铃封套/)
 })
}

test('B · 持旧图且亲见封套，证人、旧名、守钟人、请柬、主持缺一仍未应答',async()=>{
 for(const omit of ['witness','name','bell','invite','hearing']){
  const {world:w}=await playMarginStory('B',3,{omit:[omit],waitAt:'chapel'})
  assert(w.act.survey&&w.verdict.confidence>=2)
  assert.equal(w.margin.rounds[2].assurance,1)
  assert.equal(w.verdict.proof,!['name','bell'].includes(omit))
  assert.equal(w.signed.length,omit==='witness'?0:1)
  assert.equal(w.invited,omit!=='invite')
  assert.equal(!!w.missedHearing,omit==='hearing')
  assert.equal(w.verdict.responds,false,omit)
  assert.equal(w.verdict.route,'echo',omit)
 }
})

for(const edition of [2,3]){
 test(`V${edition} · 林记得首日的核账委托，寄出保函不等于签署证词`,async()=>{
  const options={days:{3:['desk','ask']},waitAt:'chapel'}
  const {world:full,log}=await playMarginStory('B',edition,options)
  const {world:partial}=await playMarginStory('B',edition,{...options,omit:['witness']})
  const ask=log.find(a=>a.op==='ask')
  assert.equal(ask.end-ask.start,4*MINUTE)
  assert.deepEqual(hearing(full),[2,3,'public'])
  assert.deepEqual(hearing(partial),[2,2,'echo'])
  assert.deepEqual(full.signed,['lin'])
  assert.deepEqual(partial.signed,[])
  assert.deepEqual(full.margin.rounds.slice(0,2).map(r=>[r.initiative,r.loss]),[['warn',3],['contest',2]])
  assert.equal(full.margin.rounds[2].bond,4)
  assert.equal(partial.margin.rounds[2].bond,2)
  assert.equal(full.margin.rounds[2].loss,0)
  assert.equal(partial.margin.rounds[2].loss,2)
 })
}

test('V3 · 第二笔前净线和事后还笔都能保住点名，代价分别是保函和笔权',async()=>{
 const pair=(second,third=[])=>playMarginStory('B',3,{days:{1:['divert'],2:second,3:third},waitAt:'pier'})
 const {world:risk}=await pair(['chapel','divert'])
 const {world:safe,log}=await pair(['chapel','ward','divert'])
 const {world:returned}=await pair(['chapel','divert'],['yield'])
 const ward=log.find(a=>a.op==='ward')
 assert.equal(ward.end-ward.start,4*MINUTE)
 for(const w of [risk,safe,returned]){
  assert(w.act.survey&&w.hasName&&w.invited&&w.verdict.proof)
  assert.deepEqual(w.margin.rounds.map(r=>r.diverted),[true,true,false])
  assert.deepEqual(w.margin.rounds.map(r=>r.loss),[0,0,4])
  assert.deepEqual(w.chat,risk.chat)
  assert.deepEqual(w.act,risk.act)
 }
 assert(safe.margin.burned)
 assert(returned.margin.surrendered)
 assert.equal(risk.margin.rounds[2].assurance,-1)
 assert.equal(safe.margin.rounds[2].assurance,0)
 assert.deepEqual(hearing(risk),[0,1,'echo'])
 assert.deepEqual(hearing(safe),[0,2,'public'])
 assert.deepEqual(hearing(returned),[0,2,'public'])
 // The official who already saw the salt mark remembers it after surrender.
 const {world:refused}=await pair(['chapel','divert'],['yield','desk','ask'])
 assert.match(JSON.stringify(view(refused).margin.history),/林推回了纸/)
 assert.equal(refused.margin.rounds[2].loss,4)
})

test('V3 · 拓读后仍须核对并寄给奥托，他自己申诉的发票不能替代守钟人',async()=>{
 const {world:hint}=await noMap(3,'chapel',{3:['peek','inn']})
 const days={3:['peek','inn','send']}
 const {world:invoice}=await noMap(3,'chapel',days)
 const {world:noBell}=await playMarginStory('B',3,{days,waitAt:'chapel',omit:['bell']})
 assert.equal(hint.margin.rounds[2].loss,4)
 assert.equal(invoice.margin.rounds[2].loss,0)
 assert.equal(invoice.margin.rounds[2].initiative,'petition')
 assert.deepEqual(hearing(hint),[2,2,'public'])
 assert.deepEqual(hearing(invoice),[2,2,'public'])
 assert.equal(noBell.margin.rounds[2].loss,0)
 assert.equal(noBell.verdict.proof,false)
 assert.deepEqual(hearing(noBell),[2,3,'echo'])
})
