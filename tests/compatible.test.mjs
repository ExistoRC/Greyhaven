import test from 'node:test'
import assert from 'node:assert/strict'
import {compatibleManager,compatibleProvider,endpoint} from '../world/compatible.mjs'
import {LiveSession} from '../world/live-session.mjs'
const account={slot:'test_margin_v4',window:'sample-window',op:'use',base:'https://service.invalid/api/v1/',model:'team/role-3',value:'example-only-credential'}
const own=(s,w)=>s===account.slot&&w===account.window
const answer=(payload,code=200)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(payload)}}]}),{status:code})
const talk={kind:'talk',choices:{chat:'回应'},question:'What did you see?'}
test('Second provider • HTTPS, optional local service, and explicit destination',()=>{
 assert.equal(endpoint(account).url,'https://service.invalid/api/v1/chat/completions')
 assert.equal(endpoint({...account,base:'http://127.0.0.1:7777/v1/chat/completions/',value:''}).host,'127.0.0.1:7777')
 for(const base of ['http://service.invalid/v1','file:///dev/secret','https://' + 'a:b@provider.test/','https://service.invalid/v1?key=x','https://service.invalid/v1#path','http://localhost.example.com/','http://10.1.2.3/','bad url'])assert.throws(()=>endpoint({...account,base}))
 for(const data of [{value:''},{model:''},{value:'two words'},{model:'key\nname'}])assert.throws(()=>endpoint({...account,...data}))
})
test('Second provider • test alone never switches, scoped packets never contain credentials',async()=>{
 const calls=[]
 const manager=compatibleManager({send:async(url,config)=>{
  const body=JSON.parse(config.body)
  calls.push({url,body})
  assert.equal(config.redirect,'error')
  assert.equal(config.headers.Authorization,'Bearer '+account.value)
  assert.equal(body.model,account.model)
  assert(!config.body.includes(account.value))
  if(body.messages.length===1)return answer({choice:'ok'})
  assert.deepEqual(JSON.parse(body.messages[1].content),talk)
  assert(!('reasoning_effort' in body))
  return answer({choice:'chat',reply:'The bell was silent.',extra:'discard'})
 }})
 let live=null
 const run=op=>manager.run({...account,op},own,r=>{live=r})
 assert.equal((await run('test')).code,'tested')
 assert(!live)
 assert(!JSON.stringify(calls[0]).includes(talk.question))
 const applied=await run('use')
 assert(!JSON.stringify(applied).includes(account.value))
 assert.deepEqual(applied.profile,{host:'service.invalid',model:account.model})
 assert.equal(applied.code,'using')
 const session=new LiveSession(live)
 assert(!session.enabled)
 assert.deepEqual(session.status().profile,applied.profile)
 assert.deepEqual(await live(talk),{answer:{choice:'chat',reply:'The bell was silent.'}})
 assert.equal((await live({...talk,question:'api_key=never'})).answer,null)
 assert.equal(calls.length,3)
 assert.equal((await run('default')).code,'default')
 assert(!live)
 assert.equal(manager.status().profile,null)
})
test('Second provider • cancellation, an unowned window or a failed probe preserves the active service',async()=>{
 let live,owner=true,mode='ready'
 const manager=compatibleManager({send:async()=>{
  if(mode==='fail')return answer({choice:'error'},401)
  if(mode==='close')owner=false
  return answer({choice:'ok'})
 }})
 const run=(more={})=>manager.run({...account,...more},()=>owner,r=>{live=r})
 assert.equal((await run()).code,'using')
 const initial=live
 assert.equal((await run({op:'save'})).code,'invalid')
 mode='fail'
 assert.equal((await run({model:'wrong'})).code,'failed')
 mode='close'
 assert.equal((await run()).code,'closed')
 assert.equal((await run({op:'default'})).code,'closed')
 assert.equal(live,initial)
 const pending=compatibleProvider(endpoint(account),(_url,c)=>new Promise((_,reject)=>c.signal.addEventListener('abort',()=>reject(Error('cancelled')))))
 const abort=new AbortController()
 const result=pending.call(talk,abort.signal)
 await new Promise(r=>setImmediate(r))
 abort.abort()
 assert.equal((await result).answer,null)
})
test('Second provider • unknown actions, reflected credentials and malformed JSON fall back locally',async()=>{
 for(const fake of [()=>answer({choice:'write-world',reply:'ok'}),()=>answer({choice:'chat',reply:account.value}),()=>new Response('not-json'),()=>answer({choice:'chat',reply:'x'.repeat(530000)}),()=>answer({choice:'chat',reply:''})]){
  const provider=compatibleProvider(endpoint(account),fake)
  assert.equal((await provider.call(talk)).answer,null)
 }
 const local=compatibleProvider(endpoint({...account,base:'http://localhost:8383/v1',value:''}),async(u,c)=>{
  assert(!('Authorization' in c.headers))
  return answer({choice:'hold'})
 })
 assert.deepEqual(await local.call({kind:'handoff',choices:{hold:'留单'}}),{answer:{choice:'hold'}})
})
