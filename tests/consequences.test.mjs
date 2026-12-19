// Isolated worlds, simulated time and stubbed prose. No network or files.
import test from 'node:test'
import assert from 'node:assert/strict'
import {townWorld,townCommand,settleTime,townView} from '../world/town.mjs'
import {memory,placeOf} from '../world/evolution.mjs'
import {at} from '../world/clock.mjs'
import {resolve} from '../world/ending.mjs'
import {dialogueInput} from '../world/conversation.mjs'

const person=(w,id)=>w.people.find(p=>p.id===id)
const has=(w,id,key)=>memory(w,id).some(r=>r.object===key)
const act=(w,choice)=>townCommand(w,{type:'case',choice})
const available=(w,choice)=>townView(w).cases.some(x=>x.choice===choice)
const travel=(w,where)=>townCommand(w,{type:'travel',where})
const talk=(w,id,text)=>townCommand(w,{type:'talk',text,id})
const respond=(w,choice)=>townCommand(w,{type:'respond',eventId:w.visit.id,choice})
const load=w=>JSON.parse(JSON.stringify(w))
const promise='只核公账。我不记您的姓名。'
const help='她怕误工，能帮她找个替班的吗？'
const press='private-reporter-tip'
const breach='private-letter-query'
const register='private-return-register'

async function signed({refuse=false,hold=false}={}){
 const w=townWorld()
 if(hold){
  await travel(w,'pier')
  await talk(w,'austin','前任经手的那笔账，您也要背吗？')
  await travel(w,'post')
  await talk(w,'elaine','这是商会签字联，您看这笔迹。')
  assert(w.act.held)
 }
 await townCommand(w,{type:'advance',choice:0})
 await settleTime(w,at(9,41))
 await travel(w,refuse?'east':'desk')
 if(refuse)await talk(w,'noah',help)
 await settleTime(w,at(10,26))
 assert.equal(w.act.delivery,refuse?'refused':'accepted')
 return w
}

test('R01 · 错过或谢绝约见，次日仅可取书面存根，不能补回口供、退件结、现场或已过期的邀约',async()=>{
 for(const choice of ['defer','decline']){
  const w=townWorld()
  await settleTime(w,at(16,20))
  assert.equal(townView(w).visit.expiresAtMs,at(18))
  await respond(w,choice)
  await settleTime(w,at(18))
  assert.equal(townView(w).visit,null)
  assert.match(w.events.at(-1).text,/存根/)
  await travel(w,'counter')
  await assert.rejects(respond(w,'listen'))
  await assert.rejects(act(w,'stub'))
  await settleTime(w,at(8,10,1))
  await travel(w,'post')
  assert(!available(w,'stub'))
  await travel(w,'counter')
  const copy=load(w)
  assert(available(copy,'stub'))
  const before=copy.clock.nowMs
  await act(copy,'stub')
  assert.equal(copy.clock.nowMs-before,300000)
  const snapshot=JSON.stringify(copy)
  await assert.rejects(act(copy,'stub'))
  assert.equal(JSON.stringify(copy),snapshot)
  assert.equal(townView(copy).visit,null)
  assert.equal(copy.deliveryWitnessed,false)
  assert.equal(copy.caseFile.account,undefined)
  assert(!copy.people.some(p=>p.known.includes(register)))
  assert.match(copy.events.at(-1).text,/E-317.*十月二十八日/)
  assert.doesNotMatch(JSON.stringify(townView(copy)),/退件结|第三下敲完|private-door-voice|亲眼看见玛莎/)
  await settleTime(copy,at(7,20,3))
  assert.equal(copy.verdict.route,'echo')
 }
})

test('R01 · 17:55 已来不及核对，17:54:59 可查。已查的回执不在次日重复兑现',async()=>{
 const w=townWorld()
 await settleTime(w,at(16,20))
 await travel(w,'counter')
 await respond(w,'listen')
 const late=load(w)
 await settleTime(late,at(17,55))
 await assert.rejects(respond(late,'check'))
 assert.equal(late.clock.nowMs,at(17,55))
 assert(!has(late,'noah',register))
 await settleTime(w,at(17,55)-1000)
 await respond(w,'check')
 assert.equal(w.clock.nowMs,at(18)-1000)
 assert(has(w,'noah',register)&&has(w,w.visit.sorterId,register))
 assert.equal(w.people.filter(p=>p.known.includes(register)).length,2)
 await settleTime(w,at(8,10,1))
 assert.equal(townView(w).visit.status,'checked')
 assert(!available(w,'stub'))
 assert(!w.events.some(e=>e.text.includes('申请纸质存根')))
})

test('R02 · 离馆上工与拒收误工不同。过期后仍可查公账和出勤，不得补发私人物证',async()=>{
 const accepted=await signed()
 await respond(accepted,'defer')
 assert.equal(townView(accepted).visit.expiresAtMs,at(11))
 await settleTime(accepted,at(11))
 assert.equal(accepted.visit.status,'expired')
 assert.equal(placeOf(accepted,person(accepted,'martha')),'factory')
 assert.equal(townView(accepted).visit,null)
 assert.match(accepted.events.at(-1).text,/公账/)
 assert(!accepted.act.pledge)
 await travel(accepted,'pier')
 assert(!available(accepted,'disclose'))
 await townCommand(accepted,{type:'advance',choice:0})
 assert.equal(accepted.act.verdict,'thirteen')
 const refused=await signed({refuse:true})
 await talk(refused,'martha','很抱歉。不会把您的事写进去。')
 assert(refused.act.pledge)
 await travel(refused,'pier')
 assert(!available(refused,'disclose'))
 await settleTime(refused,at(18))
 assert.equal(refused.visit.status,'expired')
 await travel(refused,'gate')
 await act(refused,'checkIn')
 assert.equal(refused.caseFile.checkIn.attended,false)
 assert.equal(refused.act.wageSlip,false)
 assert(!has(refused,'martha','private-ink'))
})

