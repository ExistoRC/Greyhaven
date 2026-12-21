import test from 'node:test'
import assert from 'node:assert/strict'
import {action,create,command,patrolInput,settle,stops,view} from '../world/watch.mjs'
import {privateLane,sense,station,yardAction,yardStep,yardView} from '../world/yard.mjs'
import {at,MINUTE} from '../world/schedule.mjs'
import {memory} from '../world/evolution.mjs'
import {actorContext} from '../world/worldbook.mjs'

const fresh=()=>create('test_margin_v4')
const go=(w,where)=>command(w,{type:'travel',where})
const use=(w,op)=>command(w,{type:'yard',op,x:w.watch.pos[0],z:w.watch.pos[1]})
const know=(w,id)=>memory(w,id).filter(m=>m.object.startsWith('margin-yard-')).map(m=>m.object)
const cards=(w,id)=>actorContext(w,w.people.find(p=>p.id===id)).knowledge.filter(c=>c.id==='margin').map(c=>c.text).join(' ')

async function meetNora(w){
 await go(w,'market')
 const {x,z}=view(w).people.find(p=>p.id==='nora')
 assert.deepEqual([x,z],[20.7,-19.1])
 await settle(w,w.clock.nowMs+1000)
 await command(w,{type:'step',x,z})
}
async function askAda(w){
 await settle(w,at(8,15,1))
 await go(w,'pier')
 await command(w,{type:'margin',op:'joint',stamp:view(w).margin.stamp})
 return w.margin.request?.who
}

// Real clock samples from the south. No test writes positions, read time or alert into the world.
const south=[33.5,29.1],turn=[33.5,18.9],gap=[34.95,18.9],rack=[34.95,17.3]
const sample=(x,z,keys={})=>({x,z,fx:-1,fz:0,hold:false,low:true,...keys})
async function trip({permit=false,start=at(10,2)+8000}={}){
 const w=fresh()
 await go(w,'counter')
 if(permit){
  const before=w.clock.nowMs
  await use(w,'permit')
  assert.equal(w.clock.nowMs-before,6*MINUTE)
 }
 let position=stops.counter,cursor=null,peak=0
 async function move(p,keys={},dt=100){
  await settle(w,w.clock.nowMs+dt)
  const result=yardStep(w,cursor,sample(...p,keys))
  assert.ok(!result.invalid,'unexpected blocked step to '+p)
  cursor=result.cursor
  position=p
  peak=Math.max(peak,cursor?.alert??0)
  return result
 }
 async function walk(to,keys={}){
  const from=position
  const count=Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])/.195)
  for(let k=1;k<=count;k++){
   const p=from.map((a,i)=>a+(to[i]-a)*k/count)
   assert.equal((await move(p,keys)).eject,false)
  }
 }
 async function hold(steps,keys={}){
  for(let i=0;i<steps;i++)assert.equal((await move(position,{hold:true,...keys})).eject,false)
 }
 await settle(w,start-3000)
 await walk([south[0],stops.counter[1]])
 await walk(south)
 assert.equal(w.clock.nowMs,start)
 const enter=async()=>{for(const p of [turn,gap,rack])await walk(p)}
 const leave=async()=>{for(const p of [gap,turn,south])await walk(p)}
 return {w,walk,move,hold,enter,leave,get peak(){return peak},get cursor(){return cursor},get status(){return yardView(w,cursor)}}
}

test('守卫按世界时刻转身，木箱挡视线，矮箱须蹲伏，字盘灯在夜里仍亮',()=>{
 const t=at(10)
 assert.deepEqual(station(t),station(t+20000))
 assert.equal(station(t).dz,-1)
 assert.equal(station(t+10000).dz,1)
 const tall=sense(t,[33.5,23.6],false,0)
 assert.ok(tall.behind&&!tall.sight)
 const high=sense(t+2000,[34.4,20.2],false,0)
 const low=sense(t+2000,[34.4,20.2],true,0)
 assert.ok(high.sight&&!high.behind)
 assert.ok(low.behind&&!low.sight)
 assert.equal(sense(at(17,59)+59000,[33.5,28],false,0).lit,true)
 assert.equal(sense(at(18),[33.5,28],false,0).lit,false)
 assert.equal(sense(t+16000,[33.5,28],false,0).sight,true)
 assert.equal(sense(at(22)+16000,[33.5,28],false,0).sight,false)
 assert.equal(sense(at(22)+4000,rack,false,0).lit,true)
 assert.equal(sense(at(22)+4000,rack,false,0).sight,true)
})

test('背后走路仍可被听见，慢步、跑步和伏身有不同代价',()=>{
 const near=[36.5,27.4],t=at(10)
 const foot=(v,low=false)=>sense(t,near,low,v)
 assert.equal(foot(0).risk,0)
 assert.equal(foot(1.95,true).heard,false)
 assert.ok(!foot(3.75).sight&&foot(3.75).heard)
 assert.ok(foot(5.9).risk>foot(3.75).risk)
})

