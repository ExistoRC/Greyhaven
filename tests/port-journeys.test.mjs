import test from 'node:test'
import assert from 'node:assert/strict'
import {at, MINUTE, quoteAction} from '../world/schedule.mjs'
import {classicIds, links, places, restricted, roads} from '../world/port/atlas.mjs'
import {
  assess, clockAt, ebbLeft, nextEbb, openAt, plan, restrictedAt,
  step, taskAt, traveler, undertake, when
} from '../world/port/travel.mjs'

// 预览不推进时间。按路口实际结算，检查出发时刻、相邻关系和终点状态。
function go(start, to, mode='walk', options={}) {
  const snapshot=structuredClone(start)
  const route=plan(start,to,mode,options)
  assert.deepEqual(start,snapshot)
  assert.ok(route, `${start.pos} → ${to} · ${when(start.now,true)}`)
  let state=start, meters=0
  const records=[]
  for(const leg of route.steps){
    const road=roads[leg.road]
    assert.ok(links[state.pos].includes(road))
    assert.equal(leg.depart,state.now)
    const moved=step(state,leg)
    assert.ok(moved.record.crossed, `${leg.from} → ${leg.to}`)
    assert.ok(moved.state.now>state.now)
    assert.equal(moved.state.now,leg.end)
    assert.equal(moved.state.pos,leg.to)
    meters+=road.m
    records.push(moved.record)
    state=moved.state
  }
  assert.equal(state.pos,to)
  assert.equal(state.now,route.arrival)
  assert.equal(meters,route.distance)
  assert.deepEqual(state,route.end)
  return {state,records}
}
function edge(from,to){
  const r=links[from].find(r=>r.a===to||r.b===to)
  assert.ok(r,`${from} ↔ ${to}`)
  return r
}

test('轮值官原地点键保持可用，普通行人白天能从馆里到各处再回来',()=>{
  // 旧键来自 godot/town09/plan.gd 的 STOPS。扩建可增设新站。
  for(const id of 'desk post counter east alley gate pier chapel hall market mine inn street'.split(' ')){
    assert.ok(classicIds.includes(id)&&places[id]?.name,id)
  }
  const start=traveler('desk',at(12))
  for(const id of Object.keys(places)){
    const there=go(start,id)
    const back=go(there.state,'desk')
    assert.ok([...there.records,...back.records].every(r=>!r.violation&&!r.spent))
  }
})

test('早班能在敲门前托付，回馆核账后仍赶得上厂车',()=>{
  assert.equal(clockAt(1,9,41),at(9,41))
  const east=go(traveler('desk',at(9,41)),'east').state
  const errand=quoteAction({nowMs:east.now,early:true},'errand')
  assert.ok(errand.ok&&errand.endMs<at(10))
  const desk=go({...east,now:at(10,26)},'desk').state
  const gate=go({...desk,now:desk.now+3*MINUTE},'gate').state
  assert.ok(gate.now<at(11))
})

test('厂门等到回执，再在分拣窗查簿。窗口收班后仍能走到门外',()=>{
  const s=traveler('gate',at(16,20))
  const counter=go(s,'counter').state
  assert.ok(openAt('counter',counter.now))
  assert.ok(quoteAction({nowMs:counter.now},'register').ok)
  const latest=at(18)-5*MINUTE-(counter.now-s.now)
  for(const delta of [-1,0]){
    const arrival=go({...s,now:latest+delta},'counter').state.now
    assert.equal(quoteAction({nowMs:arrival},'register').ok,delta<0)
  }
  assert.equal(openAt('counter',at(18)),false)
  assert.equal(openAt('counter',go({...s,now:at(18)},'counter').state.now),false)
})

test('纪念夜 23:58 离堤，所有作业点均有合法归路，次晨结卷前能回馆',()=>{
  const night=at(23,58,2)
  assert.ok(restricted.has('pier'))
  for(const from of restricted){
    const {state,records}=go(traveler(from,night),'desk')
    assert.ok(state.now<at(7,20,3),from)
    assert.ok(records.every(r=>!r.violation&&!r.report),from)
  }
  go(traveler('chapel',night),'desk')
  assert.equal(plan(traveler('desk',night),'pier'),null)
})

