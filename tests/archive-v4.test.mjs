import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {z} from 'zod'

// Set a placeholder before loading the service modules. No account is needed.
process.env.SUBQ_API_KEY='offline-fixture'
const {sessions}=await import('../world/session.mjs')
const rules=await import('../world/watch.mjs')
const {create,command,settle,view}=rules
const {attachTown}=await import('../world/town-service.mjs')
const {at}=await import('../world/schedule.mjs')
const {resolve}=await import('../world/ending.mjs')
const {archive}=await import('../server/model.mjs')

test('第四版每次查档单独同意，仅限当卷且一分钟到期。旧版本会话照旧',async()=>{
 let now=0
 const gate=sessions(async()=>'ready',()=>now)
 const request={slot:'margin_v4',policy:'greyhaven-preview-1',accepted:true,mode:'subq'}
 assert.deepEqual(await gate.enter({...request,accepted:false}),{status:'invalid'})
 for(const slot of ['margin_v4','margin_v4_tide','test_margin_v4']){
  const {grant}=await gate.enter({...request,slot})
  assert.ok(grant)
  assert.equal(gate.permits('margin_v3',grant),false)
  assert.equal(gate.permits(slot,grant),true)
  assert.equal(gate.permits(slot,grant),false)
  const next=await gate.enter({...request,slot})
  now+=60000
  assert.equal(gate.permits(slot,next.grant),false)
 }
 const slot='margin_v3'
 const {grant}=await gate.enter({...request,slot})
 now+=60000
 assert.equal(gate.permits(slot,grant),true)
 assert.equal(gate.permits(slot,grant),true)
})

const answer={place:'N-11',rate:'R-07',bill:'P-08',check:'C-12',pence:39,shares:13}
const fixture=(data=answer)=>Response.json({
 model:'subq-savant-1.4',
 choices:[{finish_reason:'stop',message:{content:JSON.stringify(data)}}],
 usage:{prompt_tokens:610,completion_tokens:130}
})
const read=w=>command(w,{type:'subq'})

test('第四版只在馆内核账时允许请求，九份材料固定，拦截错误引用且不代写账本',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>fixture())
 const w=create('test_margin_v4')
 await assert.rejects(read(w))
 const old=create('test_margin_v3')
 await settle(old,at(16,20))
 await assert.rejects(read(old))
 await settle(w,at(16,20))
 assert.equal(w.turn,2)
 assert.equal(w.where,'desk')
 const away=structuredClone(w)
 await command(away,{type:'travel',where:'market'})
 await assert.rejects(read(away))
 assert.equal(mock.mock.callCount(),0)

 const before=w.clock.nowMs
 mock.mock.mockImplementationOnce(async()=>fixture({...answer,rate:'R-09'}))
 await assert.rejects(read(w),/档案引用/)
 assert.equal(view(w).official,null)
 assert.equal(w.turn,2)
 assert.equal(w.clock.nowMs,before)
 const manual=structuredClone(w)
 await command(manual,{type:'ledger',shares:13})
 assert.equal(manual.act.verdict,'thirteen')
 assert.equal(mock.mock.callCount(),1)

 await read(w)
 await assert.rejects(read(w))
 assert.equal(mock.mock.callCount(),2)
 for(const {arguments:[url,init]} of mock.mock.calls){
  assert.equal(url,'https://api.subq.ai/v1/chat/completions')
  const {messages}=JSON.parse(init.body)
  assert.equal(messages.length,2)
  const payload=JSON.parse(messages[1].content)
  assert.deepEqual(Object.keys(payload),['question','documents'])
  assert.equal(payload.documents.length,9)
  assert.deepEqual(payload.documents,archive.map(([id,text])=>({id,text})))
 }
 assert.equal(view(w).official.shares,13)
 assert.deepEqual(w.act.archive.refs,['N-11','R-07','P-08','C-12'])
 assert.equal(w.turn,2)
 assert.equal(w.clock.nowMs,before)
 assert.equal(w.act.verdict,null)
 await assert.rejects(command(w,{type:'ledger',shares:12}))
 await command(w,{type:'ledger',shares:13})
 assert.equal(w.act.verdict,'thirteen')
 assert.equal(w.turn,3)
 // Isolate one proof requirement. The player still needs a witness and an invitation.
 Object.assign(w,{hasName:true,sawBell:true})
 const control=structuredClone(w)
 delete control.official
 assert.equal(resolve(control).proof,false)
 assert.equal(resolve(w).proof,true)
 assert.equal(resolve(w).route,'echo')
})

test('值房只采纳单次核准结果，失败不能重放许可，回执入档不含授权且不启动人物联机',async t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec('CREATE TABLE timeline(slot TEXT,revision INTEGER,content TEXT,PRIMARY KEY(slot,revision))')
 const latest=db.prepare('SELECT * FROM timeline WHERE slot=? ORDER BY revision DESC LIMIT 1')
 const insert=db.prepare('INSERT INTO timeline VALUES (?,?,?)')
 const slot='margin_v4'
 const w=create(slot)
 await settle(w,at(16,20))
 insert.run(slot,1,JSON.stringify(w))
 const mock=t.mock.method(globalThis,'fetch',async(url)=>{
  if(url.endsWith('/models'))return Response.json({data:[{id:'subq-savant-1.4'}]})
  return fixture()
 })
 const gate=sessions()
 const entry=()=>gate.enter({slot,policy:'greyhaven-preview-1',mode:'subq',accepted:true})
 let route
 attachTown({post(path,fn){assert.equal(path,'/world');route=fn}},
  {db,latest,insert,port:47847,gate,rules,query:z.object({type:z.literal('subq')}),test:false,remote:null})
 async function post(extra={}){
  const res={code:200,set(){},status(n){this.code=n;return this},sendStatus(n){this.code=n},json(v){this.value=v}}
  await route({headers:{host:'127.0.0.1:47847'},body:{slot,elapsed:0,window:'archive_demo',...extra}},res)
  return res
 }
 const frame=await post()
 const cmd={cmd:{type:'subq'},revision:frame.value.revision}
 assert.equal((await post(cmd)).code,403)
 assert.equal(mock.mock.callCount(),0)
 const initial=await entry()
 mock.mock.mockImplementationOnce(async()=>fixture({...answer,shares:12}))
 assert.equal((await post({...cmd,grant:initial.grant})).code,422)
 assert.equal((await post({...cmd,grant:initial.grant})).code,403)
 assert.equal(latest.get(slot).revision,cmd.revision)
 const fresh=await entry()
 const receipt=await post({...cmd,grant:fresh.grant})
 assert.equal(receipt.code,200)
 assert.equal(receipt.value.official.shares,13)
 assert.equal(receipt.value.ai.enabled,false)
 assert.equal(receipt.value.turn,2)
 assert.equal((await post({...cmd,grant:fresh.grant})).code,403)
 assert.equal(mock.mock.callCount(),4)
 const saved=latest.get(slot).content
 assert.deepEqual(JSON.parse(saved).official,receipt.value.official)
 for(const secret of [initial.grant,fresh.grant,'offline-fixture'])assert.ok(!saved.includes(secret))
})
