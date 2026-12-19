import test from 'node:test'
import assert from 'node:assert/strict'
import {buildCase,caseIds,scene,adjudicate} from './cases.mjs'
import {project} from './project.mjs'
import {create,command,settle} from '../../world/watch.mjs'
import {agencyView,opportunities} from '../../world/agency.mjs'
import {LiveSession} from '../../world/live-session.mjs'
import {marginView,marginConfidence} from '../../world/margin.mjs'
import {at,MINUTE} from '../../world/schedule.mjs'

const ballot=(w,actions={})=>Object.fromEntries(scene(w).tasks.map(t=>[
 t.actorId,{choice:actions[t.actorId]??t.fallback,refs:[t.facts.find(f=>f.owner===t.actorId).id]}
]))
const go=(w,where)=>command(w,{type:'travel',where})
const accept=(w,row,action)=>new LiveSession(null).operate(w,{type:'agency',id:row.id,action})
const ask=(w,op)=>command(w,{type:'margin',op,stamp:marginView(w).stamp})
const roles=w=>scene(w).tasks.map(t=>t.actorId)

test('正式第四版仍按原班表，三日会商按实际开班给出三张完整工作卡',async()=>{
 const plain=create('test_margin_v4')
 assert.equal(plain.agency.entries[0].via,'roster')
 assert.equal(plain.agency.entries[0].actorId,'lin')
 assert.deepEqual(scene(plain).tasks,[])
 const w=create('test_margin_v4',{council:true})
 assert.deepEqual(w.agency.entries,[])
 assert.deepEqual(roles(w),['lin','howe','nora'])
 adjudicate(w,ballot(w))
 assert.equal(w.council.note.actorId,'nora')
 assert.equal(w.council.note.day,1)
 await settle(w,at(8,10,1))
 assert.deepEqual(roles(w),['otto','howe','ada'])
 adjudicate(w,ballot(w))
 assert.equal(w.council.note.actorId,'ada')
 assert.equal(w.council.note.day,2)
 await settle(w,at(9,59,2))
 assert.deepEqual(scene(w).tasks,[])
 await settle(w,at(10,0,2))
 assert.deepEqual(roles(w),['nora','carter','otto'])
 await settle(w,at(18,0,2))
 assert.deepEqual(scene(w).tasks,[])
})

test('第三日三组真实分支可重复，账号、分卷 ID 和交谈记录不会混入工作卡',async()=>{
 const receipts={A:'accepted',B:'absent',C:'refused'}
 const clerks={A:['hold','issue'],B:['hold','return','trace'],C:['hold','return']}
 for(const id of caseIds){
  const {world:w,tasks,conflicts,day}=await buildCase(id)
  const alt=await buildCase(id,{slot:'margin_v4_council'+id})
  assert.equal(alt.world.watch.studySlot,'margin_v4_council'+id)
  assert.notEqual(w.work.branchId,alt.world.work.branchId)
  assert.deepEqual({tasks,conflicts,day},scene(alt.world))
  assert.equal(day,3)
  assert.equal(w.margin.edition,4)
  assert.equal(w.act.delivery,receipts[id])
  assert.equal(w.clock.nowMs,at(10,0,2))
  assert.equal(w.agency.entries.length,4)
  assert.ok(w.agency.entries.every(e=>e.day<2&&e.via==='roster'))
  assert.equal(w.margin.rounds[0].request.kind,id==='C'?'joint':'strip')
  assert.equal(w.margin.rounds[1].request?.kind,id==='C'?undefined:'strip')
  assert.deepEqual(roles(w),['nora','carter','otto'])
  assert.deepEqual(Object.keys(tasks[1].choices),clerks[id])
  assert.deepEqual(Object.keys(tasks[2].choices),id==='C'?['wait']:['wait','joint','strip'])
  const occupied=conflicts.find(x=>x.resource==='hearing')
  if(id==='C')assert.equal(occupied,undefined)
  else{
   assert.equal(occupied.limit,1)
   assert.ok(occupied.participants.includes('lin:sponsor')&&occupied.participants.includes('otto:joint'))
  }
  for(const task of tasks){
   assert.deepEqual(task.allowed,task.facts.map(f=>f.id))
   assert.ok(task.facts.every(f=>f.scope==='public'||f.owner===task.actorId))
   assert.ok(task.facts.some(f=>f.scope==='private'&&f.owner===task.actorId))
  }
  w.chat.push({id:'nora',q:'PLAYER_PRIVATE',a:'PERSONAL_CHAT'})
  assert.deepEqual(scene(w).tasks,tasks)
  assert.ok(!JSON.stringify(tasks).includes(w.work.branchId))
  assert.doesNotMatch(JSON.stringify(tasks),/玛莎|以利亚|东街三号|信封上的|PLAYER_PRIVATE|PERSONAL_CHAT/)
 }
})

test('跨角色引用、空引、重复、公开常识替代本人证据、伪造签字与过期回执整批拒绝',async()=>{
 const {world:w}=await buildCase('C')
 const before=structuredClone(w)
 for(const refs of [[],['P3A'],['OTTO3A','OTTO3A'],['CARTER3A'],['OTTO3A','NORA3A'],['UNKNOWN']]){
  const choice=ballot(w)
  choice.otto.refs=refs
  assert.throws(()=>adjudicate(w,choice),/引用/)
  assert.deepEqual(w,before)
 }
 for(const changes of [{otto:'joint'},{otto:'strip'},{carter:'issue'},{nora:'constructor'}]){
  assert.throws(()=>adjudicate(w,ballot(w,changes)),/无权/)
  assert.deepEqual(w,before)
 }
 const valid=ballot(w)
 w.clock.branchId='other'
 assert.throws(()=>adjudicate(w,valid))
 assert.equal(w.agency.entries.length,4)
})

