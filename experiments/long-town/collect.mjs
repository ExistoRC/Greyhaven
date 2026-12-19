import {mkdirSync,readFileSync,existsSync,writeFileSync} from 'node:fs'
import {prepare,requestPacket,grade,modes} from './protocol.mjs'
import {caseIds} from './cases.mjs'
const dir=new URL('../../outputs/long-town-12k/',import.meta.url)
const live=process.argv.includes('--send')
const jobs=process.argv.slice(2).filter(a=>!a.startsWith('--'))
if(!jobs.length||jobs.length>15)throw Error('Specify A.town or up to 15 fixed conditions. See README.')
if(live&&!process.env.SUBQ_API_KEY?.trim())throw Error('No backend key configured')
if(live)mkdirSync(dir,{recursive:true})
const planned=new Set()
for(const label of jobs){
 const [id,mode]=label.split('.')
 if(!caseIds.includes(id)||!modes.includes(mode)||label!==id+'.'+mode||planned.has(label))throw Error('Unknown or repeated trial')
 planned.add(label)
}
async function evaluate(label){
 const [id,mode]=label.split('.')
 const plan=await prepare(id,mode)
 const receipts=[]
 for(const [i,packet] of plan.packets.entries()){
  const file=new URL(label+'.'+i+'.json',dir)
  let entry
  if(existsSync(file)){
   entry=JSON.parse(readFileSync(file,'utf8'))
   if(entry.hash!==packet.hash)throw Error('Fixture has changed. Keep previous run.')
  }else if(live){
   entry=await requestPacket(packet)
   writeFileSync(file,JSON.stringify(entry,null,2)+'\n',{flag:'wx'})
  }else{
   console.log('PLAN',label,i,packet.actors,packet.rows.size,Buffer.byteLength(packet.body));continue
  }
  receipts.push(entry)
  console.log(label,i,entry.http,entry.status,entry.ms,entry.input,entry.output??'-')
  if(!entry.result||entry.http!==200){process.exitCode=1;console.log('INCOMPLETE',label,entry.finish);if(entry.http&&[401,402,403,429].includes(entry.http))queue.length=0}
 }
 if(receipts.length){
  const out=grade(plan,receipts)
  console.log(label,JSON.stringify(out))
  if(!out.valid)process.exitCode=1
 }
}
const queue=[...planned]
async function run(){
 while(queue.length)await evaluate(queue.shift())
}
await Promise.all(Array.from({length:process.argv.includes('--pair')?2:1},run))

