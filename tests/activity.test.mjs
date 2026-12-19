import test from 'node:test'
import assert from 'node:assert/strict'
import {create,command,expose} from '../world/simulation.mjs'

const advance=(w,choice=0)=>command(w,{type:'advance',choice})
function row(view,frame,id){
 const [place,action,companion]=frame.rows[view.ids.indexOf(id)]
 return [view.places[place], frame.actions[action], view.ids[companion]??'']
}

test('每个时段快照都与当场的居民动作、位置及同伴相同，存取后仍可核查',async()=>{
 const w=create(), observed=[]
 for(let i=0;i<=8;i++){
  if(i)await advance(w)
  const {people,time,shifts}=expose(w)
  assert.equal(shifts.frames.length,i+1)
  assert.equal(shifts.frames.at(-1).time,time)
  observed.push(people.map(p=>[p.id,[p.place,p.activityText,p.companionId]]))
 }
 const restored=JSON.parse(JSON.stringify(w))
 const before=JSON.stringify(restored)
 const view=expose(restored).shifts
 assert.deepEqual(view,expose(w).shifts)
 assert.equal(JSON.stringify(restored),before)
 assert.ok(Buffer.byteLength(JSON.stringify(restored.shifts))<65536)
 assert.equal(view.ids.length,w.people.length)
 for(const frame of view.frames){
  for(const [id,pose] of observed[frame.turn])assert.deepEqual(row(view,frame,id),pose)
 }
 const restart=await command(restored,{type:'restart'})
 assert.deepEqual(expose(restart).shifts.frames.map(f=>f.turn),[0])
})

test('回看只用本次投递的分支和该时段最后的外显动作',async()=>{
 for(const [outcome,place] of [['accepted','desk'],['refused','east'],['absent','factory']]){
  const w=create()
  await advance(w,outcome==='absent'?1:0)
  const before=expose(w).shifts
  const here=before.frames[1]
  assert.equal(row(before,here,'noah')[0],outcome==='absent'?'pier':'east')
  if(outcome==='refused'){
   await command(w,{type:'go',where:'east'})
   await command(w,{type:'talk',id:'noah',text:'她怕误工，能帮她找个替班的吗？'})
   const spoken=expose(w).shifts
   assert.notDeepEqual(row(before,here,'noah'),row(spoken,spoken.frames[1],'noah'))
  }
  const then=expose(w).shifts
  await advance(w)
  const {shifts,delivery}=expose(w)
  assert.equal(delivery.outcome,outcome)
  assert.deepEqual(shifts.frames[1],then.frames[1])
  assert.equal(row(shifts,shifts.frames[2],'martha')[0],place)
  assert.ok(shifts.frames[2].time.endsWith(outcome==='absent'?'16:20':'10:26'))
  assert.doesNotMatch(JSON.stringify(shifts),/private-ink|弯钩|替班的吗/)
 }
})

test('旧存档从当前时段开始，回看不补写过去或保留未来记录、私密对话',async()=>{
 const w=create()
 await advance(w)
 await advance(w)
 delete w.shifts
 w.people[0].last='REDACTED'
 w.chat.push({id:'noah',q:'REDACTED',a:'REDACTED'})
 const before=JSON.stringify(w)
 const view=expose(w).shifts
 assert.deepEqual(view.frames.map(f=>f.turn),[2])
 assert.doesNotMatch(JSON.stringify(view),/REDACTED/)
 assert.equal(JSON.stringify(w),before)
 await advance(w)
 assert.deepEqual(w.shifts.frames.map(f=>f.turn),[2,3])
 w.shifts.frames.push({turn:4,time:'FUTURE',actions:['REDACTED']})
 assert.deepEqual(expose(w).shifts.frames.map(f=>f.turn),[2,3])
 assert.doesNotMatch(JSON.stringify(expose(w).shifts),/REDACTED|FUTURE/)
})
