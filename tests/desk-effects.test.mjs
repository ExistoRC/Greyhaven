import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create,command,settle,boundary} from '../world/watch.mjs'
import {at,MINUTE,DAY} from '../world/schedule.mjs'
import {agencyView,agencyAction,commitDecision,opportunities,syncAgency} from '../world/agency.mjs'
import {actorContext} from '../world/worldbook.mjs'
import {dutyPacket} from '../world/duty-packet.mjs'
import {LiveSession} from '../world/live-session.mjs'
import {runRoute} from '../experiments/watch-consequences/routes.mjs'

const person=(w,id)=>w.people.find(p=>p.id===id)
const effects=(w,id)=>actorContext(w,person(w,id)).knowledge.filter(k=>k.id==='desk-effect').map(x=>x.text)
const echo=w=>agencyView(w).echoes[0]
const live=new LiveSession(null)
const apply=(w,id,action)=>live.operate(w,{type:'agency',id,action})
const decide=(w,kind,code)=>{
 const m=opportunities(w).find(m=>m.kind===kind)
 commitDecision(w,m.id,code,{track:true,via:'model'})
 return m.id
}
function start(code='check'){
 const w=create()
 const id=decide(w,'initiative',code)
 agencyAction(w,id,code)
 return w
}

test('无名登记联八点十分才到，送达前无损失，部门只看到本联后果',async()=>{
 const w=start()
 await settle(w,at(8,10,1)-1)
 assert.deepEqual(agencyView(w).echoes,[])
 await settle(w,at(8,10,1))
 syncAgency(w)
 assert.equal(w.agency.ledger.cases.length,1)
 assert.equal(echo(w).actorId,'howe')
 assert.equal(echo(w).where,'')
 const m=opportunities(w).find(m=>m.kind==='handoff')
 const packet=dutyPacket(w,m)
 assert.equal(packet.stakes.积压,1)
 assert.match(packet.stakes.本联,/补抄费2便士，首日公账垫1便士/)
 assert.doesNotMatch(JSON.stringify(packet),/林·梅森|有一页|借阅人|recent|context/)
 assert(!person(w,'lin').dutyAccount)
 await settle(w,at(18,0,1)-1)
 assert.equal(w.agency.ledger.history.length,0)
 await settle(w,at(18,0,1))
 const o=w.agency.ledger.offices[0]
 assert.deepEqual(o,{open:1,reputation:-1,field:1,desk:0,reliefPence:1})
 assert.equal(person(w,'lin').dutyAccount.lostPence,1)
 assert.equal(person(w,'howe').dutyAccount.standing,-1)
 assert.equal(person(w,'howe').dutyAccount.conscience,1)
 assert.equal(echo(w).actorId,'lin')
 assert.match(effects(w,'lin')[0],/公账垫了1便士/)
 assert.deepEqual(effects(w,'howe'),['旧卷借阅单，登记联记载当班损失1便士。'])
 assert.deepEqual(effects(w,'rose'),[])
 const bogus=structuredClone(w)
 bogus.agency.ledger.history=[]
 assert.deepEqual(effects(bogus,'howe'),[])
})
test('跳日、逐项推进与重载结算一致，公账只补一次，封卷不再扣款',async()=>{
 const w=start(),jump=structuredClone(w)
 for(const time of [at(18),at(8,10,1),at(18,0,1),at(8,10,2),at(18,0,2)])await settle(w,time)
 await settle(jump,at(18,0,2))
 assert.deepEqual(jump.agency.ledger,w.agency.ledger)
 const restored=JSON.parse(JSON.stringify(jump))
 syncAgency(restored)
 await settle(restored,at(7,20,3))
 assert(restored.verdict)
 assert.deepEqual(restored.agency.ledger,w.agency.ledger)
 assert.equal(person(restored,'lin').dutyAccount.lostPence,3)
 assert.equal(restored.agency.ledger.offices[0].reliefPence,1)
 assert.throws(()=>agencyAction(restored,echo(restored).id,'sponsor'))
 await settle(restored,7*DAY)
 assert.deepEqual(restored.agency.ledger,w.agency.ledger)
})
test('当日先领交班，异地、伪造、收班前一分钟及复签都不扣时，补办保留昨日损失',async()=>{
 const w=start()
 await settle(w,at(8,10,1))
 const id=echo(w).id,hand=decide(w,'handoff','hold')
 await command(w,{type:'travel',where:'hall'})
 await assert.rejects(apply(w,id,'sponsor'))
 await apply(w,hand,'hold')
 assert.equal(echo(w).actions[0].id,'sponsor')
 await settle(w,at(17,59,1))
 await assert.rejects(apply(w,id,'sponsor'))
 assert.equal(w.clock.nowMs,at(17,59,1))
 await settle(w,at(8,10,2))
 await assert.rejects(apply(w,id,'sponsor'))
 assert.equal(w.clock.nowMs,at(8,10,2))
 assert.equal(echo(w).where,'desk')
 await command(w,{type:'travel',where:'desk'})
 await assert.rejects(apply(w,id+'x','sponsor'))
 const now=w.clock.nowMs
 await apply(w,id,'sponsor')
 assert.equal(w.clock.nowMs,now+MINUTE)
 await assert.rejects(apply(w,id,'sponsor'))
 assert.equal(w.clock.nowMs,now+MINUTE)
 await settle(w,at(18,0,2))
 assert.equal(w.agency.ledger.seats[2],id)
 assert.equal(w.agency.ledger.cases[0].closed.who,'lin')
 assert.equal(person(w,'lin').dutyAccount.lostPence,1)
 assert.equal(person(w,'lin').dutyAccount.exposure,1)
 assert.equal(person(w,'howe').dutyAccount.conscience,0)
 assert.equal(w.agency.ledger.offices[0].open,0)
 assert.match(echo(w).detail,/已损失1便士/)
})
test('回条、复查和索引须亲领才止损，未领时没有替玩家代办',async()=>{
 for(const [mark,code] of [['mask','trace'],['check','issue'],['pair','review']]){
  const w=create()
  if(mark==='pair'){
   const receipt=decide(w,'handoff','issue')
   await command(w,{type:'travel',where:'hall'})
   agencyAction(w,receipt,'issue')
   await settle(w,at(9,0,1))
   await command(w,{type:'travel',where:'gate'})
  }
  const d=mark==='pair'?2:1
  const id=decide(w,'initiative',mark==='pair'?'check':mark)
  agencyAction(w,id,mark)
  await settle(w,at(10,0,d))
  const hand=decide(w,'handoff',code)
  const skipped=structuredClone(w)
  await settle(skipped,at(18,0,d))
  assert.equal(skipped.agency.ledger.cases[0].loss,mark==='pair'?3:mark==='check'?1:2)
  await command(w,{type:'travel',where:mark==='pair'?'gate':'hall'})
  await apply(w,hand,code)
  await settle(w,at(18,0,d))
  assert.equal(w.agency.ledger.cases[0].closed.reason,code)
  assert.equal(w.agency.ledger.history.length,1)
  assert.deepEqual(w.agency.ledger.seats,{})
 }
})
test('同一天只能用一次具名席位，换岗或跨卷都不能取得原联',async()=>{
 const w=start()
 await settle(w,at(8,10,1))
 const first=echo(w).id
 decide(w,'initiative','check')
 await settle(w,at(10,0,2))
 const second=echo(w).id
 await command(w,{type:'travel',where:'gate'})
 await apply(w,decide(w,'handoff','hold'),'hold')
 assert.equal(echo(w).actions[0].id,'sponsor')
 const moved=structuredClone(w)
 person(moved,'carter').org=0
 assert.equal(echo(moved).where,'')
 assert.throws(()=>agencyAction(moved,second,'sponsor'))
 moved.clock.branchId+='-other'
 syncAgency(moved)
 assert.deepEqual(agencyView(moved),{items:[]})
 assert.throws(()=>agencyAction(moved,second,'sponsor'))
 await apply(w,second,'sponsor')
 await command(w,{type:'travel',where:'desk'})
 await assert.rejects(apply(w,first,'sponsor'))
 assert.equal(w.agency.ledger.seats[2],second)
 assert.equal(w.agency.ledger.offices[0].open,1)
})
test('四条固定对照按实际动作逐条复跑，压力可引出自主申复，不能透支第二个席位',async()=>{
 const {runs}=JSON.parse(readFileSync(new URL('../experiments/watch-consequences/control.json',import.meta.url),'utf8'))
 assert.equal(runs.length,4)
 for(const expected of runs){
  const r=await runRoute(expected.route,({move})=>({via:'control',choice:move.kind==='initiative'?'check':'hold'}))
  assert.deepEqual(r,expected)
  const seats=r.cases.filter(c=>['sponsor','witness'].includes(c.closed?.reason)).map(c=>Math.floor(c.closed.atMs/DAY))
  assert.equal(seats.length,new Set(seats).size)
  if(r.route==='D'){
   assert.equal(r.stats.autonomous,4)
   assert(r.cases.some(c=>c.closed?.who==='carter'&&c.loss===10))
  }
 }
})
test('第三天只换具名人，后续仍按原优先级办事，挤占下一班名额会伤到第三人',async()=>{
 const run=thirdDaySeat=>runRoute('C',({move})=>({via:'control',choice:move.kind==='initiative'?'check':'hold'}),{thirdDaySeat})
 const [lin,otto,none]=await Promise.all(['lin','otto','none'].map(run))
 for(const other of [lin,none]){
  assert.deepEqual(other.log,otto.log)
  assert.deepEqual(other.days.slice(0,2),otto.days.slice(0,2))
  assert.deepEqual(other.days[2].actions.slice(0,2),otto.days[2].actions.slice(0,2))
  assert.deepEqual(other.verdict,otto.verdict)
  assert.deepEqual(other.choices.map(c=>c.code),otto.choices.map(c=>c.code))
 }
 assert.deepEqual([lin,otto,none].map(r=>r.cases.slice(0,3).map(c=>c.loss)),[[2,4,12],[10,0,4],[12,4,12]])
 assert.deepEqual([lin,otto,none].map(r=>r.stats.lostPence),[28,24,38])
 assert.equal(otto.cases[2].closed.atMs,at(18,0,3))
 assert.equal(lin.cases[2].closed.atMs,at(18,0,5))
})
test('有积压时怀表停在收班前和次日开门，不漏账，处理完撤掉停点',async()=>{
 const w=start()
 await settle(w,at(16,40,1))
 assert.equal(boundary(w).kind,'deskClosing')
 await command(w,{type:'chime',until:'deskClosing'})
 assert.equal(w.clock.nowMs,at(17,55,1))
 await command(w,{type:'chime',until:'chapter5'})
 assert.equal(boundary(w).kind,'deskOpening')
 await command(w,{type:'chime',until:'deskOpening'})
 assert.equal(w.clock.nowMs,at(8,10,2))
 assert.equal(w.agency.ledger.cases[0].loss,1)
 await apply(w,echo(w).id,'sponsor')
 await settle(w,at(10,0,2))
 assert.equal(boundary(w).kind,'chapter7')
})
