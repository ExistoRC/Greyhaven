import {readFileSync,writeFileSync,appendFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {buildPlan,requests,settleBatch,protocol,protocolHash,factors,replay} from './protocol.mjs'
import {callSavant,configured} from '../../world/savant.mjs'
import {model} from '../../world/subq-transport.mjs'

const mode=process.argv[2]??'--dry'
assert(['--dry','--live','--resume','--replay'].includes(mode))
const live=mode==='--live'||mode==='--resume'
const output=new URL(live?'results.json':'dry.json',import.meta.url)
const ledger=new URL('calls.ndjson',import.meta.url)
if(mode==='--replay'){
 const path=process.argv[3]?resolve(process.argv[3]):new URL('results.json',import.meta.url)
 const result=JSON.parse(readFileSync(path,'utf8'))
 console.log('Replayed',replay(result).length,'positions from',Object.keys(result.calls).length,'requests')
 process.exit(0)
}
const calls={},rows=[]
const data={protocol,protocolHash,factors,model,reasoning:'low',live,days:7,seed:'grey-1897',calls,rows}
if(live){
 assert(configured(),'未提供 SubQ 环境凭证。')
 assert(!existsSync(output),'已有完成记录，使用 --replay 核验。')
 if(mode==='--resume'){
  for(const line of readFileSync(ledger,'utf8').trim().split('\n').filter(Boolean)){
   const r=JSON.parse(line)
   assert.equal(r.protocolHash,protocolHash)
   assert(!calls[r.hash])
   calls[r.hash]=r.result
  }
 }else writeFileSync(ledger,'',{flag:'wx'})
}
const branches=buildPlan()
let failed=0
let blocked=false
async function judge({hash,packet,move}){
 const row={actor:move.actorId,kind:move.kind}
 if(!live){
  calls[hash]={...row,status:'dry',choice:move.fallback,ms:0}
  return
 }
 assert(Object.keys(calls).length<152)
 const {answer,meta}=await callSavant(packet)
 assert.equal(hash,meta.hash)
 const {http,status,code,ms,startUTC,model,input,output,reasoning,sent}=meta
 const result={...row,http,status,code,ms,startUTC,model,input,output,reasoning,sent,choice:answer?.choice??null}
 appendFileSync(ledger,JSON.stringify({protocolHash,hash,result})+'\n')
 calls[hash]=result
 failed=answer?0:failed+1
 if(failed>=5||[401,402,403,429].includes(http))blocked=true
 if(!answer)console.log('fallback',row.actor,http,status,ms)
}
for(let day=1;day<=7;day++){
 const tasks=requests(branches,day)
 // Mix the arms and variants so one factor does not always run first.
 const pending=[...new Map(tasks.map(t=>[t.hash,t])).values()].filter(t=>!calls[t.hash])
  .sort((x,y)=>x.hash.localeCompare(y.hash))
 const count=pending.length
 async function worker(){
  while(!blocked&&pending.length)await judge(pending.shift())
 }
 await Promise.all(Array.from({length:4},worker))
 assert(!blocked,'暂停派发。请核验供应商状态，再以 --resume 恢复。')
 rows.push(...settleBatch(tasks,calls))
 console.log('D'+day,'new',count,'total',Object.keys(calls).length,'positions',rows.length)
}
assert.equal(rows.length,448)
replay(data)
writeFileSync(output,JSON.stringify(data,null,2)+'\n',live?{flag:'wx'}:{})
console.log('ok',mode,Object.values(calls).filter(c=>!c.choice).length,'fallback requests')
