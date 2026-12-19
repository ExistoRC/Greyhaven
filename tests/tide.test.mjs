import test from 'node:test'
import assert from 'node:assert/strict'
import {action,command,create,openBook,settle,view,yardStep} from '../world/watch.mjs'
import {ADA,BOW,FACE,FRONT,NEAR_MARK} from '../world/tide.mjs'
import {at,MINUTE} from '../world/schedule.mjs'
import {memory} from '../world/evolution.mjs'
import {actorContext} from '../world/worldbook.mjs'
import {marginConfidence,marginInterview} from '../world/margin.mjs'
import {agencyView} from '../world/agency.mjs'
import {LiveSession} from '../world/live-session.mjs'

const fresh=()=>create('test_margin_v4')
const go=(w,where)=>command(w,{type:'travel',where})
const g=(w,op,stamp=view(w).margin.stamp)=>command(w,{type:'margin',op,stamp})
const offers=(w,op)=>view(w).margin.actions.some(a=>a.id===op)
const status=w=>view(w).tide
const who=(w,id)=>w.people.find(p=>p.id===id)
const owns=(w,id,key)=>memory(w,id).some(r=>r.object===key)
const context=(w,id)=>actorContext(w,who(w,id)).knowledge.filter(c=>c.id==='margin').map(c=>c.text).join(' ')
const bell=at(15,30,1)
async function desk(w,id,op){
 const row=Object.values(agencyView(w)).flat().find(r=>r.actorId===id&&r.actions.some(a=>a.id===op))
 assert.ok(row,id+' '+op)
 await new LiveSession(null).operate(w,{type:'agency',id:row.id,action:op})
}

// Obtain the bearing through the post office. A signed slip shown *after*
// Nora's shift is independent of the original she filed during that shift.
async function lateReceipt(w){
 await go(w,'counter')
 await command(w,{type:'yard',op:'permit',x:30,z:31.35})
 const path=[[33.5,29.1],[33.5,23.5],[33.5,18.9],[34.95,18.9],[34.95,17.3]]
 let cursor=null
 for(const [x,z,hold=false] of [...path,...Array(4).fill([...path.at(-1),true]),...path.slice(0,-1).reverse()]){
  await settle(w,w.clock.nowMs+(hold?500:1000))
  const next=yardStep(w,cursor,{x,z,fx:-1,fy:0,fz:0,hold,low:true})
  assert.ok(!next.invalid&&!next.eject)
  cursor=next.cursor
 }
 assert.equal(view(w).yard.item,'receipt')
 await go(w,'market')
 await g(w,'joint')
 await settle(w,at(17,32))
 await command(w,{type:'yard',op:'show',x:20.7,z:-19.1})
 assert.ok(owns(w,'nora','margin-yard-receipt'))
}

async function notice(w){
 await g(w,'peek')
 await go(w,'hall')
 await g(w,'send')
 await go(w,'pier')
}
async function pier(source){
 const w=fresh()
 if(source==='bearing')await lateReceipt(w)
 else if(source!=='note'){
  await go(w,'market')
  await g(w,source==='sealed'?'strip':'joint')
 }
 await settle(w,at(8,10,1))
 if(source==='notice')await notice(w)
 else await go(w,'pier')
 assert.ok(status(w).active)
 assert.equal(status(w).source,source)
 const ada=view(w).people.find(p=>p.id==='ada')
 assert.deepEqual([ada.x,ada.z],ADA)
 return w
}

const nearAda=[ADA[0],ADA[1]+1.3]
function look(op,point,reverse=false){
 const [x,z]=point
 const [a,b,c]=op==='front'?FACE:op==='bow'?NEAR_MARK:[ADA[0],1.48,ADA[1]]
 const dir=[a-x,b-1.62,c-z]
 const len=Math.hypot(...dir)*(reverse?-1:1)
 const [fx,fy,fz]=dir.map(n=>n/len)
 return {type:'tide',op,x,z,fx,fy,fz,low:false}
}
async function walk(w,[x,z]){
 const [a,b]=w.watch.pos
 await settle(w,w.clock.nowMs+Math.ceil(1000*Math.hypot(x-a,z-b)/3.75))
 await command(w,{type:'step',x,z})
}
async function use(w,op,point,cost=0){
 await walk(w,point)
 const t=w.clock.nowMs,m=look(op,point)
 assert.ok(action.safeParse(m).success)
 await command(w,m)
 assert.equal(w.clock.nowMs-t,cost*MINUTE,op)
}
async function measure(w){
 await use(w,'front',FRONT)
 assert.equal(status(w).stage,1)
 await use(w,'bow',BOW)
 assert.equal(status(w).stage,2)
 assert.equal(owns(w,'ada','margin-tide-check'),false)
 assert.equal(offers(w,'sound'),false)
}
async function compare(w){
 await use(w,'compare',nearAda,6)
 assert.equal(status(w).stage,3)
 assert.ok(owns(w,'ada','margin-tide-check'))
 assert.ok(offers(w,'sound'))
}

