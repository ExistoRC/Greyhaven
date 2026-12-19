import test from 'node:test'
import assert from 'node:assert/strict'
import { start, step, present } from '../world/continuation/engine.mjs'

const seed = {route:'private',ink:3,aid:false,secret:true,marks:['number'],lost:{lin:0,nora:0,otto:0},
  signed:[],delivery:'absent',trust:{martha:0}}
const has = (s,id) => present(s).actions.some(a=>a.id === id)
const play = (s,...moves) => moves.reduce((v,id)=>step(v,id),s)
function run(plan={},patch={},before=31) {
  let s = start({...seed,...patch})
  while (!s.ending && s.day < before) {
    const day = s.day
    const ids = plan[day] || 'wait'
    for (const id of ids.split(' ')) {
      const previous = JSON.stringify(s)
      const next = step(s,id)
      assert.equal(previous, JSON.stringify(s))
      assert.equal(next.history.length, s.history.length+1)
      s = next
    }
    assert.ok(s.day === day+1 || s.ending)
  }
  return s
}

test('九轮日历可完整离线值班，午前午后均可拆两件来信，终局封卷',()=>{
  let s = start(seed)
  const titles = new Set(), shifts = new Set()
  for(let day=4;day<=30;day++) {
    const v = present(s)
    titles.add(v.title)
    shifts.add(v.stats[0].value)
    assert.equal(v.day,day)
    assert.equal(v.time,'07:20')
    assert.equal(v.date,'11月'+(day-3)+'日')
    assert.doesNotMatch(JSON.stringify(v),/爱德华|以利亚/)
    for(const here of [s, step(s,'observe'), ...(day<30?[step(s,'serve')]:[])]) {
      const p = present(here)
      assert.ok(p.actions.length>=2 && p.offers.length>=2)
      const choices = p.actions.concat(p.offers.map(o=>o.action))
      assert.equal(new Set(choices.map(a=>a.id)).size,choices.length)
      for(const a of choices) {
        assert.ok(a.id && a.label && a.hint && a.cost)
        const next = step(here,a.id)
        assert.ok(next.tickets>=0 && next.ink>=0)
        if (p.offers.some(o=>o.action.id===a.id)) assert.throws(()=>step(next,a.id))
      }
      assert.equal(JSON.stringify(here),JSON.stringify(JSON.parse(JSON.stringify(here))))
    }
    s = step(s,'wait')
  }
  assert.equal(titles.size,27)
  assert.equal(shifts.size,9)
  assert.equal(s.ending,'ordinary')
  assert.equal(s.saved,false)
  assert.deepEqual(s.arrivals,['fenn','ashton'])
  assert.deepEqual(present(s).actions,[])
  assert.deepEqual(present(s).offers,[])
  assert.throws(()=>step(s,'wait'))
})

test('开卷继承历史，身份约束，文案不能增加选项或改变裁决',()=>{
  const bases = ['public','private','echo'].map(route=>start({...seed,route}))
  assert.equal(new Set(bases.map(s=>present(s).scene)).size,3)
  for (const [i,id] of ['notice','sealed','relieve'].entries())
    for(const [j,s] of bases.entries()) assert.equal(has(s,id),i===j)
  assert.equal(has(bases[0],'rounds'),false)
  assert.equal(has(start({...seed,aid:true}),'rounds'),true)
  assert.equal(has(start({...seed,delivery:'accepted',trust:{martha:1}}),'rounds'),true)
  assert.throws(()=>step(bases[1],'notice'))
  const copy={opening:{private:'另一种写法'},days:{4:{title:'换题',scene:'另一页。',question:'怎么选？',actions:[]}}}
  const v = present(bases[1],copy)
  assert.equal(v.title,'换题')
  assert.match(v.scene,/另一种写法/)
  assert.deepEqual(v.actions,present(bases[1]).actions)
  assert.deepEqual(step(bases[1],'fund',copy),step(bases[1],'fund'))
  assert.deepEqual(bases[1].seed,seed)
  assert.equal(has(start({...seed,ink:0}),'ink'),false)
})

test('八封入港信，两份凭据、当日封袋、候补与跨海时差',()=>{
  const plan={4:'rounds',8:'divide',12:'lights'}
  const early=run(plan,{aid:true})
  assert.deepEqual(early.arrivals,['guilan','quinn','sorin'])
  assert.deepEqual(Object.values(early.post).map(x=>x.arrival),[7,13,21])
  const others=run({4:'fund',5:'stub',7:'parcel',9:'consent'}, {signed:['lin']})
  assert.deepEqual(others.arrivals,['pratt','sly','buck'])
  assert.deepEqual(Object.values(others.post).map(x=>x.arrival),[7,14,15])
  assert.equal(run({12:'sample'}).arrivals.length,2)
  assert.equal(run({5:'stub',7:'parcel',12:'lights'}).post.黛尔.id,'sorin')
  assert.equal(run({5:'stub',7:'parcel',12:'sample'}).post.黛尔.id,'buck')
  const latest=run({16:'strait'}, {},25)
  assert.deepEqual(latest.post.黛尔,{id:'sorin',sent:16,received:20,arrival:25})
  assert.ok(latest.arrivals.includes('sorin'))
  assert.equal(has(latest,'pilot'),false)
  assert.equal(has(run({16:'strait',18:'chart',19:'ink film'}, {},25),'pilot'),true)
  const late=step(run({}, {},6),'serve')
  assert.equal(late.post.奥珀尔.id,'fenn')
  assert.throws(()=>step(late,'wage'))
  assert.equal(has(step(run({}, {},6),'observe'),'wage'),true)
})

