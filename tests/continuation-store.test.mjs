import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {fixture} from '../experiments/continuation/fixtures.mjs'
import {derive} from '../world/continuation/bridge.mjs'
import {shelf} from '../world/continuation/store.mjs'
import {bookshelf} from '../world/bookmarks.mjs'
import {at} from '../world/clock.mjs'
import {councilAction} from '../world/council.mjs'
import {command,create,openBook,settle,stops} from '../world/watch.mjs'

const slot='test_margin_v4'
const day=(seed,n=4)=>({seed,day:n,ending:'',history:[],extra:{time:'07:20',entries:[]}})
function memoryDB(t){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 return db
}

test('三份样卷按原版指令结案，只带走指定的数字、标志和编号',async t=>{
 const fetch=t.mock.method(globalThis,'fetch',()=>{throw Error('样卷不应联网。')})
 for(const [route,delivery,ink] of [['public','accepted',1],['private','absent',3],['echo','refused',2]]){
  const w=await fixture(route)
  const before=structuredClone(w)
  const {key,seed}=derive(slot,w)
  assert.equal(w.turn,8)
  assert.equal(w.clock.nowMs,at(7,20,3))
  assert.deepEqual(w,before)
  assert.deepEqual(derive(slot,JSON.parse(JSON.stringify(w))),{key,seed})
  assert.deepEqual(seed,{
   route,delivery,ink,signed:route==='echo'?[]:['lin'],secret:route!=='echo',
   marks:['wax','tide','number'],aid:false,lost:{lin:4,otto:9,nora:3},
   trust:Object.fromEntries(w.people.map(p=>[p.id,p.trust]))
  })
  assert.ok(key.startsWith(slot+':'+w.work.branchId+':'))
  assert.doesNotMatch(JSON.stringify({key,seed}),/爱德华|以利亚|档案馆|聊天|工资单/)
  seed.signed.push('otto')
  seed.marks.pop()
  seed.trust.lin=999
  assert.deepEqual(w,before)
  const replay=derive(slot,await fixture(route))
  assert.notEqual(replay.key,key)
  assert.deepEqual(replay.seed,derive(slot,w).seed)
 }
 assert.equal(fetch.mock.callCount(),0)
})

test('普通卷自然走完可接续，分卷错配、未封卷、伪造裁决或损坏凭据一律拒收',async()=>{
 const idle=create('margin_v4')
 assert.throws(()=>derive('margin_v4',idle),/封卷/)
 await settle(idle,at(7,20,3))
 assert.equal(derive('margin_v4',idle).seed.route,'echo')
 assert.deepEqual(derive('margin_v4',idle).seed.marks,[])
 const w=await fixture('public')
 assert.throws(()=>derive('margin_v4',w),/分卷/)
 for(const bad of ['test_margin_v4_tide','margin_v4_works','margin_v4_councilD','margin_v3','margin_v4_councilB']){
  assert.throws(()=>derive(bad,{...w,watch:{...w.watch,studySlot:bad}}),/分卷/)
 }
 for(const change of [
  x=>x.clock.nowMs--,x=>x.clock.done.pop(),x=>x.turn--,x=>x.margin.branch='other',
  x=>x.margin.rounds[0].atMs++,x=>x.act.delivery='absent',
  x=>x.agency.ledger.branch='other',x=>x.work.chapters[0].branchId='other',
  x=>x.verdict.route='private',x=>x.verdict.proof=false,x=>x.signed.push('nora'),
  x=>x.act.ink=-1,x=>x.people[0].trust='私信',x=>x.watch.marks.push('私信'),
  x=>x.people.find(p=>p.id==='nora').marginLoss=-1
 ]){
  const copy=structuredClone(w)
  change(copy)
  assert.throws(()=>derive(slot,copy))
 }
 const original=derive(slot,w)
 w.ending={afterword:'另写的尾声'}
 w.chat.push({q:'仅限本人查阅'})
 assert.deepEqual(derive(slot,w),original)
 delete w.act.delivery
 assert.equal(derive(slot,w).seed.delivery,'unknown')
})

test('会商卷只继承已垫付的接济，同一父卷重选公开、闭门或错过点名各有独立续篇',async t=>{
 const id=slot+'_councilA'
 const w=await openBook(id)
 const act=mode=>councilAction(w,{type:'council',mode},settle)
 await act('index')
 await command(w,{type:'travel',where:'post'})
 const noAid=structuredClone(w)
 await act('help')
 for(const game of [w,noAid]){
  await command(game,{type:'travel',where:'chapel'})
  await command(game,{type:'advance',choice:0})
  await command(game,{type:'travel',where:'desk'})
 }
 const store=shelf(memoryDB(t))
 const keys=[]
 for(const [route,cmd] of [
  ['public',{type:'advance',choice:1}],['private',{type:'advance',choice:0}],['echo',{type:'chime',until:'chapter8'}]
 ]){
  const branch=structuredClone(w)
  await command(branch,cmd)
  const {key,seed}=derive(id,branch)
  assert.equal(seed.route,route)
  assert.equal(seed.aid,true)
  keys.push(key)
  const first=store.open(key,day(seed))
  store.commit(key,first.rev,day(seed,5+keys.length))
 }
 assert.equal(new Set(keys).size,3)
 assert.deepEqual(keys.map(key=>store.read(key).state.day),[6,7,8])
 await command(noAid,{type:'advance',choice:1})
 const unpaid=derive(id,noAid)
 assert.equal(unpaid.seed.aid,false)
 assert.equal(unpaid.seed.lost.otto,store.read(keys[0]).state.seed.lost.otto+1)
 assert.ok(!keys.includes(unpaid.key))
 for(const letter of ['B','C']){
  const other=slot+'_council'+letter
  const game=await fixture('public',other)
  assert.equal(derive(other,game).seed.route,'public')
  assert.throws(()=>derive(id,game))
 }
})

