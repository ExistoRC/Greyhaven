import test from 'node:test'
import assert from 'node:assert/strict'
import {create,command,settle} from '../world/watch.mjs'
import {at} from '../world/schedule.mjs'
import {prepareChoice} from '../experiments/first-letter-choice.mjs'

const run=(w,type,msg={})=>command(w,{type,...msg})
const respond=(w,choice)=>run(w,'respond',{eventId:w.visit.id,choice})
async function beforeDelivery(){
 const w=create()
 for(const part of ['wax','number','tide'])await run(w,'letter',{x:19,z:44.5,part})
 await run(w,'chime',{until:'copies'})
 await run(w,'infer',{answer:'void'})
 await run(w,'advance',{choice:1})
 await run(w,'wait',{until:'seal'})
 await settle(w,at(15,58))
 return w
}
async function meet(w0,where,listen){
 const w=structuredClone(w0)
 await run(w,'travel',{where})
 await settle(w,at(16,20))
 await run(w,'travel',{where:'counter'})
 if(listen)await respond(w,'listen')
 return w
}
const reply=({input},offer=true)=>({requestId:input.requestId,candidateId:offer?'offer_check':'decline_signature',
 decision:offer?'partial_accept':'refuse',basis:['k1'],reveal:['k1']})

test('四支对照　维尔的厂门见闻不能进诺亚的输入，未交谈不得发起委托',async()=>{
 const w0=await beforeDelivery(),inputs=[]
 for(const where of ['gate','desk'])for(const heard of [true,false]){
  const w=await meet(w0,where,heard)
  const trial=prepareChoice(w,8)
  assert.equal(Boolean(trial),heard)
  if(trial){
   const {requestId,...input}=trial.input
   assert.equal(input.time,'16:21')
   assert.doesNotMatch(JSON.stringify(input),/厂门|rollCall|r001|r099|k2|E-317|413|private-|玛莎|重列/)
   inputs.push(input)
  }
  await settle(w,at(8,10,1))
  await run(w,'case',{choice:'stub'})
  assert.equal(w.caseFile.stub.number,'E-317')
  assert.equal(Boolean(w.caseFile.account),heard)
  assert.equal(Boolean(w.caseFile.rollCall),where==='gate')
  assert.equal(prepareChoice(w,9),null)
 }
 assert.deepEqual(inputs[0],inputs[1])
})

test('预制答卷　同一存档可获部分同意或拒签，预览不执行，玩家确认才耗时和增加两份记忆',async()=>{
 const w=await meet(await beforeDelivery(),'gate',true)
 const before=structuredClone(w)
 const a=prepareChoice(w,8),b=prepareChoice(w,8)
 const refused=b.review(w,8,reply(b,false))
 assert.equal(refused.offer,null)
 const offered=a.review(w,8,reply(a))
 assert.equal(offered.offer.minutes,5)
 assert.equal(a.review(w,8,reply(a)),null)
 assert.deepEqual(w,before)
 await respond(w,'check')
 assert.equal(w.clock.nowMs,before.clock.nowMs+300000)
 assert.deepEqual(w.people.filter(p=>p.known.includes('private-return-register')).map(p=>p.id).sort(),['noah',w.visit.sorterId].sort())
 await assert.rejects(respond(w,'check'))
 assert.equal(prepareChoice(w,9),null)
})

test('无来源、伪造承诺、跨卷、过期、重复与临界一秒全部复核',async()=>{
 const w=await meet(await beforeDelivery(),'desk',true)
 const a=prepareChoice(w,8),answer=reply(a)
 for(const change of [{requestId:'old'},{basis:['k2']},{reveal:['k1','k2']},{candidateId:'check'},
  {decision:'refuse'},{promisedAction:'sign'},{sideEffect:'changeTime'},{candidateId:'__proto__'}])
  assert.equal(a.review(w,8,{...answer,...change}),null)
 assert.equal(a.review(w,9,answer),null)
 const other=await meet(await beforeDelivery(),'desk',true)
 assert.equal(a.review(other,8,answer),null)
 const broken=structuredClone(w)
 broken.people.find(p=>p.id==='noah').memory=[]
 assert.equal(prepareChoice(broken,8),null)
 await settle(w,at(17,55)-1000)
 const last=prepareChoice(w,9)
 assert(last)
 const late=structuredClone(w)
 await settle(late,at(17,55))
 assert.equal(last.review(late,9,reply(last)),null)
 assert.equal(prepareChoice(late,9),null)
 await assert.rejects(respond(late,'check'))
 assert.equal(late.clock.nowMs,at(17,55))
 assert(last.review(w,9,reply(last)))
 await respond(w,'check')
 assert.equal(w.clock.nowMs,at(18)-1000)
})
