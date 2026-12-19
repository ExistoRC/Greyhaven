import test from 'node:test'
import assert from 'node:assert/strict'
import {places} from '../world/port/atlas.mjs'
import {command,create,openBook,stops,upgradeSurvey,view,zone} from '../world/watch.mjs'
import {PIT,PUMP,REFUGE,PARISH} from '../world/cape.mjs'
import {PLATE,EAR,OTTO} from '../world/works.mjs'

test('街路图和三维图保留旧井、北口、厂门、教区和救生所的相邻关系',()=>{
 const pos={...stops,pump:PUMP.STOP,rescue:REFUGE.STOP}
 for(const [from,to,axis] of [['pier','mine',0],['mine','pump',0],['pump','mine',1],
  ['mine','gate',1],['gate','east',1],['east','gate',0],['rescue','pier',0],
  ['pier','rescue',1],['rescue','inn',1],['hall','chapel',1],['chapel','desk',0]]){
  const k=axis?'y':'x'
  assert.equal(Math.sign(pos[to][axis]-pos[from][axis]),Math.sign(places[to][k]-places[from][k]),from+' to '+to)
 }
 for(const [id,points] of Object.entries({mine:[PIT.STOP,PIT.VALVE],gate:[PLATE,EAR,OTTO],chapel:[PARISH.STOP],street:[PUMP.STOP,REFUGE.STOP,REFUGE.HIDE]}))
  for(const p of points)assert.equal(zone(p),id)
 assert.equal(pos.rescue[0]<pos.pier[0],true)
 assert.equal(Object.keys(stops).length,13)
})

test('上版矿区及厂门旧档只迁人物脚点，保留跨日凭据、调查进度和时刻',async()=>{
 for(const [where,old] of [['gate',[-40.7,-51]],['mine',[-57,-31.4]]]){
  const w=await openBook('test_margin_v4_works')
  await command(w,{type:'travel',where})
  delete w.watch.mapVersion
  w.watch.pos=old
  w.watch.works={stage:1,feet:old,start:w.clock.nowMs}
  const before=structuredClone(w)
  assert.equal(upgradeSurvey(w),true)
  assert.deepEqual(w.watch.pos,stops[where])
  assert.deepEqual(w.watch.works,{stage:1})
  assert.deepEqual(w.margin,before.margin)
  assert.deepEqual(w.people,before.people)
  assert.deepEqual(w.clock,before.clock)
  assert.ok(view(w).works.received)
  assert.equal(upgradeSurvey(w),false)
 }
 const other=create('test_margin_v4')
 other.watch.pos=[18.6,44.2]
 delete other.watch.mapVersion
 upgradeSurvey(other)
 assert.deepEqual(other.watch.pos,[18.6,44.2])
})

