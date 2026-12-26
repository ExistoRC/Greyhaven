import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {bookshelf} from '../world/bookmarks.mjs'
import {prepareTalk,resolveTalk} from '../world/deliberation.mjs'
import {create,view,command,settle,boundary,action,stops} from '../world/watch.mjs'
import {at,MINUTE} from '../world/schedule.mjs'
import {validRegister} from '../world/first-watch/records.mjs'
import {recordOf,afterTable,closeAt,lastSeat,supper,dueReply} from '../world/first-watch/friend-ledger.mjs'
import {friendsMenu,lines,resolveTable} from '../world/first-watch/old-friends.mjs'
import {derive} from '../world/continuation/bridge.mjs'
import {start} from '../world/continuation/engine.mjs'

const slot='test_margin_v4'
const doIt=(w,type,props={})=>command(w,{type,...props})
const feet=w=>({x:w.watch.pos[0],z:w.watch.pos[1]})
const play=(w,op)=>doIt(w,'friends',{op,...feet(w)})
const travel=(w,where)=>doIt(w,'travel',{where})
const read=w=>view(w).folio.friends
const ops=w=>friendsMenu(w).map(x=>x.op)
const accept=w=>doIt(w,'folio',{op:'accept',id:'table'})
const speak=(w,id,text)=>doIt(w,'talk',{id,text})
const snapshots=new Map()
async function office(early=true){
 if(!snapshots.has(early)){
  const w=create(slot)
  for(const part of ['wax','tide','number'])await doIt(w,'letter',{...feet(w),part})
  await settle(w,boundary(w).atMs)
  await doIt(w,'infer',{answer:'void'})
  await doIt(w,'advance',{choice:early?0:1})
  await doIt(w,'wait',{until:'seal'})
  await settle(w,early?at(10,26):at(16,20))
  if(early){
   await doIt(w,'respond',{eventId:w.visit.id,choice:'listen'})
   await speak(w,'martha',view(w).people.find(p=>p.id==='martha').options.find(t=>t.includes('只核公账')))
  }
  snapshots.set(early,w)
 }
 return structuredClone(snapshots.get(early))
}
async function two(){
 if(!snapshots.has('two')){
  const w=await office()
  await accept(w)
  await play(w,'apron')
  await travel(w,'inn')
  await settle(w,at(11))
  await play(w,'host')
  await settle(w,at(12,50))
  await play(w,'worker')
  snapshots.set('two',w)
 }
 return structuredClone(snapshots.get('two'))
}
const copy=async w=>{await travel(w,'desk');await play(w,'book');await play(w,'back');await travel(w,'inn')}

test('Old Friends • opt-in only, both deliveries and older registers',async()=>{
 const fresh=create(slot)
 await assert.rejects(accept(fresh))
 assert(!read(fresh).table)
 for(const early of [true,false]){
  const w=await office(early)
  assert.equal(view(w).folio.tasks.find(t=>t.id==='table').list,'G')
  assert(!recordOf(w))
  assert(validRegister(w))
  await accept(w)
  await assert.rejects(accept(w))
  const f=view(w).folio
  assert.equal(f.tracked,'table')
  assert.equal(f.tasks.find(t=>t.id==='table').list,'J')
  assert(!JSON.stringify(f.friends).includes(lines.host[3]))
  assert.deepEqual(f.friends.table.pairs,[])
  if(!early)await assert.rejects(play(w,'apron'))
  await settle(w,closeAt)
  assert.equal(afterTable(recordOf(w)),'shut')
  assert(validRegister(w))
 }
})

