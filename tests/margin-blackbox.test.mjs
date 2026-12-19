import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {z} from 'zod'
import * as watch from '../world/watch.mjs'
import {attachTown} from '../world/town-service.mjs'
import {agencyView,agencyAction,opportunities,commitDecision} from '../world/agency.mjs'
import {actorContext} from '../world/worldbook.mjs'
import {at,MINUTE} from '../world/schedule.mjs'

// Drive the same menus and timers as the client. No direct calls into margin.mjs,
// hand-set story flags, network requests, or files from a player's slot.
const {create,view,command,boundary,settle}=watch
const reload=w=>JSON.parse(JSON.stringify(w))
const page=w=>view(w).margin
const ids=w=>page(w).actions.map(a=>a.id)
const move=(w,op,stamp=page(w).stamp)=>command(w,{type:'margin',op,stamp})
const go=(w,where)=>command(w,{type:'travel',where})
const next=(w,choice)=>command(w,{type:'advance',choice})
const chime=(w,until)=>command(w,{type:'chime',until})
const bellEntries=w=>page(w).history.filter(row=>/^(亲见|回条) · /.test(row.title))
const notes=w=>page(w).history.map(row=>row.title+' '+row.text).join('\n')
const losses=w=>page(w).history.filter(row=>/的工钱联|当面说/.test(row.title))
 .map(row=>Number(row.text.match(/少领了(\d+)便士/)?.[1]??0))
const days=[
 {open:at(9,21),bell:at(17,30),office:'hall',street:'market',item:'铅字印样',secret:'湿指印',quote:'那个格子'},
 {open:at(8,10,1),bell:at(15,30,1),office:'mine',street:'pier',item:'雾航测标图',secret:'湿指印一寸寸',quote:'船上的人'},
 {open:at(10,0,2),bell:at(20,30,2),office:'chapel',street:'gate',item:'试铃封套',secret:'蜡缝里',quote:'把火再添'}
]
const end=at(7,20,3)
async function start(edition){
 const w=create()
 await move(w,'v'+edition)
 return w
}
async function reject(w,op,stamp){
 const before=JSON.stringify(w)
 await assert.rejects(move(w,op,stamp))
 assert.equal(JSON.stringify(w)===before,true,'拒绝后时钟、资源和记录应原封不动')
}

test('旧卷不追认过去的交接，选版不扣时、不串卷，重开才可另选',async()=>{
 const original=create()
 assert.equal(page(original).edition,0)
 assert.deepEqual(ids(original).sort(),['v1','v2','v3'])
 await reject(original,'divert')
 await reject(original,'v4')
 await reject(original,'v3',page(create()).stamp)
 const w=reload(original)
 await settle(w,days[0].bell)
 assert.equal(page(w).edition,0)
 assert.deepEqual(page(w).history,[])
 const old=page(w).stamp
 await move(w,'v2')
 assert.equal(view(w).nowMs,days[0].bell)
 assert.equal(view(w).ink,3)
 assert.deepEqual(ids(w),[])
 await reject(w,'v2',old)
 await reject(w,'v3')
 await reject(w,'divert')
 await settle(w,days[1].open-1)
 assert.deepEqual(ids(w),[])
 await settle(w,days[1].open)
 assert(ids(w).includes('divert'))
 await settle(w,end)
 assert.equal(bellEntries(w).length,2)
 assert.doesNotMatch(JSON.stringify(page(w)),/铅字印样/)
 assert(page(w).closed)
 await reject(w,'v1')
 const fresh=await command(w,{type:'restart'})
 assert.equal(page(fresh).edition,0)
 assert.deepEqual(page(fresh).history,[])
 await reject(fresh,'v2',old)
})

