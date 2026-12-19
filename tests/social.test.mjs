import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,command,expose} from '../world/simulation.mjs'
import {memory} from '../world/evolution.mjs'

const person=(w,id)=>w.people.find(p=>p.id===id)
const visible=(w,id)=>person(expose(w),id)
const visit=(w,id)=>command(w,{type:'go',where:visible(w,id).place})
const next=(w,choice=0)=>command(w,{type:'advance',choice})
const ask=async(w,id,text)=>{
 await command(w,{type:'talk',id,text})
 return w.chat.at(-1).a
}
const first='听说海边有口缠红线的小钟？'
const quiet='能私下查查那根红线吗？'
const open='帮我问问街坊，谁见过小钟？'
const report='那口小钟，后来查到什么？'
const aside='刚才你们在说什么？'

async function entrust(w,id,choice=quiet){
 await visit(w,id)
 assert.ok(visible(w,id).options.includes(first))
 assert.ok(!visible(w,id).options.includes(quiet))
 await ask(w,id,first)
 assert.ok([open,quiet].every(q=>visible(w,id).options.includes(q)))
 await ask(w,id,choice)
 assert.ok(!visible(w,id).options.includes(quiet))
 assert.ok(visible(w,id).options.includes(report))
}

test('同地各执一词。问隔街人、打听闲话均不能替本人承诺作证',async()=>{
 const w=create()
 assert.deepEqual(visible(w,'lucia').options,[])
 await assert.rejects(ask(w,'lucia',aside),/不在这里/)
 for(const [a,b] of [['hermann','samuel'],['nelly','arthur'],['agnes','lucia'],['austin','edward']]){
  await visit(w,a)
  assert.equal(visible(w,a).companionId,b)
  assert.equal(visible(w,b).companionId,a)
  const one=await ask(w,a,aside)
  const two=await ask(w,b,aside)
  assert.notEqual(one,two)
 }
 assert.equal(w.sawBell,false)
 assert.equal(w.act.copy,false)
 assert.equal(w.act.survey,false)
 assert.equal(w.signed.length,0)
 assert.equal(w.turn,0)
})

test('守钟人独查小钟，初次托付不等于获准点名，回访需听本人说',async()=>{
 const w=create()
 await entrust(w,'hermann',open)
 assert.doesNotMatch(await ask(w,'hermann',report),/钟舌早|三下/)
 await next(w)
 assert.deepEqual(expose(w).bellInquiry,{owner:'hermann',other:'',done:true})
 assert.match(await ask(w,'hermann',report),/钟舌早.*三下/)
 assert.doesNotMatch(await ask(w,'hermann','这几天有什么消息？'),/红线|小钟|三下/)
 assert.equal(w.sawBell,false)
 assert.ok(w.people.every(p=>p.id==='hermann'||!p.known.some(k=>k.includes('thread'))))
 assert.deepEqual(memory(w,'hermann').filter(m=>m.object.startsWith('private-thread')).map(m=>m.object),['private-thread-brief','private-thread-report'])
 const willing=create()
 await ask(willing,'hermann','为什么每年都要点名？')
 await entrust(willing,'hermann',open)
 await next(willing)
 assert.equal(willing.sawBell,true)
 assert.ok(willing.thread.other)
 assert.equal(person(willing,willing.thread.other).place,person(willing,'hermann').place)
})

test('梨贩信任取决于托付之前的交情。闲谈与反复追问不会重置已经交代的事',async()=>{
 const known=create(),stranger=create()
 await visit(known,'nelly')
 await ask(known,'nelly','今天在忙什么？')
 await entrust(known,'nelly')
 await entrust(stranger,'nelly')
 await ask(stranger,'nelly','今天在忙什么？')
 await ask(stranger,'nelly',open)
 await ask(stranger,'nelly',report)
 assert.equal(stranger.thread.quiet,true)
 await next(known)
 await next(stranger)
 assert.equal(known.thread.done,true)
 assert.match(await ask(known,'nelly',report),/代答/)
 assert.ok(stranger.thread.other)
 assert.equal(person(stranger,stranger.thread.other).initial,0)
 assert.match(await ask(stranger,'nelly',report),/就问了/)
 assert.equal(known.act.request,'none')
 assert.equal(stranger.act.request,'none')
})

test('街坊需要一时段复核。主动追问和放任传话得到不同口供，私下内容不外传',async()=>{
 const w=create()
 await entrust(w,'nelly')
 await next(w)
 const {other}=w.thread
 assert.equal(visible(w,other).companionId,'nelly')
 assert.equal(visible(w,'nelly').companionId,other)
 assert.equal(visible(w,other).inclination,'listen')
 assert.equal(visible(w,other).place,visible(w,'nelly').place)
 assert.deepEqual(memory(w,other).filter(m=>m.object.includes('thread')).map(m=>m.object),['public-thread'])
 const left=JSON.parse(JSON.stringify(w))
 assert.doesNotMatch(await ask(w,other,report),/倒扣|椅子/)
 await next(w)
 await next(left)
 assert.match(await ask(w,other,report),/椅子.*倒扣/)
 assert.match(await ask(left,other,report),/只听人说过/)
 for(const state of [w,left]){
  assert.equal(state.act.delivery,'accepted')
  assert.equal(state.hasName,false)
  assert.equal(state.sawBell,false)
  for(const p of state.people){
   if(p.id==='nelly'||p.id===other)continue
   assert.ok(!p.known.includes('private-thread-brief')&&!p.known.includes('private-thread-report'))
  }
  assert.ok(state.offstage.every(x=>x.key.startsWith('public-')))
  assert.doesNotMatch(JSON.stringify(expose(state).news),/替死|代答|椅子|托我|钟舌/)
 }
 const fresh=await command(w,{type:'restart'})
 assert.equal(expose(fresh).bellInquiry,null)
 assert.ok(fresh.people.every(p=>!p.threadReply))
})

test('所有时段同伴互指且同地。镜头与重复取景不推进世界，旧卷可读',async()=>{
 for(const early of [true,false]){
  const w=create()
  for(let t=0;t<=8;t++){
   const before=JSON.stringify(w),view=expose(w)
   assert.deepEqual(view,expose(JSON.parse(before)))
   assert.equal(JSON.stringify(w),before)
   for(const p of view.people){
    assert.ok(['work','listen','talk','watch','shelter','wait'].includes(p.inclination))
    assert.ok(p.activityText)
    assert.doesNotMatch(p.activityText,/弯钩|笔迹|寄信人|以利亚|回声会|主动复核|报销单/)
    if(!p.companionId)continue
    const b=person(view,p.companionId)
    assert.notEqual(p.id,b.id)
    assert.equal(p.place,b.place)
    assert.equal(p.id,b.companionId)
    assert.deepEqual(new Set([p.inclination,b.inclination]),new Set(['listen','talk']))
   }
   if(t===2&&!early){
    assert.equal(person(view,'martha').companionId,'')
    assert.equal(person(view,'martha').place,'factory')
   }
   if(t<8)await next(w,t===0&&!early?1:0)
  }
 }
})

test('否定问法、过晚委托均不自动开支线。普通核账和保密约定互相独立',async()=>{
 const w=create()
 await ask(w,'hermann',first)
 await ask(w,'hermann','不用打听小钟了。')
 assert.equal(expose(w).bellInquiry,null)
 for(let i=0;i<6;i++)await next(w)
 assert.ok(!visible(w,'hermann').options.includes(open))
 await ask(w,'hermann',open)
 assert.equal(expose(w).bellInquiry,null)
 assert.equal(w.signed.length,0)
})
