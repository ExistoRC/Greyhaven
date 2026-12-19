// Shared without importing the town, game configuration or player sessions.
import {fingerprint} from './transport.mjs'

export const order=(entries,seed)=>[...entries].map((value,i)=>({value,key:fingerprint(seed+'-'+i)}))
 .sort((a,b)=>a.key.localeCompare(b.key)).map(r=>r.value)
export const shape=fields=>({type:'object',additionalProperties:false,required:Object.keys(fields),properties:fields})