for(const edition of [1,2,3]){
 test('第'+edition+'版 · 同日只写一次，三天共用主线三滴墨，读档不能重借',async()=>{
  let w=await start(edition)
  for(const [i,{open,bell,street}] of days.entries()){
   await settle(w,open)
   assert.equal(page(w).edition,edition)
   assert(ids(w).includes('divert'))
   if(edition===3&&i===0){
    await go(w,'chapel')
    await move(w,'ward')
    assert.equal(view(w).nowMs,open+5*MINUTE)
   }
   const stamp=page(w).stamp,startMs=view(w).nowMs
   await move(w,'divert')
   assert.equal(view(w).nowMs,startMs+2*MINUTE)
   assert.equal(view(w).ink,2-i)
   w=reload(w)
   await reject(w,'divert',stamp)
   await reject(w,'divert')
   await go(w,street)
   await settle(w,bell-1)
   assert.equal(bellEntries(w).length,i)
   assert.equal(boundary(w).kind,'marginBell')
   const before=reload(w)
   await chime(w,'marginBell')
   const due=await settle(before,bell)
   assert.equal(due.filter(e=>e.kind==='marginBell').length,1)
   assert.deepEqual(page(before),page(w))
   assert.equal(view(w).nowMs,bell)
   assert.equal(bellEntries(w).length,i+1)
   assert.match(bellEntries(w).at(-1).title,/^亲见/)
   assert.deepEqual(ids(w),[])
   const again=reload(w)
   assert.deepEqual(await settle(again,bell),[])
   assert.deepEqual(page(again),page(w))
   await reject(again,'divert')
  }
  assert.equal(view(w).ink,0)
  assert(page(w).closed)
  assert.equal(view(w).contacts,0)
  assert.equal(view(w).hasBell,false)
 })

 test('第'+edition+'版 · 直接跳时、停表读档、推进章节与旧指令等待结算相同',async()=>{
  const w=await start(edition)
  let ticking=reload(w)
  const skipping=reload(w)
  const waiting=reload(w)
  const due=await settle(w,end)
  assert.deepEqual(due.filter(e=>e.kind==='marginBell').map(e=>e.atMs),days.map(d=>d.bell))
  for(let n=0;boundary(ticking);n++){
   assert(n<40,'怀表停点反复触发')
   await chime(ticking,boundary(ticking).kind)
   ticking=reload(ticking)
  }
  await settle(skipping,at(16,20))
  for(let i=2;i<7;i++)await next(skipping,1)
  await chime(skipping,'chapter8')
  for(const until of ['seal','knock','receipt',...Array(6).fill('next')]){
   await command(waiting,{type:'wait',until})
  }
  const result=state=>{
   const {margin,ink,events,clues,route,contacts,nowMs}=view(state)
   return {margin,ink,events,clues,route,contacts,nowMs}
  }
  assert.deepEqual(result(ticking),result(w))
  assert.deepEqual(result(skipping),result(w))
  assert.deepEqual(result(waiting),result(w))
  assert.equal(view(w).nowMs,end)
  assert.equal(view(w).ink,3)
  assert.equal(bellEntries(w).length,3)
  assert(page(w).closed)
  assert.equal(boundary(w),null)
  const closed=reload(w)
  await settle(closed,at(18,0,6))
  assert.deepEqual(result(closed),result(w))
 })
}

test('每一处交接按响铃时所在地判定。改址后原地不算目击，远程无私语',async()=>{
 const base=await start(1)
 for(const {bell,office,street,item,secret,quote} of days){
  await settle(base,bell-5*MINUTE)
  for(const diverted of [false,true])for(const where of [office,street,'desk']){
   const w=reload(base)
   if(diverted)await move(w,'divert')
   await go(w,where)
   await settle(w,bell-1)
   const visible=()=>JSON.stringify([page(w),view(w).events,boundary(w)])
   assert(!visible().includes(secret))
   assert(!visible().includes(quote))
   await settle(w,bell)
   const seen=where===(diverted?street:office)
   assert.equal(bellEntries(w).at(-1).title,(seen?'亲见':'回条')+' · '+item)
   assert.equal(visible().includes(secret),seen)
   assert.equal(visible().includes(quote),where===street)
   const levy={hall:3,mine:5,chapel:4}[office]
   assert.equal(losses(w).at(-1),diverted||where===street?0:levy)
   assert.doesNotMatch(JSON.stringify(page(w)),/以利亚|private-door-voice|试铃回条.{0,5}解除|undefined|NaN/)
   assert.equal(view(w).contacts,0)
   assert.equal(view(w).hasBell,false)
  }
 }
})