test('核向记号、封过的反字和换标告示各自能复测，观察与说服不替别人收件',async()=>{
 for(const source of ['bearing','sealed','notice']){
  const w=await pier(source)
  const {ink}=w.act,{attention}=w.margin
  await measure(w)
  await use(w,'mistake',nearAda,1)
  assert.equal(status(w).stage,2)
  assert.equal(owns(w,'ada','margin-tide-check'),false)
  await compare(w)
  assert.deepEqual([w.act.ink,w.margin.attention],[ink,attention])
  assert.equal(w.margin.request,undefined)
  assert.equal(w.agency.ledger.seats[1],undefined)
  for(const id of ['nora','otto','ida','edward'])assert.equal(owns(w,id,'margin-tide-check'),false)
  assert.doesNotMatch(context(w,'ada'),/父亲|反钩|托马斯|四一三|退盘单/)
  assert.equal(owns(w,'otto','margin-sounding'),false)
 }
})

test('普通便条与完全无来信都不足为证，补交市政厅告示后保留两次实测',async()=>{
 for(const source of ['none','note']){
  const w=await pier(source)
  await measure(w)
  await use(w,'compare',nearAda,1)
  assert.equal(status(w).stage,2)
  assert.equal(offers(w,'sound'),false)
  assert.equal(owns(w,'ada','margin-tide-check'),false)
  await assert.rejects(g(w,'sound'))
  await notice(w)
  assert.equal(status(w).source,'notice')
  assert.equal(status(w).stage,2)
  await compare(w)
 }
})

test('必须看准实物、先后读尺并到阿黛尔跟前，不能自填核验或来源',async()=>{
 const w=await pier('sealed')
 const m=look('front',FRONT)
 for(const extra of [{source:'sealed'},{stage:3},{fx:2},{op:'sound'}])
  assert.equal(action.safeParse({...m,...extra}).success,false)
 await walk(w,nearAda)
 await assert.rejects(command(w,look('compare',nearAda)))
 await walk(w,BOW)
 await assert.rejects(command(w,look('bow',BOW)))
 await assert.rejects(command(w,look('front',BOW)))
 await walk(w,FRONT)
 await assert.rejects(command(w,{...m,fx:0,fy:0,fz:0}))
 await assert.rejects(command(w,look('front',FRONT,true)))
 assert.equal(status(w).stage,0)
 await use(w,'front',FRONT)
 await assert.rejects(command(w,m))
 const off=[BOW[0]-.5,BOW[1]]
 await walk(w,off)
 await assert.rejects(command(w,look('bow',off)))
 await walk(w,BOW)
 await assert.rejects(command(w,{...look('bow',BOW),low:true}))
 await assert.rejects(command(w,look('bow',BOW,true)))
 assert.equal(status(w).stage,1)
 await use(w,'bow',BOW)
 await assert.rejects(command(w,look('compare',BOW)))
 await walk(w,nearAda)
 await assert.rejects(command(w,look('compare',nearAda,true)))
 assert.equal(status(w).stage,2)
 await compare(w)
 await assert.rejects(command(w,look('compare',nearAda)))
 assert.equal(memory(w,'ada').filter(r=>r.object==='margin-tide-check').length,1)
})

test('单靠标签、缺封的反字、错卷和未来回执都不能充当核验凭证',async()=>{
 const w=await pier('sealed')
 await measure(w)
 for(const fault of ['channel','chapter']){
  const changed=structuredClone(w)
  const receipt=who(changed,'ada').memory.find(m=>m.key==='margin-type-slip-seal')
  if(fault==='channel')receipt.channel='在场'
  else changed.work.chapters.find(c=>c.id===receipt.chapterId).content+=' 后来添写的字。'
  assert.equal(status(changed).source,'note')
  assert.doesNotMatch(context(changed,'ada'),/封缄完好/)
 }
 for(const [key,expected] of [['margin-type-slip-seal','note'],['margin-type-slip','none']]){
  const damaged=structuredClone(w),ada=who(damaged,'ada')
  ada.memory.find(m=>m.key===key).turn=damaged.turn+1
  ada.known.push('margin-yard-bearing','margin-proof-1')
  damaged.margin.sent=true
  assert.equal(status(damaged).source,expected)
  await use(damaged,'compare',nearAda,1)
  assert.equal(status(damaged).stage,2)
  assert.equal(offers(damaged,'sound'),false)
 }
 const fork=structuredClone(w)
 fork.margin.branch='another-volume'
 assert.equal(status(fork),undefined)
 await walk(fork,nearAda)
 await assert.rejects(command(fork,look('compare',nearAda)))
 const uncooperative=structuredClone(w)
 who(uncooperative,'ada').trust=-1
 await use(uncooperative,'compare',nearAda,1)
 assert.equal(status(uncooperative).stage,2)
 assert.equal(offers(uncooperative,'sound'),false)
 await walk(w,nearAda)
 w.watch.postings.ada='gate'
 await assert.rejects(command(w,look('compare',nearAda)))
 assert.equal(owns(w,'ada','margin-tide-check'),false)
})

