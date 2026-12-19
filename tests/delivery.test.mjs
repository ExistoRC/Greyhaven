import test from 'node:test'
import assert from 'node:assert/strict'
import {create,command,expose} from '../world/simulation.mjs'

const go=(w,where)=>command(w,{type:'go',where})
const next=(w,choice=0)=>command(w,{type:'advance',choice})
const ask=async(w,id,text)=>{
 await command(w,{type:'talk',id,text})
 return w.chat.at(-1).a
}
const person=(w,id)=>expose(w).people.find(p=>p.id===id)
const sender='这就能认定是谁寄的吗？'

async function deliver(outcome,where='east'){
 const w=create()
 assert.equal(expose(w).delivery,null)
 assert.equal(expose(w).expectedDelivery,null)
 await next(w,outcome==='absent'?1:0)
 assert.equal(expose(w).expectedDelivery,outcome==='absent'?'16:00':'10:00')
 if(outcome==='refused'){
  await go(w,'east')
  await ask(w,'noah','她怕误工，能帮她找个替班的吗？')
 }
 await go(w,where)
 assert.equal(expose(w).delivery,null)
 await next(w)
 assert.equal(expose(w).expectedDelivery,null)
 return w
}

for(const outcome of ['accepted','refused','absent']){
 test('投递镜头随卷保存，只有投递时在东街的玩家目击现场 · '+outcome,async()=>{
  for(const where of ['east','desk']){
   const w=await deliver(outcome,where)
   const expected={outcome,time:outcome==='absent'?'16:00':'10:00',witnessed:where==='east'}
   assert.deepEqual(expose(w).delivery,expected)
   await go(w,where==='east'?'post':'east')
   const restored=JSON.parse(JSON.stringify(w))
   const before=JSON.stringify(restored)
   assert.deepEqual(expose(restored).delivery,expected)
   assert.deepEqual(expose(restored).delivery,expected)
   assert.equal(JSON.stringify(restored),before)
   await next(restored)
   assert.deepEqual(expose(restored).delivery,expected)
   const fresh=await command(restored,{type:'restart'})
   assert.equal(expose(fresh).delivery,null)
   assert.ok(!fresh.people.some(p=>p.known.includes('private-ink')))
   delete w.deliveryWitnessed
   assert.deepEqual(expose(w).delivery,{...expected,witnessed:false})
  }
 })
}

test('未目击也能当面取得玛莎信任，字迹不能证明寄信人',async()=>{
 const w=await deliver('accepted','post')
 assert.equal(expose(w).delivery.witnessed,false)
 assert.deepEqual(person(w,'martha').options,[])
 await assert.rejects(ask(w,'martha',sender),/不在这里/)
 await go(w,'desk')
 assert.ok(!person(w,'martha').options.includes(sender))
 assert.doesNotMatch(await ask(w,'martha','这几天有什么消息？'),/钩|笔迹/)
 assert.doesNotMatch(await ask(w,'martha',sender),/钩|笔迹/)
 assert.match(await ask(w,'martha','只核公账。我不记您的姓名。'),/回钩/)
 assert.equal(person(w,'martha').options.filter(q=>q===sender).length,1)
 assert.match(await ask(w,'martha',sender),/弯钩.*哪知道是谁投的/)
 assert.equal(expose(w).delivery.witnessed,false)
 assert.equal(w.people.filter(p=>p.known.includes('private-ink')).length,1)
 assert.ok(!expose(w).news.some(n=>/钩|笔迹/.test(n.text)))
 await go(w,'east')
 assert.deepEqual(person(w,'martha').options,[])
 assert.ok(!person(w,'lucia').options.includes(sender))
 assert.doesNotMatch(await ask(w,'lucia',sender),/钩|笔迹/)
})

test('拒收后可问原因，即使答应保密也没有看到信封的记忆',async()=>{
 const w=await deliver('refused')
 const question='为什么没收那封信？'
 assert.ok(person(w,'martha').options.includes(question))
 assert.match(await ask(w,'martha',question),/半条街/)
 await ask(w,'martha','很抱歉。不会把您的事写进去。')
 assert.ok(w.act.pledge)
 assert.ok(!person(w,'martha').options.includes(sender))
 assert.doesNotMatch(await ask(w,'martha',sender),/钩|笔迹/)
 assert.ok(!w.people.some(p=>p.known.includes('private-ink')))
})

test('投递落空时玛莎在厂里，旧卷也不能在东街拦住她，次晨归来',async()=>{
 const w=await deliver('absent')
 const martha=w.people.find(p=>p.id==='martha')
 assert.equal(martha.place,'factory')
 assert.ok(!martha.known.includes('public-shift'))
 for(const place of ['factory','east']){
  martha.place=place
  const who=person(w,'martha')
  assert.equal(who.place,'factory')
  assert.match(who.last,/下工/)
  assert.deepEqual(who.options,[])
  await assert.rejects(ask(w,'martha','今天在忙什么？'),/不在这里/)
 }
 await assert.rejects(go(w,'factory'),/地点无效/)
 await go(w,'post')
 const question='东街那一趟还顺利吗？'
 assert.ok(person(w,'noah').options.includes(question))
 assert.match(await ask(w,'noah',question),/没人应门.*带回局里/)
 assert.ok(!w.people.some(p=>p.known.includes('private-ink')))
 await next(w)
 await go(w,'east')
 assert.equal(person(w,'martha').place,'east')
 assert.ok(person(w,'martha').options.includes('今天在忙什么？'))
 assert.ok(await ask(w,'martha','今天在忙什么？'))
})
