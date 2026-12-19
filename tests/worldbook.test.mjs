import test from 'node:test'
import assert from 'node:assert/strict'
import {create,command} from '../world/simulation.mjs'
import {townWorld,townCommand,settleTime} from '../world/town.mjs'
import {record} from '../world/evolution.mjs'
import {at} from '../world/clock.mjs'
import {actorContext,activate} from '../world/worldbook.mjs'

const person=(w,id)=>w.people.find(p=>p.id===id)
const cards=(w,id,q)=>activate(w,person(w,id),q)
const sees=(w,id,key,q)=>cards(w,id,q).find(c=>c.id===key)
const context=(w,id,q,lang)=>actorContext(w,person(w,id),q,lang)
const travel=(w,where)=>townCommand(w,{type:'travel',where})
const respond=(w,choice)=>townCommand(w,{type:'respond',eventId:w.visit.id,choice})
const talk=(w,id,text)=>townCommand(w,{type:'talk',id,text})

test('全部居民有行当、圈层和认知视角，常识共享，投影无写入或引用回传',()=>{
 const w=townWorld(),before=structuredClone(w)
 const basics=cards(w,'noah').filter(c=>c.domain==='common')
 assert.ok(basics.length>=4)
 assert.equal(w.people.length,200)
 assert.equal(new Set(w.people.map(p=>p.job)).size,46)
 for(const p of w.people){
  const lens=actorContext(w,p)
  assert.deepEqual(lens,JSON.parse(JSON.stringify(lens)))
  assert.ok(lens.actor.voice&&lens.actor.motive&&lens.actor.comprehension&&lens.actor.circle)
  assert.deepEqual(lens.knowledge.filter(c=>c.domain==='common'),basics)
  assert.ok(lens.knowledge.some(c=>c.domain==='discipline'||c.domain==='life'),p.job)
  assert.ok(lens.knowledge.every(c=>c.level==='familiar'&&c.text&&c.id))
  assert.doesNotMatch(JSON.stringify(lens),/private-|以利亚|退件结|第七古神|旧婚戒|土豆汤|十三份津贴|交叠|\.work/)
  lens.knowledge.at(-1).text='外部写入'
  assert.doesNotMatch(JSON.stringify(actorContext(w,p)),/外部写入/)
 }
 assert.deepEqual(w,before)
})

test('问题只能唤起本人掌握的本领与历史，角色晋升、同圈层和好感不补知识',()=>{
 const w=create(),m=person(w,'martha'),q='1884年旧矿的账？你能读公文缩写吗？'
 assert.equal(sees(w,m.id,'bereavement',q).level,'evidence')
 assert.ok(sees(w,m.id,'counter',q))
 assert.match(context(w,m.id).actor.comprehension,/须请人念/)
 assert.ok(!sees(w,m.id,'collate',q))
 assert.ok(sees(w,'elaine','collate',q))
 assert.ok(!sees(w,'elaine','bereavement',q))
 assert.ok(!sees(w,'elaine','old-mine'))
 assert.equal(sees(w,'noah','truce','1881年停战').level,'heard')
 assert.equal(sees(w,'arthur','truce','1881年停战').level,'familiar')
 assert.ok(!sees(w,'agnes','tide','潮位记录的误差'))
 assert.ok(sees(w,'ada','tide'))
 const clerk=person(w,'r001'),before=cards(w,clerk.id,q)
 Object.assign(clerk,{tier:2,score:99,trust:100})
 assert.deepEqual(cards(w,clerk.id,q),before)
})

