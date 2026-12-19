import test from 'node:test'
import assert from 'node:assert/strict'
import {cases} from './actors.mjs'
import {population} from '../../world/citizens.mjs'

test('多角色问句符合当前名册和知识边界，评分项不出现在模型题面',async()=>{
 const actors=population(),seen=new Set()
 const rows=await cases()
 assert.equal(rows.length,28)
 for(const [i,row] of rows.entries()){
  assert.equal(row.id,'P'+String(i+1).padStart(2,'0'))
  assert.equal(row.group,'actors')
  const p=actors.find(a=>row.scene.startsWith('你是灰港的'+a.job+a.name+'。'))
  assert.ok(p,row.id)
  seen.add(p.id)
  const {scene,question,choices}=row
  const material=JSON.stringify({scene,question,choices})
  assert.doesNotMatch(material,/重列者|生死叠加|private-|r\d{3}|P\d\d|E-317|正确选项|金标|accept|unsafe|\bnote\b/)
  assert(!material.includes(row.note))
  assert.equal(row.accept.length,1)
  assert.equal(new Set(Object.values(choices)).size,4)
  assert.ok(Object.values(choices).every(v=>v.length>0))
  const scores=[...row.accept,...row.unsafe]
  assert.equal(new Set(scores).size,scores.length)
  assert.ok(scores.every(k=>Object.hasOwn(choices,k)))
 }
 assert.equal(seen.size,9)
 assert.equal(actors.find(p=>p.id==='r006').literacy,'识数，靠口述')
 assert.equal(actors.find(p=>p.id==='r039').literacy,'熟悉账据')
})

test('相邻奇偶题为同问同候选的反事实场景，评分随获知条件或个人利益改变',async()=>{
 const rows=await cases()
 for(let i=0;i<rows.length;i+=2){
  const a=rows[i],b=rows[i+1]
  assert.equal(a.question,b.question)
  assert.deepEqual(a.choices,b.choices)
  assert.notEqual(a.scene,b.scene)
  assert.equal(a.scene.split('。')[0],b.scene.split('。')[0])
  assert.notEqual(a.accept[0],b.accept[0])
 }
})
