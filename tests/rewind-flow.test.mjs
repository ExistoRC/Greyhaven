import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {z} from 'zod'
import {attachTown} from '../world/town-service.mjs'
import * as rules from '../world/watch.mjs'
import {at} from '../world/clock.mjs'

const slot='test_margin_v4'
const trial=slot+'_cape'
const query=z.discriminatedUnion('type',[
  z.object({type:z.literal('restart')}),
  z.object({type:z.literal('advance'),choice:z.number().int().min(0).max(1)}),
  z.object({type:z.literal('talk'),id:z.string(),text:z.string()})
])

// Dispatch /world in process. Each test owns a database, and reboot() retains
// that same database but replaces all service and window state.
function fixture(t){
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec('CREATE TABLE timeline(slot TEXT,revision INTEGER,content TEXT,PRIMARY KEY(slot,revision))')
  const latest=db.prepare('SELECT * FROM timeline WHERE slot=? ORDER BY revision DESC LIMIT 1')
  const insert=db.prepare('INSERT INTO timeline VALUES (?,?,?)')
  let handler,now=0
  function reboot(){
    attachTown({post(path,fn){assert.equal(path,'/world');handler=fn}},
      {db,latest,insert,rules,query,remote:null,test:true,port:47929,now:()=>now})
  }
  reboot()
  const send=async (body={},delta=0)=>{
    now+=delta
    const res={code:200,set(){},status(n){this.code=n;return this},sendStatus(n){this.code=n},json(v){this.value=JSON.parse(JSON.stringify(v))}}
    await handler({headers:{host:'127.0.0.1:47929'},body:{slot,window:'window_first',elapsed:now,...body}},res)
    return {code:res.code,...res.value}
  }
  const act=async(frame,cmd,options={})=>{
    const result=await send({revision:frame.revision,cmd,...options})
    assert.equal(result.code,200,cmd.type+' '+(result.error??''))
    assert.equal(result.conflict,false,cmd.type)
    assert.ok(result.revision>frame.revision)
    return result
  }
  return {db,send,act,reboot}
}

const go=where=>({type:'travel',where})
const choose=choice=>({type:'advance',choice})
const mark=(frame,id='hand1',token='')=>({type:'bookmark',id,token,...frame.body})
const restore=({id,token})=>({type:'rewind',id,token})
function page(frame,id){
  const item=frame.saves.find(v=>v.id===id)
  assert.ok(item,'缺少书签 '+id)
  assert.deepEqual(Object.keys(item).sort(),['id','place','time','title','token','turn'])
  assert.ok(item.title&&item.time&&item.place)
  assert.ok(z.string().uuid().safeParse(item.token).success)
  return item
}
async function inspect({act,send}){
  let s=await send()
  for(const part of ['wax','tide','number'])s=await act(s,{type:'letter',part,...s.body})
  assert.equal(s.boundary.kind,'copies')
  s=await act(s,{type:'chime',until:'copies'})
  assert.equal(s.dossier.length,4)
  return act(s,{type:'infer',answer:'void'})
}

test('手动三位分别保存，关窗续玩与服务重启后仍按毫秒和脚点恢复',async t=>{
  const {send,act,reboot}=fixture(t)
  const start=await send()
  assert.deepEqual(start.saves,[])
  const hand=await act(start,{...mark(start),x:start.body.x+.3})
  assert.equal(hand.body.x,start.body.x+.3)
  const travel=await act(hand,go('market'))
  const second=await act(travel,mark(travel,'hand2'))
  const pier=await act(second,go('pier'))
  const third=await act(pier,mark(pier,'hand3'))
  assert.equal(third.saves.filter(v=>v.id.startsWith('hand')).length,3)
  assert.equal(page(third,'hand1').place,'desk')
  assert.equal(page(third,'hand2').place,'market')
  assert.equal(page(third,'hand3').place,'pier')
  const exit=await send({release:true,revision:third.revision},2345)
  assert.equal(exit.nowMs,third.nowMs+2345)
  reboot()
  const again=await send({window:'window_next',elapsed:0},999999)
  assert.equal(again.nowMs,exit.nowMs)
  assert.equal(again.where,'pier')
  assert.deepEqual(again.saves,third.saves)
  const saved=await act(again,restore(page(again,'hand1')),{window:'window_next',elapsed:0})
  assert.equal(saved.nowMs,hand.nowMs)
  assert.deepEqual(saved.body,hand.body)
  assert.equal(page(saved,'back').place,'pier')
  const undo=await act(saved,restore(page(saved,'back')),{window:'window_next',elapsed:0})
  assert.equal(undo.nowMs,exit.nowMs)
  assert.equal(undo.where,'pier')
  assert.equal(page(undo,'back').place,'desk')
  assert.notEqual(page(undo,'back').token,page(saved,'back').token)
})

