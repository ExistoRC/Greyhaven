import test from 'node:test'
import assert from 'node:assert/strict'
import {create,command,expose} from '../world/simulation.mjs'
import {memory,record,rankChanges} from '../world/evolution.mjs'
import {epilogue,endingInput,validate} from '../world/ending.mjs'
const go=(w,where)=>command(w,{type:'go',where})
const talk=(w,id,text)=>command(w,{type:'talk',id,text})
const next=(w,choice=0)=>command(w,{type:'advance',choice})
const resident=(w,id)=>w.people.find(p=>p.id===id)
async function run(invite=true,privacy=0,optional=false){
 const w=create()
 await next(w)
 await next(w)
 if(invite)await talk(w,'r008','愿意替我核实工钱吗？')
 await next(w,optional?1:0)
 await next(w,optional?1:0)
 await next(w)
 await next(w,1)
 await next(w)
 await next(w,privacy)
 return w
}
test('32 名主要及核心人物，168 名居民，关系网有效，身份唯一',()=>{
 const w=create()
 assert.deepEqual(expose(w).count,[168,24,8])
 for(const field of ['name','id','type'])assert.equal(new Set(w.people.map(p=>p[field])).size,field==='type'?32:200)
 for(const p of w.people){
  assert.ok(p.relations.length&&p.relations.every(id=>id!==p.id&&resident(w,id)))
 }
 assert.deepEqual(w.people,create().people)
})
test('授权与边界，隔街不能问话，书也不能替角色代答',async()=>{
 const w=create()
 await assert.rejects(talk(w,'noah','找人替班'),/不在这里/)
 await assert.rejects(next(w,2),/不可用/)
 await assert.rejects(command(w,{type:'change',rank:2}),/未知/)
 await assert.rejects(command(w,{type:'ending'}),/没有待写/)
 record(w,'noah','秘密消息','unseen','desk')
 assert.equal(memory(w,'noah').length,0)
})
test('善意走漏风声会导致拒收，私信不会溢出到医生或邻居',async()=>{
 for(const [i,help,delivery] of [[0,true,'refused'],[1,false,'absent'],[0,false,'accepted']]){
  const w=create()
  await next(w,i)
  if(help){
   await go(w,'east')
   await talk(w,'noah','她怕误工，能帮她找个替班的吗？')
  }
  await next(w)
  assert.equal(w.act.delivery,delivery)
  const martha=memory(w,'martha')
  assert.equal(martha.some(m=>m.object==='private-ink'),delivery==='accepted')
  for(let t=2;t<8;t++)await next(w)
  assert.ok(w.offstage.length>0)
  assert.ok(w.offstage.every(x=>x.key.startsWith('public-')))
  assert.ok(!memory(w,'lucia').some(m=>m.object==='private-ink'))
  assert.equal(w.people.filter(p=>p.known.includes('private-ink')).length,delivery==='accepted'?1:0)
 }
})
test('居民介入后有机会晋为核心，淡出保留证词与关系，角色升降有冷却期',async()=>{
 const w=create()
 await next(w)
 await next(w)
 await talk(w,'r008','愿意替我核实工钱吗？')
 await assert.rejects(talk(w,'r006','做证人'),/已经走访/)
 await next(w)
 const h=resident(w,'r008'),links=[...h.relations]
 assert.equal(h.tier,1)
 assert.ok(w.verifiedBy.includes(h.id))
 assert.equal(memory(w,h.id).filter(e=>e.object==='double-check').length,1)
 await talk(w,h.id,'后来您自己去查了什么？')
 await next(w)
 assert.equal(h.tier,1)
 await talk(w,h.id,'今天在忙什么？')
 await next(w)
 assert.equal(h.tier,2)
 for(let t=6;t<100;t++){
  w.turn=t
  rankChanges(w,new Set())
 }
 assert.equal(h.tier,0)
 assert.deepEqual(h.relations,links)
 assert.ok(memory(w,h.id).some(x=>x.object==='testimony'))
})
test('同一卷根据见证与邀请分为三种方向，主动复核能补足证据，剧情可重开',async()=>{
 const pub=await run(true,1,true),privateStory=await run(),echo=await run(false)
 assert.equal(pub.verdict.route,'public')
 assert.equal(privateStory.verdict.route,'private')
 assert.equal(echo.verdict.route,'echo')
 assert.equal(pub.act.trace,false)
 assert.equal(pub.act.copy,false)
 assert.equal(pub.verdict.proof,true)
 assert.ok(pub.changes.some(x=>x.to==='居民'))
 assert.deepEqual((await run()).changes,privateStory.changes)
 const fresh=await command(pub,{type:'restart'})
 assert.equal(fresh.previous.route,'public')
 assert.equal(fresh.turn,0)
 assert.notEqual(fresh.work.branchId,pub.work.branchId)
 assert.equal(memory(fresh,'r008').length,0)
})
test('闭门终章隔离旧名，拒绝越权内容和虚构的引用，拒绝将结局安给另一人',async()=>{
 const w=await run(),input=endingInput(w)
 assert.doesNotMatch(JSON.stringify(input),/以利亚|爱德华|旧铜币/)
 const draft={title:'冬页',witness:'伯纳德·伍德',afterword:'伯纳德从摊上挑出那本残缺的字典，捻平了它的书角。里头还夹着一张小小的船票。他在码头等了两个钟头，直到一名水手匆匆跑回来找他。',consequence:'伯纳德·伍德将旧船票归还原主。',evidence:[input.events[0].id]}
 assert.throws(()=>validate(input,{...draft,consequence:'伯纳德·伍德没有去复核工钱，早早就回家了。'}))
 assert.deepEqual(validate(input,draft),draft)
 for(const patch of [{witness:'陌生人'},{consequence:'玛莎再也没有看到过她的旧钱币。'},{evidence:['E999']},{title:'以利亚'},{title:'契约仍在'}])assert.throws(()=>validate(input,{...draft,...patch}))
 await assert.rejects(epilogue(w,async()=>({ok:false,status:503})),/503/)
 assert.ok(!w.ending)
 let calls=0
 const e=await epilogue(w,async()=>({ok:true,json:async()=>({message:{content:++calls===1?'{}':JSON.stringify(draft)}})}))
 assert.equal(calls,2)
 assert.equal(e.route,'private')
 assert.equal(e.afterword,draft.afterword)
})
