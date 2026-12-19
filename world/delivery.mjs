import {placeOf,record} from './evolution.mjs'
import {at} from './clock.mjs'
import {hearNoah} from './consequences.mjs'
import cards from '../localization/visit.json' with {type:'json'}

// A delivery has exactly one opportunity for a follow-up, within the next
// interval. Older saves have no invitation; merely opening them must not
// manufacture an encounter.
export const invalidResponse='此刻无法这样回应。'
export const receiptText=outcome=>cards['zh-Hans']['b_slip_'+outcome]
const actor={accepted:'martha',refused:'martha',absent:'noah'}
const eventId=w=>[w.work.branchId,2,'delivery',w.act.delivery].join('/')
const returnKey='private-return-register'
const person=(w,id)=>w.people.find(p=>p.id===id)

export function queueVisit(w){
 if(w.turn!==1||w.visit||!Object.hasOwn(actor,w.act.delivery))return
 const outcome=w.act.delivery
 w.visit={id:eventId(w),outcome,actorId:actor[outcome],status:'queued'}
}

function valid(w,v){
 return v&&v.id===eventId(w)&&v.outcome===w.act.delivery&&v.actorId===actor[v.outcome]
}

// Run after tick. A departure, opening the notebook, or reading the same
// snapshot twice must never turn an invitation into a face-to-face meeting.
export function settleVisit(w){
 const v=w.visit
 if(w.turn!==2||!valid(w,v)||v.status!=='queued')return
 const p=person(w,v.actorId)
 if(!p)return
 v.place=placeOf(w,p)
 v.status='pending'
 if(w.clock)v.expiresAtMs=v.outcome==='accepted'?at(11):at(18)
}

export function visitView(w){
 const v=w.visit
 if(!valid(w,v)||w.turn<2)return null
 const {id,outcome,actorId,place,status}=v
 const p=person(w,actorId)
 if(!p)return null
 const local=w.where===place&&placeOf(w,p)===place
 const view={id,outcome,actorId,place,status,local}
 if(Number.isFinite(v.expiresAtMs))view.expiresAtMs=v.expiresAtMs
 if(Number.isInteger(v.spokenAt))view.linesSince=w.chat.length-v.spokenAt
 // The player's field note survives the visit. Only the two people who
 // actually compared the register have the matching private memory.
 if(status==='checked'&&outcome==='absent'&&p.known.includes(returnKey)&&
    person(w,v.sorterId)?.known.includes(returnKey))return {...view,sorterId:v.sorterId}
 if(w.turn!==2||w.verdict||w.clock?.nowMs>=v.expiresAtMs||placeOf(w,p)!==place||!['pending','deferred','heard'].includes(status))return null
 // Normal dialogue can settle Martha's request without using the card.
 if(outcome==='accepted'&&w.act.pledge||outcome==='refused'&&w.act.wageSlip)return null
 return view
}

export function respondVisit(w,id,choice){
 const v=visitView(w)
 if(!v||v.id!==id||w.turn!==2||v.status==='checked')throw Error('这次约见已结束。')
 if(choice==='defer'&&v.status==='pending')w.visit.status='deferred'
 else if(choice==='decline'&&v.status!=='heard')w.visit.status='declined'
 else if(choice==='listen'&&v.status!=='heard'&&v.local){
  w.visit.status='heard'
  w.visit.spokenAt=w.chat.length
  hearNoah(w)
 }
 else if(choice==='check'&&v.status==='heard'&&v.local&&v.outcome==='absent'&&v.place===(w.clock?'counter':'post')){
  const sorter=w.people.find(p=>p.job==='分拣员'&&placeOf(w,p)===v.place)
  if(!sorter)throw Error('分拣员不在邮局。')
  const fact='退件簿上，东街三号的回执号昨天就登记过。封口完好，红线上打的是退件结。'
  record(w,v.actorId,fact,returnKey,null,'查档')
  record(w,sorter.id,fact,returnKey,null,'查档')
  w.visit.sorterId=sorter.id
  w.visit.status='checked'
  w.visit.spokenAt=w.chat.length
 }else throw Error(invalidResponse)
 return w
}