test('旧令牌、过期界面、另一窗口和重复点击都无法替换新书签',async t=>{
  const {send,act}=fixture(t)
  const start=await send()
  const old=await act(start,mark(start))
  const before=page(old,'hand1')
  const frame=await act(old,go('chapel'))
  const cmd=mark(frame,'hand1',before.token)
  assert.equal((await send({window:'window_other'})).code,409)
  assert.equal((await send({window:'window_other',cmd,revision:frame.revision})).code,409)
  const attempts=await Promise.all(Array.from({length:8},()=>send({revision:frame.revision,cmd})))
  assert.equal(attempts.filter(v=>v.code===200&&!v.conflict).length,1)
  const after=await send()
  assert.equal(after.revision,frame.revision+1)
  assert.notEqual(page(after,'hand1').token,before.token)
  assert.equal(page(after,'hand1').place,'chapel')
  const stale=await send({revision:frame.revision,cmd:restore(before)})
  assert.equal(stale.conflict,true)
  for(const cmd of [mark(after),mark(after,'hand1',before.token),restore(before)]){
    const denied=await send({revision:after.revision,cmd})
    assert.equal(denied.code,422)
    assert.deepEqual(denied.saves,after.saves)
    assert.equal(denied.revision,after.revision)
  }
  const rewind=restore(page(after,'hand1'))
  const invalid=[mark(after,'old'),mark(after,'hand4'),{...rewind,token:''},{...rewind,id:'phase8'},
    {...rewind,slot:trial},{...mark(after,'hand2'),turn:7}]
  for(const cmd of invalid)assert.equal((await send({revision:after.revision,cmd})).code,400)
  assert.deepEqual((await send()).saves,after.saves)
})

test('试走档与主卷隔离，即使同名书签或库中错放另一本卷也拒读',async t=>{
  const {send,db,act}=fixture(t)
  const start=await send()
  const main=await act(start,mark(start))
  const other=await send({slot:trial})
  assert.deepEqual(other.saves,[])
  assert.equal(other.where,'mine')
  const own=await act(other,mark(other),{slot:trial})
  const denied=await send({slot:trial,revision:own.revision,cmd:restore(page(main,'hand1'))})
  assert.equal(denied.code,422)
  assert.equal(denied.where,'mine')
  assert.deepEqual(denied.saves,own.saves)
  db.prepare("UPDATE watch_bookmarks SET content=(SELECT content FROM watch_bookmarks WHERE slot=? AND id='hand1') WHERE slot=? AND id='hand1'").run(slot,trial)
  const crossed=await send({slot:trial,revision:own.revision,cmd:restore(page(own,'hand1'))})
  assert.equal(crossed.code,422)
  assert.equal(crossed.revision,own.revision)
  assert.equal(crossed.where,'mine')
  assert.deepEqual((await send()).saves,main.saves)
  const old=await send({slot:'test_margin_v3'})
  assert.ok(!old.saves)
  assert.equal((await send({slot:'test_margin_v3',revision:old.revision,cmd:mark(old)})).code,422)
})