test('红线问题在见习员、守钟人、梨贩、神父和医生处得到不同视野',()=>{
 const w=create()
 for(const q of ['红线','紅線','red thread','赤い糸','붉은 실','hilo rojo','fil rouge','fio vermelho','красная нить']){
  assert.ok(sees(w,'lin','archive',q))
  assert.ok(!cards(w,'lin',q).some(c=>c.domain==='occult'))
  assert.equal(sees(w,'hermann','altar',q).level,'evidence')
  assert.equal(sees(w,'nelly','nephew',q).level,'heard')
  assert.equal(sees(w,'samuel','vigil',q).level,'familiar')
  assert.ok(!cards(w,'lucia',q).some(c=>c.domain==='occult'))
 }
 assert.ok(!sees(w,'hermann','altar','你吃过饭了吗？'))
})

test('同一人的近期对话隔离语言、时间和分支。玩家话术与提案不能变成知识',()=>{
 const w=townWorld(),q='从未发生的证物甲',a='仅供测试'
 const line={id:'noah',q,a,turn:0,language:'zh-Hans'}
 w.chat.push(...[1,2,3,4].map(n=>({...line,q:q+n})),{...line,id:'lin'},
  {...line,source:'intent'},{...line,source:'proposal'},{...line,branchId:'another'},{...line,time:'30 日  09:45'},
  {...line,turn:5},{...line,language:'en',q:'unconfirmed'})
 const lens=context(w,'noah',q)
 assert.deepEqual(lens.recent,[2,3,4].map(n=>({q:q+n,a})))
 assert.deepEqual(context(w,'noah',q,'en').recent,[{q:'unconfirmed',a}])
 assert.doesNotMatch(JSON.stringify(lens.knowledge),/证物甲|仅供测试/)
 assert.doesNotMatch(JSON.stringify(context(w,'martha',q)),/证物甲|仅供测试/)
 assert.throws(()=>actorContext(w,{id:'invented'}))
})

test('每条消息都须有同分支已确认的收件记录，听说仍算听说，不能由在场地或索引反推',async()=>{
 const w=create()
 await command(w,{type:'advance',choice:0})
 const who=w.people.find(p=>p.known.includes('public-route'))
 assert.equal(sees(w,who.id,'public-route').level,'heard')
 const outsider=w.people.find(p=>!p.known.includes('public-route'))
 outsider.place=who.place
 outsider.known.push('public-route')
 assert.ok(!sees(w,outsider.id,'public-route'))
 for(const change of [
  (m,c)=>{m.turn=8},(m,c)=>{c.content+='篡改'},(m,c)=>{c.branchId='other'},
  (m,c)=>{c.storyMemory.records[0].status='pending'},(m,c)=>{m.channel='查档'},
  (m,c)=>{c.storyMemory.records[0].value='冒充旧记录'},(m,c)=>{m.id='orphan'}
 ]){
  const copy=structuredClone(w),m=person(copy,who.id).memory.find(m=>m.key==='public-route')
  change(m,copy.work.chapters.find(c=>c.id===m.chapterId))
  assert.ok(!activate(copy,who).some(k=>k.id==='public-route'))
 }
 record(w,who.id,'未来的钟声','public-morning',null)
 record(w,who.id,'这个标题无法授权','public-unknown',null)
 record(w,who.id,'禁说的私事','private-unknown',null)
 assert.doesNotMatch(JSON.stringify(context(w,who.id)),/未来的钟声|无法授权|禁说的私事/)
})

async function delivery(refuse=false){
 const w=townWorld()
 await townCommand(w,{type:'advance',choice:0})
 await settleTime(w,at(9,41))
 if(refuse){
  await travel(w,'east')
  await talk(w,'noah','她怕误工，能帮她找个替班的吗？')
 }
 await settleTime(w,at(10,26))
 return w
}