test('观测受扰，强行落笔有代价，保护须送达，死亡和焚书停止叙事',()=>{
  const first = play(start(seed),'ink','wait')
  assert.equal(first.ink,2)
  assert.equal(has(first,'death'),false)
  assert.match(present(first).actions.find(a=>a.id==='ink').hint,/致死/)
  assert.equal(step(first,'observe').seen,0)
  assert.match(step(first,'observe').journal[0],/四一三/)
  const masked=run({}, {route:'echo'}, 6)
  assert.match(step(masked,'observe').journal[0],/水声盖住/)
  const warning = step(first,'ink')
  assert.equal(has(warning,'ink'),false)
  assert.match(present(warning).scene,/会死/)
  for (const [id,ending] of [['death','death'],['burn','refusal']]) {
    const end=step(warning,id)
    assert.equal(end.ending,ending)
    assert.equal(end.day,5)
    assert.deepEqual(end.journal,warning.journal)
    assert.throws(()=>step(end,'wait'))
  }
  const safe=step(warning,'shelter')
  assert.equal(safe.ward,true)
  assert.equal(has(safe,'death'),false)
  assert.equal(step(safe,'observe').seen,safe.day)
  assert.equal(step(safe,'drain').ink,1)
  assert.equal(run({30:'burn'},{ink:0}).ending,'refusal')
})

test('告发、接班、独立勘验、私会、改址和护人分别判定',()=>{
  const official={15:'statistics',21:'crew',22:'case',29:'muster'}
  const society={11:'abstract',24:'original',27:'inspect',29:'witness'}
  const morrow={20:'monopoly'}
  const cult={22:'expose'}
  assert.equal(run(official).ending,'official')
  assert.equal(run(society).ending,'society')
  assert.equal(run(morrow).ending,'morrow')
  assert.equal(run(cult).ending,'cult')
  for(const [plan,missing] of [[official,15],[official,21],[official,22],[society,11],[society,24],[society,27]]) {
    const partial=run({...plan,[missing]:'wait'}, {},29)
    assert.equal(has(partial,plan[29]),false)
  }
  for(const p of [{...morrow,11:'abstract'},{...morrow,27:'intercept'},{...cult,17:'pike'},{...cult,28:'follow'}])
    assert.equal(run(p).ending,'ordinary')
  assert.equal(run({...cult,28:'guard'}).ending,'cult')
  const rescued=run({23:'watch'})
  assert.equal(rescued.ending,'ordinary')
  assert.equal(rescued.saved,true)
  assert.doesNotMatch(rescued.journal.join(''),/遇难者的确认单/)
})

test('两条来件均需自行决定，已办的核查和接济会改变以后可办的事',()=>{
  const byReports=run({4:'check-4',5:'check-5',21:'crew',22:'case',29:'muster'})
  assert.equal(byReports.ending,'official')
  assert.equal(has(run({4:'care-4',5:'care-5',6:'care-6',22:'expose'}, {},29),'relay'),true)
  const sealed=run({4:'sealed',8:'consentEarly'}, {},9)
  assert.equal(sealed.post.林.id,'sly')
  assert.equal(sealed.post.林.arrival,13)
  assert.equal(has(run({}, {route:'public'},8),'consentEarly'),false)
})

test('轮换前史、余墨和来件，存档往返后仍能走到终局',()=>{
  let number=1729
  for (let i=0; i<96; i++) {
    const route=['public','private','echo'][i%3]
    let s=start({...seed,route,ink:i%4,lost:{nora:i%3,otto:1,lin:2},aid:i%2===0})
    while (!s.ending) {
      const v=present(s)
      const choices=v.actions.concat(v.offers.map(o=>o.action))
      number=(number*16807)%2147483647
      const id=choices[number%choices.length].id
      const before=JSON.parse(JSON.stringify(s))
      s=step(s,id)
      assert.deepEqual(step(before,id),s)
      assert.ok(s.history.length<=54 && s.ink>=0 && s.tickets>=0)
      assert.ok(s.arrivals.length<=3)
      for (const {id,arrival} of Object.values(s.post))
        assert.equal(s.arrivals.includes(id),s.day>=arrival)
    }
    if (s.day===30) assert.ok(s.arrivals.length>=2)
    else assert.ok(['death','refusal'].includes(s.ending))
  }
})
