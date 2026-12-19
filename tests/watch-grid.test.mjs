import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildPlan,requests,project,settleBatch,protocolHash,replay} from '../experiments/watch-grid/protocol.mjs'
import {summarize} from '../experiments/watch-grid/measure.mjs'
import {dutyPacket} from '../world/duty-packet.mjs'
import {requestBody} from '../world/savant.mjs'
import {create} from '../world/watch.mjs'
import {opportunities} from '../world/agency.mjs'

test('四种投影逐项移除资料，岗位、候选顺序和正式请求体保持原样',()=>{
 const w=create()
 w.chat.push({id:'lin',language:'zh-Hans',q:'某私人对话',a:'不该出现的词'})
 for(const m of opportunities(w)){
  const live=dutyPacket(w,m)
  assert.equal(requestBody(project(w,m,3,0)),requestBody(live))
  const variants=new Set()
  for(let a=0;a<4;a++)for(let b=0;b<4;b++){
   const p=project(w,m,a,b)
   assert.deepEqual(p.choices,m.choices)
   assert.equal(p.question,m.question)
   assert(!JSON.stringify(p).includes('某私人对话'))
   variants.add(requestBody(p))
   if(m.kind==='initiative'){
    assert.equal(Boolean(p.context.actor),!!(a&1))
    assert.equal(Boolean(p.context.knowledge),!!(a&2))
    assert.equal(p.scene.includes('你想'),!!(a&1))
    assert.equal(p.scene.includes('你护短'),!!(a&1))
    assert(p.scene.includes('林·梅森')&&p.scene.includes('旧卷借阅单'))
    assert(!p.delay&&!p.accountability&&!p.context.recent)
   }else{
    assert.equal(Boolean(p.accountability),!!(b&1))
    assert.equal(Boolean(p.delay),!!(b&2))
    assert(!p.context)
    assert.equal(p.scene,live.scene)
   }
  }
  assert.equal(variants.size,4)
 }
})
function fixture(choose){
 const branches=buildPlan(),calls={},rows=[]
 for(let day=1;day<=7;day++){
  const tasks=requests(branches,day)
  for(const task of tasks){
   const {move:m,hash}=task
   if(!calls[hash])calls[hash]={choice:choose(task),actor:m.actorId,kind:m.kind,ms:1,status:'completed'}
  }
  rows.push(...settleBatch(tasks,calls))
 }
 return {live:true,protocolHash,calls,rows}
}
test('七日正式基准重现上一轮全部请求摘要，双臂共用日一交班',()=>{
 const old=JSON.parse(readFileSync(new URL('../experiments/watch-week-current.json',import.meta.url)))
 const source=fixture(t=>old.calls[t.hash]?.choice??t.move.fallback)
 assert.equal(replay(source).length,448)
 for(const legacy of old.rows){
  const row=source.rows.find(r=>r.a===3&&r.b===0&&r.arm===legacy.arm&&r.day===legacy.day&&r.kind===legacy.kind)
  assert.equal(row.hash,legacy.hash)
  assert.equal(row.code,legacy.code)
  assert.equal(row.action,legacy.action)
 }
})
test('日期剔除追踪跨日传播，首日交班回退、当日请托、末日出件分别处理',()=>{
 const data=fixture(({day,a,b,move:m})=>{
  if(m.kind==='initiative')return a===1&&day===3||a===2&&day===7?null:'check'
  return b===2&&day===1?null:m.choices.issue?'issue':'hold'
 })
 const result=summarize(data)
 const cell=(a,b)=>result.cells.find(c=>c.a===a&&c.b===b)
 assert.equal(cell(1,0).n,2)
 assert.equal(cell(2,0).n,6)
 assert.equal(cell(0,2).n,0)
 assert.equal(cell(0,0).both,0)
 assert.equal(cell(0,0).diff,6)
 assert.equal(cell(0,0).pairs,6)
 assert.equal(result.switches.length,4)
 assert(result.switches.every(r=>r.pairs.length===8))
 assert.throws(()=>summarize({...data,live:false}))
})
test('仅同材料记录可进入直接比较，四个维度独立计数',()=>{
 const data=fixture(({move:m,b})=>m.kind==='initiative'?'seal':b&1&&m.choices.return?'return':'hold')
 const result=summarize(data)
 assert(result.cells.every(c=>c.diff===0&&c.menu===0&&c.n===6))
 // The counterfactual masks and unsigned slips share a menu but have different headers.
 assert.deepEqual(result.direct.map(s=>[s.n,s.changed]),[[14,0],[14,0],[24,24],[24,0]])
 assert(result.switches.every(s=>s.n===48&&s.after===0&&s.before===0))
})
