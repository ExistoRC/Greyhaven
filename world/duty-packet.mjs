import {actorContext} from './worldbook.mjs'

// No player conversation is forwarded to a duty desk, including the speaker's own.
export function dutyPacket(w,{kind,actorId,scene,question,choices,impact}){
 const packet={kind,scene,question,choices}
 if(impact)packet.stakes=impact
 if(kind==='initiative'){
  const p=w.people.find(person=>person.id===actorId)
  const {recent,...context}=actorContext(w,p,scene)
  packet.context=context
 }
 return packet
}
