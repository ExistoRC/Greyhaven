// Offline regrade. A fingerprint verifies input consistency, not provider identity.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {modes,grade,prepare,calls,reassemble} from './protocol.mjs'
import {caseIds} from './cases.mjs'
import {project} from './project.mjs'
const url=new URL('./receipts.json',import.meta.url)
const trials=new URL('../../outputs/long-town-12k/',import.meta.url)
const get=json=>JSON.parse(readFileSync(json,'utf8'))
const unknown=desk=>desk&&Object.values(desk).every(n=>n==='unknown')
export function importResults(){
 const store={}
 for(const id of caseIds)for(const mode of modes){
  const key=id+'.'+mode
  const files=Array.from({length:calls(mode)},(_,i)=>new URL(key+'.'+i+'.json',trials))
  if(files.every(existsSync))store[key]=files.map(file=>{
   const raw=get(file)
   const permitted=['hash','at','finish','reasoning','http','status','model','ms','input','output','sent','result']
   if(Object.keys(raw).some(k=>!permitted.includes(k))||/sk-|bearer |https?:\/\//i.test(JSON.stringify(raw)))throw Error('Unexpected receipt metadata')
   return raw
  })
 }
 return store
}
export async function replay(store=get(url)){
 const rows=[]
 for(const id of caseIds)for(const mode of modes){
  const key=id+'.'+mode
  const receipts=store[key]
  if(!receipts){rows.push({key,valid:false,why:'pending'});continue}
  const plan=await prepare(id,mode)
  if(receipts.length!==plan.packets.length||receipts.some((r,i)=>r.hash!==plan.packets[i].hash))throw Error('Input drift '+key)
  const result=grade(plan,receipts)
  const row={key,...result,seconds:Math.round(receipts.reduce((n,r)=>n+r.ms,0)/1000),records:plan.packets[0].rows.size}
  if(row.valid){
   row.abstain=unknown(row.proof)
   row.consistent=receipts.filter(r=>r.result?.desk).every(r=>JSON.stringify(r.result.desk)===JSON.stringify(receipts[0].result.desk))
   row.play=await project(plan.s.world,result.answers)
  }else row.reason=receipts.map(r=>r.finish||r.status)
  rows.push(row)
 }
 return rows
}
export async function recoveries(store=get(url)){
 const rows=[]
 for(const id of caseIds){
  const r=await reassemble(id,store)
  if(!r)continue
  const {s}=await prepare(id,'separate')
  rows.push({key:id+'.combined',...r,play:await project(s.world,r.answers)})
 }
 return rows
}
function print(rows){
 console.log('Recorded Savant decisions / local regrade / no live requests')
 console.log('case       input total  sec.*    shifts: Nora / Carter / Otto       [receipt link boiler arrears]    net/pool in pence   seat   trust')
 for(const r of rows){
  const prefix=r.key.padEnd(11)
  if(!r.valid){console.log(prefix,'--',r.why??r.violations,r.reason??'');continue}
  const votes=Object.values(r.answers).map(a=>a.choice).join(' / ')
  const checks=[r.letter,r.path,r.account,r.loss].map(n=>n?'ok':'--').join(' ')
  const p=r.play
  console.log(prefix,String(r.input).padEnd(12),String(r.seconds).padEnd(7),votes.padEnd(32),checks.padEnd(23),
   (p.personalLoss+' / '+p.publicSpend).padEnd(18),String(p.seat).padEnd(7),p.assurance)
 }
 console.log('* sum of request seconds, including provider reasoning. Each group uses its first desk report for adjudication.')
 console.log('Costs are NEW losses through 20:30 in a fixed follow-through, excluding the optional runner. -- is not verified. Missing evidence should trigger abstention.')
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const collect=process.argv.includes('--import')
 const store=collect?importResults():get(url)
 const extras=process.argv.includes('--combined')
 const rows=extras?await recoveries(store):await replay(store)
 if(collect)writeFileSync(url,JSON.stringify(store,null,2)+'\n')
 if(process.argv.includes('--json'))console.log(JSON.stringify(rows,null,2))
 else if(extras){
  console.log('Post-hoc assembly only. Excluded from formal results. No new model calls.')
  for(const r of rows)console.log(r.key,r.origins.join(' + '),r.play.actions.join(' / '),'relay',r.runner??'-','personal loss',r.play.personalLoss)
 }else {
  print(rows)
  const packets=Object.values(store).flat()
  console.log(rows.filter(r=>r.valid).length+'/'+rows.length+' batches passed. '+packets.filter(r=>r.result).length+'/'+packets.length+' replies parsed. Use --combined for separate post-hoc replays.')
 }
}
