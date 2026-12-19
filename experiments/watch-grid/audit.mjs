// Offline check independent of the runner, request projection and row order.
// --replay additionally compares the exact request bodies against their hashes.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {create,stops} from '../../world/watch.mjs'
import {at} from '../../world/schedule.mjs'
import {syncAgency,opportunities,commitDecision,agencyAction} from '../../world/agency.mjs'

const position=({a,b,arm,day,kind})=>JSON.stringify([a,b,arm,day,kind])

function checkCall(row,call,move,live,key){
 assert.ok(call,key+' 缺少请求记录')
 assert.equal(call.actor,move.actorId,key+' 请求人')
 assert.equal(call.kind,move.kind,key+' 请求类型')
 assert.ok(typeof call.status==='string'&&call.status,key+' 请求状态')
 if(call.status==='dry'){
  assert.equal(live,false,key+' 实测中混入演练')
  assert.equal(call.choice,move.fallback,key+' 演练选择')
 }else{
  assert.notEqual(live,false,key+' 演练中混入实测')
  // A completed response can still be malformed and require fallback.
  if(call.choice!==null)assert.equal(call.status,'completed',key+' 失败请求给出了选择')
 }
 const via=call.status==='dry'?'dry':call.choice===null?'fallback':'model'
 assert.equal(row.via,via,key+' 选择来源')
 assert.equal(row.code,call.choice??move.fallback,key+' 选择或回退码')
 assert.ok(typeof row.code==='string'&&Object.hasOwn(move.choices,row.code),key+' 越权选择')
}

export function audit({rows,calls,live}){
 assert.equal(rows.length,4*4*2*7*2,'决策位置总数')
 const index=new Map(rows.map(row=>[position(row),row]))
 assert.equal(index.size,rows.length,'重复决策位置')
 const groups=new Map(),hashes=new Map()
 const stats={worlds:0,positions:rows.length,requests:Object.keys(calls).length,
  fallbackRequests:Object.values(calls).filter(c=>c.choice===null).length,
  fallbackPositions:0,delivered:0,actions:0,pairs:0}
 const initial=create()
 for(let a=0;a<4;a++)for(let b=0;b<4;b++)for(const arm of ['assist','abstain']){
  const w=structuredClone(initial)
  stats.worlds++
  for(let day=1;day<=7;day++){
   const [previous,desk]=w.agency?.entries.slice(-2)??[]
   w.clock.nowMs=at(9,21,day-1)
   syncAgency(w)
   if(day>1){
    assert.equal(previous.deliveredAtMs,at(8,10,day-1),'昨日登记联未按时送达')
    stats.delivered++
   }
   const delivered=w.agency?.entries.filter(e=>e.deliveredAtMs).length??0
   assert.equal(delivered,day-1,'累计送达数')
   const moves=opportunities(w)
   assert.deepEqual(moves.map(m=>m.kind),['initiative','handoff'])
   for(const move of moves){
    const {kind,actorId,id}=move
    const key=position({a,b,arm,day,kind}),row=index.get(key)
    assert.ok(row,key+' 缺少决策')
    assert.equal(row.delivered,delivered,key+' 累计送达数')
    assert.equal(row.actor,actorId,key+' 经手人')
    assert.deepEqual(row.options,Object.keys(move.choices),key+' 菜单')
    assert.match(row.hash,/^[0-9a-f]{64}$/i,key+' 摘要格式')
    checkCall(row,calls[row.hash],move,live,key)
    if(row.via==='fallback')stats.fallbackPositions++

    // Each initiator appears once. Receivers see yesterday's actual annotation,
    // so an unsigned and a sealed slip differ even with identical options.
    const group=JSON.stringify(kind==='initiative'?[kind,day,a]:[kind,day,b,previous?.action])
    if(groups.has(group))assert.equal(groups.get(group),row.hash,key+' 相同输入重复请求')
    if(hashes.has(row.hash))assert.equal(hashes.get(row.hash),group,key+' 不同输入共用摘要')
    groups.set(group,row.hash)
    hashes.set(row.hash,group)

    commitDecision(w,id,row.code)
    const entry=w.agency.entries.at(-1)
    if(kind==='handoff'){
     assert.equal(entry.source,previous?.id??null,key+' 交接来源')
     if(previous)assert.equal(actorId,previous.to,key+' 登记联收件人')
    }
    if(arm==='assist'){
     assert.ok(Object.hasOwn(stops,entry.where),key+' 经手岗位')
     w.where=entry.where
     const pair=kind==='initiative'&&row.code==='check'&&['issue','review'].includes(desk?.action)
     agencyAction(w,id,pair?'pair':row.code)
     if(pair){
      assert.equal(entry.voucher,desk.id,key+' 加签凭据')
      stats.pairs++
     }
     stats.actions++
    }
    assert.equal(row.action,entry.action??null,key+' 实际办理动作')
   }
   assert.equal(opportunities(w).length,0)
  }
  assert.equal(w.agency.entries.length,14)
  assert.equal(w.agency.entries.at(-2).deliveredAtMs,undefined,'第七日登记联提前送达')
 }
 assert.equal(hashes.size,stats.requests,'存在未引用的请求记录')
 return stats
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const file=process.argv[2]??new URL('results.json',import.meta.url)
 console.log(JSON.stringify(audit(JSON.parse(readFileSync(file,'utf8')))))
}
