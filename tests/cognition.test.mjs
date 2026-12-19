import test from 'node:test'
import assert from 'node:assert/strict'
import {create,command} from '../world/simulation.mjs'
import {memory,placeOf,heardShift,record,tick} from '../world/evolution.mjs'
import {resolve} from '../world/ending.mjs'
import {streetLife} from '../world/social.mjs'
import {dialogueInput} from '../world/conversation.mjs'
import {at} from '../world/clock.mjs'

const who=(w,id)=>w.people.find(p=>p.id===id)
const next=(w,choice=0)=>command(w,{type:'advance',choice})
const rumour='public-shift-rumour'
const news='梨摊正替里德家找人换班'
async function morning(help=false){
 const w=create()
 await next(w)
 await command(w,{type:'go',where:'east'})
 if(help)await command(w,{type:'talk',id:'noah',text:'她怕误工，能帮她找个替班的吗？'})
 await next(w)
 return w
}
async function signs(w,id){
 const copy=structuredClone(w)
 await command(copy,{type:'go',where:placeOf(copy,who(copy,id))})
 await command(copy,{type:'talk',id,text:'愿意替我核实工钱吗？'})
 return copy.signed.includes(id)
}

test('S01 · 同一位工人的班表、流言和空白记忆产生不同签字决定，切换全局标记不改口',async()=>{
 const calm=await morning(),gossip=await morning(true)
 const worker='r039'
 assert.equal(who(calm,worker).known.includes('public-shift'),true)
 assert.equal(heardShift(calm,who(calm,worker)),false)
 assert.equal(await signs(calm,worker),true)
 calm.act.gossip=true
 assert.equal(await signs(calm,worker),true)
 assert.equal(heardShift(gossip,who(gossip,worker)),true)
 assert.equal(await signs(gossip,worker),false)
 gossip.act.gossip=false
 assert.equal(await signs(gossip,worker),false)
 const person=who(gossip,worker)
 const source=person.memory.find(row=>row.key===rumour)
 assert.equal(memory(gossip,worker).find(m=>m.id===source.id).value,news)
 // 损坏或跨卷的记录不能只靠 known 中的缓存生效。
 gossip.work.chapters.find(c=>c.id===source.chapterId).content='损坏的页'
 assert.equal(await signs(gossip,worker),true)
 person.memory=[]
 assert.equal(heardShift(gossip,person),false)
})

test('S01 · 旧卷只凭本人收到的旧原句识别闲话，不给收到普通班表的人补造消息',()=>{
 const w=create(),p=who(w,'edward')
 record(w,p.id,news,'public-shift',null,'便条送达')
 assert(heardShift(w,p))
 const other=who(w,'grace')
 record(w,other.id,'工厂公布新班表','public-shift',null,'便条送达')
 assert(!heardShift(w,other))
})

test('S02 · 爱德华的信心随本人获知的传言和报道改变，只有全局标记时不受影响',async()=>{
 const w=await morning()
 await command(w,{type:'go',where:'desk'})
 await command(w,{type:'talk',id:'r008',text:'愿意替我核实工钱吗？'})
 for(const choice of [0,0,0,1,0])await next(w,choice)
 const original=resolve(w)
 assert.deepEqual(original,{route:'public',proof:true,confidence:2,responds:true})
 w.act.gossip=true
 w.exposed=true
 assert.deepEqual(resolve(w),original)
 for(const key of [rumour,'private-press-pressure']){
  const copy=structuredClone(w)
  record(copy,'edward',key===rumour?news:'晚报追问名册的缺口',key,null,'便条送达')
  assert.equal(resolve(copy).confidence,1)
  assert.equal(resolve(copy).route,'echo')
 }
})

test('S03 · 两人同刻找一位听众，有其余熟人才改道，交谈配对和记忆来源相符',()=>{
 for(const fallback of [true,false]){
  const w=create()
  for(const p of w.people)p.relations=[]
  for(const id of ['lucia','martha']){
   who(w,id).relations=fallback?['agnes','june']:['agnes']
   record(w,id,'一张工时便笺','public-'+id,null,'便条送达')
  }
  w.turn++
  tick(w)
  const stage=streetLife(w)
  assert.equal(w.offstage.length,fallback?2:1)
  assert.equal(new Set(w.offstage.flatMap(e=>[e.from,e.to])).size,w.offstage.length*2)
  for(const e of w.offstage){
   assert.equal(e.channel,'当面转述')
   assert.equal(stage.get(e.from).companionId,e.to)
   assert.equal(stage.get(e.to).companionId,e.from)
   assert.equal(memory(w,e.from).find(r=>r.id===e.sourceId).object,e.key)
   assert.equal(memory(w,e.to).filter(r=>r.object===e.key).length,1)
  }
 }
})

test('S04 · 医生在诊室。替班与记者的私信均未送达，不改变出诊，也不能进模型输入',async()=>{
 const samples=[]
 for(const help of [true,false]){
  const w=await morning(help),p=who(w,'lucia')
  const text='今天什么时候出诊？'
  if(!help)record(w,'elaine','档案员提到了玛莎的名字','private-source',null,'便条送达')
  assert.deepEqual(memory(w,'lucia'),[])
  const input=dialogueInput(w,p,text,'zh-Hans','local')
  assert.doesNotMatch(JSON.stringify(input),/换班|替班|玛莎|签收|信皮/)
  await command(w,{type:'talk',id:p.id,text})
  samples.push([input,streetLife(w).get(p.id),w.chat.at(-1).a])
 }
 assert.deepEqual(...samples)
 assert.match(samples[0][2],/两点/)
})

test('时钟 · 厂车边界与出勤、误工、诺亚和分拣员的位置不依赖镜头',()=>{
 const w=create()
 const martha=who(w,'martha'),noah=who(w,'noah')
 w.clock={nowMs:at(10,26)}
 w.turn=2
 for(const outcome of ['accepted','refused','absent']){
  w.act.delivery=outcome
  const expected=outcome==='refused'?'east':'factory'
  for(const [ms,where] of [[at(11)-1,outcome==='accepted'?'desk':'east'],[at(11),expected],
   [at(16),expected],[at(18)-1,expected],[at(18),'east'],[at(8,10,1),'east']]){
   w.clock.nowMs=ms
   assert.equal(placeOf(w,martha),where)
  }
 }
 w.turn=1
 w.clock.nowMs=at(16)
 noah.place='pier'
 assert.equal(placeOf(w,noah),'pier')
 w.knock={outcome:'absent'}
 assert.equal(placeOf(w,noah),'east')
 assert.equal(placeOf(w,martha),'factory')
 w.turn=2
 w.clock.nowMs=at(16,20)
 tick(w)
 for(const p of w.people.filter(x=>x.id==='noah'||x.job==='分拣员')){
  assert.equal(p.place,'counter')
  assert.equal(placeOf(w,p),'counter')
 }
})
