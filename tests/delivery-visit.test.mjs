import test from 'node:test'
import assert from 'node:assert/strict'
import {create,command,expose} from '../world/simulation.mjs'
import {queueVisit,settleVisit,visitView,respondVisit} from '../world/delivery.mjs'
import {memory,tick} from '../world/evolution.mjs'
import {dialogueInput} from '../world/conversation.mjs'
import {act} from '../server/game.mjs'
import notes from '../localization/notebook.json' with {type:'json'}
import cards from '../localization/visit.json' with {type:'json'}

const next=(w,choice=0)=>command(w,{type:'advance',choice})
const go=(w,where)=>command(w,{type:'go',where})
const talk=(w,id,text)=>command(w,{type:'talk',id,text})
const reply=(w,choice,eventId=w.visit.id)=>command(w,{type:'respond',eventId,choice})
const load=w=>JSON.parse(JSON.stringify(w))
const finding='private-return-register'
const signed='只核公账。我不记您的姓名。'
const sorry='很抱歉。不会把您的事写进去。'
const slip='工头也听见风声了？'
const noPledge=w=>{
 assert.equal(w.act.pledge,false)
 assert.equal(w.act.wageSlip,false)
 assert.deepEqual(w.signed,[])
 assert.deepEqual(w.verifiedBy,[])
}

async function ready(outcome,where){
 const w=create()
 await next(w,outcome==='absent'?1:0)
 if(outcome==='refused'){
  await go(w,'east')
  await talk(w,'noah','她怕误工，能帮她找个替班的吗？')
 }
 await go(w,where)
 assert.equal(visitView(w),null)
 return w
}
async function deliver(outcome,where='desk'){
 const w=await ready(outcome,where)
 await next(w)
 assert.equal(w.act.delivery,outcome)
 assert.equal(expose(w).visit?.status,'pending')
 return w
}

test('邀请在投递判定后排队，邮差回到邮局才可出示退件，重复结算不重建',async()=>{
 const w=await ready('absent','pier')
 queueVisit(w)
 assert.equal(w.visit,undefined)
 await act(w.act,{type:'advance'})
 queueVisit(w)
 const queued=load(w.visit)
 assert.equal(queued.status,'queued')
 queueVisit(w)
 settleVisit(w)
 assert.deepEqual(w.visit,queued)
 assert.equal(visitView(w),null)
 w.turn++
 tick(w)
 settleVisit(w)
 assert.equal(visitView(w).place,'post')
 assert.equal(visitView(w).local,false)
 const before=JSON.stringify(w)
 for(const choice of ['listen','check','pledge','invalid'])assert.throws(()=>respondVisit(w,queued.id,choice))
 assert.equal(JSON.stringify(w),before)
 w.where='post'
 respondVisit(w,queued.id,'listen')
 const unwitnessed=load(w)
 for(const p of unwitnessed.people)if(p.job==='分拣员')p.place='desk'
 assert.throws(()=>respondVisit(unwitnessed,queued.id,'check'),/分拣员/)
 assert.equal(unwitnessed.people.some(p=>p.known.includes(finding)),false)
 respondVisit(w,queued.id,'check')
 settleVisit(w)
 assert.equal(visitView(w).status,'checked')
 assert.throws(()=>respondVisit(w,queued.id,'check'))
})