test('收件、守密、背约、获悉背约分开结算。失信后连旧回答里的笔迹也收回',async()=>{
 const w=await delivery()
 assert.ok(sees(w,'martha','sealed'))
 assert.ok(!sees(w,'martha','handwriting'))
 const guess=structuredClone(w)
 guess.act.pledge=true
 assert.ok(!sees(guess,'martha','handwriting'))
 await talk(w,'martha','只核公账。我不记您的姓名。')
 assert.equal(sees(w,'martha','handwriting').level,'evidence')
 await travel(w,'pier')
 await townCommand(w,{type:'case',choice:'disclose'})
 assert.ok(sees(w,'elaine','informed'))
 assert.doesNotMatch(JSON.stringify(context(w,'elaine')),/弯钩|玛莎|里德/)
 assert.ok(sees(w,'martha','handwriting'))
 assert.ok(!sees(w,'martha','inquiry'))
 await settleTime(w,at(8,10,1))
 assert.ok(sees(w,'martha','inquiry'))
 assert.doesNotMatch(JSON.stringify(context(w,'martha')),/弯钩|回钩/)
 assert.doesNotMatch(JSON.stringify(context(w,'lucia')),/弯钩|回钩|报馆来笺|核账人的姓名/)
})

test('拒收即没有笔迹。复制别条分支的人物和只改标志都不能造出收件证据',async()=>{
 const w=await delivery(true),accepted=await delivery()
 await talk(accepted,'martha','只核公账。我不记您的姓名。')
 assert.ok(sees(w,'martha','refusal'))
 const p=person(accepted,'martha')
 assert.doesNotMatch(JSON.stringify(actorContext(w,p)),/弯钩|回钩/)
 w.act.delivery='accepted'
 w.act.pledge=true
 person(w,'martha').known.push('private-ink')
 assert.ok(!sees(w,'martha','handwriting'))
})

test('退件先有口述，再由两位实际核簿人持有结果。玩家在厂门看到的事始终留在玩家手里',async()=>{
 const w=townWorld()
 await travel(w,'gate')
 await settleTime(w,at(16,20))
 assert.ok(w.caseFile.rollCall)
 await travel(w,'counter')
 assert.ok(!sees(w,'noah','knock'))
 await respond(w,'listen')
 assert.ok(sees(w,'noah','knock'))
 assert.ok(!sees(w,'noah','register'))
 assert.doesNotMatch(JSON.stringify(context(w,'noah')),/工厂侧门|厂门|玛莎|退件结|E-317|rollCall/)
 await respond(w,'check')
 const holders=w.people.filter(p=>sees(w,p.id,'register')).map(p=>p.id)
 assert.deepEqual(holders.sort(),['noah',w.visit.sorterId].sort())
 assert.ok(!sees(w,w.visit.sorterId,'knock'))
 assert.doesNotMatch(JSON.stringify(context(w,'elaine')),/退件结|第三下|回执号/)
})

test('复核工资单须先接单再实查，玛莎按数铜子的本领交代，结果不分发给其他工友',async()=>{
 const w=create()
 for(let i=0;i<2;i++)await command(w,{type:'advance',choice:0})
 await command(w,{type:'talk',id:'martha',text:'愿意替我核实工钱吗？'})
 assert.ok(sees(w,'martha','testimony'))
 assert.ok(!sees(w,'martha','recheck'))
 await command(w,{type:'advance',choice:1})
 assert.match(sees(w,'martha','recheck').text,/铜子/)
 assert.ok(!sees(w,'carter','recheck'))
})

test('私下查小钟只开放实际发生的观察，不把角色台词和推测升格为实证',async()=>{
 const w=create(),p=person(w,'hermann')
 await command(w,{type:'go',where:p.place})
 for(const text of ['听说海边有口缠红线的小钟？','能私下查查那根红线吗？'])
  await command(w,{type:'talk',id:p.id,text})
 assert.ok(sees(w,p.id,'brief'))
 assert.ok(!sees(w,p.id,'vibration'))
 await command(w,{type:'advance',choice:0})
 p.threadReply='藏在对话中的推断'
 assert.equal(sees(w,p.id,'vibration').level,'evidence')
 assert.doesNotMatch(JSON.stringify(cards(w,p.id)),/藏在对话中的推断/)
 assert.ok(!sees(w,'nelly','vibration')&&!sees(w,'nelly','brief'))
})
