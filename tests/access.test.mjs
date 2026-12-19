import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,readFileSync,rmdirSync} from 'node:fs'
import {accessManager,vault} from '../world/access.mjs'
import {probeSavant} from '../world/subq.mjs'
import {sessions} from '../world/session.mjs'

const identity={slot:'margin_v4',window:'test_owner_1'}
function fixture(probe=async()=> 'ready',env=''){
 let value='',resets=0
 const store={read:()=>value,save:k=>{value=k},clear:()=>{value=''}}
 const manager=accessManager({store,probe,env})
 return {store,manager,changed:()=>resets,run:(op,key,owns=()=>true)=>
  manager.run({...identity,op,value:key},owns,()=>resets++)}
}
test('Connection test uses only the fixed model listing, without a prompt or key in results',async()=>{
 const sample=randomUUID()
 const f=fixture(key=>probeSavant(key,async(url,init)=>{
  assert.equal(url,'https://api.subq.ai/v1/models')
  assert.equal(init.body,undefined)
  assert.equal(init.redirect,'error')
  assert.ok(init.headers.Authorization==='Bearer '+sample)
  return Response.json({data:[{id:'subq-savant-latest'}]})
 },true))
 const result=await f.run('test',sample)
 assert.equal(result.code,'tested')
 assert.equal(f.manager.key(),'')
 assert.equal(f.changed(),0)
 assert.ok(!JSON.stringify(result).includes(sample))
})
test('Session overrides saved key. Clearing disables even an external fallback for this run',async()=>{
 const a=randomUUID(),b=randomUUID(),external=randomUUID()
 const f=fixture(undefined,external)
 assert.equal((await f.run('status')).source,'env')
 assert.equal((await f.run('save',a)).code,'saved')
 assert.equal((await f.run('use',b)).code,'using')
 assert.ok(f.manager.key()===b&&f.store.read()===a)
 assert.ok(accessManager({store:f.store,env:external}).key()===a)
 assert.equal((await f.run('clear')).code,'cleared')
 assert.equal(f.manager.key(),'')
 assert.equal(f.store.read(),'')
 assert.equal(f.changed(),3)
})
test('Failed probe, invalid input, unowned request and storage failure preserve the working key',async()=>{
 const initial=randomUUID(),bad=randomUUID(),good=randomUUID()
 const f=fixture(async k=>k===bad?'failed':'ready',initial)
 assert.equal((await f.run('use',bad)).code,'failed')
 assert.equal((await f.run('use',good+'\nfoo')).code,'invalid')
 assert.equal((await f.run('save',good,()=>false)).code,'closed')
 f.store.save=()=>{throw Error('unavailable')}
 assert.equal((await f.run('save',good)).code,'storage')
 assert.ok(f.manager.key()===initial)
 assert.equal(f.changed(),0)
})
test('Stale window cannot commit a late response or overwrite another update',async()=>{
 let finish,open=true
 const f=fixture(()=>new Promise(resolve=>{finish=resolve}))
 const pending=f.run('save',randomUUID(),()=>open)
 assert.equal((await f.run('clear')).code,'busy')
 open=false
 finish('ready')
 assert.equal((await pending).code,'closed')
 assert.equal(f.store.read(),'')
})
test('Rotation expires previous and still pending one-shot grants',async()=>{
 const gate=sessions(async()=> 'ready')
 const req={slot:identity.slot,policy:'greyhaven-preview-1',accepted:true,mode:'continuation'}
 const previous=await gate.enter(req),inFlight=gate.enter(req)
 gate.reset()
 assert.equal(gate.permits(identity.slot,previous.grant,'continuation'),false)
 assert.equal((await inFlight).status,'failed')
})
test('Windows CurrentUser storage round trip has no plaintext key',{skip:process.platform!=='win32'},()=>{
 const dir=mkdtempSync(join(tmpdir(),'greyhaven-vault-'))
 try{
  const sample=randomUUID(),v=vault('sample',dir)
  v.save(sample)
  assert.ok(!readFileSync(join(dir,'sample.dpapi')).includes(sample))
  assert.ok(vault('sample',dir).read()===sample)
  v.clear()
  assert.equal(v.read(),'')
 }finally{vault('sample',dir).clear();rmdirSync(dir)}
})

