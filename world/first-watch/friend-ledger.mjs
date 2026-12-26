// The table is an optional second-day engagement. Everything here is scoped
// to a real branch and a time written by the simulation, never to the UI.
import {at,DAY,MINUTE} from '../schedule.mjs'

export const offerAt=at(10,26),lastOffer=at(20,0,1)
export const closeAt=at(20,30,1),supper=at(19,45,1),lastSeat=closeAt-12*MINUTE
export const recordOf=w=>w.watch?.folio?.friends
export const firstShift=w=>w.act.delivery==='absent'?at(16,20):offerAt
export const availableTable=w=>{
 const f=w.watch?.folio
 return f?.version===13&&f.branch===w.work.branchId&&!w.council?.manual&&!w.verdict&&w.turn>=2&&
   !recordOf(w)&&w.clock.nowMs>=firstShift(w)&&w.clock.nowMs<lastOffer
}
export const tableKeys=['offer','host','worker','apron','coin','ferry','slip','foreman','book','ink','back','sent','correct','promise','covered','reply','signed','end']
export const hours=[0,1].flatMap(day=>[[at(12,50,day),at(18,0,day)],[at(18,10,day),at(21,10,day)]])
export function nextShift(time){
 return hours.find(([a,b])=>Math.max(a,time)<Math.min(b,closeAt))
}
// The worker needs time to actually read the words. No reply on her break,
// between shifts, or beyond the deadline. A missed answer stays missing.
export function dueReply(submitted){
 if(!submitted)return 0
 for(const [start,end] of hours){
  const t=Math.max(start,submitted)+5*MINUTE
  if(t<Math.min(lastSeat,end))return t
 }
 return 0
}
export const afterTable=a=>!a?.end?'':a.signed?'paid':a.covered?'helped':a.promise?'missed':a.reply?'declined':'shut'
export const awaiting=a=>a?.correct&&!a.signed?dueReply(a.correct):a?.sent&&!a.reply?dueReply(a.sent):0
// A long journey or an overnight chapter jump can span more than one
// delivery. Resolve them on the town clock before the next social turn.
export function nextTable(w){
 const a=recordOf(w)
 if(!a||a.end||a.branch!==w.work?.branchId)return null
 return Math.max(w.clock.nowMs,awaiting(a)||closeAt)
}
export const freeToAct=a=>!!a&&!a.end&&!a.promise&&!a.correct&&(!a.sent||!!a.reply)
export function validTable(w){
 const a=recordOf(w)
 if(a===undefined)return true
 if(!a||a.version!==15||a.branch!==w.work?.branchId||a.branch!==w.watch?.folio?.branch||
   !Number.isSafeInteger(a.offer)||a.offer<firstShift(w)||a.offer>=lastOffer)return false
 const now=w.clock.nowMs
 for(const [key,v] of Object.entries(a)){
  if(key==='version'||key==='branch')continue
  if(!tableKeys.includes(key)||!Number.isSafeInteger(v)||v<a.offer||v>now||v>closeAt||key!=='end'&&v===closeAt)return false
 }
 const later=(time,prior,cost)=>!!prior&&time>=prior+cost*MINUTE
 if(a.host&&(!later(a.host,a.offer,2)||a.host<at(11,2)||a.host>=at(21)&&a.host<at(8,12,1))||a.worker&&(!later(a.worker,a.offer,2)||!hours.some(([start,end])=>a.worker>=start+2*MINUTE&&a.worker<end)))return false
 if(a.apron&&(!w.act.pledge||!later(a.apron,a.offer,1))||a.coin&&!later(a.coin,Math.max(a.host||0,a.apron||0),1)||
    a.coin&&(!a.apron||!a.host)||a.ferry&&!later(a.ferry,a.host,1))return false
 if(a.slip&&(!later(a.slip,a.host,1)||a.slip<at(8,11,1))||a.foreman&&!later(a.foreman,a.slip,2))return false
 const heard=a.host&&a.worker&&Math.max(a.host,a.worker)
 const officeStart=a.book&&Math.floor(a.book/DAY)*DAY
 if(a.book&&(a.book<officeStart+at(8,22)||a.book>=officeStart+at(18)))return false
 if(a.ink&&(a.ink>=at(21)&&a.ink<at(8,12,1)))return false
 if(a.book&&a.ink||a.book&&!later(a.book,heard,12)||a.ink&&!later(a.ink,heard,2))return false
 if(a.back&&!later(a.back,a.book||a.ink,0))return false
 for(const [request,answer] of [['sent','reply'],['correct','signed']]){
  if(a[request]){
   const due=dueReply(a[request])
   if(!later(a[request],a.back,2)||!due||((due<=now?due:0)!==(a[answer]||0)))return false
  }else if(a[answer])return false
 }
 if(a.sent&&a.foreman&&a.sent>a.foreman)return false
 if(a.promise&&[a.book,a.ink,a.back].some(t=>t>a.promise))return false
 if(a.correct&&(a.sent?!later(a.correct,a.reply,2):!later(a.correct,a.foreman,2)))return false
 if(a.promise&&(a.correct||!later(a.promise,heard,1)||a.promise>=lastSeat||a.sent&&!later(a.promise,a.reply,1)))return false
 if(a.covered&&(!later(a.covered,a.promise,12)||a.covered<supper+12*MINUTE))return false
 if(a.end!==undefined&&a.end!==closeAt||!!a.end!==(now>=closeAt))return false
 // A single witness cannot be interviewed at two tables at the same instant.
 const actions=Object.entries({host:2,worker:2,apron:1,coin:1,ferry:1,slip:1,foreman:2,book:12,ink:2,back:0,sent:2,correct:2,promise:1,covered:12})
  .filter(([k])=>a[k]).sort(([i,ci],[j,cj])=>a[i]-a[j]||cj-ci)
 let previous=a.offer
 for(const [key,cost] of actions){
  if(a[key]<previous+cost*MINUTE)return false
  previous=a[key]
 }
 return true
}