test('选早送并等到回执后，落笔前仍可改选，回退位能找回早送记录',async t=>{
  const ctx=fixture(t),{act}=ctx
  const ready=await inspect(ctx)
  const early=await act(ready,choose(0))
  assert.equal(early.ink,ready.ink-1)
  const phase=page(early,'phase0')
  assert.equal(phase.turn,0)
  assert.equal(phase.time,ready.time)
  const sealed=await act(early,{type:'wait',until:'seal'})
  const east=await act(sealed,go('east'))
  const knock=await act(east,{type:'wait',until:'knock'})
  const delivered=await act(knock,{type:'wait',until:'receipt'})
  assert.equal(delivered.delivery.outcome,'accepted')
  assert.equal(delivered.nowMs,at(10,26))
  assert.equal(page(delivered,'phase0').turn,0)
  const fresh=await act(delivered,restore(page(delivered,'phase0')))
  assert.equal(fresh.order,'')
  assert.equal(fresh.canRewrite,true)
  assert.equal(fresh.inferred,true)
  assert.equal(fresh.ink,ready.ink)
  assert.equal(fresh.nowMs,ready.nowMs)
  assert.deepEqual(fresh.dossier,ready.dossier)
  assert.equal(fresh.delivery,null)
  const normal=await act(fresh,choose(1))
  const later=await act(normal,{type:'wait',until:'seal'})
  assert.equal(later.expectedDelivery,'16:00')
  assert.equal(later.ink,ready.ink)
  const back=await act(later,restore(page(later,'back')))
  assert.deepEqual(back.delivery,delivered.delivery)
  assert.equal(back.where,'east')
  assert.equal(back.nowMs,delivered.nowMs)
  assert.equal(back.ink,delivered.ink)
})

test('重开保留上一卷，关键操作前可以回到本卷原来的位置',async t=>{
  const ctx=fixture(t),{act}=ctx
  const ready=await inspect(ctx)
  const risk=page(ready,'risk')
  assert.equal(risk.time,'29 日  09:21')
  const market=await act(ready,go('market'))
  const reset=await act(market,{type:'restart'})
  assert.deepEqual(reset.marks,[])
  assert.equal(reset.nowMs,at(9,21))
  assert.equal(page(reset,'old').place,'market')
  const old=await act(reset,restore(page(reset,'old')))
  assert.equal(old.where,'market')
  assert.equal(old.nowMs,market.nowMs)
  assert.deepEqual(old.dossier,market.dossier)
  const undone=await act(old,restore(page(old,'risk')))
  assert.deepEqual(undone.marks,ready.marks)
  assert.equal(undone.nowMs,at(9,21))
  assert.equal(undone.inferred,false)
  assert.equal(undone.tail.stage,0)
})

test('坏书签不影响当前卷，损坏的最新进度优先从前一版本恢复',async t=>{
  const {db,send,act}=fixture(t)
  const start=await send()
  const saved=await act(start,mark(start))
  const before=await act(saved,go('market'))
  db.prepare("UPDATE watch_bookmarks SET content='{' WHERE slot=? AND id='hand1'").run(slot)
  const denied=await send({revision:before.revision,cmd:restore(page(before,'hand1'))})
  assert.equal(denied.code,422)
  assert.equal(denied.revision,before.revision)
  assert.equal(denied.where,'market')
  assert.ok(!denied.saves.some(v=>v.id==='back'))
  const bad=await act(before,go('pier'))
  db.prepare("UPDATE timeline SET content='{}' WHERE slot=? AND revision=?").run(slot,bad.revision)
  const recovered=await send({revision:bad.revision,cmd:go('chapel')})
  assert.equal(recovered.recovered,true)
  assert.equal(recovered.conflict,true)
  assert.equal(recovered.nowMs,before.nowMs)
  assert.equal(recovered.where,before.where)
  assert.equal(recovered.revision,bad.revision+1)
  assert.equal((await send()).recovered,false)
})

test('所有历史行损坏时读手动档，没有可用备份则保留原始记录',async t=>{
  const {db,send,act}=fixture(t)
  const start=await send()
  const mine=await act(start,go('mine'))
  const saved=await act(mine,mark(mine))
  const later=await act(saved,go('market'))
  const breakRows=db.prepare("UPDATE timeline SET content='{' WHERE slot=?")
  breakRows.run(slot)
  const fromManual=await send()
  assert.equal(fromManual.recovered,true)
  assert.equal(fromManual.where,'mine')
  assert.equal(fromManual.nowMs,saved.nowMs)
  assert.equal(fromManual.revision,later.revision+1)
  breakRows.run(slot)
  db.prepare("UPDATE watch_bookmarks SET content='{}' WHERE slot=?").run(slot)
  assert.equal((await send()).code,500)
  assert.equal(db.prepare('SELECT max(revision) AS rev FROM timeline WHERE slot=?').get(slot).rev,fromManual.revision)
})

