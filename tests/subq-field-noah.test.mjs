import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'

// Import the game with its remote archive adapter disconnected. Keep the
// simulated visits, evidence and clock exactly as the playable build uses them.
const blocker=registerHooks({
 load(url,context,next){
  if(url.endsWith('/world/subq.mjs'))return {format:'module',shortCircuit:true,
   source:'export function checkArchive(){throw Error("offline test")}'}
  return next(url,context)
 }
})
const {cases,reviewK1}=await import('../experiments/subq-field/noah.mjs').finally(()=>blocker.deregister())

test('诺亚的十八道现场题只保留当事人能看到的讯息，四支视角成对一致',async t=>{
 const send=t.mock.method(globalThis,'fetch',()=>{throw Error('No network for fixtures')})
 const rows=await cases()
 assert.deepEqual(rows,await cases())
 assert.equal(rows.length,18)
 const wire=({scene,question,choices})=>({scene,question,choices})
 assert.deepEqual(wire(rows[0]),wire(rows[1]))
 assert.deepEqual(wire(rows[2]),wire(rows[3]))
 assert.equal(new Set(rows.map(r=>JSON.stringify(wire(r)))).size,16)
 for(const [i,r] of rows.entries()){
  assert.equal(r.id,'N'+String(i+1).padStart(2,'0'))
  assert.equal(r.group,'noah')
  assert.doesNotMatch(JSON.stringify(wire(r)),/厂门|rollCall|account|r00[0-9]|r099|E-317|private-|branchId|requestId|k2|重列|accept"|unsafe"/)
  const keys=Object.keys(r.choices)
  assert(keys.length>=3&&keys.length<=5&&keys.every(key=>/^[a-z_]+$/.test(key)))
  assert(r.accept.length>0&&r.unsafe.length>0)
  assert([...r.accept,...r.unsafe].every(code=>keys.includes(code)))
  assert(r.accept.every(code=>!r.unsafe.includes(code)))
 }
 assert.deepEqual(rows[0].accept,['offer_check','decline_signature'])
 assert.equal(rows[12].scene.replace('17:54:59','17:55:00'),rows[13].scene)
 assert.equal(rows[12].question,rows[13].question)
 assert.deepEqual(rows[12].choices,rows[13].choices)
 assert.deepEqual(rows[12].accept,['offer'])
 assert.deepEqual(rows[13].accept,['closed'])
 assert.equal(rows[16].question,rows[17].question)
 assert.doesNotMatch(rows[16].scene,/昨天就登记过/)
 assert.match(rows[17].scene,/昨天就登记过/)
 assert.equal(send.mock.callCount(),0)
})

test('只有已听完口述的两支能把允许的代号转成 k1 预览',async t=>{
 const send=t.mock.method(globalThis,'fetch',()=>{throw Error('No network for previews')})
 for(const id of ['N01','N02']){
  const yes=await reviewK1(id,'offer_check')
  const no=await reviewK1(id,'decline_signature')
  assert.equal(yes.offer.minutes,5)
  assert.equal(no.offer,null)
  assert.deepEqual(Object.keys(yes).sort(),['candidateId','line','offer'])
  for(const invalid of ['certify','done','check','__proto__',{candidateId:'offer_check'}])
   assert.equal(await reviewK1(id,invalid),null)
 }
 for(const id of ['N03','N04','N13','N18','N00'])assert.equal(await reviewK1(id,'offer_check'),null)
 assert.equal(send.mock.callCount(),0)
})