test('钟门按抵达时刻限行，夜差在护佑处登记，翌日五点解限',()=>{
  const r=edge('arch','watch'), start=traveler('arch',at(12))
  const duration=assess(start,r,'walk').end-start.now
  assert.ok(assess({...start,now:at(22)-duration-1},r,'walk'))
  assert.equal(assess({...start,now:at(22)-duration},r,'walk'),null)
  assert.ok(restrictedAt(at(5,0,1)-1))
  assert.ok(!restrictedAt(at(5,0,1)))
  const paper=undertake(traveler('office',at(16,30)))
  assert.equal(paper.now,at(16,40))
  assert.equal(paper.permitUntil,at(5,0,1))
  assert.equal(taskAt(traveler('office',at(16,30)+1)),null)
  const arch=go(paper,'arch').state
  const night={...arch,now:at(22)}
  const {state,records}=go(night,'watch')
  assert.equal(state.now-night.now,duration+90000)
  assert.ok(records.some(r=>r.named&&r.report==='值夜簿'))
  assert.equal(plan({...night,now:at(22,0,1)},'watch'),null)
  go(traveler('arch',at(5,0,1)),'watch')
})

test('持牌在作业区内走到解限以后，夜牌只需覆盖仍限行的时段',()=>{
  const paper=undertake(traveler('office',at(8)))
  const watch=go({...paper,now:at(22)},'watch').state
  const duration=assess({...watch,now:at(12)},edge('watch','pier'),'walk').end-at(12)
  const depart=paper.permitUntil-duration/2
  const {state,records}=go({...watch,now:depart},'pier')
  assert.ok(state.now>paper.permitUntil)
  assert.ok(records.every(r=>!r.violation))
})

test('潜行越界只在实走时核巡岗，无人看见不留姓名，拦下则留在原地',()=>{
  const s=traveler('arch',at(22))
  const leg=assess(s,edge('arch','watch'),'sneak')
  assert.ok(leg.illegal)
  const unseen=step(s,leg,()=>null)
  assert.ok(unseen.record.violation&&!unseen.record.named&&!unseen.record.report)
  const caught=step(s,leg,()=>s.pos)
  assert.ok(caught.record.held&&caught.record.named&&!caught.record.crossed)
  assert.equal(caught.state.pos,s.pos)
  assert.equal(caught.state.now,leg.end+2*MINUTE)
  assert.throws(()=>step(caught.state,leg))
})

test('签借票后须等完整退潮窗。预览不耗票，渡后不能回用或再领',()=>{
  const s=undertake(traveler('slip',at(20)))
  const use={useTicket:true}
  assert.equal(s.now,at(20,4))
  assert.equal(plan(s,'ways','walk',use),null)
  const low={...s,now:nextEbb(s.now)}
  assert.equal(low.now,at(21,20))
  assert.equal(plan({...low,ticket:false},'ways','walk',use),null)
  assert.ok(!go(low,'ways').state.spent)
  const {state,records}=go(low,'ways','walk',use)
  assert.ok(low.ticket&&!low.spent)
  assert.ok(!state.ticket&&state.spent)
  assert.equal(state.lostUntil,at(0,0,1))
  assert.equal(records.filter(r=>r.spent).length,1)
  assert.equal(plan(state,'slip','walk',use),null)
  const home=go(state,'slip').state
  assert.equal(taskAt({...home,now:at(20,0,1)}),null)
  const ferry=edge('slip','ways')
  const last=low.now+ebbLeft(low.now)-(state.now-low.now)
  assert.ok(assess({...low,now:last},ferry,'walk'))
  assert.equal(assess({...low,now:last+1},ferry,'walk'),null)
})

test('辨潮只开浅阶，辨回声在暗巷多停十二秒，不替代夜牌或旧渡票',()=>{
  const learned=undertake(traveler('learn',at(8,30)))
  assert.equal(learned.now,at(8,38))
  const alley=go(learned,'union').state
  const night={...alley,now:at(22)}
  const road=edge('union','cord')
  const quiet=assess(night,road,'sneak')
  const plain=assess({...night,echo:false},road,'sneak')
  assert.equal(quiet.end-plain.end,12000)
  assert.ok(!step(night,quiet).record.heard)
  const heard=step({...night,echo:false},plain).record
  assert.ok(heard.heard&&!heard.named)
  const chart=undertake(traveler('tide',at(9)))
  assert.equal(chart.now,at(9,5))
  const slip=go(chart,'slip').state
  const ebb={...slip,now:at(21,20)}
  const stairs=edge('slip','yard')
  assert.equal(assess({...ebb,chart:false},stairs,'walk'),null)
  assert.equal(assess({...ebb,now:ebb.now-1},stairs,'walk'),null)
  assert.ok(step(ebb,assess(ebb,stairs,'walk')).record.crossed)
  assert.equal(assess(ebb,edge('slip','ways'),'walk'),null)
  assert.equal(plan({...ebb,now:at(22)},'pier'),null)
})

test('混行只在人群尚未散去时隐去面孔',()=>{
  const market=traveler('market',at(7)), road=edge('market','street')
  const blend=assess(market,road,'blend')
  assert.ok(blend.hidden&&!step(market,blend).record.named)
  assert.equal(assess({...market,now:at(18)-1},road,'blend').hidden,false)
})