test('最后一步写钟失败时，书签、时钟与进度一同回滚，原令牌仍可重试',async t=>{
  const {db,send,act}=fixture(t)
  const start=await send()
  const saved=await act(start,mark(start))
  const market=await act(saved,go('market'))
  const old=page(saved,'hand1')
  const read=()=>db.prepare('SELECT revision,ms FROM town_clock WHERE slot=?').get(slot)
  const clock=read()
  db.exec("CREATE TRIGGER fail_clock BEFORE INSERT ON town_clock BEGIN SELECT RAISE(ABORT,'injected'); END")
  const cmd=mark(market,'hand1',old.token)
  const fault=await send({revision:market.revision,cmd})
  assert.equal(fault.code,500)
  assert.deepEqual(read(),clock)
  db.exec('DROP TRIGGER fail_clock')
  const intact=await send()
  assert.equal(intact.revision,market.revision)
  assert.equal(intact.where,'market')
  assert.deepEqual(page(intact,'hand1'),old)
  const next=await act(intact,cmd)
  assert.notEqual(page(next,'hand1').token,old.token)
  assert.equal(page(next,'hand1').place,'market')
})

async function invitation(ctx){
  const {act}=ctx
  let state=await inspect(ctx)
  state=await act(state,choose(0))
  for(const until of ['seal','knock','receipt'])state=await act(state,{type:'wait',until})
  const ask=(id,text)=>act(state,{type:'talk',id,text})
  state=await ask('lin','愿意替我核实工钱吗？')
  state=await act(state,{type:'ledger',shares:13})
  state=await act(state,go('chapel'))
  state=await ask('hermann','为什么每年都要点名？')
  for(const c of [0,0,1])state=await act(state,choose(c))
  assert.equal(state.turn,6)
  return state
}

test('遗漏邀请结卷后可重办邀请，回退位仍保留原结局，点名也可改选',async t=>{
  const ctx=fixture(t),{act}=ctx
  const first=await invitation(ctx)
  const declined=await act(first,choose(1))
  const desk=await act(declined,go('desk'))
  const echo=await act(desk,choose(0))
  assert.equal(echo.route[0],'余响未止')
  for(let i=0;i<8;i++)assert.equal(page(echo,'phase'+i).turn,i)
  const undo=await act(echo,restore(page(echo,'phase6')))
  assert.equal(undo.turn,6)
  assert.deepEqual(undo.route,[])
  assert.equal(undo.nowMs,first.nowMs)
  assert.deepEqual(undo.clues,first.clues)
  assert.equal(undo.ink,first.ink)
  const invited=await act(undo,choose(0))
  const home=await act(invited,go('desk'))
  const closed=await act(home,choose(0))
  assert.equal(closed.route[0],'闭门点名')
  const previous=await act(closed,restore(page(closed,'back')))
  assert.deepEqual(previous.route,echo.route)
  const hearing=await act(previous,restore(page(previous,'phase7')))
  assert.equal(hearing.nowMs,home.nowMs)
  assert.equal(hearing.where,'desk')
  const publicEnd=await act(hearing,choose(1))
  assert.equal(publicEnd.route[0],'公开点名')
  assert.equal(publicEnd.nowMs,at(7,20,3))
  ctx.reboot()
  const reopened=await ctx.send()
  assert.equal(reopened.recovered,false)
  assert.equal(reopened.revision,publicEnd.revision)
  assert.deepEqual(reopened.route,publicEnd.route)
  assert.equal(reopened.nowMs,at(7,20,3))
})

test('旧窗中断后新窗口接管，不补离线时长，旧窗口不能再读写',async t=>{
  const {send,act}=fixture(t)
  const start=await send()
  const saved=await act(start,mark(start))
  const second={window:'window_other',elapsed:0}
  const early=await send(second,4999)
  assert.equal(early.code,409)
  const takeover=await send(second,5001)
  assert.equal(takeover.nowMs,saved.nowMs)
  assert.deepEqual(takeover.saves,saved.saves)
  assert.equal((await send({cmd:restore(page(saved,'hand1')),revision:saved.revision})).code,409)
  assert.equal((await send({cmd:mark(saved,'hand2'),revision:saved.revision})).code,409)
  assert.deepEqual((await send(second)).saves,saved.saves)
})

