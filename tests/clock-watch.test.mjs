import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {z} from 'zod'
import * as rules from '../world/watch.mjs'
import {attachTown} from '../world/town-service.mjs'
import {at} from '../world/clock.mjs'

async function checked(){
 const w=rules.create()
 for(const part of ['number','wax','tide'])await rules.command(w,{type:'letter',x:19,z:44.5,part})
 return w
}
test('交接无人跟随也会办完，公文与目击严格分开',async()=>{
 const w=await checked()
 const b=rules.boundary(w)
 assert.equal(b.kind,'copies')
 await rules.settle(w,b.atMs-1)
 assert.equal(w.watch.stage,3)
 assert.equal(rules.view(w).dossier.length,0)
 assert.equal(w.traces.length,0)
 await assert.rejects(rules.command(w,{type:'infer',answer:'void'}))
 await rules.settle(w,b.atMs)
 const v=rules.view(w)
 assert.equal(w.where,'desk')
 assert.equal(v.tail.stage,4)
 assert.equal(v.dossier.length,4)
 assert(v.dossier.every(r=>r.source==='copy'))
 assert.equal(w.traces.length,0)
 assert(!JSON.stringify(v.dossier).match(/袖口|红笔|印钳/))
 await rules.command(w,{type:'infer',answer:'void'})
 await rules.command(w,{type:'advance',choice:0})
 assert.equal(w.act.ink,2)
 assert.equal(rules.boundary(w).kind,'seal')
})
test('亲眼看一次后离开，可以凭副联补齐，其余三件不能算作目击',async()=>{
 const w=await checked()
 await rules.command(w,{type:'travel',where:'post'})
 await rules.command(w,{type:'observe',stage:0,x:19,z:24})
 await rules.command(w,{type:'chime',until:'copies'})
 const d=rules.view(w)
 assert.equal(d.traces.length,1)
 assert.deepEqual(d.dossier.map(x=>x.source),['sight','copy','copy','copy'])
 await assert.rejects(rules.command(w,{type:'chime',until:'copies'}))
 await rules.command(w,{type:'chime',until:'lastCall'})
 assert.equal(w.clock.nowMs,at(9,38))
 assert.equal(w.order,undefined)
 assert.equal(w.act.ink,3)
 assert.equal(rules.view(w).canRewrite,true)
})
test('等待不会代答，站在别处拨表不会看到东街敲门',async()=>{
 const w=await checked()
 for(const until of ['copies','lastCall','seal','shiftStart','knock','receipt'])await rules.command(w,{type:'chime',until})
 assert.equal(w.clock.nowMs,at(16,20))
 assert.equal(w.knock.witnessed,false)
 assert.equal(rules.view(w).delivery.outcome,'absent')
 assert.equal(rules.boundary(w).kind,'visit')
 assert.equal(w.act.ink,3)
})
function storage(t){
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE timeline(slot TEXT,revision INTEGER,content TEXT,PRIMARY KEY(slot,revision))')
 t.after(()=>db.close())
 return {db,latest:db.prepare('SELECT * FROM timeline WHERE slot=? ORDER BY revision DESC LIMIT 1'),
  insert:db.prepare('INSERT INTO timeline VALUES (?,?,?)')}
}
test('0.9 最新卷和走时检查点只读导入，已记录的目击继续保留',async t=>{
 const src=storage(t),dest=storage(t),w=await checked()
 await rules.command(w,{type:'travel',where:'post'})
 await rules.command(w,{type:'observe',stage:0,x:19,z:24})
 delete w.watch.sources
 src.db.exec('CREATE TABLE town_clock(slot TEXT PRIMARY KEY,revision INTEGER,ms INTEGER)')
 src.insert.run('watch_book',3,JSON.stringify(w))
 src.db.prepare('INSERT INTO town_clock VALUES (?,?,?)').run('watch_book',3,at(9,23))
 rules.importBook(src.db,dest.insert)
 const migrated=JSON.parse(dest.latest.get('watch_book').content)
 assert.equal(migrated.clock.nowMs,at(9,23))
 assert.equal(migrated.watch.stage,1)
 await rules.command(migrated,{type:'chime',until:'copies'})
 assert.equal(rules.view(migrated).dossier[0].source,'sight')
 assert.equal(src.latest.get('watch_book').content,JSON.stringify(w))
})
test('倍率只放大新收到的有效走时，在副联送达和封袋前停下；重复和越权请求不推进',async t=>{
 const store=storage(t)
 const w=await checked()
 store.insert.run('test_pace',0,JSON.stringify(w))
 let handler,now=0
 const app={post(path,cb){handler=cb}}
 attachTown(app,{...store,port:47929,test:true,rules,query:z.object({type:z.literal('restart')}),now:()=>now})
 const send=async body=>{
  const response={code:200,set(){},status(n){this.code=n;return this},json(v){this.value=v},sendStatus(n){this.code=n}}
  await handler({headers:{host:'127.0.0.1:47929'},body:{slot:'test_pace',window:'pace_first',elapsed:now,...body}},response)
  return {code:response.code,...response.value}
 }
 const start=await send({})
 assert.equal(start.boundary.kind,'copies')
 const pulse={pulse:true,rate:5,revision:0}
 now=1000
 assert.equal((await send(pulse)).nowMs,at(9,21)+5000)
 assert.equal((await send(pulse)).nowMs,at(9,21)+5000)
 assert.equal((await send({...pulse,rate:999})).code,400)
 assert.equal((await send({...pulse,window:'other_window'})).code,409)
 now+=1000
 assert.equal((await send({...pulse,rate:20})).nowMs,at(9,21)+25000)
 now+=60000
 const arrived=await send({...pulse,rate:60})
 assert.equal(arrived.stopped,'copies')
 assert.equal(arrived.nowMs,start.boundary.atMs)
 assert.equal(arrived.dossier.length,4)
 now+=60000
 const late=await send({...pulse,rate:60,revision:arrived.revision})
 assert.equal(late.stopped,'lastCall')
 assert.equal(late.nowMs,at(9,38))
 assert.equal(late.turn,0)
 now+=1000
 assert.equal((await send({pulse:true,revision:late.revision})).nowMs,at(9,38)+1000)
})

