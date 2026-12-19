import test from 'node:test'
import assert from 'node:assert/strict'
import {create,command,settle,view,stations,stops,zone} from '../world/watch.mjs'
import {at} from '../world/clock.mjs'

const run=(w,type,payload={})=>command(w,{type,...payload})
const travel=(w,where)=>run(w,'travel',{where})
const choose=(w,choice)=>run(w,'advance',{choice})
const wait=(w,until)=>run(w,'wait',{until})
const mark=(w,part)=>run(w,'letter',{x:19,z:44.5,part})
const observe=(w,stage)=>run(w,'observe',{stage,x:stations[stage][0],z:stations[stage][1]})
const inspect=async w=>{for(const k of ['wax','number','tide'])await mark(w,k)}
async function follow(w){
 await inspect(w)
 await travel(w,'post')
 for(let stage=0;stage<=3;stage++){
  await settle(w,w.clock.nowMs+28000)
  await observe(w,stage)
 }
}
async function route(early=true,help=false,watch=true){
 const w=create()
 await follow(w)
 await run(w,'infer',{answer:'void'})
 await choose(w,early?0:1)
 await wait(w,'seal')
 if(help){
  await travel(w,early?'east':'pier')
  await run(w,'talk',{id:'noah',text:'她怕误工，能帮她找个替班的吗？'})
 }
 await travel(w,watch?'east':'alley')
 await wait(w,'knock')
 assert.equal(view(w).knock,watch?(early?help?'refused':'accepted':'absent'):'')
 assert(!view(w).delivery)
 await wait(w,'receipt')
 assert.equal(view(w).delivery.witnessed,watch)
 return w
}
test('测绘共享、世界人口、远处认知隔离与各区的手记来源',async()=>{
 const w=create()
 assert.equal(w.people.length,200)
 assert.equal(w.people.filter(p=>p.initial).length,32)
 assert.equal(view(w).people.find(p=>p.id==='noah').options.length,0)
 assert(!view(w).people.some(p=>p.id==='martha'))
 for(const [where,[x,z]] of Object.entries(stops)){
  assert.equal(zone([x,z]),where)
  await travel(w,where)
  await run(w,'search',{x,z})
  await assert.rejects(run(w,'search',{x,z}))
 }
 assert.equal(w.watch.sites.length,13)
})
test('不可远程强行落笔、改变顺序、抢先目击、把嫌疑当作证据',async()=>{
 const w=create()
 await assert.rejects(choose(w,0))
 await assert.rejects(mark(w,'tide'))
 await assert.rejects(run(w,'go',{where:'post'}))
 await assert.rejects(run(w,'talk',{id:'martha',text:'今天在忙什么？'}))
 await inspect(w)
 await assert.rejects(observe(w,0))
 await travel(w,'post')
 await settle(w,w.clock.nowMs+1200)
 await observe(w,0)
 await assert.rejects(observe(w,1))
 await settle(w,w.clock.nowMs+12000)
 await assert.rejects(observe(w,1),/还在路上/)
 const snapshot=JSON.parse(JSON.stringify(w))
 assert.equal(view(snapshot).tail.seconds,12)
 for(let stage=1;stage<=3;stage++){
  await settle(snapshot,snapshot.clock.nowMs+30000)
  await observe(snapshot,stage)
 }
 assert.equal(view(snapshot).traces.length,4)
 for(const answer of ['faith','sender'])await assert.rejects(run(snapshot,'infer',{answer}))
 await assert.rejects(choose(snapshot,0))
 await run(snapshot,'infer',{answer:'void'})
 await choose(snapshot,0)
 assert.equal(snapshot.act.ink,2)
 await assert.rejects(choose(snapshot,0))
})
test('超时沿原投递线继续，迟到不能补写亲眼所见',async()=>{
 const w=create()
 await settle(w,at(9,41))
 assert.equal(view(w).tail.stage,4)
 assert.equal(w.act.ink,3)
 await wait(w,'knock')
 await travel(w,'east')
 await wait(w,'receipt')
 assert.deepEqual(view(w).delivery,{outcome:'absent',time:'16:00',witnessed:false})
 await travel(w,'counter')
 const eventId=view(w).visit.id
 await run(w,'respond',{eventId,choice:'listen'})
 await run(w,'respond',{eventId,choice:'check'})
 assert.equal(view(w).visit.status,'checked')
})
test('三种投递结果与后巷的听觉边界',async()=>{
 for(const [early,help,expected] of [[true,false,'accepted'],[true,true,'refused'],[false,false,'absent']]){
  const w=await route(early,help)
  assert.equal(view(w).delivery.outcome,expected)
  assert.equal(w.act.ink,early?2:3)
 }
 const remote=await route(true,false,false)
 assert(remote.events.some(e=>e.text.includes('一堵砖墙')))
 assert(!remote.events.some(e=>e.text.includes('你看见玛莎')))
})
test('询问档案员与神父只获得证言，不能取代目击',async()=>{
 const w=create()
 const ask=async id=>{
  const p=view(w).people.find(x=>x.id===id)
  await run(w,'talk',{id,text:p.options[0]})
  assert.equal(w.chat.at(-1).source,'interview')
 }
 await ask('lin')
 await inspect(w)
 await travel(w,'chapel')
 await ask('samuel')
 assert.equal(w.watch.stage,0)
 assert(!w.watch.inferred)
 assert.equal(w.traces.length,0)
 await assert.rejects(choose(w,0))
})
test('查账、复核、守钟人和听证可抵达三条结局',async()=>{
 const w=await route()
 await travel(w,'desk')
 await assert.rejects(run(w,'ledger',{shares:12}))
 await assert.rejects(choose(w,0))
 const signer=view(w).people.find(p=>{
  const c=w.people.find(o=>o.id===p.id)
  return p.options.includes('愿意替我核实工钱吗？')&&c.nature[2]+c.nature[1]*.32+(c.org===2?26:0)+c.trust*12>52
 })
 assert(signer)
 await run(w,'talk',{id:signer.id,text:'愿意替我核实工钱吗？'})
 await run(w,'ledger',{shares:13})
 await travel(w,'chapel')
 await run(w,'talk',{id:'hermann',text:'为什么每年都要点名？'})
 for(const invited of [true,false]){
  const copy=structuredClone(w)
  for(const i of [0,0,1,invited?0:1])await choose(copy,i)
  await assert.rejects(choose(copy,0))
  await travel(copy,'desk')
  for(const decision of [0,1]){
   const final=structuredClone(copy)
   await choose(final,decision)
   assert.equal(final.verdict.route,invited?(decision?'public':'private'):'echo')
  }
 }
})

