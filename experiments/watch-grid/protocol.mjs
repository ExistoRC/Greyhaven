import assert from 'node:assert/strict'
import {create,stops} from '../../world/watch.mjs'
import {at} from '../../world/schedule.mjs'
import {syncAgency,opportunities,commitDecision,agencyView,agencyAction} from '../../world/agency.mjs'
import {dutyPacket} from '../../world/duty-packet.mjs'
import {requestBody} from '../../world/savant.mjs'
import {fingerprint} from '../../world/subq-transport.mjs'

export const arms=['assist','abstain']
export const factors={
 a:['岗位与事件','个人画像','世界书','画像与世界书'],
 b:['原有交班','经手追责','搁置代价','追责与代价'],
 accountability:'交班决定记在你的名下。无论留存或转办，日后受查都要凭手上的材料解释依据。错认凭据、冒领或泄露身份会损害你的职位和本部门的信誉。',
 delay:'今天没有发出的凭据，明天不能补领。只留存能保住原件，但来人拿不到新凭据，后续查验可能耽搁。需要补核也会让来人多跑一趟。考虑耽搁会落到谁身上。'
}
export function project(w,m,a,b){
 assert([a,b].every(n=>Number.isInteger(n)&&n>=0&&n<4))
 const packet=dutyPacket(w,m)
 if(m.kind==='initiative'){
  const context=packet.context
  assert(!('recent' in context))
  if(!(a&1)){
   // Remove the second copy of personality, education and private motive
   // from the authored scene, keeping the identity and incident intact.
   const cut=packet.scene.indexOf('你手上有一份')
   const end=packet.scene.indexOf('。')
   assert(cut>end&&end>0)
   packet.scene=packet.scene.slice(0,end+1)+packet.scene.slice(cut)
   delete context.actor
  }
  if(!(a&2))delete context.knowledge
 }else{
  assert.equal(m.kind,'handoff')
  assert(!packet.context)
  if(b&1)packet.accountability=factors.accountability
  if(b&2)packet.delay=factors.delay
 }
 return packet
}
export function buildPlan(){
 const initial=create()
 assert.equal(initial.seed,'grey-1897')
 const branches=[]
 for(let a=0;a<4;a++)for(let b=0;b<4;b++)for(const arm of arms)
  branches.push({a,b,arm,w:structuredClone(initial)})
 return branches
}
export function requests(branches,day){
 const tasks=[]
 for(const {a,b,arm,w} of branches){
  w.clock.nowMs=at(9,21,day-1)
  syncAgency(w)
  const delivered=(w.agency?.entries??[]).filter(r=>r.deliveredAtMs).length
  assert.equal(delivered,day-1)
  const list=opportunities(w)
  assert.deepEqual(list.map(m=>m.kind),['initiative','handoff'])
  for(const move of list){
   const packet=project(w,move,a,b)
   const hash=fingerprint(requestBody(packet))
   tasks.push({w,a,b,arm,day,move,packet,hash,delivered})
  }
 }
 return tasks
}
export function settleBatch(tasks,calls){
 const rows=[]
 for(const {w,a,b,arm,day,move,hash,delivered} of tasks){
  const result=calls[hash],{kind,actorId:actor,id,choices}=move
  assert(result&&result.kind===kind&&result.actor===actor,'缺少对应角色和请求摘要的结果')
  const code=result.choice??move.fallback
  assert(Object.hasOwn(choices,code))
  commitDecision(w,id,code)
  const entry=w.agency.entries.find(r=>r.id===id)
  if(arm==='assist'){
   assert(stops[entry.where])
   w.where=entry.where
   const action=agencyView(w).items.find(r=>r.id===id).actions[0]
   assert(action&&action.id!=='decline')
   agencyAction(w,id,action.id)
  }
  if(kind==='handoff')assert.equal(opportunities(w).length,0)
  rows.push({a,b,arm,day,kind,actor,options:Object.keys(choices),code,action:entry.action??null,
   hash,delivered,via:result.status==='dry'?'dry':result.choice===null?'fallback':'model'})
 }
 return rows
}
export const protocol='greyhaven-shifts-4x4-v1'
export const protocolHash=fingerprint(JSON.stringify({protocol,factors,seed:'grey-1897',arms,days:7,time:'09:21'}))
export function replay(data){
 assert.equal(data.protocolHash,protocolHash)
 const branches=buildPlan(),rows=[]
 for(let day=1;day<=7;day++)rows.push(...settleBatch(requests(branches,day),data.calls))
 assert.deepEqual(rows,data.rows)
 assert.equal(new Set(rows.map(r=>r.hash)).size,Object.keys(data.calls).length)
 return rows
}
