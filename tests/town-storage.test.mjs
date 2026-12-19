import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {z} from 'zod'
import {attachTown} from '../world/town-service.mjs'
import {at} from '../world/clock.mjs'

// Dispatch directly to the same request handler with a virtual monotonic clock.
// The independent east-play suite also exercises it over an actual loopback socket.
function fixture(t){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec('CREATE TABLE timeline(slot TEXT,revision INTEGER,content TEXT,PRIMARY KEY(slot,revision))')
 const latest=db.prepare('SELECT * FROM timeline WHERE slot=? ORDER BY revision DESC LIMIT 1')
 const insert=db.prepare('INSERT INTO timeline VALUES (?,?,?)')
 let handler,now=0
 const router={post(path,cb){assert.equal(path,'/world');handler=cb}}
 attachTown(router,{db,latest,insert,port:47836,test:true,query:z.object({type:z.enum(['advance','talk','restart','confirm','cancel'])}).passthrough(),now:()=>now})
 const send=async (body,elapsed=0)=>{
  now=Math.max(now,elapsed)
  const response={code:200,set(){},status(n){this.code=n;return this},json(v){this.value=v},sendStatus(n){this.code=n}}
  await handler({headers:{host:'127.0.0.1:47836'},body:{slot:'test_time',window:'first_window',elapsed,...body}},response)
  return {code:response.code,...response.value}
 }
 return {send,db,latest}
}
test('P01 · 双窗口与两槽分开，24 个相同请求只落一次墨',async t=>{
 const {send}=fixture(t)
 const a=await send({}),b=await send({slot:'test_other'})
 assert.equal(a.revision,0)
 assert.equal((await send({window:'other_window'})).code,409)
 const results=await Promise.all(Array.from({length:24},()=>send({revision:0,cmd:{type:'advance',choice:0}},60000)))
 assert.equal(results.filter(x=>x.code===200&&!x.conflict).length,1)
 const read=await send({},60000)
 assert.equal(read.ink,2)
 assert.equal(read.nowMs,at(9,24))
 assert.equal(read.revision,1)
 assert.deepEqual(await send({slot:'test_other'}),b)
})
test('P02 · 自然跨窗的旧提交不能改写过去，失败回滚且只送一次回执',async t=>{
 const {send,db}=fixture(t)
 await send({})
 const seal=at(9,41)-at(9,21)
 const expired=await send({revision:0,cmd:{type:'advance',choice:0}},seal)
 assert.equal(expired.conflict,true)
 assert.equal(expired.ink,3)
 assert.equal(expired.expectedDelivery,'16:00')
 const pre=at(16)-at(9,21)-1
 const reading=await send({pulse:true,revision:1},pre)
 assert.equal(reading.revision,2) // 11:00 departure
 db.exec("CREATE TRIGGER fail_write BEFORE INSERT ON timeline BEGIN SELECT RAISE(ABORT, 'injected'); END")
 const failure=await send({pulse:true,revision:2},pre+1)
 assert.equal(failure.code,500)
 db.exec("DROP TRIGGER fail_write")
 const knock=await send({pulse:true,revision:2},pre+1)
 assert.equal(knock.revision,3)
 assert.equal(knock.delivery,null)
 const duplicate=await send({pulse:true,revision:3},pre+1)
 assert.equal(duplicate.pulse,true)
 const receipt=await send({pulse:true,revision:3},pre+1200001)
 assert.equal(receipt.visit.place,'counter')
 assert.equal(receipt.revision,4)
 assert.equal(receipt.delivery.witnessed,false)
 const replay=await send({pulse:true,revision:4},pre+1200001)
 assert.equal(replay.pulse,true)
 assert.equal(db.prepare('SELECT count(*) AS n FROM timeline').get().n,5)
})
test('P03 · 实时阅读保留草稿，读档与位置变更使旧确认失效',async t=>{
 const {send}=fixture(t)
 await send({})
 let current=await send({revision:0,cmd:{type:'travel',where:'post'}})
 const command=async(cmd,ms=0)=>current=await send({revision:current.revision,cmd},ms)
 const ask={type:'talk',id:'noah',free:true,lang:'zh-Hans',text:'请帮她找人换班'}
 const proposal=await command(ask)
 const confirm={type:'confirm',id:'noah',token:proposal.suggestion.token}
 for(let i=1;i<=10;i++)assert.equal((await send({pulse:true,revision:current.revision},i*100)).pulse,true)
 const sent=await command(confirm,1000)
 assert.equal(sent.nowMs,at(9,25)+1000)
 assert.equal(sent.code,200)
 const duplicate=await command(confirm,1000)
 assert.equal(duplicate.code,422)
 assert.equal(duplicate.nowMs,sent.nowMs)
 const second=await command(ask,1000)
 await send({},1000)
 assert.equal((await command({...confirm,token:second.suggestion.token},1000)).code,422)
 const third=await command(ask,1000)
 await command({type:'travel',where:'desk'},1000)
 assert.equal((await command({...confirm,token:third.suggestion.token},1000)).code,422)
})
test('P05 · 退出、释放、载入保留毫秒，不补离线时间',async t=>{
 const {send}=fixture(t)
 await send({})
 const exit=await send({pulse:true,release:true,revision:0},2999)
 assert.equal(exit.nowMs,at(9,21)+2999)
 const resumed=await send({window:'second_window'},1888888)
 assert.equal(resumed.nowMs,exit.nowMs)
 assert.equal((await send({window:'second_window',pulse:true,revision:0},1888889)).nowMs,exit.nowMs+1)
})
