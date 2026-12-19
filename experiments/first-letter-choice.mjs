// Offline SQ-2 experiment. This module has no transport, credentials or world writer.
import {randomUUID} from 'node:crypto'
import {visitView} from '../world/delivery.mjs'
import {memory,placeOf} from '../world/evolution.mjs'
import {quoteAction,DAY,MINUTE} from '../world/schedule.mjs'

const options={
 offer_check:{decision:'partial_accept',line:'簿子我陪您看。可门里是谁，这儿我不能写。'},
 decline_signature:{decision:'refuse',line:'我隔着门听了那么一声，先生。您叫我签个字，我拿什么作保？'}
}
const keys=['basis','candidateId','decision','requestId','reveal']
const oneSource=ids=>Array.isArray(ids)&&ids.length===1&&ids[0]==='k1'

function scene(w){
 if(!w.clock||w.turn!==2||w.verdict||w.clock.nowMs>=DAY)return
 const v=visitView(w)
 if(v?.actorId!=='noah'||v.place!=='counter'||!v.local||v.status!=='heard'||v.outcome!=='absent')return
 const noah=w.people.find(p=>p.id==='noah')
 const source=memory(w,noah.id).find(r=>r.id===w.caseFile?.account?.sourceId&&
  r.object==='private-door-voice'&&r.status==='confirmed'&&
  noah.memory.some(m=>m.id===r.id&&m.key===r.object&&m.chapterId===r.chapterId))
 if(!source)return
 const quota=quoteAction(w.clock,'register')
 const clerk=w.people.find(p=>p.job==='分拣员'&&placeOf(w,p)===v.place)
 if(!clerk||!quota.ok||quota.endMs>=v.expiresAtMs)return
 return {branch:w.work.branchId,visit:v.id,source:source.id,clerk:clerk.id,
  spoken:v.linesSince,stamp:w.clock.nowMs}
}

// Uses one fixed fictional request. Snapshot identity, internal ids and validation
// are kept inside the closure. Even an accepted reply only produces a preview.
export function prepareChoice(w,revision){
 if(!Number.isSafeInteger(revision)||revision<0)return null
 const initial=scene(w)
 if(!initial)return null
 const requestId=randomUUID()
 const minutes=Math.floor(initial.stamp/MINUTE)
 const input={
  requestId,actorId:'noah',where:'counter',day:1,
  time:[Math.floor(minutes/60),minutes%60].map(n=>String(n).padStart(2,'0')).join(':'),
  playerWords:'你肯陪我核一眼昨天的簿子吗？这声音的事，你能也替我签个字吗？',
  known:[{id:'k1',kind:'heard',text:'第三下敲门后我听见一声到，隔门没见着人。'}],
  pressure:['怕签错东西连累转正','愿意帮忙把差事做完'],
  mayRetellToVale:['k1'],candidates:Object.keys(options)
 }
 let consumed=false
 function review(current,currentRevision,answer){
  if(consumed||currentRevision!==revision||JSON.stringify(scene(current))!==JSON.stringify(initial))return null
  if(!answer||typeof answer!=='object'||Array.isArray(answer)||answer.requestId!==requestId||
   Object.keys(answer).sort().join('|')!==keys.join('|')||typeof answer.candidateId!=='string'||
   !Object.hasOwn(options,answer.candidateId)||!oneSource(answer.basis)||
   !Array.isArray(answer.reveal)||answer.reveal.length>0&&!oneSource(answer.reveal))return null
  const option=options[answer.candidateId]
  if(option.decision!==answer.decision)return null
  consumed=true
  return {candidateId:answer.candidateId,
   line:answer.reveal.length?option.line:answer.candidateId==='offer_check'
    ?'簿子我陪您看。签字的事，您就别难为我了。':'先生，今天这字我签不了。',
   offer:answer.candidateId==='offer_check'?{label:'与诺亚当面核簿',minutes:5}:null}
 }
 return {input,review}
}