test('Old Friends • no invisible shift, remote interview, stale choice or forged order',async()=>{
 const w=await office()
 await accept(w)
 const before=structuredClone(recordOf(w))
 await assert.rejects(play(w,'host'))
 assert.deepEqual(recordOf(w),before)
 for(const props of [{time:1},{id:'r139'},{op:'signed'},{op:'secret'},{q:'rewrite'}]){
  assert(!action.safeParse({type:'friends',op:'worker',...feet(w),...props}).success)
 }
 await travel(w,'inn')
 await assert.rejects(play(w,'host'))
 await settle(w,at(11))
 await play(w,'host')
 await assert.rejects(play(w,'host'))
 await assert.rejects(play(w,'ink'))
 assert.equal(boundary(w).kind,'tableWorker')
 assert(!ops(w).includes('worker'))
 assert.equal(read(w).table.pairs[0].sides.length,1)
 assert(!JSON.stringify(read(w)).includes(lines.worker[3]))
 await settle(w,at(12,50))
 const visible=view(w).people.filter(p=>p.id==='r139')
 assert.equal(visible.length,1)
 assert(visible[0].journey&&visible[0].options.length)
 await settle(w,at(17,58))
 await assert.rejects(play(w,'worker'))
 await settle(w,at(18))
 assert(!view(w).people.some(p=>p.id==='r139'))
 assert(!ops(w).includes('worker'))
 assert.equal(boundary(w).atMs,at(18,10))
 await settle(w,at(18,10))
 await play(w,'worker')
 assert.equal(read(w).table.pairs[0].sides.length,2)
 assert(validRegister(w))
})

test('Old Friends • two voices, reverse side, paid time and late receipt, never a forced signature',async()=>{
 const w=await two(),ink=w.act.ink
 await play(w,'coin')
 await play(w,'ferry')
 assert.deepEqual(read(w).table.pairs.map(r=>r.year),['1871','1856','1847'])
 await assert.rejects(play(w,'back'))
 await assert.rejects(play(w,'book'))
 await copy(w)
 assert.equal(w.act.ink,ink)
 await assert.rejects(play(w,'ink'))
 assert(!ops(w).includes('correct'))
 await play(w,'sent')
 assert.equal(boundary(w).atMs,w.clock.nowMs+5*MINUTE)
 assert.equal(boundary(w).kind,'tableReply')
 assert(!recordOf(w).reply&&!recordOf(w).signed)
 await assert.rejects(play(w,'promise'))
 const before=boundary(w).atMs
 await settle(w,before-1)
 assert(!recordOf(w).reply)
 assert((await settle(w,before)).some(e=>e.kind==='tableReply'))
 assert(recordOf(w).reply&&!recordOf(w).signed)
 await play(w,'correct')
 assert(validRegister(w))
 const idle=structuredClone(w)
 const events=await settle(w,closeAt+MINUTE)
 assert.deepEqual(events.filter(e=>e.kind.startsWith('table')).map(e=>e.kind),['tableReply','tableEnd'])
 assert.equal(afterTable(recordOf(w)),'paid')
 assert(validRegister(w))
 assert.equal(view(w).folio.tasks.find(x=>x.id==='table').status,'done')
 const count=w.events.length
 resolveTable(w)
 assert.equal(w.events.length,count)
 await settle(idle,boundary(idle).atMs)
 await settle(idle,closeAt)
 assert.deepEqual(recordOf(w),recordOf(idle))
 for(const [id,other] of [['grace','r139'],['r139','grace']]){
  const links=x=>x.people.find(p=>p.id===id).relations
  assert.equal(links(w)[0],other)
  assert.deepEqual(links(w),links(idle))
  assert.equal(links(w).filter(x=>x===other).length,1)
 }
 assert.deepEqual(w.signed,[])
 assert(!w.hasName)
})

test('Old Friends • moving a seal spends actual ink and can be refused',async()=>{
 const w=await two()
 const ink=w.act.ink,salt=w.margin.attention,t=w.clock.nowMs
 for(const patch of [{attention:2},{surrendered:true}]){
  const refused=structuredClone(w)
  Object.assign(refused.margin,patch)
  await assert.rejects(play(refused,'ink'))
  assert.equal(refused.act.ink,ink)
 }
 const dry=structuredClone(w)
 dry.act.ink=0
 await assert.rejects(play(dry,'ink'))
 await play(w,'ink')
 assert.equal(w.act.ink,ink-1)
 assert.equal(w.margin.attention,salt+1)
 assert.equal(w.clock.nowMs,t+2*MINUTE)
 assert.equal(read(w).table.paper,'seal')
 await assert.rejects(play(w,'ink'))
 await play(w,'back')
 await play(w,'sent')
 await settle(w,closeAt)
 assert.equal(afterTable(recordOf(w)),'declined')
 assert.equal(view(w).folio.tasks.find(x=>x.id==='table').status,'lost')
 assert(validRegister(w))
})

