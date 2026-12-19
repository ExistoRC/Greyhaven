// An explicitly requested second pass, never a replacement for the initial
// dated ledger. A failure gets at most one additional request. If the new
// decision changes tomorrow's input, replay the engine before asking again.
import {readFileSync,writeFileSync,appendFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {buildPlan,requests,settleBatch,replay} from './protocol.mjs'
import {callSavant,configured} from '../../world/savant.mjs'
import {audit} from './audit.mjs'

const source=JSON.parse(readFileSync(new URL('results.json',import.meta.url)))
assert(source.live)
replay(source)
audit(source)
const out=new URL('supplement.json',import.meta.url)
const journal=new URL('supplement.ndjson',import.meta.url)
const again=process.argv.includes('--resume')
const preview=!(again||process.argv.includes('--live'))
const calls={},rows=[],additional={}
const branches=buildPlan()
if(!preview){
 assert(configured()&&!existsSync(out))
 if(again){
  for(const line of readFileSync(journal,'utf8').split('\n').filter(Boolean)){
   const {hash,result}=JSON.parse(line)
   assert(!additional[hash]&&!source.calls[hash]?.choice)
   additional[hash]=result
  }
 }else writeFileSync(journal,'',{flag:'wx'})
}
let failures=0
for(let day=1;day<=7;day++){
 const tasks=requests(branches,day)
 for(const [hash,{packet,move}] of new Map(tasks.map(t=>[t.hash,t]))){
  if(calls[hash])continue
  const old=source.calls[hash]
  if(old?.choice){calls[hash]=old;continue}
  if(preview){
   console.log(day,move.actorId,move.kind,old?.status)
   calls[hash]=old
   continue
  }
  if(!additional[hash]){
   assert(Object.keys(source.calls).length+Object.keys(additional).length<152)
   const {answer,meta}=await callSavant(packet)
   assert.equal(hash,meta.hash)
   const {http,status,code,ms,startUTC,model,input,output,reasoning,sent}=meta
   const result={actor:move.actorId,kind:move.kind,http,status,code,ms,startUTC,model,input,output,reasoning,sent,
    choice:answer?.choice??null,supplement:old?'retest':'new-state'}
   appendFileSync(journal,JSON.stringify({hash,result})+'\n')
   additional[hash]=result
   failures=answer?0:failures+1
   console.log(day,result.actor,result.supplement,result.choice??status,ms)
   assert(failures<4&&![401,402,403,429].includes(http))
  }
  calls[hash]=additional[hash]
 }
 rows.push(...settleBatch(tasks,calls))
}
const data={...source,phase:'supplement',calls,rows}
replay(data)
console.log(audit(data))
if(!preview)writeFileSync(out,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
