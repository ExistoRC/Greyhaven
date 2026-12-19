import test from 'node:test'
import assert from 'node:assert/strict'
import {townWorld,townCommand,townView,settleTime} from '../world/town.mjs'
import {at} from '../world/clock.mjs'
import {create,command} from '../world/simulation.mjs'
import {dialogueInput} from '../world/conversation.mjs'
const step=(w,type,fields={})=>townCommand(w,{type,...fields})
const travel=(w,where)=>step(w,'travel',{where})
const save=w=>JSON.parse(JSON.stringify(w))
const noah=(w,text)=>step(w,'talk',{id:'noah',text})

async function before(outcome){
 const w=townWorld()
 await step(w,'advance',{choice:outcome==='absent'?1:0})
 await step(w,'wait',{until:'seal'})
 if(outcome==='refused'){
  await travel(w,'east')
  await noah(w,'她怕误工，能帮她找个替班的吗？')
 }
 return w
}

for(const outcome of ['accepted','refused','absent']){
 const knock=outcome==='absent'?at(16):at(10)
 const receipt=outcome==='absent'?at(16,20):at(10,26)
 for(const place of ['east','alley','desk','street']){
  test('门前资格 · '+outcome+' · '+place+' · 人身与书外视角',async()=>{
   const seed=await before(outcome)
   await travel(seed,place)
   await settleTime(seed,knock-(place==='street'?30000:1))
   const results=[]
   for(const overview of [false,true]){
    const w=save(seed)
    const first=townView(w)
    if(overview){
     assert.ok(!first.traces.some(t=>t.time.endsWith(outcome==='absent'?'16:00':'10:00')))
     assert.ok(!first.shifts.frames.length)
     assert.ok(first.people.every(p=>p.place===place||p.place==='unknown'))
     assert.ok(first.people.every(p=>p.place===place||!p.inclination&&!p.activityText&&!p.companionId&&!p.options.length))
     assert.deepEqual(save(w),save(seed))
    }
    if(place==='street'){
     await travel(w,'east')
     assert.equal(w.clock.nowMs,knock+30000)
     assert.equal(w.knock.where,'street')
    }else await settleTime(w,knock)
    assert.equal(w.knock.outcome,outcome)
    assert.equal(w.knock.witnessed,place==='east')
    assert.equal(w.act.delivery,'pending')
    assert.equal(townView(w).visit,null)
    if(overview){
     const atDoor=townView(w)
     assert.equal(atDoor.traces.at(-1).place,'east')
     assert.doesNotMatch(JSON.stringify(atDoor.traces),/收信|拒收|退件|回执号|签名|登记|替班/)
    }
    // Arrive late or leave before the receipt. Neither may alter the result.
    const loaded=save(w)
    await travel(loaded,place==='east'?'desk':'east')
    await settleTime(loaded,receipt-1)
    assert.equal(townView(loaded).delivery,null)
    await settleTime(loaded,receipt)
    const end=save(loaded)
    assert.deepEqual(await settleTime(end,receipt),[])
    const v=townView(end)
    assert.equal(v.delivery.witnessed,place==='east')
    assert.equal(v.delivery.outcome,outcome)
    assert.equal(end.clock.done.filter(x=>x.endsWith('/receipt')).length,1)
    assert.equal(end.clock.done.filter(x=>x.endsWith('/knock')).length,1)
    results.push(end)
   }
   assert.deepEqual(...results)
  })
 }
}

test('整镇时间对照 · 阅读分块与等待越过封袋、两条投递和回执后，所有居民记忆一致',async()=>{
 for(const choice of [0,1]){
  const base=townWorld()
  await step(base,'advance',{choice})
  await settleTime(base,at(9,40))
  const direct=save(base),seconds=save(base),tenths=save(base)
  const until=at(9,41)+30000
  await settleTime(direct,until)
  for(const [w,ms] of [[seconds,1000],[tenths,100]]){
   while(w.clock.nowMs<until)await settleTime(w,w.clock.nowMs+ms)
   assert.deepEqual(w,direct)
  }
  const receipt=choice===0?at(10,26):at(16,20)
  for(const kind of ['knock','receipt'])await step(direct,'wait',{until:kind})
  while(seconds.clock.nowMs<receipt)await settleTime(seconds,seconds.clock.nowMs+1000)
  assert.deepEqual(seconds,direct)
 }
})

test('步行只允许在街道和毗邻门槛之间移动，不能从书桌直接报到东街',async()=>{
 const w=await before('accepted')
 await travel(w,'post')
 await travel(w,'desk')
 const move=(where,x,z)=>step(w,'go',{where,x,z})
 const walk=ms=>settleTime(w,w.clock.nowMs+ms)
 await assert.rejects(move('east',-1,-11.55))
 await assert.rejects(move('street',0,1.98))
 await walk(2000)
 await assert.rejects(move('street',2,1.98))
 await move('street',0,1.98)
 await assert.rejects(move('east',-1,-11.55))
 await walk(1500)
 await move('post',0,-2.56)
 await walk(2000)
 await assert.rejects(move('east',-1,-11.55))
 await move('street',0,-9.17)
 await walk(1000)
 await move('east',-1,-11.55)
 assert.deepEqual(townView(w).body,[-1,-11.55])
 await settleTime(w,at(10))
 assert.equal(w.knock.witnessed,true)
})