test('Old Friends • her own breaks count and the window really closes',async()=>{
 assert.equal(dueReply(at(17,55)),at(18,15))
 assert.equal(dueReply(at(21,8)),at(12,55,1))
 assert.equal(dueReply(at(20,13,1)),0)
 assert.equal(dueReply(at(20,13,1)-1),lastSeat-1)
 assert.equal(dueReply(at(20,25,1)),0)
 const late=await office()
 await settle(late,at(20,0,1))
 await assert.rejects(accept(late))
 const w=await two()
 await play(w,'promise')
 await assert.rejects(play(w,'covered'))
 const lost=structuredClone(w)
 const before=w.people.find(p=>p.id==='grace').relations.slice()
 await settle(w,supper)
 await assert.rejects(play(w,'ink'))
 const absent=structuredClone(w)
 await travel(absent,'desk')
 await assert.rejects(play(absent,'covered'))
 await play(w,'covered')
 assert.equal(w.clock.nowMs,supper+12*MINUTE)
 await settle(w,closeAt)
 assert.equal(afterTable(recordOf(w)),'helped')
 assert(!recordOf(w).signed)
 assert.deepEqual(w.people.find(p=>p.id==='grace').relations,before)
 await settle(lost,lastSeat)
 await assert.rejects(play(lost,'covered'))
 await settle(lost,closeAt)
 assert.equal(afterTable(recordOf(lost)),'missed')
 assert(validRegister(w)&&validRegister(lost))
})

test('Old Friends • individual recall survives twelve unrelated lines, hides unseen details',async()=>{
 const w=await two()
 const hidden='not for the player'
 w.people.find(p=>p.id==='r139').privateNote=hidden
 for(let i=0;i<16;i++)w.chat.push({id:'grace',q:'?',a:String(i)})
 const panel=read(w)
 assert(!view(w).chat.some(x=>x.id==='r139'))
 assert(panel.cards.find(p=>p.id==='r139').history.some(h=>h.q===lines.worker[2]))
 assert(!JSON.stringify(panel).includes(hidden))
 assert(!JSON.stringify(panel).includes(lines.slip[3]))
 assert(!JSON.stringify(panel).includes(lines.coin[3]))
})

test('Old Friends • the foreman offers a different way to notice the omission, no roll-call shortcut',async()=>{
 const w=await two()
 await copy(w)
 await assert.rejects(play(w,'slip'))
 await settle(w,at(8,10,1))
 await play(w,'slip')
 await travel(w,'mine')
 await play(w,'foreman')
 assert(!w.hasName&&!w.signed.length)
 await travel(w,'inn')
 assert(ops(w).includes('correct')&&!ops(w).includes('sent'))
 await play(w,'correct')
 await settle(w,closeAt)
 assert.equal(afterTable(recordOf(w)),'paid')
 assert(validRegister(w))
 for(const edits of [{version:14},{branch:'stale'},{extra:true},{worker:at(18)},{signed:at(15)},{ink:at(13)},{foreman:at(12)},{promise:at(14)},{end:1}]){
  const corrupt=structuredClone(w)
  Object.assign(recordOf(corrupt),edits)
  assert(!validRegister(corrupt),JSON.stringify(edits))
 }
})