test('只受理真实坐标、视线和按键，不能自填进度、警戒、物品或签章',()=>{
 const look=sample(...rack,{hold:true})
 assert.ok(patrolInput.safeParse(look).success)
 for(const forged of [{x:106},{z:-111},{fz:1},{read:1500},{alert:0},{item:'receipt'},{permit:true}]){
  assert.equal(patrolInput.safeParse({...look,...forged}).success,false)
 }
 const request={type:'yard',op:'permit',x:30,z:31.35}
 assert.ok(action.safeParse(request).success)
 assert.equal(action.safeParse({...request,op:'take'}).success,false)
 assert.equal(action.safeParse({...request,item:'receipt'}).success,false)
})

test('昼夜都能从南面绕到架前，未交件前没有人知道拓纸上的内容',async()=>{
 for(const start of [at(10,2)+8000,at(22,2)+8000]){
  const route=await trip({start})
  const {w}=route
  await route.enter()
  assert.equal(route.status.inside,true)
  await assert.rejects(go(w,'market'),/先离开/)
  await route.hold(15)
  assert.deepEqual([route.status.read,route.status.item],[1400,''])
  await route.hold(1)
  assert.equal(route.status.item,'trace')
  await route.leave()
  assert.deepEqual([route.status.inside,route.status.logged,route.status.alert],[false,false,0])
  assert.equal(route.peak,0)
  for(const id of ['nora','ada','joel'])assert.deepEqual(know(w,id),[])
  await meetNora(w)
  if(start>=at(21,10)){
   await assert.rejects(use(w,'show'),/下工/)
   await settle(w,at(8,10,1))
  }
  const before=w.clock.nowMs
  await use(w,'show')
  assert.equal(w.clock.nowMs-before,2*MINUTE)
  assert.deepEqual(know(w,'nora'),['margin-yard-trace'])
  assert.deepEqual(know(w,'ada'),['margin-yard-bearing'])
  assert.deepEqual(know(w,'joel'),[])
  assert.match(cards(w,'nora'),/船位号/)
  assert.doesNotMatch(cards(w,'ada'),/父亲|船位号|四一三|维尔|拓纸/)
  assert.equal(route.status.active,false)
  assert.equal(route.status.delivered,true)
  await assert.rejects(use(w,'show'))
  assert.equal(w.chat.filter(m=>m.id==='nora').length,1)
  assert.equal(await askAda(w),'ada')
 }
})

test('登记不等于取件，松键、移开视线、采样中断都须从头读，领取只记一次',async()=>{
 const route=await trip({permit:true})
 const {w}=route
 assert.deepEqual(know(w,'joel'),['margin-yard-permit'])
 await assert.rejects(use(w,'permit'))
 assert.equal(route.status.item,'')
 await route.enter()
 assert.equal(route.status.cue,'permit')
 await assert.rejects(go(w,'market'),/先离开/)
 await route.hold(10)
 assert.equal(route.status.read,900)
 for(let i=0;i<12;i++)await route.move(rack,{hold:true},0)
 assert.equal(route.status.read,900)
 assert.equal(yardView(w,{...route.cursor,branch:'another-volume'}).read,0)
 await route.move(rack)
 assert.equal(route.status.read,0)
 await route.hold(10)
 await route.move([35.05,17.3],{hold:true})
 assert.equal(route.status.read,0)
 await route.move(rack)
 await route.hold(11)
 await route.move(rack,{hold:true,fx:1})
 await route.hold(6,{fx:0,fy:1,fz:0})
 assert.equal(route.status.read,0)
 await route.hold(12)
 await route.move(rack,{hold:true},700)
 assert.deepEqual([route.status.read,route.status.item],[0,''])
 await route.hold(15)
 assert.equal(route.status.item,'receipt')
 await route.hold(20)
 assert.equal(w.margin.history.filter(r=>r.title==='字盘架 · 退盘单').length,1)
 await route.leave()
 await meetNora(w)
 assert.equal(view(w).folio.tasks.find(t=>t.id==='type').list,'G')
 assert.equal(view(w).folio.tasks.find(t=>t.id==='type').place,'market')
 await use(w,'show')
 const journal=view(w).folio.tasks.find(t=>t.id==='type')
 assert.equal(journal.list,'J')
 assert.equal(journal.place,'hall')
 assert.match(journal.next,/退盘单/)
 assert.deepEqual(know(w,'nora'),['margin-yard-receipt'])
 assert.deepEqual(know(w,'ada'),[])
 assert.deepEqual(know(w,'joel'),['margin-yard-permit'])
 await go(w,'hall')
 await settle(w,at(17,30))
 assert.equal(w.margin.rounds[0].loss,0)
 assert.equal(w.act.ink,3)
 assert.equal(await askAda(w),undefined)
 assert.equal(w.margin.needProof,true)
})

