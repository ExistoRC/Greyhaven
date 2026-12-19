// Synthetic routing controls. No model and no game saves.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create} from '../world/simulation.mjs'
import {record,tick,memory} from '../world/evolution.mjs'

const key='public-control'
const msg='码头当值表改在东街张贴'
const person=(w,id)=>w.people.find(p=>p.id===id)
function fixture(){
 const w=create('synthetic-news-only')
 for(const p of w.people)p.relations=[]
 person(w,'noah').relations=['elaine']
 person(w,'elaine').relations=['lucia']
 return w
}
function step(w){
 w.turn++
 tick(w)
 return w.offstage.filter(n=>n.turn===w.turn).map(n=>[n.from,n.to,n.channel])
}
function give(w,id='noah',k=key){record(w,id,msg,k,null,'便条送达')}
test('合成传播 · 无话题、私有消息均不可触发传话',()=>{
 for(const topic of [null,'private-control']){
  const w=fixture()
  if(topic)give(w,'noah',topic)
  for(let i=0;i<3;i++)assert.deepEqual(step(w),[])
  assert.deepEqual(memory(w,'elaine'),[])
 }
})
test('合成传播 · 唯一路径每时段只推进一跳，跨区须有便条',()=>{
 const w=fixture()
 give(w)
 assert.deepEqual(step(w),[['noah','elaine','便条送达']])
 assert.equal(memory(w,'lucia').length,0)
 assert.deepEqual(step(w),[['elaine','lucia','便条送达']])
 assert.deepEqual(memory(w,'lucia').map(r=>r.object),[key])
 assert.deepEqual(step(w),[])
})
test('合成传播 · 切断唯一边后完全停止，有独立旁路才可改道',()=>{
 for(const other of [false,true]){
  const w=fixture()
  person(w,'noah').relations=other?['lucia']:[]
  give(w)
  assert.deepEqual(step(w),other?[['noah','lucia','便条送达']]:[])
  assert.deepEqual(step(w),[])
  assert.equal(memory(w,'elaine').length,0)
  assert.equal(memory(w,'lucia').length,Number(other))
 }
})
test('合成传播 · 多个来源指向同一收件人，只记录一次',()=>{
 const w=fixture()
 person(w,'martha').relations=['elaine']
 give(w);give(w,'martha')
 assert.equal(step(w).length,1)
 assert.deepEqual(memory(w,'elaine').map(r=>r.object),[key])
 assert.equal(step(w).length,1)
 assert.deepEqual(memory(w,'lucia').map(r=>r.object),[key])
})
