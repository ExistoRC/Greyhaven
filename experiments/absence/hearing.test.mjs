import test from 'node:test'
import assert from 'node:assert/strict'
import {ledger} from './ledger.mjs'
import {hearing} from './hearing.mjs'
const book=ledger()
const run=x=>hearing(book,x)
test('失去人、失去纸、失去复问是三件事',()=>{
 const direct=scene=>run({aid:'none',will:'private',scene})
 const before=direct('before'),after=direct('after')
 assert.equal(before.end,'dead')
 assert.equal(before.delivery,'none')
 assert.equal(before.next.control,'北岸商会')
 assert.equal(after.end,'dead')
 assert.equal(after.delivery,'inPerson')
 assert.equal(after.next.control,'暂缓')
 assert.equal(after.newAnswer,'不可追问')
 assert.equal(after.reply, direct('quiet').reply)
 const saved=direct('saved')
 assert.deepEqual([saved.end,saved.delivery,saved.newAnswer],['recovering','inPerson','不可追问'])
 assert.equal(direct('silent').delivery,'note')
 assert.equal(direct('dependent').end,'unable')
 assert.equal(direct('missing').end,'unknown')
})
test('保管人不继承授权，原件也不会瞬间回到本人手中',()=>{
 const paper=(will,scene='before',custodian=true)=>run({aid:'paper',will,scene,custodian})
 for(const scene of ['before','dependent','missing']){
  assert.equal(paper('reserve',scene).delivery,'custodian')
  assert.equal(paper('confirm',scene).proof,false)
  assert.equal(paper('private',scene).proof,false)
 }
 assert.equal(paper('confirm','silent').delivery,'custodian')
 assert.equal(paper('withdraw','quiet').underSeal,true)
 assert.equal(paper('withdraw','quiet').held,false)
 assert.equal(paper('reserve','quiet',false).delivery,'none')
 assert.equal(paper('reserve','quiet',false).held,true)
 assert.equal(paper('count').proof,false)
 assert.equal(paper('decline').count,false)
})
test('匿名和拒绝不取消救助。威胁须能辨认，借到的班仍会落空',()=>{
 for(const will of ['count','withdraw','decline']){
  const safe=run({will})
  assert.deepEqual([safe.covered,safe.end,safe.proof],[true,'fit',false])
  assert.equal(run({will,aid:'job'}).paid,true)
  assert.equal(run({will,aid:'none',identified:false}).lostShift,false)
  assert.equal(run({will,aid:'none',identified:false}).end,'fit')
  assert.equal(run({will,ready:false}).covered,false)
 }
 assert.equal(run({scene:'dependent'}).end,'unable')
 assert.equal(run({trip:'seal'}).incident,false)
 assert.throws(()=>run({custodian:'false'}))
 assert.throws(()=>run({address:'forbidden'}))
})
test('组合回放与 5.7 原交班对应，女工的选择不会凭空制造报复',()=>{
 const binary=[false,true]
 let n=0
 for(const trip of ['driver','fund','seal'])
 for(const aid of ['escort','job','paper','none'])
 for(const scene of ['before','after','saved','quiet','silent','dependent','missing'])
 for(const ready of binary)for(const identified of binary)for(const custodian of binary){
  const endStates=new Set()
  for(const will of ['count','decline','private','confirm','reserve','withdraw']){
   const x={trip,will,aid,scene,identified,ready,custodian}
   const r=run(x)
   assert.deepEqual(r,run(x))
   n++
   assert.equal(r.order,trip==='driver'?'候回':'接人')
   if(trip==='seal'){
    assert.deepEqual([r.incident,r.proof,r.next.control],[false,false,'北岸商会'])
    assert.equal('end' in r,false)
    continue
   }
   endStates.add(r.end)
   const contact=identified&&!(aid==='escort'&&ready)
   const arrives=!['missing','dependent'].includes(scene)&&!(scene==='before'&&contact)
   const deposited=aid==='paper'&&ready&&['confirm','reserve'].includes(will)
   const shouldHavePaper=deposited?(custodian&&(will==='reserve'||arrives)):
      (arrives&&['private','confirm','reserve'].includes(will))
   assert.equal(r.proof,shouldHavePaper)
   assert.equal(r.next.handover,!shouldHavePaper)
   assert.equal(r.next.control,shouldHavePaper?'暂缓':trip==='fund'?'回程联保':'北岸商会')
   assert.equal(r.next.payer,shouldHavePaper?null:trip==='fund'?'居民私募':'北岸商会')
   assert.equal(r.paid,identified&&ready&&aid==='job')
   assert.equal(r.end==='dead',contact&&['before','after'].includes(scene))
   assert.ok(Number(r.covered)+Number(r.paid)+Number(r.underSeal)<=1)
   assert.ok(['接班暂缓。','本趟已办交接。'].includes(r.reply))
  }
  if(trip!=='seal')assert.equal(endStates.size,1)
 }
 assert.equal(n,4032)
})

