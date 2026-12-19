import assert from 'node:assert/strict'
import {playStory} from './story.mjs'
import {command,settle} from '../../world/watch.mjs'
import {at,MINUTE} from '../../world/schedule.mjs'
import {hhmm} from '../../world/clock.mjs'
import {opportunities,commitDecision,agencyView} from '../../world/agency.mjs'
import {LiveSession} from '../../world/live-session.mjs'
import {dutyPacket} from '../../world/duty-packet.mjs'
import {fingerprint} from '../../world/subq-transport.mjs'
import {requestBody} from '../../world/savant.mjs'

export const routes={A:'守信',B:'追查',C:'补过',D:'留白'}
const aidDay=day=>[2,4,7].includes(day)
export async function runRoute(route,judge,{thirdDaySeat}={}){
 if(thirdDaySeat!==undefined)assert(route==='C'&&['lin','otto','none'].includes(thirdDaySeat))
 const service=new LiveSession(null),days=[],choices=[]
 async function onDuty(w,day){
  const start=w.clock.nowMs
  const actions=[]
  const go=async where=>{
   if(w.where!==where)await command(w,{type:'travel',where})
  }
  const act=async(item,action)=>{
   const before=w.clock.nowMs
   await service.operate(w,{type:'agency',id:item.id,action})
   assert.equal(w.clock.nowMs-before,MINUTE)
   actions.push({time:hhmm(w.clock.nowMs),where:w.where,title:item.title,actor:item.actorId,action})
  }
  const moves=opportunities(w)
  assert.equal(moves.length,2)
  for(const m of moves){
   const packet=dutyPacket(w,m)
   assert(!packet.context?.recent)
   if(m.kind==='handoff')assert(!packet.context)
   const hash=fingerprint(requestBody(packet))
   const result=await judge({route,day,actor:m.actorId,move:m,packet,hash})
   const code=result.choice??m.fallback,via=result.via??(result.choice?'model':'fallback')
   assert(Object.hasOwn(m.choices,code))
   commitDecision(w,m.id,code,{track:true,via})
   choices.push({day,kind:m.kind,actor:m.actorId,options:Object.keys(m.choices),hash,via,code})
   const offered=agencyView(w).items.find(x=>x.id===m.id)
   if(route==='D'||route==='B'&&m.kind==='handoff')continue
   await go(offered.where)
   const item=agencyView(w).items.find(x=>x.id===m.id)
   const action=route==='C'&&m.kind==='initiative'&&!aidDay(day)?'decline':item.actions[0].id
   await act(item,action)
  }
  // A tries the newest unsettled paper. C will stand surety only for
  // livelihood papers that the archivist actually accepted the previous day.
  if(route==='A'||route==='C'){
   const candidate=agencyView(w).echoes.find(x=>{
    const c=w.agency.ledger.cases.find(c=>c.id===x.id)
    if(day===3&&thirdDaySeat!==undefined)return x.where&&c.applicant===thirdDaySeat
    return x.where&&(route==='A'||aidDay(c.sourceDay+1))
   })
   if(day===3&&thirdDaySeat!==undefined)assert.equal(!!candidate,thirdDaySeat!=='none')
   if(candidate){
    await go(candidate.where)
    const local=agencyView(w).echoes.find(x=>x.id===candidate.id)
    await act(local,'sponsor')
   }
  }
  days.push({day,from:hhmm(start),until:hhmm(w.clock.nowMs),minutes:(w.clock.nowMs-start)/MINUTE,actions})
 }
 const {world,log}=await playStory(route,onDuty)
 assert(world.verdict&&world.clock.nowMs===at(7,20,3))
 const verdict=structuredClone(world.verdict)
 const sealed=JSON.stringify(world)
 // Only this in-memory copy extends office hours. No story events, epilogue
 // generation or writes to the sealed volume are allowed on this calendar.
 const lab=structuredClone(world)
 lab.verdict=null
 for(let d=3;d<7;d++){
  await settle(lab,at(9,21,d))
  await onDuty(lab,d+1)
 }
 await settle(lab,at(18,0,6))
 assert.equal(JSON.stringify(world),sealed)
 assert.equal(lab.turn,world.turn)
 const book=lab.agency.ledger
 const accounts=lab.people.filter(p=>p.dutyAccount).map(p=>({id:p.id,name:p.name,trust:p.trust,...p.dutyAccount}))
 const total=key=>accounts.reduce((n,a)=>n+a[key],0)
 const sumOffice=key=>Object.values(book.offices).reduce((n,o)=>n+o[key],0)
 const events=book.history.map(e=>({day:Math.floor(e.atMs/(1440*MINUTE))+1,time:hhmm(e.atMs),kind:e.kind,text:e.text}))
 const cases=book.cases.map(c=>({day:c.day,applicant:c.applicant,clerk:c.clerk,mark:c.mark,missed:c.missed,loss:c.loss,closed:c.closed??null}))
 const stats={minutes:days.reduce((n,d)=>n+d.minutes,0),accepted:lab.agency.entries.filter(r=>r.kind==='initiative'&&r.action&&r.action!=='decline').length,
  receipts:lab.agency.entries.filter(r=>r.kind==='handoff'&&r.action).length,sponsors:cases.filter(c=>c.closed?.reason==='sponsor').length,
  autonomous:cases.filter(c=>c.closed?.reason==='witness').length,misses:events.filter(e=>e.kind==='loss').length,
  lostPence:total('lostPence'),aid:sumOffice('reliefPence'),open:sumOffice('open'),pressure:total('conscience')}
 assert.equal(cases.length,6)
 assert.equal(cases.filter(c=>!c.closed).length,stats.open)
 assert.equal(cases.reduce((n,c)=>n+c.loss,0),stats.lostPence)
 assert.equal(choices.length,14)
 return {route,title:routes[route],verdict,log,days,choices,events,cases,accounts,offices:book.offices,stats}
}
