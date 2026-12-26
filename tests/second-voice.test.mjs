import test from 'node:test'
import assert from 'node:assert/strict'
import {create,view,command,settle,boundary} from '../world/watch.mjs'
import {at,MINUTE} from '../world/schedule.mjs'
import {derive} from '../world/continuation/bridge.mjs'
import {voiceView,voiceInput} from '../world/first-watch/voice.mjs'
import {entry,officeOutcome,validVoice,carried,trialStart,trialEnd,castOff,shiftEnd} from '../world/first-watch/voice-ledger.mjs'
import {validRegister} from '../world/first-watch/records.mjs'

const slot='test_margin_v4'
const fresh=()=>create(slot)
const cmd=(w,type,props={})=>command(w,{type,...props})
const feet=w=>({x:w.watch.pos[0],z:w.watch.pos[1]})
const act=(w,op,arg='')=>cmd(w,'voice',{op,arg,...feet(w)})
const drive=async(w,route)=>{
 for(const part of route.split(' ')){
  const [op,arg]=part.split('/')
  const before=w.clock.nowMs
  const fare=op==='walk'?voiceView(w).rides.find(r=>r.key===arg&&r.allowed):null
  await act(w,op,arg)
  if(op==='walk'){
   assert(fare,part)
   assert.equal(w.clock.nowMs,before+fare.minutes*MINUTE,part)
   assert.deepEqual(w.watch.pos,[fare.x,fare.z])
  }
  assert(validRegister(w),part)
 }
}
const ask=(w,id,text)=>cmd(w,'talk',{id,text})
const travel=(w,where)=>cmd(w,'travel',{where})
const stage=async(w,early=true)=>{
 for(const part of ['wax','tide','number'])await cmd(w,'letter',{...feet(w),part})
 await settle(w,boundary(w).atMs)
 await cmd(w,'infer',{answer:'void'})
 await cmd(w,'advance',{choice:early?0:1})
 await cmd(w,'wait',{until:'seal'})
}
const snapshots=new Map()
async function atDesk(pledged=true){
 const key=pledged?'pledge':'visit'
 if(!snapshots.has(key)){
  const w=fresh()
  await stage(w)
  await settle(w,at(10,26))
  await cmd(w,'respond',{eventId:w.visit.id,choice:'listen'})
  if(pledged)await ask(w,'martha',view(w).people.find(p=>p.id==='martha').options.find(t=>t.includes('只核公账')))
  snapshots.set(key,w)
 }
 return structuredClone(snapshots.get(key))
}
async function invited(){
 if(!snapshots.has('roll')){
  const w=await atDesk()
  await ask(w,'lin','愿意替我核实工钱吗？')
  await cmd(w,'ledger',{shares:13})
  await settle(w,trialStart)
  await travel(w,'chapel')
  await ask(w,'hermann','为什么每年都要点名？')
  await travel(w,'inn')
  await ask(w,'grace','汤是给谁的？')
  await travel(w,'desk')
  await settle(w,at(10,0,2))
  await cmd(w,'advance',{choice:0})
  assert.equal(w.turn,7)
  snapshots.set('roll',w)
 }
 return structuredClone(snapshots.get('roll'))
}

test('Second Voice • an unused 0.13 register and the original verdict keep their identity',async()=>{
 const w=fresh(),initial=structuredClone(w.watch.folio)
 assert(!voiceView(w))
 await assert.rejects(act(w,'chart','mine'))
 assert.deepEqual(w.watch.folio,initial)
 const old=await invited()
 assert(validRegister(old))
 assert(!entry(old))
 await cmd(old,'advance',{choice:0})
 assert.equal(old.verdict.route,'private')
 assert(!Object.hasOwn(derive(slot,old).seed,'voice'))
})

test('Second Voice • listening, the promise, asking permission and examining are distinct',async()=>{
 const w=await atDesk(false)
 await assert.rejects(act(w,'borrow'))
 await assert.rejects(act(w,'trace'))
 assert(!entry(w))
 const p=await atDesk()
 await assert.rejects(act(p,'trace'))
 const now=p.clock.nowMs
 await act(p,'sync')
 assert.equal(p.clock.nowMs,now)
 assert(!entry(p))
 await drive(p,'borrow')
 assert(!entry(p).trace)
 assert(!carried(p))
 await drive(p,'trace')
 assert.equal(p.clock.nowMs,now+MINUTE)
 await assert.rejects(act(p,'trace'))
 assert(!p.act.breached)
 assert.equal(view(p).folio.tasks.find(t=>t.id==='carbon').status,'done')
 assert(!carried(p))
})

test('Second Voice • leaving the window loses the private opportunity but keeps the public route',async()=>{
 const w=await atDesk()
 await drive(w,'borrow')
 await settle(w,at(10,49))
 await assert.rejects(act(w,'trace'))
 await drive(w,'walk/counter counter joel/quiet')
 assert(!entry(w).trace)
 assert(!voiceView(w).posted)
 assert.deepEqual(carried(w),{notice:'quiet'})
 assert(!w.act.breached)
})

test('Second Voice • original delivery time and no family testimony still allow a public check',async()=>{
 const w=fresh()
 await stage(w,false)
 assert.equal(w.act.delivery,'pending')
 assert(!voiceView(w))
 await settle(w,at(16,24))
 assert.equal(w.act.delivery,'absent')
 await assert.rejects(act(w,'borrow'))
 await drive(w,'walk/counter counter joel/open')
 assert(!w.act.pledge&&!entry(w).trace&&!entry(w).borrow)
 assert(!voiceView(w).posted)
 await settle(w,trialStart)
 assert(voiceView(w).posted)
 await assert.rejects(act(w,'joel','quiet'))
 assert.equal(entry(w).publication,'open')
})

