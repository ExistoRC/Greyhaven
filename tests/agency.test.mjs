import test from 'node:test'
import assert from 'node:assert/strict'
import {create,command,settle,stops} from '../world/watch.mjs'
import {memory,record} from '../world/evolution.mjs'
import {at} from '../world/schedule.mjs'
import {opportunities,commitDecision,syncAgency,agencyView,agencyAction} from '../world/agency.mjs'

const actor=(w,id)=>w.people.find(p=>p.id===id)
const move=(w,kind)=>opportunities(w).find(m=>m.kind===kind)
const item=(w,id)=>agencyView(w).items.find(x=>x.id===id)
const save=w=>JSON.parse(JSON.stringify(w))
function day(w,d){
 w.clock.nowMs=at(9,21,d)
 syncAgency(w)
}
function decide(w,kind,code){
 const m=move(w,kind)
 assert.ok(m?.choices[code])
 commitDecision(w,m.id,code)
 return m.id
}

test('从真实轮值开卷到第四日结案，走到接件岗才可签领；不额外推进游戏时钟',async()=>{
 const w=create(),begin=w.clock.nowMs
 assert.deepEqual(agencyView(w),{items:[]})
 assert.deepEqual(opportunities(w).map(m=>m.actorId),['lin','howe'])
 const which=decide(w,'initiative','check'),other=decide(w,'handoff','issue')
 assert.equal(w.clock.nowMs,begin)
 assert.equal(item(w,which).where,'desk')
 assert.equal(item(w,other).where,'hall')
 assert.deepEqual(item(w,other).actions,[])
 assert.throws(()=>agencyAction(w,other,'issue'))
 agencyAction(w,which,'check')
 assert.equal(actor(w,'lin').trust,1)
 await command(w,{type:'travel',where:'hall'})
 assert.deepEqual(item(w,other).actions.map(a=>a.id),['issue'])
 agencyAction(w,other,'issue')
 assert.equal(w.clock.nowMs,begin+60_000)
 const time=at(8,10,1)
 await settle(w,time-1)
 syncAgency(w)
 assert.equal(w.agency.entries[0].deliveredAtMs,undefined)
 assert.deepEqual(opportunities(w),[])
 await settle(w,time)
 syncAgency(w)
 assert.equal(w.agency.entries[0].deliveredAtMs,time)
 assert.deepEqual(opportunities(w).map(m=>m.actorId),['otto','howe'])
 const second=decide(w,'initiative','check')
 await command(w,{type:'travel',where:'gate'})
 assert.equal(item(w,second).actions[0].id,'pair')
 agencyAction(w,second,'pair')
 assert.equal(w.agency.entries.at(-1).voucher,other)
 await settle(w,at(8,10,2))
 syncAgency(w)
 const next=move(w,'handoff')
 assert.equal(next.actorId,'carter')
 assert.ok(next.choices.review)
 await settle(w,at(7,20,3))
 assert.ok(w.verdict)
 assert.throws(()=>commitDecision(w,next.id,'review'))
 assert.deepEqual(opportunities(w),[])
 assert.deepEqual(agencyView(w).items,[])
})

test('七日隔离实验只移动绝对时间，真实岗位每日两份决定，读档不重复交班',()=>{
 const w=create()
 const ids=new Set()
 for(let d=0;d<7;d++){
  day(w,d)
  const ms=w.clock.nowMs,offers=opportunities(w)
  assert.deepEqual(offers.map(m=>m.kind),['initiative','handoff'])
  assert.deepEqual(opportunities(save(w)),offers)
  const original=JSON.stringify(w)
  syncAgency(w)
  agencyView(w)
  assert.equal(JSON.stringify(w),original)
  for(const m of offers){
   assert.ok(!ids.has(m.id))
   ids.add(m.id)
   assert.ok(m.scene.includes(actor(w,m.actorId).name))
   assert.ok(m.choices[m.fallback])
   assert.ok(Object.keys(m.choices).length>=2)
   commitDecision(w,m.id,m.fallback)
   const entry=item(w,m.id)
   assert.ok(Object.hasOwn(stops,entry.where))
   w.where=entry.where
   const act=item(w,m.id).actions[0]
   assert.ok(act)
   agencyAction(w,m.id,act.id)
   const before=JSON.stringify(w)
   commitDecision(w,m.id,m.fallback)
   agencyAction(w,m.id,act.id)
   assert.equal(JSON.stringify(w),before)
   assert.deepEqual(item(w,m.id).actions,[])
  }
  assert.deepEqual(opportunities(w),[])
  assert.equal(w.clock.nowMs,ms)
 }
 assert.equal(w.agency.entries.length,14)
 assert.equal(w.agency.entries.filter(r=>r.deliveredAtMs).length,6)
 assert.ok(w.agency.entries.some(r=>r.code==='review'))
 assert.equal(w.turn,0)
})