test('提议只生成两封来函和一张便条，时钟、原件、责任和申复席须等玩家确认',async()=>{
 const {world:w}=await buildCase('A')
 const proposal=ballot(w,{otto:'joint',nora:'mask',carter:'issue'})
 const before=structuredClone(w)
 assert.equal(adjudicate(w,proposal),w)
 assert.deepEqual(w.clock,before.clock)
 assert.deepEqual(w.margin,before.margin)
 assert.deepEqual(w.agency.ledger,before.agency.ledger)
 assert.equal(w.council.note.choice,'joint')
 assert.ok(w.agency.entries.slice(4).every(r=>r.via==='model'&&!r.action))
 assert.equal(opportunities(w).length,0)
 assert.throws(()=>adjudicate(w,proposal))
 assert.equal(w.agency.entries.length,6)
 await go(w,'market')
 const nora=agencyView(w).items.find(x=>x.actorId==='nora')
 assert.deepEqual(nora.actions.map(a=>a.id),['mask','decline'])
 const beforeAccept=w.clock.nowMs
 await accept(w,nora,'decline')
 assert.equal(w.clock.nowMs,beforeAccept+MINUTE)
 assert.equal(w.agency.entries[4].action,'decline')
 assert.equal(w.agency.entries[5].action,undefined)
 assert.equal(w.margin.request,undefined)
})

test('同一交班编号改变可执行任务和工钱，选了留存又不能暗中签领回条',async()=>{
 for(const [id,code] of [['A','issue'],['B','trace'],['C','return']]){
  const {world:base}=await buildCase(id)
  const run=async code=>{
   const w=structuredClone(base)
   adjudicate(w,ballot(w,{carter:code}))
   await go(w,'gate')
   const offer=agencyView(w).items.find(x=>x.actorId==='carter')
   assert.deepEqual(offer.actions.map(a=>a.id),[code])
   await assert.rejects(accept(w,offer,code==='issue'?'hold':'issue'))
   await accept(w,offer,code)
   await settle(w,at(18,0,2))
   const docket=w.agency.ledger.cases.find(c=>c.applicant==='otto')
   return {id:offer.id,loss:docket.loss,closed:docket.closed?.reason}
  }
  const a=await run(code),b=await run('hold')
  assert.equal(a.id,b.id)
  assert.equal(a.loss,id==='C'?5:0)
  assert.equal(b.loss,id==='A'?4:5)
  if(id!=='C')assert.equal(a.closed,code)
 }
})

test('同一原件柜存或另寄，改变工钱、林的陈情权和爱德华是否收到警讯',async()=>{
 const {world:base}=await buildCase('A')
 for(const [otto,loss,change] of [['joint',0,0],['strip',4,1],['wait',2,0]]){
  const w=structuredClone(base)
  adjudicate(w,ballot(w,{otto,carter:'issue'}))
  await go(w,'gate')
  await accept(w,agencyView(w).items.find(x=>x.actorId==='carter'),'issue')
  if(otto!=='wait'){
   await ask(w,otto)
   await assert.rejects(ask(w,otto==='joint'?'strip':'joint'))
  }
  await go(w,'desk')
  const lin=agencyView(w).echoes.find(x=>x.actorId==='lin')
  assert.equal(lin.actions.some(a=>a.id==='sponsor'),otto!=='joint')
  if(otto==='strip')await accept(w,lin,'sponsor')
  await settle(w,at(20,30,2))
  assert.equal(w.margin.rounds[2].loss,loss)
  assert.equal(!!w.margin.rounds[2].notice,otto==='strip')
  assert.equal(marginConfidence(w),change)
  const debt=w.agency.ledger.cases.find(c=>c.applicant==='lin')
  assert.equal(debt.loss,otto==='strip'?1:3)
 }
})

test('三局共 51 种合法组合均能投影，净损失只加一次公账，原世界不受影响',async()=>{
 let total=0
 for(const id of caseIds){
  const {world,tasks}=await buildCase(id)
  const before=structuredClone(world)
  const [noras,carters,ottos]=tasks.map(t=>Object.keys(t.choices))
  for(const nora of noras)for(const carter of carters)for(const otto of ottos){
   const effect=await project(world,ballot(world,{nora,carter,otto}))
   total++
   const charge=['issue','trace'].includes(carter)?0:5
   const publicSpend=id==='A'&&charge?1:0
   const margin={joint:0,strip:4,wait:2}[otto]
   assert.deepEqual(effect.actions,['nora:'+nora,'carter:'+carter,'otto:'+otto])
   assert.equal(effect.publicSpend,publicSpend)
   assert.equal(effect.deskLoss,2+charge-publicSpend)
   assert.equal(effect.marginLoss,margin)
   assert.equal(effect.personalLoss,effect.deskLoss+margin)
   assert.equal(effect.loss,2+charge+margin)
   assert.equal(effect.byActor.lin.desk,2)
   assert.equal(effect.seat,otto==='joint'?'otto':'free')
   assert.equal(effect.linCanAppeal,otto!=='joint')
   assert.equal(effect.notice,otto==='strip')
   assert.equal(effect.assurance,Number(otto==='strip'))
   assert.equal(effect.minutes,{joint:11,strip:9,wait:5}[otto])
  }
  assert.deepEqual(world,before)
 }
 assert.equal(total,51)
})