test('Second Voice • command schema, clock, position and branch are authoritative',async()=>{
 const w=await atDesk()
 for(const patch of [{gate:'private'},{x:200},{op:'spawn'},{arg:'q'.repeat(13)}]){
  assert(!voiceInput.safeParse({type:'voice',op:'borrow',...feet(w),...patch}).success)
 }
 const now=w.clock.nowMs,atWindow=feet(w)
 await act(w,'sync')
 await assert.rejects(cmd(w,'voice',{op:'counter',x:65,z:-9}))
 await assert.rejects(act(w,'counter'))
 await assert.rejects(act(w,'walk','shed'))
 await assert.rejects(act(w,'chart','mine'))
 assert.deepEqual(feet(w),atWindow)
 assert.equal(w.clock.nowMs,now)
 assert(!entry(w))
 await drive(w,'borrow trace')
 for(const patch of [{branch:'another'},{version:13},{trace:now},{counter:now},{test:now},{unexpected:'fact'},{trace:now+3*MINUTE}]){
  const copy=structuredClone(w)
  Object.assign(entry(copy),patch)
  assert(!validRegister(copy),JSON.stringify(patch))
 }
})

for(const [guess,side,other,reading] of [['mine','south','north','wall'],['pump','north','south','tube'],['unsure','south','north','unsure']]){
 test('Second Voice • each hypothesis needs two local observations, including '+guess,async()=>{
  const w=await atDesk(false)
  await settle(w,trialStart)
  await drive(w,'chart/'+guess)
  assert.equal(voiceView(w).target,side)
  await assert.rejects(act(w,side))
  await drive(w,'walk/'+side)
  assert(!entry(w)[side])
  await drive(w,side)
  await assert.rejects(act(w,'test',reading))
  await assert.rejects(act(w,other))
  await drive(w,'walk/'+other+' '+other+' test/'+reading+' call walk/shed')
  await assert.rejects(act(w,'child'))
  const saved=JSON.parse(JSON.stringify(w))
  await drive(saved,'wait child')
  assert.equal(saved.clock.nowMs,at(13,3,1))
  assert.deepEqual(carried(saved),{conduit:true,shelter:true})
  assert.equal(entry(saved).reading,reading)
  assert.equal(entry(saved).side,other)
  await assert.rejects(act(saved,'cade'))
  assert(!w.watch.folio.voice.child)
  assert(!saved.act.pledge&&!saved.sawBell&&!saved.hasName)
 })
}

test('Second Voice • permission to test sound requires both a witness and a rescue, never a sender identity',async()=>{
 const w=await atDesk()
 await drive(w,'borrow trace walk/counter joel/open')
 await settle(w,trialStart)
 await drive(w,'chart/mine walk/south south walk/north north test/wall call walk/shed wait')
 await assert.rejects(act(w,'cade'))
 await drive(w,'child cade')
 assert.deepEqual(carried(w),{statement:true,shelter:true,conduit:true,notice:'open'})
 const tasks=view(w).folio.tasks
 for(const id of ['carbon','handler','doctor','shelter','conduit'])assert.equal(tasks.find(t=>t.id===id)?.status,'done',id)
 const altered=structuredClone(w)
 delete entry(altered).joel
 delete entry(altered).publication
 assert(!validVoice(altered))
 assert(!w.act.breached)
 await travel(w,'desk')
 await settle(w,at(10,0,2))
 await cmd(w,'advance',{choice:0})
 await drive(w,'begin/public listen pause finish/omit')
 assert.equal(w.verdict.responds,false)
 assert.deepEqual(derive(slot,w).seed.voice,{statement:true,shelter:true,conduit:true,notice:'open',line:'omit',review:false})
})

test('Second Voice • a warning is not a rescue and a closed site never turns into a memory',async()=>{
 const w=await atDesk()
 await settle(w,trialStart)
 await drive(w,'chart/pump walk/north north walk/south south test/wall')
 const late=structuredClone(w)
 await settle(late,shiftEnd)
 await assert.rejects(act(late,'call'))
 await drive(w,'call walk/shed')
 await settle(w,castOff)
 await assert.rejects(act(w,'child'))
 assert.deepEqual(carried(w),{warned:true,conduit:true})
 const stale=await atDesk()
 await settle(stale,trialEnd)
 await assert.rejects(act(stale,'chart','pump'))
 assert(!entry(stale))
})

test('Second Voice • no record from an uncorroborated check or a borrowed object',async()=>{
 const w=await atDesk()
 w.act.verdict='thirteen'
 w.verifiedBy=['lin']
 assert.equal(officeOutcome(w),false)
 await drive(w,'borrow')
 assert.equal(officeOutcome(w),false)
})

for(const [closing,route] of [['wait','public'],['private','private'],['omit','echo'],['return','echo']]){
 test('Second Voice • a different custody choice can leave the same review open / '+closing,async()=>{
  const w=await invited()
  await drive(w,'begin/public')
  await assert.rejects(act(w,'begin','private'))
  await assert.rejects(cmd(w,'advance',{choice:1}))
  await drive(w,'listen pause')
  assert(entry(w).recalled)
  const x=structuredClone(w)
  await drive(x,'finish/'+closing)
  assert.equal(x.verdict.route,route)
  assert.equal(x.verdict.responds,route!=='echo')
  assert.equal(view(x).voiceAfter.review,true)
  assert.deepEqual(derive(slot,x).seed.voice,{corrected:true,line:closing,review:true})
  assert(!entry(w).finish&&!w.verdict)
  entry(x).recalled=false
  assert(!validVoice(x))
  assert.throws(()=>derive(slot,x))
 })
}