for(const [outcome,actorId,place] of [['accepted','martha','desk'],['refused','martha','east'],['absent','noah','post']]){
 for(const where of ['east','desk']){
  test('投递 · '+outcome+' · '+where+' · 邀请不传送人物，暂缓、读档、异地与当面回应分开',async()=>{
   const w=await deliver(outcome,where)
   const view=expose(w),v=view.visit
   assert.deepEqual(v,{id:w.visit.id,actorId,place,outcome,local:where===place,status:'pending'})
   assert.equal(view.where,where)
   assert.equal(view.people.find(p=>p.id===actorId).place,place)
   assert.equal(view.delivery.witnessed,where==='east')
   const delivery=view.events.find(e=>e.turn===2)
   if(where==='desk'){
    assert.equal(delivery.text,cards['zh-Hans']['b_slip_'+outcome])
    assert.doesNotMatch(delivery.text,/铜币|闲话|罚单|线结|登记/)
   }else assert.notEqual(delivery.text,cards['zh-Hans']['b_slip_'+outcome])
   assert.equal(view.people.find(p=>p.id==='martha').place,outcome==='absent'?'factory':place)
   assert.equal(w.people.filter(p=>p.known.includes('private-ink')).length,outcome==='accepted'?1:0)
   if(!v.local)await assert.rejects(reply(w,'listen'))
   await assert.rejects(reply(w,'check'))
   const before=JSON.stringify(w)
   assert.deepEqual(expose(w).visit,v)
   assert.equal(JSON.stringify(w),before)
   await reply(w,'defer')
   noPledge(w)
   const restored=load(w)
   assert.equal(expose(restored).visit.status,'deferred')
   await assert.rejects(reply(restored,'defer'))
   await go(restored,place)
   assert.equal(expose(restored).visit.local,true)
   await reply(restored,'listen')
   assert.equal(expose(restored).visit.status,'heard')
   assert.equal(expose(restored).visit.linesSince,0)
   noPledge(restored)
   await assert.rejects(reply(restored,'listen'))
   assert.equal(expose(restored).delivery.witnessed,where==='east')
   if(outcome!=='absent')await assert.rejects(reply(restored,'check'))
  })
 }
}

test('只听铜币的故事不获授权，守密后也不能确定寄件人',async()=>{
 const w=await deliver('accepted')
 await reply(w,'listen')
 await talk(w,'martha','以前夜班的饭钱怎么算？')
 noPledge(w)
 assert.doesNotMatch(w.chat.at(-1).a,/弯钩|笔迹/)
 await talk(w,'martha',signed)
 assert.ok(w.act.pledge)
 assert.equal(expose(w).visit,null)
 await talk(w,'martha','这就能认定是谁寄的吗？')
 assert.match(w.chat.at(-1).a,/哪知道是谁投的/)
})

test('拒收后道歉不改写投递，追问才拿罚单，下一时段可追回工钱',async()=>{
 const w=await deliver('refused','east')
 await reply(w,'listen')
 await talk(w,'martha',sorry)
 assert.ok(w.act.pledge)
 assert.equal(w.act.wageSlip,false)
 assert.equal(w.act.delivery,'refused')
 await talk(w,'martha',slip)
 assert.equal(w.act.wageSlip,true)
 assert.equal(expose(w).visit,null)
 assert.ok(expose(w).records.some(r=>r[0]==='罚单'&&r[3].includes('签收')))
 await next(w)
 assert.ok(w.events.some(e=>e.text.includes('追回工钱')))
 assert.equal(w.people.some(p=>p.known.includes('private-ink')),false)
})

test('退件核对需到场，只有分拣员和诺亚知情，读档可查且不泄露、不重复',async()=>{
 const w=await deliver('absent')
 await go(w,'post')
 await reply(w,'listen')
 await go(w,'desk')
 await assert.rejects(reply(w,'check'))
 assert.equal(w.people.some(p=>p.known.includes(finding)),false)
 await go(w,'post')
 await reply(w,'check')
 const restored=load(w)
 const {sorterId,status}=expose(restored).visit
 assert.equal(status,'checked')
 assert.equal(w.people.find(p=>p.id===sorterId).job,'分拣员')
 assert.deepEqual(w.people.filter(p=>p.known.includes(finding)).map(p=>p.id).sort(),['noah',sorterId].sort())
 for(const id of ['noah',sorterId]){
  const rows=memory(w,id).filter(m=>m.object===finding)
  assert.equal(rows.length,1)
  assert.match(rows[0].value,/昨天.*封口完好.*退件结/)
  assert.doesNotMatch(rows[0].value,/笔迹|弯钩|代答|仪式|幸存者|以利亚/)
 }
 await assert.rejects(reply(restored,'check'))
 noPledge(restored)
 await next(restored)
 assert.equal(expose(restored).visit.status,'checked')
 assert.equal(expose(restored).news.some(n=>/回执号|退件结/.test(n.text)),false)
 assert.equal(w.people.some(p=>p.known.includes('private-ink')),false)
})

