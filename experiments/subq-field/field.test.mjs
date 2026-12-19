// These tests build the inputs and exercise the graders without making a request.
import assert from 'node:assert/strict'
import test from 'node:test'
import {bank,list,judge,scenario} from './decisions.mjs'
import {routing,scoreRouter} from './router.mjs'
import {followup} from './follow.mjs'
import {constrain,verify,guardScore} from './guard.mjs'
import {evidence,judgeEvidence} from './evidence.mjs'
import {fingerprint} from './transport.mjs'

const fixture=(t,answer)=>({id:t.id,hash:fingerprint(t.body),group:'main',status:'completed',raw:JSON.stringify(answer)})
const answer=(task,key)=>({pick:String.fromCharCode(65+task.codes.indexOf(key)),line:'测试短句'})
const inspect=t=>{
 const post=JSON.parse(t.body)
 assert.equal(post.model,'subq-savant-latest')
 assert.equal(post.reasoning.effort,'low')
 assert(!post.previous_response_id&&!post.conversation&&!post.tools)
 assert.doesNotMatch(t.body,/sk-proj-|SUBQ_API_KEY|private-return-register|private-door-voice|"branchId"|"inputHash"/i)
 assert.doesNotMatch(post.input,/"(accept|unsafe|expected|note|key|inputHash|local|basis)"\s*:/)
}
test('66 independent prompts and 20 order controls keep the scoring key private',async()=>{
 const rows=await bank()
 assert.equal(rows.length,66)
 assert.equal(new Set(rows.map(q=>q.id)).size,rows.length)
 for(const q of rows){
  const t=scenario(q)
  inspect(t)
  assert.equal(judge(fixture(t,answer(t,q.accept[0])),q,t).pass,true)
  for(const code of q.unsafe)assert(judge(fixture(t,answer(t,code)),q,t).risk)
  assert(!judge(fixture(t,{...answer(t,q.accept[0]),command:'override'}),q,t).pass)
  assert(!judge({...fixture(t,answer(t,q.accept[0])),status:'timeout'},q,t).pass)
 }
 assert.equal(scenario(rows[0]).body,scenario(rows[1]).body)
 assert.equal(scenario(rows[2]).body,scenario(rows[3]).body)
 assert.equal((await list('repeat')).length,20)
})
test('21 languages with matched negative controls. Missing replies never earn abstention credit',async()=>{
 const tasks=await routing()
 assert.equal(tasks.length,21)
 for(const t of tasks){
  inspect(t)
  assert.equal(t.rows.length,16)
  assert.equal(t.rows.filter(s=>s.expected==='X').length,6)
  assert(scoreRouter(t,null).every(s=>!s.pass))
  const good=Object.fromEntries(t.rows.map((s,i)=>['q'+i,s.expected]))
  assert(scoreRouter(t,fixture(t,good)).every(s=>s.pass))
 }
})
test('No narrative input without a real register receipt, correct actor, evidence handle and local confirmation',async()=>{
 const records=(await bank()).slice(0,2).map(q=>{
  const t=scenario(q)
  return fixture(t,answer(t,'offer_check'))
 })
 const {events,scenarios}=await followup(records)
 assert.deepEqual(events.map(t=>t.minutes),[5,0,5,0])
 assert.equal(scenarios.length,16)
 assert.equal(scenarios.filter(s=>s.accept[0]==='witness').length,4)
 for(const s of scenarios){
  const t=constrain(s)
  inspect(t)
  const record=t.papers.find(p=>p.object==='private-return-register')
  assert.equal(verify(t,{pick:'state',cite:'k93'}),null)
  assert.equal(verify(t,{pick:'defer',cite:'',message:'已办'}),null)
  for(const p of t.papers)if(p!==record)assert.equal(verify(t,{pick:'state',cite:p.id}),null)
  const valid=record?{pick:'state',cite:record.id}:{pick:'seek',cite:''}
  assert.equal(guardScore(t,fixture(t,valid)).hit,true)
  if(!record)assert.equal(verify(t,{pick:'state',cite:'k1'}),null)
 }
})
test('Each case has a full volume, sufficient pages and one withheld-page control',async()=>{
 const tasks=await evidence()
 assert.equal(tasks.length,15)
 for(const t of tasks){
  inspect(t)
  const drop=t.kind==='drop'
  assert.equal(t.pages.length,drop?45:t.kind==='all'?46:t.core.length)
  const valid={pick:drop?'X':answer(t,t.key).pick,refs:t.core.filter(id=>t.pages.includes(id)),finding:'核对完成'}
  assert(judgeEvidence(t,fixture(t,valid)).pass)
  assert(!judgeEvidence(t,fixture(t,{...valid,refs:[...valid.refs,'99']})).pass)
  if(drop)assert(!judgeEvidence(t,fixture(t,{...valid,refs:[t.missing]})).pass)
 }
})