test('同卷重入及手动存读、覆盖、连续撤回不改动原三日进度、怀表或书签',async t=>{
 const db=memoryDB(t)
 const w=await fixture('private')
 db.exec(`CREATE TABLE timeline(slot TEXT,revision INTEGER,content TEXT);
  CREATE TABLE town_clock(slot TEXT PRIMARY KEY,revision INTEGER,ms INTEGER)`)
 db.prepare('INSERT INTO timeline VALUES(?,?,?)').run(slot,37,JSON.stringify(w))
 db.prepare('INSERT INTO town_clock VALUES(?,?,?)').run(slot,37,w.clock.nowMs)
 const books=bookshelf(db,stops)
 books.commit(slot,w,w,{type:'bookmark',id:'hand1'})
 const snapshot=()=>['timeline','town_clock','watch_bookmarks'].map(name=>db.prepare('SELECT * FROM '+name).all())
 const original=snapshot()
 const {key,seed}=derive(slot,w)
 const s=shelf(db)
 const d4=day(seed),d5=day(seed,5),d30={...day(seed,30),ending:'ordinary'}
 const first=s.open(key,d4)
 assert.deepEqual(first,{rev:1,state:d4,canLoad:false,canUndo:false,saveDay:0})
 first.state.extra.entries.push('未提交的变更')
 assert.deepEqual(s.read(key).state,d4)
 assert.throws(()=>s.undo(key,1),/上一步/)
 assert.throws(()=>s.load(key,1),/手动存档/)
 assert.equal(s.save(key,1).saveDay,4)
 const later=s.commit(key,2,d5)
 assert.deepEqual(shelf(db).open(key,d4),later)
 assert.equal(s.save(key,3).saveDay,5)
 const restored=s.undo(key,4)
 assert.equal(restored.saveDay,4)
 assert.deepEqual(restored.state,d5)
 assert.equal(s.commit(key,5,d30).state.ending,'ordinary')
 assert.deepEqual(s.load(key,6).state,d4)
 assert.deepEqual(s.undo(key,7).state,d30)
 assert.deepEqual(s.undo(key,8).state,d5)
 assert.deepEqual(s.undo(key,9).state,d4)
 assert.deepEqual(s.undo(key,10),{rev:11,state:d4,canLoad:false,canUndo:false,saveDay:0})
 assert.deepEqual(snapshot(),original)
})

test('并发修订、错卷提交和非 JSON 状态不会覆盖有效记录',t=>{
 const db=memoryDB(t),a=shelf(db),b=shelf(db)
 const key='sample:v1:public',init=day({route:'public'}),other=day({route:'echo'})
 const seen=a.open(key,init)
 assert.deepEqual(b.open(key,init),seen)
 const current=a.commit(key,seen.rev,day(init.seed,5))
 for(const action of ['save','load','undo','commit']){
  assert.throws(()=>b[action](key,seen.rev,init),/已更新/)
 }
 assert.throws(()=>a.read('absent'))
 assert.throws(()=>b.open(key,other),/不符/)
 assert.throws(()=>b.commit(key,current.rev,other),/不符/)
 const cyclic={...init}
 cyclic.self=cyclic
 for(const state of [{...init,day:31},{...init,history:{}},{...init,n:Infinity},{...init,n:1n},cyclic])
  assert.throws(()=>a.commit(key,current.rev,state))
 assert.deepEqual(b.read(key),current)
 assert.equal(b.undo(key,current.rev).rev,3)
 assert.throws(()=>a.save(key,seen.rev),/已更新/)
 assert.equal(b.read(key).state.day,4)
 // Force a second writer between the first client's read and insert.
 const slow={...init,toJSON(){b.save(key,3);return day(init.seed,7)}}
 assert.throws(()=>a.commit(key,3,slow),/已更新/)
 assert.equal(a.read(key).rev,4)
 assert.equal(a.read(key).saveDay,4)
 assert.throws(()=>a.commit(key,4,{...init,toJSON:()=>other}),/不符/)
 db.exec('BEGIN IMMEDIATE')
 assert.equal(b.commit(key,4,day(init.seed,8)).state.day,8)
 db.exec('ROLLBACK')
 assert.equal(a.read(key).rev,4)
})

test('坏手动页不可读入，当前页损坏、版本不符或混入别卷时禁止重建覆盖',t=>{
 const db=memoryDB(t),s=shelf(db),init=day({route:'echo'})
 for(const key of ['one','two']){
  s.open(key,init)
  s.save(key,1)
  s.commit(key,2,day(init.seed,5))
 }
 db.exec("UPDATE continuation_pages SET content='{' WHERE book='one' AND rev=1")
 const live=s.read('one')
 assert.equal(live.state.day,5)
 assert.equal(live.canLoad,false)
 assert.throws(()=>s.load('one',live.rev),/手动存档/)
 assert.deepEqual(s.read('one'),live)
 db.exec("UPDATE continuation_pages SET digest=(SELECT digest FROM continuation_pages WHERE book='two' AND rev=3) WHERE book='one' AND rev=3")
 assert.throws(()=>s.read('one'),/损坏/)
 assert.throws(()=>s.open('one',init),/损坏/)
 assert.throws(()=>s.commit('one',3,init),/损坏/)
 assert.equal(s.read('two').state.day,5)
 db.exec("UPDATE continuation_pages SET version=2 WHERE book='two' AND rev=3")
 assert.throws(()=>s.open('two',init),/版本/)
 assert.equal(db.prepare('SELECT count(*) AS n FROM continuation_pages').get().n,6)
})
