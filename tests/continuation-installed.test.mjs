import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { fixture } from '../experiments/continuation/fixtures.mjs'
import { population } from '../world/citizens.mjs'
import { derive } from '../world/continuation/bridge.mjs'
import { calendar, opening, endings } from '../world/continuation/calendar.mjs'
import { assemble, readCopy } from '../world/continuation/copy.mjs'
import { present, start, step } from '../world/continuation/engine.mjs'
import { pathAt } from '../world/continuation/neighbours.mjs'
import { attachContinuation } from '../world/continuation/service.mjs'
import { shelf } from '../world/continuation/store.mjs'

const file = new URL('../world/continuation/approved.json',import.meta.url)
const copy = readCopy()
const routes = ['public','private','echo']
const days = Array.from({length:27},(_,i)=>i+4)
const finalText = id => copy.endings?.[id] ?? endings[id][1]

test('安装的核准稿完整通过读取，校验失败不能悄悄退回原稿',{
  skip:existsSync(file) ? false : '当前没有安装核准稿'
},()=>{
  assert.deepEqual(copy,assemble(JSON.parse(readFileSync(file,'utf8'))))
  assert.deepEqual(Object.keys(copy.days).map(Number),days)
  assert.deepEqual(Object.keys(copy.opening).sort(),[...routes].sort())
  assert.equal(new Set(Object.values(copy.opening)).size,routes.length)
  assert.deepEqual(Object.keys(copy.endings).sort(),Object.keys(endings).sort())
  assert.equal(new Set(Object.values(copy.endings)).size,7)
})

// Use the same handler and SQLite revision book as the game, entirely in
// memory. There is no HTTP listener, remote request or on-disk game slot.
async function book(t,route) {
  const db = new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const slot = 'test_margin_v4'
  const parent = await fixture(route,slot)
  const row = {revision:1,content:JSON.stringify(parent)}
  const {key} = derive(slot,parent)
  const books = shelf(db)
  const window = 'installed_' + route
  let handle
  attachContinuation({post:(path,fn)=>{
    assert.equal(path,'/month')
    handle=fn
  }},{
    db,port:47847,test:true,
    latest:{get:id=>id===slot ? row : null},
    owns:(id,owner)=>id===slot && owner===window,
    enabled:()=>false, remote:()=>assert.fail('Unexpected remote request')
  })
  let page
  async function send(op,value='',expected=200) {
    const body = {op,slot,window,parent:row.revision,rev:page?.rev,value}
    const res = {code:200,status(n){this.code=n;return this},set(){},
      sendStatus(n){this.code=n},json(payload){this.payload=payload}}
    await handle({headers:{host:'127.0.0.1:47847'},body},res)
    assert.equal(res.code,expected,res.payload?.error || op+' '+value)
    if (expected===200) page=res.payload.month
    return page
  }
  await send('open')
  return {send,get page(){return page},state:()=>books.read(key).state}
}

const plans = {
  public:{ending:'official',steps:{15:'statistics',21:'crew',22:'case',29:'muster'}},
  private:{ending:'society',steps:{11:'abstract',24:'original',27:'inspect',29:'witness'}},
  echo:{ending:'ordinary',steps:{}}
}
for (const route of routes) test('从真实首卷读到交接日，正文、开篇与结局跟随安装稿 · '+route,async t=>{
  const {steps,ending}=plans[route]
  const b=await book(t,route)
  const intro=copy.opening?.[route] ?? opening[route]
  assert.ok(b.page.scene.includes(intro))
  assert.ok(b.page.journal.some(line=>line.includes(intro)))
  for(const day of days){
    const expected=copy.days?.[day] ?? calendar[day]
    const page=b.page
    assert.equal(page.day,day)
    assert.equal(page.route,route)
    assert.equal(page.title,expected.title)
    assert.equal(page.question,expected.question)
    // The service may prefix a receipt or the latest delivered letter.
    assert.ok(page.scene.includes(expected.scene),'Missing day '+day)
    if(day>4) assert.ok(!page.scene.includes(intro))
    if(route!=='public') assert.doesNotMatch(JSON.stringify(page),/爱德华|以利亚|Edward|Elijah/i)
    const id=steps[day] ?? 'wait'
    assert.ok(page.actions.some(a=>a.id===id),'Unavailable '+id+' on day '+day)
    await b.send('act',id)
  }
  assert.equal(b.page.ending,ending)
  assert.equal(b.page.scene,finalText(ending))
  assert.deepEqual(b.page.actions,[])
  const reopened=await b.send('open')
  assert.equal(reopened.scene,finalText(ending))
  assert.equal(b.state().ending,ending)
})