test('委托和交班各自需要阿黛尔的实收回执，丢件后不给船钱或捎信',async()=>{
 const w=await pier('sealed')
 await measure(w)
 await compare(w)
 const lose=(copy,key)=>{
  const ada=who(copy,'ada')
  ada.memory=ada.memory.filter(m=>m.key!==key)
 }
 const torn=structuredClone(w)
 lose(torn,'margin-tide-check')
 assert.equal(offers(torn,'sound'),false)
 await assert.rejects(g(torn,'sound'))
 await g(w,'sound')
 await go(w,'desk')
 for(const key of ['margin-tide-check','margin-tide-choice','posting','reassigned']){
  const missing=structuredClone(w)
  if(key==='posting')delete missing.watch.postings.ada
  else if(key==='reassigned')missing.watch.postings.ada='gate'
  else lose(missing,key)
  await settle(missing,bell)
  assert.equal(missing.margin.rounds[1].loss,5)
  assert.equal(owns(missing,'otto','margin-sounding'),false)
 }
})

test('今日席位已被值房使用仍可复测，人在北堤时不会重复收船钱',async()=>{
 const w=await pier('sealed')
 await go(w,'hall')
 await desk(w,'howe','return')
 await desk(w,'howe','sponsor')
 const seat=w.agency.ledger.seats[1]
 assert.ok(seat)
 await go(w,'pier')
 await measure(w)
 await compare(w)
 assert.equal(offers(w,'joint'),false)
 await go(w,'mine')
 assert.equal(offers(w,'sound'),false)
 await assert.rejects(g(w,'sound'))
 await go(w,'pier')
 await walk(w,BOW)
 assert.ok(offers(w,'sound'))
 await g(w,'sound')
 assert.ok(owns(w,'ada','margin-tide-choice'))
 assert.equal(owns(w,'otto','margin-tide-choice'),false)
 const other=structuredClone(w)
 await go(other,'mine')
 for(const b of [w,other]){
  await settle(b,bell)
  const r=b.margin.rounds[1]
  assert.equal(b.agency.ledger.seats[1],seat)
  assert.equal(r.loss,b===w?0:3)
  assert.equal(r.seen,b===other)
  assert.equal(owns(b,'otto','margin-sounding'),true)
  assert.equal(owns(b,'otto','margin-sounding-seal'),false)
 }
})

test('前日、临近交接、过钟与旧卷不能补领复测和委托',async()=>{
 const early=fresh()
 await go(early,'pier')
 await walk(early,FRONT)
 assert.equal(status(early).active,false)
 await assert.rejects(command(early,look('front',FRONT)))
 const old=create('test_margin_v3')
 await settle(old,at(8,10,1))
 await go(old,'pier')
 await walk(old,FRONT)
 assert.equal(status(old),undefined)
 await assert.rejects(command(old,look('front',FRONT)))
 const w=await pier('sealed')
 await measure(w)
 await walk(w,nearAda)
 const ready=structuredClone(w)
 await compare(ready)
 await settle(w,bell-6*MINUTE)
 await assert.rejects(command(w,look('compare',nearAda)))
 assert.equal(w.clock.nowMs,bell-6*MINUTE)
 await settle(ready,bell-4*MINUTE)
 assert.equal(offers(ready,'sound'),false)
 await assert.rejects(g(ready,'sound'))
 await settle(w,bell)
 assert.equal(status(w).active,false)
 await assert.rejects(command(w,look('compare',nearAda)))
 assert.equal(owns(w,'ada','margin-tide-check'),false)
})

