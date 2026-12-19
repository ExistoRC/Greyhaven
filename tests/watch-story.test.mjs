import test from 'node:test'
import assert from 'node:assert/strict'
import {playStory} from '../experiments/watch-consequences/story.mjs'
import {command,view,boundary,stops} from '../world/watch.mjs'
import {at,hhmm} from '../world/clock.mjs'
import {opportunities} from '../world/agency.mjs'

const outcomes={
 A:['accepted','east','closed','private'],
 B:['absent','gate','checked','public'],
 C:['refused','east','closed','private'],
 D:['absent','desk','expired','echo']
}

for(const [id,expected] of Object.entries(outcomes)){
 test('主线 '+id+' · 从同一世界的三个当班时刻走到正式结卷',async()=>{
  const calls=[]
  const {world:w,log}=await playStory(id,async(world,day)=>{
   calls.push([world,day,world.clock.nowMs,world.turn])
   assert.deepEqual(opportunities(world).map(o=>o.kind),['initiative','handoff'])
   // Exercise an asynchronous detour. Leave the archivist away from the desk.
   for(const where of ['hall','pier','east','alley','desk','inn','market']){
    await command(world,{type:'travel',where})
   }
  })
  assert(calls.every(([world])=>world===w))
  assert.deepEqual(calls.map(c=>c.slice(1)),[
   [1,at(9,21),0],[2,at(8,10,1),3],[3,at(10,0,2),6]
  ])
  assert.equal(w.turn,8)
  assert.equal(w.clock.nowMs,at(7,20,3))
  assert.equal(boundary(w),null)
  assert.equal(w.ending,null)
  assert.deepEqual([w.act.delivery,w.knock.where,w.visit.status,w.verdict.route],expected)
  assert.equal(w.deliveryWitnessed,expected[1]==='east')
  assert.deepEqual(w.watch.sources.map(s=>s.source),Array(4).fill('copy'))
  assert(w.watch.inferred)
  assert.deepEqual(w.signed,id==='D'?[]:['lin'])
  assert.deepEqual(w.verifiedBy,w.signed)
  assert.equal(w.invited,id!=='D')
  assert.equal(w.sawBell,id!=='D')
  assert.equal(w.exposed,id==='B')
  assert.deepEqual([...new Set(log.map(e=>e.day))],[1,2,3,4])
  assert(log.every((e,i)=>stops[e.where]&&e.action&&e.result&&e.time===hhmm(e.atMs)&&
    (!i||e.atMs>=log[i-1].atMs)))
  assert.equal(log.at(-1).atMs,w.clock.nowMs)
  assert.equal(log.at(-1).result,view(w).route[1])
 })
}

test('守信与补过 · 都能闭门点名，守诺、罚单和缺勤分属不同经历',async()=>{
 const {world:a}=await playStory('A')
 const {world:c}=await playStory('C')
 assert.equal(a.act.request,'quiet')
 assert(a.act.pledge&&!a.act.breached&&!a.act.wageSlip)
 assert.equal(c.act.request,'help')
 assert(c.act.gossip&&c.act.wageSlip&&!c.act.pledge)
 assert.equal(c.caseFile.checkIn.attended,false)
 assert(c.caseFile.checkIn.atMs>=at(16))
 assert(c.events.some(e=>e.text.includes('追回工钱')))
 for(const w of [a,c]){
  assert(w.chat.some(t=>t.id==='grace'))
  assert(w.hasName&&w.privateHearing)
  assert.equal(w.act.ink,2)
 }
})

test('追查与留白 · 厂门点名、诺亚证言与分拣员核查不能由翌日存根补齐',async()=>{
 const {world:b}=await playStory('B')
 const {world:d,log}=await playStory('D')
 assert.equal(b.caseFile.rollCall.atMs,at(16))
 assert(b.caseFile.account.atMs>at(16,20))
 assert(view(b).visit.sorterId)
 assert(b.act.survey&&b.hasName)
 assert.equal(b.act.ink,2)
 assert.equal(d.caseFile.stub.number,'E-317')
 assert(!d.caseFile.account&&!d.caseFile.rollCall&&!d.visit.sorterId)
 assert(d.missedHearing&&!d.verdict.proof)
 assert.equal(d.act.ink,3)
 assert.doesNotMatch(JSON.stringify(log),/隔着门|答到|退件结|听诺亚/)
})