test('回绝、跨卷、过期和旧档不能重新触发来访',async()=>{
 const w=await deliver('absent')
 const {id}=w.visit
 const legacy=load(w)
 delete legacy.visit
 settleVisit(legacy)
 assert.equal(expose(legacy).visit,null)
 await assert.rejects(reply(legacy,'defer',id))
 const other=await deliver('absent')
 assert.notEqual(other.visit.id,id)
 await assert.rejects(reply(other,'defer',id))
 await reply(other,'defer')
 await next(other)
 assert.equal(expose(other).visit,null)
 await assert.rejects(reply(other,'listen'))
 noPledge(other)
 await reply(w,'decline')
 const restored=load(w)
 settleVisit(restored)
 assert.equal(expose(restored).visit,null)
 await assert.rejects(reply(restored,'decline'))
 await go(restored,'post')
 await assert.rejects(reply(restored,'listen'))
 assert.deepEqual(restored.people.filter(p=>p.known.includes(finding)),[])
 noPledge(restored)
})

test('21 语对话只让核过退件簿的两位当事人引用这条观察',async()=>{
 const w=await deliver('absent','post')
 const knows=(p,lang)=>dialogueInput(w,p,'红线',lang,'thread').facts.includes(cards[lang].b_result)
 const noah=w.people.find(p=>p.id==='noah')
 await reply(w,'listen')
 assert.equal(knows(noah,'zh-Hans'),false)
 await reply(w,'check')
 const worker=w.people.find(p=>p.id===w.visit.sorterId)
 const other=w.people.find(p=>p.job===worker.job&&p.place===worker.place&&p.id!==worker.id)
 for(const lang of Object.keys(cards)){
  assert.equal(knows(noah,lang),true,lang)
  assert.equal(knows(worker,lang),true,lang)
  assert.equal(knows(other,lang),false,lang)
 }
})

test('取消与临时改口按最后确认的委托投递，来访不确认先前的守密草稿',async()=>{
 const w=await ready('accepted','east')
 const propose=async(id,text)=>{
  await command(w,{type:'talk',free:true,lang:'zh-Hans',id,text})
  const suggestion=expose(w).suggestion
  assert.equal(suggestion?.actorId,id)
  return {type:'confirm',id,token:suggestion.token}
 }
 const cancelled=await propose('noah','帮她找人换班')
 await command(w,{...cancelled,type:'cancel'})
 await assert.rejects(command(w,cancelled))
 assert.equal(w.act.request,'none')
 const help=await propose('noah','她怕误工，能帮她找个替班的吗？')
 await assert.rejects(command(load(w),help))
 await command(w,help)
 await assert.rejects(command(w,help))
 assert.equal(w.act.request,'help')
 await command(w,await propose('noah','别找人换班了，留张便条就好'))
 assert.equal(w.act.request,'quiet')
 const abandoned=await propose('noah','帮她找人换班')
 await go(w,'desk')
 await assert.rejects(command(w,abandoned))
 await next(w)
 assert.equal(expose(w).visit.outcome,'accepted')
 const old=await propose('martha','我保证替你保密')
 await reply(w,'listen')
 await assert.rejects(command(w,old))
 noPledge(w)
 assert.equal(expose(w).visit.status,'heard')
 await command(w,await propose('martha','我保证替你保密'))
 assert.equal(w.act.pledge,true)
 assert.equal(expose(w).visit,null)
})

test('21 种语言的邀约、三种当面对白、核查与手记文案完整',()=>{
 assert.equal(Object.keys(cards).length,21)
 assert.deepEqual(Object.keys(cards),Object.keys(notes))
 const keys=['b_heard','b_prompt','b_title','b_later','b_defer','b_decline','b_listen','b_note','b_accepted','b_refused','b_absent','b_check','b_register','b_result','b_slip_accepted','b_slip_refused','b_slip_absent']
 for(const [lang,labels] of Object.entries(cards)){
  assert.deepEqual(Object.keys(labels).sort(),[...keys].sort(),lang)
  for(const [key,val] of Object.entries(labels))assert.ok(val.trim()&&!val.includes('�'),lang+'/'+key)
  assert.equal(new Set([labels.b_note,labels.b_accepted,labels.b_refused,labels.b_absent]).size,4,lang)
 }
})