test('过了交接才送达的退盘单能给码头核向，却不能补改昨天的扣款',async()=>{
 const route=await trip({permit:true})
 const {w}=route
 await route.enter()
 await route.hold(16)
 await route.leave()
 await assert.rejects(use(w,'show'),/梨市/)
 await settle(w,at(17,30))
 const closed=structuredClone(w.margin.rounds[0])
 assert.equal(closed.loss,3)
 await meetNora(w)
 await use(w,'show')
 assert.deepEqual(w.margin.rounds[0],closed)
 assert.equal(view(w).folio.tasks.find(t=>t.id==='type'),undefined)
 assert.deepEqual(know(w,'nora'),['margin-yard-receipt'])
 assert.deepEqual(know(w,'ada'),['margin-yard-bearing'])
 assert.doesNotMatch(cards(w,'ada'),/退盘单|维尔|父亲/)
 assert.deepEqual(know(w,'joel'),['margin-yard-permit'])
 assert.equal(await askAda(w),'ada')
})

test('站立暴露会被带回，未出院的拓纸没收，登记后能走明路',async()=>{
 const route=await trip()
 const {w}=route
 await route.enter()
 await route.hold(16)
 assert.equal(route.status.item,'trace')
 let stop
 for(let i=0;i<110&&!stop?.eject;i++)stop=await route.move(rack,{low:false})
 assert.ok(stop.eject&&stop.changed)
 assert.deepEqual(w.watch.pos,stops.counter)
 assert.equal(w.where,'counter')
 assert.deepEqual([route.status.blocked,route.status.logged,route.status.item,route.status.inside],[true,true,'',false])
 assert.deepEqual(know(w,'joel'),['margin-yard-stop'])
 assert.deepEqual(know(w,'nora'),[])
 await use(w,'permit')
 assert.equal(route.status.permit,true)
 assert.deepEqual(know(w,'joel'),['margin-yard-stop','margin-yard-permit'])
 assert.equal(route.status.blocked,false)
})

test('越墙、穿箱和跳到字盘架都不产生见闻，旧版不启用侧院',async()=>{
 const route=await trip(),{w}=route
 assert.equal(privateLane([33,24]),false)
 assert.equal(privateLane([33.5,24]),true)
 await settle(w,w.clock.nowMs+500)
 const wall=yardStep(w,route.cursor,sample(32.85,27.2))
 await settle(w,w.clock.nowMs+350)
 const through=yardStep(w,wall.cursor,sample(33.5,27.2))
 assert.ok(through.invalid&&!through.changed)
 await assert.rejects(command(w,{type:'step',x:rack[0],z:rack[1]}),/入口/)
 const leap=yardStep(w,route.cursor,sample(...rack,{hold:true}))
 assert.ok(leap.invalid&&!leap.changed)
 await route.walk([33.5,23.8])
 await settle(w,w.clock.nowMs+250)
 const cross=yardStep(w,route.cursor,sample(34.5,23.8))
 assert.ok(cross.invalid&&!cross.changed)
 assert.equal(route.status.item,'')
 const earlier=create('test_margin_v3')
 assert.equal(yardView(earlier),undefined)
 assert.equal(yardStep(earlier,null,sample(...rack,{hold:true})).changed,false)
 await assert.rejects(yardAction(earlier,{op:'permit'},settle))
})

test('次日截止和即将交接时不再受理，不能越过钟点或补写上一班',async()=>{
 const w=fresh()
 await go(w,'counter')
 await settle(w,at(9,35))
 await assert.rejects(use(w,'permit'),/下一声钟/)
 assert.equal(w.clock.nowMs,at(9,35))
 await settle(w,at(17,30))
 await assert.rejects(use(w,'permit'),/已关/)
 await settle(w,at(15,30,1))
 assert.equal(yardView(w).active,false)
 await assert.rejects(use(w,'permit'),/收走/)
 assert.deepEqual(know(w,'joel'),[])
})

test('分拣窗独立退盘单能保工钱，诺拉仍可自愿另寄原件，没让同一张纸用两次',async()=>{
 const route=await trip({permit:true})
 const {w}=route
 await route.enter()
 await route.hold(16)
 await route.leave()
 await meetNora(w)
 await use(w,'show')
 await command(w,{type:'margin',op:'strip',stamp:view(w).margin.stamp})
 await go(w,'hall')
 await settle(w,at(17,30))
 assert.equal(w.margin.rounds[0].loss,0)
 assert.equal(w.margin.rounds[0].initiative,'warn')
 assert.equal(w.margin.history.filter(r=>r.title==='诺拉拿来了退盘单').length,1)
 assert.equal(await askAda(w),'ada')
})

test('跨区步行接近侧院，第一段院外采样按实走时间核验，不能从街对面闪到架上',async()=>{
 const w=fresh()
 await go(w,'market')
 const outside=[38.25,13]
 await settle(w,w.clock.nowMs+12500)
 const approach=yardStep(w,null,sample(...outside))
 assert.deepEqual(approach.cursor.p,outside)
 const blocked=yardStep(w,approach.cursor,sample(...rack,{hold:true}))
 assert.ok(blocked.invalid)
 assert.deepEqual(blocked.back,outside)
 assert.equal(yardView(w,blocked.cursor).inside,false)
})