test('另四种终卷也读取对应结尾，提早断联不会附上月底的文字',()=>{
  for (const [id,trigger,day] of [['cult','expose',22],['morrow','monopoly',20],['refusal','burn',5],['death','death',5]]) {
    let s=start({route:'private',ink:3,trust:{}},copy)
    if(day===5) s=step(s,'ink',copy)
    for(let d=4;d<day;d++) s=step(s,'wait',copy)
    if(day===5) s=step(s,'ink',copy)
    s=step(s,trigger,copy)
    for(let d=day+1;d<=30 && !s.ending;d++) s=step(s,'wait',copy)
    const page=present(s,copy)
    assert.equal(page.ending,id)
    assert.equal(page.scene,finalText(id))
    assert.equal(page.day,day===5 ? 5 : 30)
  }
})

test('九轮转信均经真实熟人，转交占用当天，次日复信且本轮不再受理',async t=>{
  const cast=new Map(population().map(p=>[p.id,p]))
  const b=await book(t,'private')
  const received=new Set()
  for(let i=0;i<9;i++){
    const s=b.state()
    assert.equal(s.day,4+3*i)
    const path=pathAt(s)
    assert.equal(path?.index,i)
    const {from,via,to,title,reply,kind}=path
    assert.ok(cast.get(from).relations.includes(via.id))
    assert.ok(cast.get(via.id).relations.includes(to))
    const asked=await b.send('ask',title)
    assert.equal(asked.offer.id,'via-'+i)
    assert.ok(asked.offer.text.includes(via.name))
    assert.ok(!asked.journal.some(line=>line.includes(reply)))
    assert.deepEqual(b.state(),s)
    const next=await b.send('act',asked.offer.action.id)
    const after=b.state()
    assert.equal(next.day,s.day+1)
    const letters=next.journal.filter(line=>line.includes(reply))
    assert.equal(letters.length,1)
    assert.ok(letters[0].startsWith(next.date+' '+next.time))
    received.add(reply)
    assert.equal(after.checks-s.checks,Number(kind==='check'))
    assert.equal(after.help-s.help,Number(kind==='care'))
    assert.equal(pathAt(after),undefined)
    assert.ok(!present(after,copy).offers.some(o=>o.id===asked.offer.id))
    for(const id of [from,to]){
      const blocked=structuredClone(s)
      blocked.seed.trust[id]=-2
      assert.equal(pathAt(blocked),undefined)
    }
    await b.send('act','wait')
    assert.equal(pathAt(b.state()),undefined)
    if(i<8) await b.send('act','wait')
  }
  assert.equal(received.size,9)
  assert.equal(b.page.day,30)
  assert.equal(b.state().acceptedLeads.length,9)
})

test('每日来件随时段失效，未办的转信只留到本轮末日',async t=>{
  const b=await book(t,'private')
  for(const day of days){
    const current=b.state()
    const offers=present(current,copy).offers
    const via=offers.filter(o=>o.id.startsWith('via-'))
    const index=Math.floor((day-4)/3)
    assert.deepEqual(via.map(o=>o.id),day===30?[]:['via-'+index])
    const daily=offers.filter(o=>!o.id.startsWith('via-'))
    assert.ok(daily.length>=2)
    const morning=await b.send('ask',daily[0].title)
    assert.equal(morning.offer.id,daily[0].id)
    const ticket=morning.offer.action.id
    const late=await b.send('act',day===30?'observe':'serve')
    assert.equal(late.day,day)
    assert.notEqual(late.time,morning.time)
    await b.send('act',ticket,422)
    const proposal=await b.send('ask',daily[1].title)
    assert.equal(proposal.offer.id,daily[1].id)
    const next=await b.send('act','wait')
    assert.equal(next.day,Math.min(day+1,30))
    const saved=b.state()
    if(day<30) await b.send('act',proposal.offer.action.id,422)
    assert.deepEqual(b.state(),saved)
    for(const o of daily) assert.throws(()=>step(saved,o.action.id,copy))
    if(via.length && (day===29 || (day-4)%3===2))
      assert.throws(()=>step(saved,via[0].action.id,copy))
  }
  assert.equal(b.page.ending,'ordinary')
})