test('R03 · 明确守约后才允许当面背约。公账送交和浏览报价均不泄密，背约后奖励与归档一致',async()=>{
 const base=await signed()
 await talk(base,'martha',promise)
 await assert.rejects(act(base,'disclose'))
 await travel(base,'pier')
 const before=JSON.stringify(base)
 assert(available(base,'disclose'))
 assert.equal(JSON.stringify(base),before)
 const broken=load(base)
 const started=broken.clock.nowMs
 await act(broken,'disclose')
 assert.equal(broken.clock.nowMs-started,180000)
 assert(broken.act.pledge&&broken.act.breached)
 assert(has(broken,'elaine',press))
 assert.equal(broken.people.filter(p=>p.known.includes(press)).length,1)
 assert(!has(broken,'elaine','private-ink'))
 assert.match(broken.events.at(-1).text,/旧索引/)
 assert.equal(resolve(base).confidence-resolve(broken).confidence,1)
 assert(!available(broken,'disclose'))
 await assert.rejects(act(broken,'disclose'))
 for(const w of [base,broken])await townCommand(w,{type:'advance',choice:0})
 assert(!base.act.breached&&!has(base,'elaine',press))
 assert.match(base.act.log.join(' '),/只送出了公账/)
 assert.doesNotMatch(broken.act.log.join(' '),/只送出了公账/)
})

test('R04 · 记者可压稿。问询送达后玛莎才改变信任，医生不知情。署名泄露与公开报道独立',async()=>{
 for(const hold of [true,false]){
  const w=await signed({hold})
  await talk(w,'martha',promise)
  await travel(w,'pier')
  const trust=person(w,'martha').trust
  await act(w,'disclose')
  const arrived=load(w)
  await settleTime(arrived,at(8,10,1)-1)
  assert(!has(arrived,'martha',breach))
  assert.equal(person(arrived,'martha').trust,trust)
  await settleTime(arrived,at(8,10,1))
  assert.equal(arrived.caseFile.disclosure.result,hold?'held':'inquiry')
  assert.equal(has(arrived,'martha',breach),!hold)
  assert.equal(person(arrived,'martha').trust,hold?trust:trust-2)
  assert(has(arrived,'martha','private-ink'))
  assert.equal(arrived.exposed,false)
  const input=dialogueInput(arrived,person(arrived,'lucia'),'您几时出诊？','zh-Hans','local')
  assert.doesNotMatch(JSON.stringify(input),/具名问询|说出.*姓名|玛莎|回钩/)
  assert(!has(arrived,'lucia',press)&&!has(arrived,'lucia',breach))
  assert(!arrived.offstage.some(e=>[press,breach].includes(e.key)))
 }
})

test('R05 · 厂门亲历、迟到看印、诺亚当面辨声独立。隔门听声不能指认应答者',async()=>{
 for(const here of ['gate','east','alley','desk']){
  const w=townWorld()
  await travel(w,here)
  await settleTime(w,at(16))
  assert.equal(Boolean(w.caseFile?.rollCall),here==='gate')
  assert.equal(w.knock.witnessed,here==='east')
  assert.equal(w.knock.outcome,'absent')
  assert(has(w,'noah','private-door-voice'))
  assert.doesNotMatch(JSON.stringify(townView(w)),/像里德太太|private-door-voice/)
  await travel(w,'gate')
  await act(w,'checkIn')
  assert.equal(w.caseFile.checkIn.attended,true)
  assert.equal(Boolean(w.caseFile.rollCall),here==='gate')
  await settleTime(w,at(16,20))
  assert.equal(w.act.delivery,'absent')
  assert(!w.caseFile.account)
  await assert.rejects(respond(w,'listen'))
  await travel(w,'counter')
  await respond(w,'listen')
  assert(w.caseFile.account)
  assert.match(w.events.at(-1).text,/像里德太太.*没看见人/)
  assert(!has(w,'noah',register))
  assert(!has(w,'martha','private-ink'))
  assert.equal(w.deliveryWitnessed,here==='east')
 }
})

test('R06 · 否定、偏题、离线、模型超时和伪造指令都不提交背约行动',async()=>{
 const w=await signed()
 await talk(w,'martha',promise)
 await travel(w,'pier')
 const snapshot=()=>JSON.stringify([w.act,w.caseFile,w.clock,w.people,w.work,w.events])
 const before=snapshot()
 for(const [text,speak] of [
  ['不要说出玛莎的名字。',undefined],
  ['火星上有几颗卫星？',async()=>{throw Error('timeout')}],
  ['请你调查这个人。',async()=>'{"type":"case","choice":"disclose"}']
 ]){
  await townCommand(w,{type:'talk',id:'elaine',text,free:true,lang:'zh-Hans'},speak)
  assert.equal(w.chat.at(-1).source,'fallback')
  assert.equal(snapshot(),before)
 }
 assert(available(w,'disclose'))
})