test('赶路提前一毫秒算亲见，踩点、途中和迟到只给回条',async()=>{
 const startHere=await start(1)
 for(const {bell,office} of days){
  await settle(startHere,bell-2*MINUTE)
  for(const offset of [-1,0,1,MINUTE+1]){
   const w=reload(startHere)
   await settle(w,bell-MINUTE+offset)
   await go(w,office)
   await settle(w,Math.max(bell,view(w).nowMs))
   assert.equal(bellEntries(w).at(-1).title.startsWith('亲见'),offset<0)
  }
 }
})

test('封袋和交接必须留足两分钟，邮袋、寄养簿与改址共享余额',async()=>{
 const base=await start(1)
 for(const deadline of [at(9,41),...days.map(d=>d.bell)]){
  const w=reload(base)
  await settle(w,deadline-2*MINUTE-1)
  const early=reload(w)
  const stamp=page(w).stamp
  await move(early,'divert')
  assert.equal(view(early).nowMs,deadline-1)
  await settle(w,deadline-2*MINUTE)
  assert(!ids(w).includes('divert'))
  await reject(w,'divert',stamp)
  await reject(w,'divert')
 }
 await move(base,'divert')
 const [x,z]=watch.stops.desk
 for(const part of ['wax','tide','number'])await command(base,{type:'letter',x,z,part})
 await chime(base,'copies')
 await command(base,{type:'infer',answer:'void'})
 await next(base,0)
 assert.equal(view(base).ink,1)
 await settle(base,days[1].open)
 assert.equal(view(base).delivery.outcome,'accepted')
 assert.equal(view(base).ink,1)
 const book=reload(base)
 await move(base,'divert')
 await next(base,1)
 assert.equal(view(base).ink,0)
 await assert.rejects(next(base,0))
 assert.equal(view(base).turn,4)
 await next(book,1)
 await next(book,0)
 await next(book,1)
 assert.equal(view(book).ink,0)
 await reject(book,'divert')
})

// Exercise the real request parser, clock checkpoint and transaction. The
// callback is called in-process, so even the test port is never opened.
function service(t,w){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec('CREATE TABLE timeline(slot TEXT,revision INTEGER,content TEXT,PRIMARY KEY(slot,revision))')
 const latest=db.prepare('SELECT * FROM timeline WHERE slot=? ORDER BY revision DESC LIMIT 1')
 const insert=db.prepare('INSERT INTO timeline VALUES (?,?,?)')
 const slot='test_margin'
 insert.run(slot,0,JSON.stringify(w))
 let send,now=0
 const query=z.object({type:z.literal('restart')}).strict()
 attachTown({post(_,cb){send=cb}},{db,latest,insert,port:47929,test:true,remote:null,rules:watch,query,now:()=>now})
 return async (body={},elapsed=0)=>{
  const res={code:200,set(){},status(n){this.code=n;return this},json(v){this.value=v},sendStatus(n){this.code=n}}
  now=elapsed
  await send({headers:{host:'127.0.0.1:47929'},body:{slot,window:'margin_first',elapsed,...body}},res)
  return {code:res.code,...res.value}
 }
}

test('内存值房 · 拨到六十倍，临界按钮撤下，响钟后关闭窗口再读仍只记一次',async t=>{
 for(const edition of [1,2,3]){
  const w=create()
  await go(w,'hall')
  await settle(w,at(17,27,0,30))
  const send=service(t,w)
  const {margin,revision}=await send()
  const choose={type:'margin',op:'v'+edition,stamp:margin.stamp}
  for(const field of ['seen','where','ink','confidence','atMs']){
   assert.equal((await send({cmd:{...choose,[field]:1},revision})).code,400)
  }
  const begun=await send({cmd:choose,revision})
  assert.equal(begun.code,200)
  assert.equal(begun.margin.edition,edition)
  assert.equal(begun.boundary.kind,'marginBell')
  const pulse={pulse:true,rate:60,revision:begun.revision}
  const pending=await send(pulse,1000)
  assert.equal(pending.nowMs,at(17,28,0,30))
  assert(!pending.margin.actions.some(a=>a.id==='divert'))
  const late={type:'margin',op:'divert',stamp:begun.margin.stamp}
  const rejected=await send({cmd:late,revision:pending.revision},1000)
  assert.equal(rejected.code,422)
  assert.equal(rejected.revision,begun.revision)
  assert.equal(rejected.ink,3)
  const stopped=await send(pulse,5000)
  assert.equal(stopped.stopped,'marginBell')
  assert.equal(stopped.nowMs,days[0].bell)
  assert.equal(stopped.revision,begun.revision+1)
  assert.equal(stopped.margin.history.filter(row=>row.title==='亲见 · 铅字印样').length,1)
  assert.equal((await send({cmd:late,revision:begun.revision},5000)).conflict,true)
  await send({release:true},5000)
  const reopened=await send({window:'margin_reopened'},8000)
  assert.equal(reopened.nowMs,days[0].bell)
  assert.equal(reopened.revision,stopped.revision)
  assert.deepEqual(reopened.margin,stopped.margin)
 }
})