test('读书越过截止与怀表等待等价，晚抵达一毫秒不可目击',async()=>{
 const base=await before('accepted')
 await settleTime(base,at(10)-100)
 const a=save(base),b=save(base)
 await settleTime(a,at(10)+100)
 await step(b,'wait',{until:'knock'})
 await settleTime(b,at(10)+100)
 assert.deepEqual(a,b)
 const late=await before('absent')
 await settleTime(late,at(16)-60000)
 await travel(late,'east')
 assert.equal(late.knock.where,'street')
 assert.equal(late.knock.witnessed,false)
})

test('无操作可走到第二天清晨，不自动耗墨、代答、签字或公开姓名',async()=>{
 const w=townWorld()
 await settleTime(w,at(9,0,3))
 assert.equal(w.turn,8)
 assert.equal(w.act.ink,3)
 assert.equal(w.act.delivery,'absent')
 assert.equal(w.act.pledge,false)
 assert.equal(w.invited,false)
 assert.equal(w.exposed,false)
 assert.equal(w.verdict.route,'echo')
 assert.deepEqual(w.signed,[])
 assert.equal(w.clock.nowMs,at(7,20,3))
})

test('书外视角与当前、上一卷均不会泄露内部晋升理由或受访者私愿',async()=>{
 const w=townWorld()
 const who=townView(w).people.find(p=>p.id==='hermann')
 await step(w,'talk',{id:who.id,text:who.options[0]})
 w.changes.push({turn:0,id:who.id,reason:'内部升降记录'})
 for(const place of ['desk','street']){
  await travel(w,place)
  const state=townView(w)
  const shown=state.people.find(p=>p.id===who.id)
  assert.ok(shown.spoken)
  assert.equal(shown.goal+shown.last+shown.temper,'')
  assert.deepEqual(state.changes,[])
 }
 const next=await step(w,'restart')
 assert.ok(next.previous.changes.length)
 assert.deepEqual(townView(next).previous.changes,[])
 assert.ok(next.previous.changes.length)
})

test('邮局重访 · 邮袋离开后回执上架，在场可追问传话，分拣窗落帘后散场',async()=>{
 const w=townWorld()
 assert.equal(townView(w).hatch,'bag')
 await settleTime(w,at(9,41))
 assert.equal(townView(w).hatch,'away')
 await settleTime(w,at(16,20))
 assert.deepEqual(townView(w).exchange,[])
 await travel(w,'post')
 const view=townView(w)
 const [from,to]=view.exchange
 assert.ok(from&&to&&w.offstage.some(m=>m.turn===w.turn&&m.from===from&&m.to===to&&m.sourceId))
 assert.deepEqual(view.news,[])
 assert.equal(view.hatch,'return')
 await step(w,'talk',{id:to,text:'刚才你们在说什么？'})
 assert.match(w.chat.at(-1).a,/刚听来的/)
 await travel(w,'counter')
 assert.ok(townView(w).people.some(p=>p.id==='noah'&&p.place==='counter'))
 await settleTime(w,at(18))
 assert.equal(townView(w).hatch,'closed')
 assert.ok(!townView(w).people.some(p=>p.place==='counter'))
 await settleTime(w,at(8,10,1))
 assert.equal(townView(w).hatch,'open')
})

test('同一地点和消息核查，越权行动不扣费、不能进入车间',async()=>{
 const w=await before('absent')
 await settleTime(w,at(16,20))
 const initial=w.clock.nowMs
 for(const where of ['factory','counter','east'])await assert.rejects(step(w,'go',{where}))
 await assert.rejects(step(w,'respond',{eventId:w.visit.id,choice:'check'}))
 assert.equal(w.clock.nowMs,initial)
 await travel(w,'counter')
 await step(w,'respond',{eventId:w.visit.id,choice:'listen'})
 await settleTime(w,at(17,55))
 await assert.rejects(step(w,'respond',{eventId:w.visit.id,choice:'check'}))
 assert.equal(w.clock.nowMs,at(17,55))
 await settleTime(w,at(18))
 assert.equal(townView(w).visit,null)
 await step(w,'advance',{choice:1})
 await travel(w,'counter')
 await step(w,'case',{choice:'stub'})
 assert.equal(w.caseFile.stub.number,'E-317')
 assert.equal(w.visit.status,'expired')
 assert.equal(w.deliveryWitnessed,false)
})

test('厂门亲历不授予东街视角，异地医生没有书外痕迹',async()=>{
 const w=await before('absent')
 await travel(w,'gate')
 await step(w,'wait',{until:'knock'})
 assert.ok(w.caseFile.rollCall)
 await step(w,'wait',{until:'receipt'})
 assert.equal(townView(w).delivery.witnessed,false)
 const doctor=w.people.find(p=>p.id==='lucia')
 assert.doesNotMatch(JSON.stringify(dialogueInput(w,doctor,'今天如何？','zh-Hans','general')),/书外|第七神|分拣窗|邮袋在|敲门第三下|沾着锡屑/)
})

test('0.7 副本导入不重建已经错过的轨迹、约见与现场权限',async()=>{
 const original=create()
 for(let t=0;t<=8;t++){
  const copy=save(original)
  delete copy.visit
  delete copy.deliveryWitnessed
  const migrated=townWorld(copy)
  assert.equal(migrated.turn,t)
  assert.ok(!migrated.visit)
  if(t>0)assert.deepEqual(migrated.traces,[])
  assert.ok(!townView(migrated).delivery?.witnessed)
  assert.deepEqual(await settleTime(migrated,migrated.clock.nowMs),[])
  if(t<8)await command(original,{type:'advance',choice:t===1?0:1})
 }
})
