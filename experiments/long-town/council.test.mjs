import test from 'node:test'
import {probeSavant} from '../../world/subq.mjs'
import {sessions} from '../../world/session.mjs'
import assert from 'node:assert/strict'
import {agencyView} from '../../world/agency.mjs'
import {openBook,command,settle} from '../../world/watch.mjs'
import {councilAction,councilView} from '../../world/council.mjs'
import {at,MINUTE} from '../../world/schedule.mjs'
import {isBook} from '../../world/bookmarks.mjs'
import {grade,prepare,reassemble} from './protocol.mjs'
import {project} from './project.mjs'
import data from './receipts.json' with {type:'json'}
const fresh=id=>openBook('test_margin_v4_council'+id)
const act=(w,mode,send)=>councilAction(w,{type:'council',mode},settle,send)
const due=w=>w.agency.ledger.cases.find(c=>c.applicant==='otto')
test('拼接回放注明来源，复用私人票，不计为整组通过，不拿裁判替当事人投票',async()=>{
 const store=structuredClone(data)
 const b=await reassemble('B',store)
 assert.equal(b.mode,'combined')
 assert.deepEqual(b.origins,['atlas.0','separate.1','separate.2','separate.3'])
 assert.equal(b.runner,'r013')
 for(const [i,person] of ['nora','carter','otto'].entries()){
  assert.equal(b.answers[person].choice,store['B.separate'][i+1].result[person].choice)
 }
 store['B.separate'][1].result.nora.witness='absent'
 assert.equal((await reassemble('B',store)).origins[1],'solo.0')
 store['B.solo'][0].result=null
 assert.equal(await reassemble('B',store),undefined)
 const w=await fresh('B')
 await act(w,'combined')
 assert.equal(councilView(w).active,'combined')
 assert.equal(councilView(w).runner,'艾伦·费雪')
 assert.ok(councilView(w).plans.some(r=>r.id==='combined'&&r.origin==='全镇'))
})
test('会商的实时许可只能使用一次，不能挪用核账许可，允许已验证的模型别名',async()=>{
 const gate=sessions(async()=>'ready',()=>0)
 const req={slot:'margin_v4_councilB',mode:'council',accepted:true,policy:'greyhaven-preview-1'}
 assert.equal((await gate.enter({...req,slot:'margin_v4'})).status,'invalid')
 const {grant}=await gate.enter(req)
 assert.equal(gate.permits(req.slot,grant),false)
 assert.equal(gate.permits(req.slot,grant,'council'),true)
 assert.equal(gate.permits(req.slot,grant,'council'),false)
 const archive=await gate.enter({...req,mode:'subq'})
 assert.equal(gate.permits(req.slot,archive.grant,'council'),false)
 for(const id of ['subq-savant-latest','subq-savant-1.4','subq-savant-1.4-2026-12-01','other']){
  const probe=()=>Response.json({data:[{id}]})
  assert.equal(await probeSavant('offline',probe,true),id==='other'?'failed':'ready')
 }
})
test('超时只保留未表决的会商，告知可能计费，玩家可立即选择离线提议',async()=>{
 const w=await fresh('B')
 const before=structuredClone(w)
 let sent=0
 await assert.rejects(act(w,'live',async()=>{
  sent++
  return {http:200,status:'timeout',sent:true}
 }),/超时.*可能已计费/)
 assert.equal(sent,1)
 assert.deepEqual(w,before)
 await act(w,'room')
 assert.equal(councilView(w).active,'room')
})
test('04 正常值班，09 三个演练档各自留卷，未确认时不替轮值官接件',async()=>{
 const base=await openBook('test_margin_v4')
 assert.ok(agencyView(base).items.length)
 assert.equal(councilView(base),undefined)
 await assert.rejects(act(base,'room'))
 for(const id of ['A','B','C']){
  const w=await fresh(id)
  assert.ok(isBook(w.watch.studySlot))
  assert.equal(w.watch.studySlot,'test_margin_v4_council'+id)
  const view=councilView(w)
  assert.ok(view.open&&view.plans.length)
  assert.equal(view.case,id)
  assert.equal(agencyView(w).items.length,0)
  assert.ok(view.plans.every(x=>x.choices.length===3&&x.choices.every(s=>!s.includes('undefined'))))
 }
})
test('同一早晨的两份首答能换掉两封真实来函，五便士差额在收班后入账',async()=>{
 const p=[]
 for(const mode of ['room','town']){
  const w=await fresh('B')
  await act(w,mode)
  const c=councilView(w)
  assert.ok(!c.open&&c.active===mode)
  const rows=w.agency.entries.filter(r=>r.day===2)
  assert.ok(rows.every(r=>r.via==='recorded'&&!r.action))
  assert.equal(rows.length,2)
  assert.equal(agencyView(w).items.length,2)
  assert.equal(w.agency.ledger.seats[2],undefined)
  assert.match(w.margin.history.at(-1).title,/奥托/)
  await assert.rejects(act(w,'town'))
  const x=await project(await fresh('B'),w.council.current.answers)
  const f=c.plans.find(s=>s.id===mode).forecast
  assert.deepEqual(f,{lin:2,otto:mode==='room'?0:5,paid:0,seat:'otto'})
  assert.equal(c.settled,null)
  assert.equal(f.lin+f.otto,x.personalLoss)
  p.push(x)
 }
 assert.deepEqual(p.map(x=>x.personalLoss),[2,7])
 assert.notEqual(p[0].actions[0],p[1].actions[0])
 assert.notEqual(p[0].actions[1],p[1].actions[1])
})
test('真实引用与定向关系都完整才给接济入口，不能远程、重复、越期或抢席',async()=>{
 const w=await fresh('A')
 await act(w,'index')
 assert.equal(councilView(w).runner,'艾伦·费雪')
 assert.ok(councilView(w).eligible&&!councilView(w).canHelp)
 await assert.rejects(act(w,'help'))
 await command(w,{type:'travel',where:'post'})
 const noHelp=structuredClone(w)
 const broken=structuredClone(w)
 broken.people.find(p=>p.id==='r013').relations=[]
 await assert.rejects(act(broken,'help'))
 const when=w.clock.nowMs
 await act(w,'help')
 assert.equal(w.clock.nowMs,when+3*MINUTE)
 assert.equal(w.agency.ledger.seats[2],undefined)
 await assert.rejects(act(w,'help'))
 await settle(w,at(18,0,2))
 await settle(noHelp,at(18,0,2))
 assert.equal(due(noHelp).loss-due(w).loss,1)
 assert.equal(w.council.sent.paid,1)
 assert.equal(councilView(w).settled.paid,1)
 assert.equal(councilView(noHelp).settled.otto-councilView(w).settled.otto,1)
 const clerk=w.agency.ledger.offices[due(w).org]
 assert.equal(clerk.reliefPence-noHelp.agency.ledger.offices[due(w).org].reliefPence,1)
 await assert.rejects(act(noHelp,'help'))
})
test('实时报文只由新建的固定世界拼装，不上传玩家手记。残缺、伪造引用与越权均拒绝',async()=>{
 const w=await fresh('B')
 w.chat.push({q:'DO_NOT_SEND_UNRELATED_CHAT'})
 w.events[0].text='DO_NOT_SEND_SAVED_JOURNAL'
 const snapshot=structuredClone(w)
 const plan=await prepare('B','town')
 assert.ok(!plan.packets[0].body.includes('DO_NOT_SEND'))
 for(const edit of [
   r=>r.hash='miss',
   r=>r.result.nora.ref='CARTER3A',
   r=>r.result.nora.witness='absent',
   r=>r.result.carter.choice='issue',
   r=>r.status='timeout',
   r=>r.result=null]){
  const row=structuredClone(data['B.town'][0])
  edit(row)
  assert.equal(grade(plan,[row]).valid,false)
  await assert.rejects(act(w,'live',async packet=>{
   assert.ok(!packet.body.includes('DO_NOT_SEND'))
   assert.equal(packet.hash,plan.packets[0].hash)
   return row
  }))
  assert.deepEqual(w,snapshot)
 }
 await act(w,'live',async()=>data['B.town'][0])
 assert.equal(councilView(w).active,'live')
 assert.ok(w.agency.entries.filter(r=>r.day===2).every(r=>r.via==='model'))
})
test('裁判猜中编号也不算取证。过期会商在触发可能计费的调用之前拒绝',async()=>{
 const plan=await prepare('B','room')
 const row=structuredClone(data['B.room'][0])
 Object.assign(row.result.desk,{via:'P:r013',mark:'mask',docket:'L:1',delivery:'absent',journal:'S:14',arrears:'L:0'})
 const r=grade(plan,[row])
 assert.deepEqual([r.path,r.account,r.letter,r.loss,r.runner],[false,false,false,false,null])
 const w=await fresh('B')
 await settle(w,at(18,0,2))
 let calls=0
 await assert.rejects(act(w,'live',async()=>{calls++}))
 assert.equal(calls,0)
})
