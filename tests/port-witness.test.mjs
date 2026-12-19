import test from 'node:test'
import assert from 'node:assert/strict'
import {places,roads} from '../world/port/atlas.mjs'
import {account,clockAt,listenHere,plan,restHere,step,traveler} from '../world/port/travel.mjs'

test('巷子都有真实交叉口。东西街门前和后巷之间隔墙',()=>{
 const cross=(i,j,k)=>{
  const a=places[i],b=places[j],c=places[k]
  return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
 }
 const edges=new Set()
 for(const r of roads){
  const id=[r.a,r.b].sort().join('-')
  assert.ok(!edges.has(id)&&r.m>0,id)
  edges.add(id)
  for(const {a,b} of roads.slice(r.id+1)){
   assert.ok(!(cross(r.a,r.b,a)*cross(r.a,r.b,b)<0&&cross(a,b,r.a)*cross(a,b,r.b)<0),id+' '+a+'-'+b)
  }
 }
 assert.ok(!edges.has('alley-east'))
})

test('钟门有外巡时先听得到，再试走会被盘问。同刻绕走救生所只留下不具名的回声',()=>{
 const s=traveler('inn',clockAt(1,22,5))
 const heard=listenHere(s)
 assert.equal(heard.state.now,s.now+45000)
 assert.match(heard.sound,/钉靴/)
 const take=(start,via)=>{
  const journey=plan(start,'pier','sneak',{via}),told=[]
  for(const a of journey.steps){
   const {state,record}=step(start,a)
   start=state
   const msg=account(record)
   if(msg)told.push(msg)
   if(record.held)break
  }
  return {start,told}
 }
 const direct=take(s)
 assert.equal(direct.start.pos,'arch')
 assert.equal(direct.told.at(-1).who,'维尔')
 assert.ok(direct.told.at(-1).register)
 const side=take(s,'rescue')
 assert.equal(side.start.pos,'pier')
 assert.ok(side.told.length>0)
 for(const t of side.told){
  assert.equal(t.who,null)
  assert.equal(t.register,null)
  assert.doesNotMatch(JSON.stringify(t),/维尔|pier|sneak/)
 }
 assert.equal(take({...s,now:s.now+600000}).start.pos,'pier')
})

test('神秘学代价限制回房，另找收容舍仍可留宿',()=>{
 const late=traveler('guest',clockAt(1,22,20),{lostUntil:clockAt(2,0,0)})
 assert.equal(restHere(late),null)
 assert.equal(restHere({...late,pos:'shelter'}).now,clockAt(2,6,0))
 assert.equal(restHere({...late,now:late.lostUntil}).now,clockAt(2,6,0))
 assert.equal(restHere({...late,now:clockAt(2,6,0)}),null)
})