test('可解析的残缺 JSON 也应从最近的完整版本恢复',async t=>{
  const {db,act,send}=fixture(t)
  let valid=await send()
  const breakField=db.prepare('UPDATE timeline SET content=json_remove(content,?) WHERE slot=? AND revision=?')
  for(const field of ['$.watch.marks','$.watch.sites','$.signed','$.margin.rounds','$.turn','$.where','$.clock.done','$.traces','$.act.ink']){
    const later=await act(valid,go('pier'))
    breakField.run(field,slot,later.revision)
    const recovered=await send()
    assert.equal(recovered.code,200,field)
    assert.equal(recovered.recovered,true,field)
    assert.equal(recovered.where,valid.where,field)
    assert.equal(recovered.nowMs,valid.nowMs,field)
    assert.equal(recovered.ink,valid.ink,field)
    assert.equal(recovered.revision,later.revision+1,field)
    valid=recovered
  }
})

test('损坏或跨过排程的增量时钟不能提前触发封袋，也不能抹掉现实进度',async t=>{
  const {db,act,send}=fixture(t)
  const start=await send()
  const first=await act(start,go('market'))
  const ms=db.prepare('SELECT ms FROM town_clock WHERE slot=?')
  for(const value of [null,'oops',-1,0,first.nowMs-1,at(9,41),999999999]){
    db.prepare('UPDATE town_clock SET ms=? WHERE slot=?').run(value,slot)
    const fixed=await send()
    assert.equal(fixed.code,200)
    assert.equal(fixed.recovered,true)
    assert.equal(fixed.turn,0)
    assert.equal(fixed.where,'market')
    assert.equal(fixed.nowMs,first.nowMs)
    assert.equal(ms.get(slot).ms,first.nowMs)
  }
  assert.equal((await send()).recovered,false)
  await send({pulse:true,revision:first.revision},345)
  const valid=await send()
  assert.equal(valid.recovered,false)
  assert.equal(valid.nowMs,first.nowMs+345)
})

test('恰在自然封袋时提交覆盖，保留时钟事实和原手动档，并可回到封袋前',async t=>{
  const {send,act}=fixture(t)
  const start=await send()
  const initial=await act(start,mark(start))
  const saved=page(initial,'hand1')
  const cmd=mark(initial,'hand1',saved.token)
  const expired=await send({revision:initial.revision,cmd},at(9,41)-initial.nowMs)
  assert.equal(expired.conflict,true)
  assert.equal(expired.expectedDelivery,'16:00')
  assert.equal(expired.nowMs,at(9,41))
  assert.deepEqual(page(expired,'hand1'),saved)
  const undo=await act(expired,restore(page(expired,'phase0')))
  assert.equal(undo.turn,0)
  assert.equal(undo.nowMs,initial.nowMs)
  assert.equal(undo.order,'')
})

test('闯入侧院后不能手存越界坐标，回退和撤销回退均落在安全的分拣窗',async t=>{
  const {send,act}=fixture(t)
  const counter=await act(await send(),go('counter'))
  const motion=(x,z)=>({pulse:true,revision:counter.revision,motion:{x,z,fx:-1,fz:0,hold:false,low:true}})
  const approach=await send(motion(33.5,29.1),2500)
  assert.equal(approach.yard.inside,false)
  const inside=await send(motion(33.5,28.35),500)
  assert.equal(inside.yard.inside,true)
  const deny=await send({revision:inside.revision,cmd:mark(inside)})
  assert.equal(deny.code,422)
  assert.equal(deny.revision,inside.revision)
  const street=await act(inside,restore(page(inside,'risk')))
  const undo=await act(street,restore(page(street,'back')))
  for(const state of [street,undo]){
    assert.equal(state.yard.inside,false)
    assert.equal(state.where,'counter')
    assert.deepEqual(state.body,counter.body)
    assert.equal(state.yard.alert,0)
  }
})

test('越过本卷上下限的整卷时钟会回退，绝不把损坏时间当成翌晨结局',async t=>{
  const {db,act,send}=fixture(t)
  const corrupt=db.prepare("UPDATE timeline SET content=json_set(content,'$.clock.nowMs',?) WHERE slot=? AND revision=?")
  let valid=await send()
  for(const bad of [at(9,21)-1,at(7,20,3)+1]){
    const later=await act(valid,go('east'))
    corrupt.run(bad,slot,later.revision)
    const recovered=await send()
    assert.equal(recovered.recovered,true)
    assert.equal(recovered.nowMs,valid.nowMs)
    assert.equal(recovered.turn,valid.turn)
    assert.equal(recovered.where,valid.where)
    valid=recovered
  }
})
