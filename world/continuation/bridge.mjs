import {createHash} from 'node:crypto'
import {at} from '../clock.mjs'
import {population} from '../citizens.mjs'
import {resolve} from '../ending.mjs'
import {memory} from '../evolution.mjs'
import {validWards} from '../wards/service.mjs'
import {validBell} from '../wards/bell.mjs'
import {recordOf,validTable,afterTable} from '../first-watch/friend-ledger.mjs'
import {carried,validVoice} from '../first-watch/voice-ledger.mjs'
import {validRelay} from '../wards/relay.mjs'

const residents=new Set(population().map(p=>p.id))
const validPence=n=>Number.isSafeInteger(n)&&n>=0
const distinct=list=>Array.isArray(list)&&new Set(list).size===list.length
const invalid=()=>{throw Error('前三日的结案记录不完整或相互矛盾，请检查原卷。')}

// Read only the sealed world. In particular, do not run a migration, advance
// the clock, call the epilogue writer or attach the parent's arrays to the child.
export function derive(slot,w){
 const match=typeof slot==='string'&&/^(?:test_)?margin_v4(?:_council([ABC]))?$/.exec(slot)
 if(!match||w?.watch?.studySlot!==slot||w.margin?.edition!==4||w.council?.case!==match[1])
  throw Error('这份案卷与所选的第四版分卷不符。')
 const branch=w.work?.branchId
 if(w.work?.id!=='greyhaven'||typeof branch!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(branch)||w.margin.branch!==branch||
    w.clock?.branchId!==branch||w.agency?.ledger&&w.agency.ledger.branch!==branch)
  throw Error('前三日的分卷编号不一致。')
 if(w.turn!==8||w.clock.day!==3||w.clock.nowMs!==at(7,20,3)||!Array.isArray(w.clock.done)||
    !w.clock.done.includes(branch+'/chapter8')||!w.verdict)
  throw Error('请先完成第三日的点名，等到十一月一日早上七时二十分封卷。')

 const {route,responds,proof,confidence}=w.verdict
 const ink=w.act?.ink,marks=w.watch.marks
 if(!['public','private','echo'].includes(route)||!Number.isSafeInteger(confidence)||
    ![proof,responds,w.hasName,w.invited,w.privateHearing,w.sawBell].every(v=>typeof v==='boolean')||
    !Number.isInteger(ink)||ink<0||ink>3||
    !distinct(marks)||!marks.every(m=>['wax','tide','number'].includes(m))||
    !Array.isArray(w.people)||!distinct(w.signed)||!distinct(w.verifiedBy)||w.verifiedBy.some(id=>!w.signed.includes(id))||
    !Array.isArray(w.work.chapters)||w.work.chapters.some(c=>c?.branchId!==branch)||
    !Array.isArray(w.margin.rounds)||w.margin.index!==3||w.margin.rounds.length!==3||
    w.margin.rounds.some((r,i)=>r?.index!==i||!validPence(r.loss)||!w.clock.done.includes(branch+'/marginBell/'+r.atMs))||
    !Array.isArray(w.events)||!w.events.some(e=>e?.turn===8))invalid()
 const people=new Map()
 for(const p of w.people){
  if(!residents.has(p?.id)||people.has(p.id)||!Number.isSafeInteger(p.trust))invalid()
  people.set(p.id,p)
 }
 if(people.size!==residents.size||w.signed.some(id=>!people.has(id)))invalid()

 // The original game can still override a willing witness if the player
 // missed the hearing. Do not grant a public answer on that route.
 let expected
 try{
  expected=resolve(w)
  if(w.signed.some(id=>!memory(w,id).some(m=>m.object==='testimony')))invalid()
 }catch{invalid()}
 if(route!==(w.missedHearing?'echo':expected.route)||responds!==(!w.missedHearing&&expected.responds)||
    proof!==expected.proof||confidence!==expected.confidence)invalid()

 const lost={}
 for(const id of ['lin','otto','nora']){
  const p=people.get(id)
  const desk=p.dutyAccount?.lostPence??0,margin=p.marginLoss??0
  if(!validPence(desk)||!validPence(margin)||!validPence(desk+margin))invalid()
  lost[id]=desk+margin
 }
 const delivery=['accepted','refused','absent'].includes(w.act.delivery)?w.act.delivery:'unknown'
 if(delivery!=='unknown'&&w.knock?.outcome&&w.knock.outcome!==delivery)invalid()
 const seed={route,ink,delivery,signed:[...w.signed],lost,aid:w.council?.sent?.paid===1,
  secret:w.hasName,marks:[...marks],trust:Object.fromEntries([...residents].map(id=>[id,people.get(id).trust]))}
 // Never grant a courier or reveal testimony just because the player visited a door.
 // Preserve the identity of pre-Footsteps volumes, including their existing saves.
 if(recordOf(w)!==undefined){
  if(!validTable(w)||!afterTable(recordOf(w)))invalid()
  seed.table=afterTable(recordOf(w))
 }
 if(w.watch?.folio?.voice!==undefined){
  if(!validVoice(w))invalid()
  const observed=carried(w)
  if(observed)seed.voice=observed
 }
 if(w.watch.routeEdition>=12){
  if(!validWards(w)||!validBell(w)||!validRelay(w))invalid()
  const a=w.wards,b=w.thread?.plan,district={}
  if(a?.asked)district.water=a.result||'expired'
  if(a?.bowl)district.bowl=a.bowl
  if(a?.letter)district.letter=a.collected?'read':'left'
  if(b?.read)district.bell={by:w.thread.other||w.thread.owner,result:b.result}
  else if(b?.sent)district.bell={result:'sealed'}
  if(Object.keys(district).length)seed.neighbourhood=district
 }
 // Carry the technique and its price, never the personal journal or a
 // room's ward. Leave the hash for existing, pre-lodging volumes untouched.
 if(w.lamp){
  if(!distinct(w.lamp.read)||!validPence(w.lamp.load)||w.lamp.load>4||w.lamp.room||w.lamp.prompt)invalid()
  const wave=w.lamp.read.includes('wave')
  if(wave&&(!w.lamp.read.includes('wax')||!['wax','tide'].every(id=>marks.includes(id))))invalid()
  if(wave||w.lamp.load)seed.study={wave,load:w.lamp.load}
 }

 // A rewind can produce a different verdict within the same branch. Do not
 // tie the continuation to a bookmark token, a heartbeat or reworded prose.
 const facts=[seed,responds,proof,confidence,w.invited,w.privateHearing,!!w.missedHearing,
  w.sawBell,w.exposed,w.verifiedBy,w.council?.current?.mode,w.watch.sites,
  w.margin.rounds.map(r=>[r.worker,r.loss,r.diverted,r.seen,r.initiative,r.request?.kind])]
 const digest=createHash('sha256').update(JSON.stringify(facts)).digest('hex')
 return {key:slot+':'+branch+':'+digest,seed}
}