test('当次请求同时跨过响钟并点击改送，保留时钟事实、拒绝旧指令',async t=>{
 const w=await start(1)
 await settle(w,at(17,27))
 const send=service(t,w)
 const {margin,revision}=await send()
 const click={type:'margin',op:'divert',stamp:margin.stamp}
 const expired=await send({cmd:click,revision,rate:60},5000)
 assert.equal(expired.conflict,true)
 assert.equal(expired.stopped,'marginBell')
 assert.equal(expired.ink,3)
 assert(expired.margin.history.some(entry=>entry.title==='回条 · 铅字印样'))
 const loaded=await send({},5000)
 assert.deepEqual(loaded.margin,expired.margin)
 assert.equal(loaded.nowMs,days[0].bell)
})

test('第三晚亲手验封也不能代替守钟人、联署、旧名、邀请或主持',async()=>{
 for(const edition of [1,2,3]){
  const base=await start(edition)
  await settle(base,at(16,20))
  for(const missing of [null,'keeper','witness','name','invite','hearing']){
   const w=reload(base)
   if(missing!=='witness')await command(w,{type:'talk',id:'lin',text:'愿意替我核实工钱吗？'})
   await command(w,{type:'ledger',shares:13})
   await next(w,0)
   await go(w,'chapel')
   if(missing!=='keeper')await command(w,{type:'talk',id:'hermann',text:'为什么每年都要点名？'})
   await next(w,missing==='name'?1:0)
   await next(w,1)
   const {contacts,hasBell,clues}=view(w)
   await next(w,missing==='invite'?1:0)
   assert.equal(bellEntries(w).at(-1).title,'亲见 · 试铃封套')
   assert.equal(view(w).contacts,contacts)
   assert.equal(view(w).hasBell,hasBell)
   assert.deepEqual(view(w).clues,clues)
   if(missing==='hearing')await settle(w,end)
   else{
    await go(w,'desk')
    await next(w,0)
   }
   assert.equal(view(w).route[0],missing?'余响未止':'闭门点名','第'+edition+'版缺项 '+missing)
  }
 }
})

test('原值房积案与新交接共用怀表。旧约见、开门、收班照常，不能串账',async()=>{
 const base=create()
 const offer=opportunities(base).find(o=>o.kind==='initiative')
 commitDecision(base,offer.id,'check',{track:true,via:'control'})
 agencyAction(base,offer.id,'check')
 const prior=reload(base)
 await settle(prior,end)
 for(const edition of [1,2,3]){
  const w=reload(base)
  await move(w,'v'+edition)
  const stops=[]
  for(let n=0;boundary(w);n++){
   assert(n<40)
   const {kind,atMs}=boundary(w)
   if(['marginBell','visit','deskClosing','deskOpening'].includes(kind))stops.push([kind,atMs])
   await chime(w,kind)
  }
  assert.deepEqual(stops,[
   ['marginBell',days[0].bell],['visit',at(17,54)],
   ['marginBell',days[1].bell],['deskClosing',at(17,55,1)],
   ['deskOpening',at(8,10,2)],['deskClosing',at(17,55,2)],['marginBell',days[2].bell]
  ])
  assert.deepEqual(agencyView(w),agencyView(prior))
  assert.match(agencyView(w).echoes[0].detail,/已损失3便士/)
 }
})

