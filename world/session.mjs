import {randomUUID} from 'node:crypto'
import {z} from 'zod'
import {probeSavant} from './subq.mjs'

export const slotName=z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/)
const application=z.object({
 slot:slotName,policy:z.literal('greyhaven-preview-1'),accepted:z.literal(true),
 mode:z.enum(['local','subq','council','continuation'])
}).strict()

// A session belongs to one running window. Grants never enter SQLite, logs, or
// exported saves. A local client cannot upgrade its session by setting act.live.
export function sessions(probe=probeSavant,now=Date.now){
 const grants=new Map()
 let generation=0
 function expire(){
  const time=now()
  for(const [id,entry] of grants)if(entry.until<=time)grants.delete(id)
 }
 return {
  reset(){generation++;grants.clear()},
  async enter(raw){
   const initial=generation
   const parsed=application.safeParse(raw)
   if(!parsed.success)return {status:'invalid'}
   if(parsed.data.mode==='local')return {status:'local'}
   const purpose=parsed.data.mode
   if(purpose==='council'&&!/^(?:test_)?margin_v4_council[ABC]$/.test(parsed.data.slot))return {status:'invalid'}
   if(purpose==='continuation'&&!/^(?:test_)?margin_v4(?:_council[ABC])?$/.test(parsed.data.slot))return {status:'invalid'}
   const status=purpose==='council'||purpose==='continuation'?await probe(undefined,undefined,true):await probe()
   if(initial!==generation||status!=='ready')return {status:status==='missing'?'missing':'failed'}
   expire()
   if(grants.size>=128)grants.delete(grants.keys().next().value)
   const grant=randomUUID()
   // V4 asks separately for each archive request. Retain the original
   // window-long agreement only for the previous editions.
   const once=/^(?:test_)?margin_v4(?:_|$)/.test(parsed.data.slot)
   grants.set(grant,{slot:parsed.data.slot,purpose,once,until:now()+(once?60000:43200000)})
   return {status,grant}
  },
  permits(slot,id,purpose='subq'){
   expire()
   const grant=grants.get(id)
   if(!grant||grant.slot!==slot||grant.purpose!==purpose)return false
   if(grant.once)grants.delete(id)
   return true
  }
 }
}
