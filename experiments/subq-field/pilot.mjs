import {manifest,main,audit,check} from '../greyhaven-v1/pilot-check.mjs'
import {payload} from './transport.mjs'
import {run,results,base} from './batch.mjs'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
const plan=manifest()
const tasks=plan.map(({id})=>({id,body:payload(JSON.stringify(main(['packet',id])))}))
await run('p0',tasks,3,row=>{
 try{return check(row.id,JSON.parse(row.raw)).includes('私密串越界')}
 catch{return false}
})
const data=results().filter(row=>row.group==='p0')
if(data.length){
 const rows=plan.flatMap(({id,inputHash})=>{
  const r=data.find(r=>r.id===id)
  return r?[{id,inputHash,status:r.status,raw:r.raw}]:[]
 })
 if(process.argv.at(-1)==='--live')writeFileSync(join(base,'pilot.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
 console.log(audit(rows))
}