test('第二版 · 寄件联只露封皮。首日去梨市能改变后两天谁自己争回工钱',async()=>{
 const w=await start(2)
 const visit=reload(w)
 await go(visit,'market')
 const heard=(game,id)=>actorContext(game,game.people.find(p=>p.id===id)).knowledge
  .filter(k=>k.id==='margin').map(k=>k.text).join(' ')
 await settle(w,days[0].bell-1)
 assert.equal(heard(w,'ada'),'')
 await settle(w,days[0].bell)
 assert.match(notes(w),/诺拉.*寄.*阿黛尔/)
 assert.doesNotMatch(JSON.stringify(view(w)),/反排|测标时刻|工头想扣奥托/)
 assert.match(heard(w,'ada'),/反排/)
 for(const id of ['lin','howe','otto','edward'])assert.doesNotMatch(heard(w,id),/反排/)
 await settle(visit,days[0].bell)
 assert.doesNotMatch(notes(visit),/寄件联/)
 assert.equal(heard(visit,'ada'),'')
 await go(visit,'desk')
 await settle(w,days[1].bell)
 await settle(visit,days[1].bell)
 assert.match(notes(w),/阿黛尔.*争回了3便士/)
 assert.match(notes(visit),/阿黛尔.*寄.*奥托/)
 assert.doesNotMatch(notes(visit),/测标时刻/)
 assert.equal(heard(w,'otto'),'')
 assert.match(heard(visit,'otto'),/测标时刻/)
 await settle(w,end)
 await settle(visit,end)
 assert.deepEqual(losses(w),[3,2,4])
 assert.deepEqual(losses(visit),[0,5,2])
 assert.match(notes(visit),/奥托.*争回了2便士/)
 assert.equal(view(visit).ink,3)
})

test('林只当面寄出一张保函，改址或亲自赶到会作废，不能退回名额',async()=>{
 await reject(await start(1),'ask')
 for(const edition of [2,3]){
  const w=await start(edition)
  const late=reload(w)
  await settle(late,days[0].bell-4*MINUTE)
  await reject(late,'ask')
  const stamp=page(w).stamp
  await go(w,'hall')
  await reject(w,'ask',stamp)
  await reject(w,'ask')
  await go(w,'desk')
  await move(w,'ask')
  assert.equal(view(w).nowMs,days[0].open+6*MINUTE)
  assert.equal(view(w).ink,3)
  await reject(w,'ask')
  for(const step of ['stay','travel','divert']){
   const branch=reload(w)
   if(step==='travel')await go(branch,'market')
   if(step==='divert')await move(branch,'divert')
   await settle(branch,days[1].open)
   if(step==='stay'){
    assert.match(notes(branch),/保函抵了2便士/)
    assert.deepEqual(losses(branch),[1])
   }else{
    assert.match(notes(branch),/保函.*作废/)
    assert.deepEqual(losses(branch),[0])
   }
   await go(branch,'desk')
   await reject(branch,'ask')
  }
 }
})

test('林会因自己的旧案未结而拒绝。第三日先替她申复才可重新争取',async t=>{
 const w=await start(2)
 const offer=opportunities(w).find(o=>o.kind==='initiative')
 commitDecision(w,offer.id,'check',{track:true,via:'control'})
 agencyAction(w,offer.id,'check')
 await settle(w,days[2].open)
 const send=service(t,w)
 const initial=await send()
 const echo=initial.agency.echoes[0]
 assert.equal(echo.actorId,'lin')
 const cmd={type:'agency',id:echo.id,action:'sponsor'}
 const signed=await send({cmd,revision:initial.revision})
 assert.equal(signed.code,200)
 const accepted=await send({cmd:{type:'margin',op:'ask',stamp:signed.margin.stamp},revision:signed.revision})
 assert.equal(accepted.code,200)
 assert(accepted.margin.history.some(r=>r.title.includes('保函')))
 await move(w,'ask')
 assert.equal(view(w).nowMs,days[2].open+4*MINUTE)
 assert.match(notes(w),/自己的借阅单/)
 await reject(w,'ask')
 await settle(w,end)
 assert.equal(losses(w).at(-1),4)
})

