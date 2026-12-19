import test from 'node:test'
import assert from 'node:assert/strict'
import {month,situations} from './desks.mjs'
import {handover,variants} from './handover.mjs'

const base=month({asks:17,renew:1,relief:true})
const trial=(action,opt={})=>handover(base,{action,...opt})

test('一班只能办一件。走不同的街，各自救下一项，没有一封信兼办三件',()=>{
 const copy=structuredClone(base)
 for(const [action,arrive,recalled,leaked,control] of [
  ['seal','17:21:32',false,false,'北岸商会'],
  ['fund','17:28:05',false,true,'回程联保'],
  ['driver','17:25:30',true,true,'北岸商会'],
  ['away',undefined,false,true,'北岸商会']
 ]){
  const r=trial(action)
  assert.deepEqual([r.trip?.arrival,r.today.recalled,r.leaked,r.next.control],[arrive,recalled,leaked,control])
  assert.deepEqual(r,trial(action))
  assert.notEqual(r.today.id,r.next.id)
  assert.equal(r.today.slot,'17:20–17:40')
  assert.equal(r.next.slot,'17:20–17:40')
 }
 assert.deepEqual(base,copy)
 assert.throws(()=>trial('all'))
 assert.throws(()=>trial('fund',{willing:1}))
})

test('原车夫不在、错过截止均不撤单，送押金与收副联也有截止时刻',()=>{
 assert.equal(trial('driver',{driver:false}).today.order,'接人')
 for(const action of ['driver','seal','fund']){
  const r=trial(action,{delayed:true})
  assert.ok(!r.trip.timely&&r.trip.arrival>'17:30:00')
  assert.deepEqual(r.today,trial('away').today)
  assert.deepEqual(r.next,trial('away').next)
  assert.ok(!r.sealed&&r.leaked)
 }
})

test('签约与出资分开。拒绝附款、缺席、当事人未授权和无人接班分别保留原因',()=>{
 const gift=trial('away',{terms:false})
 assert.equal(gift.next.payer,'北岸商会')
 assert.equal(gift.next.control,'回程联保')
 assert.equal(trial('away').next.by,'回程联保')
 assert.equal(trial('away').next.control,'北岸商会')
 const reasons=new Set()
 for(const opt of [{grant:false},{willing:false},{permit:false},{accept:false}]){
  const r=trial('driver',opt)
  assert.equal(r.next.control,'暂缓')
  assert.equal(r.next.payer,null)
  assert.equal(r.next.handover,!!(opt.grant!==false&&opt.willing!==false))
  reasons.add(r.next.reason)
  assert.ok(r.today.recalled)
 }
 assert.equal(reasons.size,4)
 assert.equal(trial('fund',{permit:false,accept:false}).next.control,'回程联保')
})

test('换手点泄出只在抄件真正送到后影响接班。签封后不可能凭空取得证据',()=>{
 const quiet=trial('fund'),warned=trial('fund',{proof:true})
 assert.ok(quiet.leaked&&warned.leaked)
 assert.equal(quiet.next.control,'回程联保')
 assert.equal(warned.next.control,'暂缓')
 assert.equal(warned.next.handover,false)
 assert.deepEqual(quiet.today,warned.today)
 assert.ok(!warned.notes.some(x=>x.to==='维尔'&&x.fact==='本趟换手点'))
 assert.deepEqual(trial('seal',{proof:true}),trial('seal'))
 assert.deepEqual(trial('fund',{proof:true,breach:false}),trial('fund',{breach:false}))
})

test('交接、附议、代办不能串用。遍历四套容量下的席位记录及全部分支',()=>{
 const histories=new Map()
 for(const s of situations())for(let policy=0;policy<4;policy++){
  const m=month({...s,policy})
  const group=m.groups.find(x=>x.id==='fare')
  const signature=[group.status,group.born,group.appeal].join('/')
  histories.set(signature,m)
 }
 assert.equal(histories.size,6)
 let checked=0
 for(const m of histories.values()){
  const claims=m.decisions.filter(x=>x.id==='fare'&&x.review).map(x=>x.day)
  for(const p of variants()){
   const r=handover(m,p)
   assert.ok(r.reviews.length<=1)
   assert.deepEqual(r.reviews,claims)
   for(const q of [r.today,r.next]){
    const original=m.decisions.find(x=>x.id==='fare'&&x.day===q.day)
    assert.equal(q.by,original.by)
    assert.equal(q.moved,original.moved)
    assert.equal(q.sign,original.sign)
    assert.ok(!q.review||!q.moved)
   }
   if(!r.today.moved){
    assert.equal(r.trip,null)
    assert.ok(!r.leaked&&!r.sealed&&!r.today.recalled)
   }
   if(!r.next.moved){
    assert.equal(r.next.control,'回声会')
    assert.ok(!r.next.handover)
   }
   if(r.next.control==='北岸商会')assert.ok(p.willing&&p.terms&&p.permit&&p.accept&&p.grant&&r.next.moved)
   if(r.leaked)assert.ok(!r.sealed&&p.breach&&r.today.moved)
   if(r.today.recalled)assert.ok(r.trip.timely&&p.driver&&p.action==='driver')
   assert.ok(Number(r.sealed)+Number(r.today.recalled)+Number(r.next.payer==='居民私募')<=1)
   checked++
  }
 }
 assert.equal(checked,12288)
})
