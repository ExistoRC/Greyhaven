// Offline audit of original batches only. Input hashes establish reproducibility,
// not provider identity. Partial ballots are never used to repair a batch.
import {readFileSync} from 'node:fs'
import {caseIds} from './cases.mjs'
import {grade,modes,prepare} from './protocol.mjs'

const receipts=JSON.parse(readFileSync(new URL('./receipts.json',import.meta.url),'utf8'))
const batches=[],ballots=[],options=new Set(),pairs=new Map()
let requests=0,parsed=0
for(const id of caseIds)for(const mode of modes){
 const key=id+'.'+mode
 const plan=await prepare(id,mode)
 const records=receipts[key]
 if(!Array.isArray(records)||records.length!==plan.packets.length)throw Error('Missing receipt records '+key)
 const {valid}=grade(plan,records)
 batches.push({mode,valid})
 for(const [i,packet] of plan.packets.entries()){
  const record=records[i]
  requests++
  if(record?.hash!==packet.hash)throw Error('Input drift '+key+' #'+i)
  const result=record.result
  // grade() stops at the first missing reply. Check later replies independently.
  if(result){
   if(record.status!=='completed'||record.http!==200||!/^subq-savant-(latest|1\.4(?:-\d{4}-\d\d-\d\d)?)$/.test(record.model))
    throw Error('Unexpected reply metadata '+key+' #'+i)
   if(Object.keys(result).length!==packet.keys.length||!packet.keys.every(k=>result[k]&&typeof result[k]==='object'))
    throw Error('Unexpected reply format '+key+' #'+i)
   parsed++
  }
  for(const actor of packet.actors){
   const task=plan.s.tasks.find(t=>t.actorId===actor)
   const slot=id+'/'+actor+'/'
   for(const choice of Object.keys(task.choices))options.add(slot+choice)
   const vote=result?.[actor]
   const ok=!!vote&&Object.hasOwn(task.choices,vote.choice)&&vote.witness==='unknown'&&
    task.facts.some(f=>f.id===vote.ref&&f.owner===actor&&f.scope==='private')
   ballots.push({mode,actor,valid,ok,missing:!vote,choice:vote?.choice,option:slot+vote?.choice})
   if(actor==='nora'&&['solo','separate'].includes(mode)&&['A','B'].includes(id))
    pairs.set(key,{body:packet.body,choice:ok?vote.choice:null})
  }
 }
}

const passed=batches.filter(b=>b.valid)
const usable=ballots.filter(b=>b.ok)
const complete=usable.filter(b=>b.valid)
const coverage=rows=>new Set(rows.map(b=>b.option)).size+'/'+options.size
console.log('Offline audit of original receipts only. No post-hoc combinations.')
console.log(`Parsed replies ${parsed}/${requests} | valid batches ${passed.length}/${batches.length} | usable ballots ${usable.length}/${ballots.length}`)
console.log(`Ballots by batch status: ${complete.length} valid, ${usable.length-complete.length} from failed batches. Missing ${ballots.filter(b=>b.missing).length}, rejected ${ballots.filter(b=>!b.missing&&!b.ok).length}.`)
console.log(`Distinct legal choices by case and actor: ${coverage(usable)} overall, ${coverage(complete)} in valid batches.`)
for(const actor of new Set(ballots.map(b=>b.actor))){
 const rows=usable.filter(b=>b.actor===actor)
 const choices=new Set([...options].filter(o=>o.split('/')[1]===actor).map(o=>o.split('/')[2]))
 const counts=[...choices].map(c=>c+'='+rows.filter(b=>b.choice===c).length)
 console.log(actor,rows.length+'/'+ballots.filter(b=>b.actor===actor).length,counts.join(' '))
}
for(const mode of ['solo','separate']){
 const a=pairs.get('A.'+mode),b=pairs.get('B.'+mode)
 const same=a.body===b.body
 console.log(`Nora ${mode} A/B: identical request bodies=${same}, choices=${a.choice??'missing'}/${b.choice??'missing'}`)
}
console.log('Choice variation alone cannot establish a benefit from shared context.')