test('副联与具名、封寄三选一，失效签章不能二次使用，复测不占值房席位',async()=>{
 const w=await pier('sealed')
 await measure(w)
 const old=view(w).margin.stamp
 await compare(w)
 await assert.rejects(g(w,'sound',old))
 const options=['joint','strip','sound']
 for(const op of options){
  const copy=structuredClone(w)
  const start=copy.clock.nowMs
  await g(copy,op)
  assert.equal(copy.margin.request.kind,op)
  if(op==='sound')assert.equal(copy.clock.nowMs-start,4*MINUTE)
  assert.equal(!!copy.agency.ledger.seats[1],op==='joint')
  for(const other of options){
   assert.equal(offers(copy,other),false)
   await assert.rejects(g(copy,other))
  }
  assert.equal(owns(copy,'otto','margin-sounding'),false)
  await go(copy,'desk')
  await settle(copy,bell)
  assert.equal(copy.margin.rounds[1].loss,{joint:0,strip:5,sound:3}[op])
  assert.equal(owns(copy,'otto','margin-sounding'),op!=='joint')
  assert.equal(owns(copy,'otto','margin-sounding-seal'),op==='strip')
 }
})

test('副联只抵两便士，奥托得普通时刻，仍须凭发票决定是否另封停炉警讯',async()=>{
 const w=await pier('bearing')
 await measure(w)
 await compare(w)
 await g(w,'sound')
 await go(w,'desk')
 await settle(w,bell-1)
 assert.equal(owns(w,'otto','margin-sounding'),false)
 await settle(w,bell)
 const r=w.margin.rounds[1]
 assert.deepEqual([r.loss,r.initiative,r.seen,r.local,r.diverted],[3,'sounding',false,false,false])
 assert.ok(owns(w,'otto','margin-sounding'))
 assert.equal(owns(w,'otto','margin-sounding-seal'),false)
 assert.doesNotMatch(context(w,'otto'),/核向|封缄|副联|父亲|四一三|复测|退盘单/)
 await go(w,'pier')
 assert.match(marginInterview(w,'ada')[1],/副联/)
 await settle(w,at(10,1,2))
 await go(w,'gate')
 await g(w,'strip')
 assert.equal(w.margin.request,undefined)
 assert.equal(w.margin.needProof,true)
 assert.equal(owns(w,'edward','margin-quiet-bell'),false)
 await g(w,'peek')
 await go(w,'inn')
 await g(w,'send')
 await go(w,'gate')
 await g(w,'strip')
 assert.equal(w.margin.request.who,'otto')
 await settle(w,at(20,30,2))
 assert.equal(w.margin.rounds[2].notice,true)
 assert.equal(w.margin.rounds[2].seen,false)
 assert.equal(marginConfidence(w),1)
 assert.doesNotMatch(context(w,'edward'),/亲手封|核向|副联|潮尺/)
})

test('奥托也可以在值房另核炉号，要等回条真正到手才能封送',async()=>{
 const w=await pier('notice')
 await measure(w)
 await compare(w)
 await g(w,'sound')
 await go(w,'gate')
 await desk(w,'otto','check')
 await settle(w,at(10,1,2))
 assert.equal(w.margin.rounds[1].loss,3)
 await g(w,'strip')
 assert.equal(w.margin.needProof,true)
 assert.equal(w.margin.request,undefined)
 await desk(w,'carter','issue')
 await g(w,'strip')
 assert.equal(w.margin.request.who,'otto')
 await settle(w,at(20,30,2))
 assert.equal(w.margin.rounds[2].notice,true)
 assert.equal(owns(w,'otto','margin-sounding-seal'),false)
 assert.equal(owns(w,'otto','margin-proof-2'),false)
 assert.equal(marginConfidence(w),1)
})

test('北堤试走走完前日封寄，重开只回到码头，完整第四卷仍从案头开始',async()=>{
 const w=await openBook('test_margin_v4_tide')
 assert.equal(w.watch.studySlot,'test_margin_v4_tide')
 assert.equal(w.clock.nowMs,at(8,11,1))
 assert.equal(w.where,'pier')
 assert.equal(w.margin.rounds[0].request.kind,'strip')
 assert.equal(status(w).source,'sealed')
 await measure(w)
 await compare(w)
 assert.match(marginInterview(w,'ada')[1],/第三下/)
 assert.doesNotMatch(context(w,'otto'),/一英尺|木板下面/)
 const reset=await command(w,{type:'restart'})
 assert.equal(reset.where,'pier')
 assert.equal(status(reset).stage,0)
 assert.equal(owns(reset,'ada','margin-tide-check'),false)
 const book=await openBook('test_margin_v4')
 assert.equal(book.watch.studySlot,'test_margin_v4')
 assert.equal(book.where,'desk')
 assert.equal(book.margin.rounds.length,0)
 assert.equal(status(book).active,false)
})