test('同一快照分流，核号、匿名、封存、婉拒与无人办理影响接班权限',()=>{
 const root=create()
 for(const [code,act,options] of [
  ['check','check',['hold','issue']],
  ['mask','mask',['hold','return','trace']],
  ['seal','seal',['hold','return']],
  ['check','decline',['hold','return']],
  ['check',null,['hold','return']]
 ]){
  const w=save(root),id=decide(w,'initiative',code)
  if(act)agencyAction(w,id,act)
  assert.equal(actor(w,'lin').trust,act&&act!=='decline'?1:0)
  assert.equal(actor(w,'howe').memory.length,0)
  day(w,1)
  const hand=move(w,'handoff')
  assert.deepEqual(Object.keys(hand.choices),options)
  assert.ok(!hand.scene.includes('林·梅森'))
  assert.ok(!hand.scene.includes('婉拒'))
  const copy=save(w)
  assert.deepEqual(move(copy,'handoff'),hand)
  actor(copy,'howe').memory=[]
  assert.equal(move(copy,'handoff'),undefined)
  assert.throws(()=>commitDecision(copy,hand.id,hand.fallback))
  const altered=save(w)
  actor(altered,'howe').memory.at(-1).channel='查档'
  assert.equal(move(altered,'handoff'),undefined)
  const foreign=save(w)
  foreign.clock.branchId='another-branch'
  assert.deepEqual(opportunities(foreign),[])
  assert.deepEqual(agencyView(foreign).items,[])
  assert.equal(actor(w,'lin').trust,act&&act!=='decline'?1:0)
 }
})

test('预约不写玩家决定，拒绝伪码、异卷、职权变化、错位与过期请求',()=>{
 const w=create(),m=move(w,'initiative'),before=JSON.stringify(w)
 assert.throws(()=>commitDecision(create(),m.id,'check'))
 for(const code of ['toString','__proto__','constructor','pair',['check'],undefined]){
  assert.throws(()=>commitDecision(w,m.id,code))
 }
 assert.equal(JSON.stringify(w),before)
 actor(w,'lin').trust=-1
 assert.throws(()=>commitDecision(w,m.id,'check'))
 assert.equal(move(w,'initiative').choices.check,undefined)
 const key=decide(w,'initiative','seal')
 assert.equal(w.agency.entries[0].action,undefined)
 assert.throws(()=>commitDecision(w,key,'mask'))
 assert.throws(()=>agencyAction(w,key,'check'))
 assert.throws(()=>agencyAction(w,key,'pair'))
 w.watch.postings.lin='market'
 assert.throws(()=>agencyAction(w,key,'seal'))
 w.watch.postings.lin='desk'
 const hand=move(w,'handoff')
 w.clock.nowMs=at(18)
 assert.deepEqual(opportunities(w),[])
 assert.throws(()=>commitDecision(w,hand.id,'issue'))
 assert.throws(()=>agencyAction(w,key,'seal'))
 assert.equal(actor(w,'lin').trust,-1)
 assert.deepEqual(item(w,key).actions,[])
})

test('委托与接班隔离私聊、主线记录及无权接收的部门',()=>{
 const w=create(),original=opportunities(w)
 record(w,'lin','这页的名字是机密。','lin-private',null,'查档')
 w.chat.push({id:'lin',q:'市政厅私聊口令',a:'私下猜测'})
 assert.deepEqual(opportunities(w),original)
 const id=decide(w,'initiative','check')
 agencyAction(w,id,'check')
 const other=save(w)
 actor(other,'howe').org=4
 day(other,1)
 assert.equal(actor(other,'howe').memory.length,0)
 assert.equal(move(other,'handoff'),undefined)
 day(w,1)
 const rows=memory(w,'howe')
 assert.equal(rows.length,1)
 assert.match(rows[0].value,/旧卷借阅单，当面核号/)
 const view=JSON.stringify([rows,opportunities(w),agencyView(w)])
 for(const secret of ['这页的名字是机密','私聊口令','私下猜测','转正'])assert.ok(!view.includes(secret))
 assert.equal(memory(w,'arthur').length,0)
})
