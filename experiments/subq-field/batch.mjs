import {mkdirSync,readFileSync,readdirSync,writeFileSync,openSync,closeSync,unlinkSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {submit,fingerprint} from './transport.mjs'

export const base=fileURLToPath(new URL('../../data/subq-field-1218/',import.meta.url))
export const results=()=>existsSync(base)?readdirSync(base).filter(f=>f.endsWith('.result.json')).map(f=>JSON.parse(readFileSync(join(base,f),'utf8'))):[]
const save=(path,obj)=>writeFileSync(path,JSON.stringify(obj,null,2)+'\n',{flag:'wx'})
export async function run(group,tasks,concurrency=4,inspect=()=>false){
 if(!/^[a-z0-9-]+$/.test(group)||tasks.length>120||concurrency>7)throw Error('Invalid batch')
 const index=tasks.map(({id,body})=>({id,sha256:fingerprint(body)}))
 if(index.some(x=>!/^[a-zA-Z0-9-]+$/.test(x.id))||new Set(index.map(e=>e.id)).size!==index.length)throw Error('Invalid IDs')
 console.log(group,index.length,'requests,',tasks.reduce((n,t)=>n+Buffer.byteLength(t.body),0),'bytes')
 if(process.argv.at(-1)!=='--live')return
 mkdirSync(base,{recursive:true})
 // Reserve a small separate lane for the replay. At most seven other
 // independent one-turn requests are dispatched by the main runner.
 const replay=['follow','guard','bound'].includes(group)
 const lock=join(base,replay?'follow.lock':'dispatch.lock')
 if(replay)concurrency=Math.min(concurrency,3)
 const token=openSync(lock,'wx')
 try{
  const manifest=join(base,group+'.plan.json')
  if(existsSync(manifest)){
   if(JSON.stringify(JSON.parse(readFileSync(manifest,'utf8')))!==JSON.stringify(index))throw Error('Plan changed. Give the revised cohort a separate name.')
  }else save(manifest,index)
  const done=results()
  let posted=done.length,usage=done.reduce((n,t)=>n+(t.input??0)+(t.output??0),0)
  const pending=tasks.filter(({id})=>!done.some(r=>r.id===id&&r.group===group))
  let stop=false,errors=0
  const worker=async()=>{
   while(!stop&&pending.length){
    if(posted>=180||usage>=750000){stop='run limit';break}
    const {id,body}=pending.shift()
    const path=join(base,group+'-'+id)
    if(existsSync(path+'.sent.json')){stop='unresolved prior dispatch';break}
    if(!process.env.SUBQ_API_KEY?.trim())throw Error('Missing credentials')
    save(path+'.sent.json',{id,group,hash:fingerprint(body)})
    posted++
    const meta=await submit(body)
    const row={id,group,...meta}
    save(path+'.result.json',row)
    usage+=(meta.input??0)+(meta.output??0)
    console.log(id,meta.http,meta.status,meta.code,meta.ms,meta.input,meta.output)
    errors=['error','timeout'].includes(meta.status)?errors+1:0
    if([400,401,402,403,404,429].includes(meta.http)||errors>=2||inspect(row))stop='inspect before continuing'
   }
  }
  await Promise.all(Array.from({length:concurrency},worker))
  console.log('total',posted,'usage',usage,'remaining',pending.length,'stop',stop)
  if(stop)process.exitCode=1
 }finally{closeSync(token);unlinkSync(lock)}
}