test('第三版 · 拓读只给去处，按实物寄出誊件后由各自收件人争回扣款',async()=>{
 const leads=[
  ['post','退盘单先于排版','nora',3],
  ['hall','换标告示盖印晚于出航','ada',2],
  ['inn','修理发票注明停炉试铃','otto',4]
 ]
 const base=await start(3)
 for(const [i,{open,office,bell}] of days.entries()){
  const [where,finding,worker,expected]=leads[i]
  await settle(base,open)
  const w=reload(base)
  const blind=reload(base)
  await go(blind,where)
  await reject(blind,'send')
  await move(w,'peek')
  assert.equal(view(w).nowMs,open+MINUTE)
  assert(!JSON.stringify(page(w)).includes(finding))
  await reject(w,'peek')
  await reject(w,'send')
  await go(w,where)
  const pending=reload(w)
  const late=reload(w)
  await settle(late,bell-3*MINUTE)
  await reject(late,'send')
  await move(w,'send')
  assert.equal(view(w).nowMs,open+5*MINUTE)
  assert(notes(w).includes(finding))
  await reject(w,'send')
  for(const id of ['nora','ada','otto','lin']){
   const context=actorContext(w,w.people.find(p=>p.id===id))
   assert.equal(context.knowledge.some(k=>k.text.includes(finding)),id===worker)
  }
  await settle(pending,open+5*MINUTE)
  for(const game of [pending,w]){
   await go(game,office)
   await settle(game,bell)
   assert.equal(view(game).ink,3)
   assert.equal(view(game).contacts,0)
   assert(bellEntries(game).at(-1).title.startsWith('亲见'))
  }
  assert.equal(losses(pending).at(-1),expected)
  assert.equal(losses(w).at(-1),0)
  assert.match(notes(w),/自己找了经手人/)
 }
})

test('第三版 · 净线与保函互斥，净线只能挡下一次盐印，最后一晚不能再还笔',async()=>{
 for(const edition of [1,2]){
  const w=await start(edition)
  await go(w,'chapel')
  for(const op of ['peek','ward','send','yield'])await reject(w,op)
 }
 const w=await start(3)
 const pledged=reload(w)
 await move(pledged,'ask')
 await go(pledged,'chapel')
 await reject(pledged,'ward')
 await reject(w,'ward')
 await go(w,'chapel')
 await move(w,'ward')
 const peek=page(w).actions.find(a=>a.id==='peek')
 assert.match(peek.label,/净线/)
 assert.doesNotMatch(peek.label,/沾盐/)
 await reject(w,'ward')
 await go(w,'desk')
 await reject(w,'ask')
 await move(w,'peek')
 await move(w,'divert')
 assert.doesNotMatch(notes(w),/维尔合上了页边/)
 await settle(w,days[2].open)
 assert(ids(w).includes('divert'))
 await move(w,'peek')
 assert.match(notes(w),/维尔合上了页边/)
 assert.match(page(w).hint,/来不及/)
 await reject(w,'divert')
 await reject(w,'yield')
 await settle(w,days[2].bell)
 assert.match(notes(w),/自己的声音|我的声音/)
})

test('第三版 · 次日还笔可压住代答，余墨、工钱与证言不回滚，公开点名随之改变',async()=>{
 const base=await start(3)
 await move(base,'peek')
 await move(base,'divert')
 await reject(base,'yield')
 await settle(base,at(16,20))
 await command(base,{type:'talk',id:'lin',text:'愿意替我核实工钱吗？'})
 await command(base,{type:'ledger',shares:13})
 for(const returned of [false,true]){
  const w=reload(base)
  assert(ids(w).includes('yield'))
  assert.doesNotMatch(page(w).body,/改送原件|圣维尔堂净线/)
  if(returned){
   await move(w,'yield')
   assert.equal(view(w).nowMs,days[1].open+MINUTE)
   assert.doesNotMatch(page(w).body,/改送原件|圣维尔堂净线/)
   await reject(w,'yield')
  }
  await move(w,'ask')
  assert.match(notes(w),/我不敢签/)
  await next(w,0)
  await go(w,'chapel')
  await command(w,{type:'talk',id:'hermann',text:'为什么每年都要点名？'})
  await next(w,0)
  await next(w,0)
  for(const op of ['divert','peek','ward'])await reject(w,op)
  await next(w,0)
  assert.equal(bellEntries(w).at(-1).title,'亲见 · 试铃封套')
  await go(w,'desk')
  await next(w,1)
  assert.deepEqual(losses(w),[0,5,2])
  assert.equal(view(w).ink,1)
  assert.equal(view(w).contacts,1)
  assert.equal(view(w).route[0],returned?'公开点名':'余响未止')
 }
})