test('Old Friends • after a refusal, follow-ups use only the speaker’s own memory in both languages',async()=>{
 const w=await two()
 const query=(id,text,lang='zh-Hans')=>({id,text,lang,free:true})
 const brief=(id,q)=>prepareTalk(w,query(id,q)).packet.context.knowledge.filter(k=>k.id.startsWith('table-')).map(k=>k.id)
 assert.deepEqual(brief('grace','汤钱'),['table-host'])
 assert.deepEqual(brief('r139','汤钱'),['table-worker'])
 const old=structuredClone(recordOf(w))
 await doIt(w,'talk',query('r139','Why do you still work here?','en'))
 assert.match(w.chat.at(-1).a,/docks/i)
 assert.equal(read(w).cards.find(c=>c.id==='r139').history.at(-1).asked,'为什么还在这家酒馆干活？')
 await doIt(w,'talk',query('r139','为什么还在这家酒馆干活？'))
 assert.match(w.chat.at(-1).a,/码头裁/)
 assert.deepEqual(recordOf(w),old)
 await copy(w)
 await play(w,'sent')
 const first=prepareTalk(w,query('r139','这张收据有什么不对？'))
 assert(!JSON.stringify(first.packet.context).includes('亲手退回'))
 await settle(w,boundary(w).atMs)
 assert(brief('r139','收据').includes('table-returned'))
 await doIt(w,'talk',query('r139','退回收据，您是怎么想的？'))
 assert.match(w.chat.at(-1).a,/每个字都对/)
 const job=prepareTalk(w,query('r139','Why return the receipt?','en'))
 assert.equal(await resolveTalk(w,job,null),'fallback')
 assert.match(w.chat.at(-1).a,/Every word was true/)
 assert(!recordOf(w).correct&&!recordOf(w).signed)
 await play(w,'correct')
 await settle(w,boundary(w).atMs)
 await doIt(w,'talk',query('r139','为什么肯接晚班了？'))
 assert.match(w.chat.at(-1).a,/十二分钟/)
 assert(brief('grace','晚班').includes('table-signed'))
 await travel(w,'desk')
 assert.deepEqual(brief('lin','她的晚班呢？'),[])
})

test('Old Friends • a manual bookmark holds a pending reply, a risk bookmark precedes the promise',async()=>{
 const w=await two()
 const db=new DatabaseSync(':memory:')
 try{
  db.exec('create table timeline(slot text,revision integer,content text)')
  const shelf=bookshelf(db,stops)
  const restore=id=>shelf.restore(slot,shelf.all(slot).find(r=>r.id===id))
  await copy(w)
  const previous=structuredClone(w)
  await play(w,'sent')
  shelf.commit(slot,previous,w,{type:'friends',op:'sent'})
  assert(!recordOf(restore('risk')).sent)
  shelf.commit(slot,w,w,{type:'bookmark',id:'hand1'})
  const restored=restore('hand1')
  assert(!recordOf(restored).reply)
  await doIt(restored,'chime',{until:'tableReply'})
  assert(recordOf(restored).reply)
  assert(!recordOf(restore('hand1')).reply)
  const prior=structuredClone(restored)
  await play(restored,'promise')
  shelf.commit(slot,prior,restored,{type:'friends',op:'promise'})
  assert(ops(restore('risk')).includes('correct'))
  const invalid=structuredClone(w)
  recordOf(invalid).branch='other'
  shelf.commit(slot,invalid,invalid,{type:'bookmark',id:'hand2'})
  assert.throws(()=>restore('hand2'))
  assert(validRegister(restored))
 }finally{db.close()}
})

test('Old Friends • automatic chapter jumps, the three-day verdict and one discreet fourth-day consequence',async()=>{
 const w=await two()
 await copy(w)
 await play(w,'sent')
 await settle(w,boundary(w).atMs)
 await play(w,'correct')
 await travel(w,'desk')
 await speak(w,'lin','愿意替我核实工钱吗？')
 await doIt(w,'ledger',{shares:13})
 await settle(w,at(10,0,1))
 assert(recordOf(w).signed)
 await travel(w,'chapel')
 await speak(w,'hermann','为什么每年都要点名？')
 await travel(w,'inn')
 await speak(w,'grace','汤是给谁的？')
 await travel(w,'desk')
 await settle(w,at(10,0,2))
 await doIt(w,'advance',{choice:0})
 await doIt(w,'advance',{choice:0})
 assert.equal(w.verdict.route,'private')
 assert(view(w).tableAfter.includes('有薪'))
 const {seed}=derive(slot,w)
 assert.equal(seed.table,'paid')
 assert(!JSON.stringify(seed).includes('克莱尔'))
 assert(JSON.stringify(start(seed).journal).includes('北堤寄来'))
 delete recordOf(w).signed
 assert.throws(()=>derive(slot,w))
})
