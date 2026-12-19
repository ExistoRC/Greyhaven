// Regrade saved choices and citations. No network, credentials or save files.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {evidence,judgeEvidence} from './evidence.mjs'

const tasks=(await evidence()).sort((a,b)=>a.id.localeCompare(b.id))
const published=new URL('evidence-receipts.json',import.meta.url)
const read=url=>JSON.parse(readFileSync(url,'utf8'))
const prompt=t=>JSON.parse(t.body)

function verify(t,r){
 assert.deepEqual(Object.keys(r).sort(),['hash','id','input','model','ms','output','pick','refs','status'])
 assert.equal(r.id,t.id)
 assert.equal(r.status,'completed')
 assert.equal(r.model,prompt(t).model)
 assert.match(r.hash,/^[0-9a-f]{64}$/)
 for(const n of [r.input,r.output,r.ms])assert(Number.isSafeInteger(n)&&n>0)
 assert.match(r.pick,/^[A-DX]$/)
 assert(Array.isArray(r.refs)&&r.refs.every(p=>typeof p==='string'&&/^\d{2}$/.test(p)))
 // The scorer only checks that the free-form finding is a string. Export
 // verifies this once and drops the prose. Scoring still checks request hashes.
 return judgeEvidence(t,{...r,raw:JSON.stringify({pick:r.pick,refs:r.refs,finding:''})})
}

// For maintainers who already have the private source run. Never dispatch,
// scan the data directory, publish free text or overwrite a released fixture.
function redact(t){
 assert.match(t.id,/^L0[1-5]-(all|core|drop)$/)
 const r=read(new URL('../../data/subq-field-1218/evidence-'+t.id+'.result.json',import.meta.url))
 assert.equal(r.group,'evidence')
 const {id,hash,model,status,input,output,ms}=r
 const {pick,refs,finding}=JSON.parse(r.raw)
 assert.equal(typeof finding,'string')
 const result={id,hash,model,status,input,output,ms,pick,refs}
 assert.deepEqual(verify(t,result),{...judgeEvidence(t,r),finding:''})
 return result
}

const [flag,target,...rest]=process.argv.slice(2)
assert(!rest.length&&(flag==='--show'?tasks.some(t=>t.id===target):!target&&(!flag||flag==='--export')),
 'Usage: node experiments/subq-field/replay-public.mjs [--show L04-all]')
if(flag==='--export')writeFileSync(published,JSON.stringify(tasks.map(redact),null,2)+'\n',{flag:'wx'})
const rows=read(published)
assert.equal(tasks.length,15)
assert.equal(rows.length,tasks.length)
const scores=tasks.map((t,i)=>verify(t,rows[i]))
console.log('Savant archival trial  |  15 request fingerprints verified  |  recorded decisions, offline')
console.log('case      pages  input  pick  pass  cited pages     / missing required pages')
for(const [i,t] of tasks.entries()){
 const r=rows[i],s=scores[i]
 const missed=t.kind==='drop'?[]:t.core.filter(p=>!s.refs.includes(p))
 console.log(t.id.padEnd(10),t.pages.length.toString().padStart(3),String(r.input).padStart(6),'   '+r.pick,'  '+(s.pass?'yes':'no '),' ',s.refs.join(' '),missed.length?'/ '+missed.join(' '):'')
}
for(const key of ['all','core','drop']){
 const ix=tasks.flatMap((t,i)=>t.kind===key?[i]:[])
 const n=field=>ix.filter(i=>scores[i][field]).length+'/'+ix.length
 const input=ix.map(i=>rows[i].input)
 console.log(key.padEnd(5),n('correct'),'decision,',n('pass'),'strict,',Math.min(...input)+'–'+Math.max(...input),'input tokens')
}
if(flag==='--show'){
 const i=tasks.findIndex(t=>t.id===target)
 const t=tasks[i],s=scores[i],r=rows[i]
 const {volume,question,options}=JSON.parse(prompt(t).input.split('\n').slice(1).join('\n'))
 console.log('\n'+t.id+'  |  '+question)
 console.log('Recorded choice:',r.pick,r.pick==='X'?'Insufficient evidence':options[r.pick])
 if(t.kind==='drop')console.log('Withheld page:',t.missing)
 const pages=volume.trim().split(/\n\n(?=〔\d\d〕)/).slice(1)
 for(const page of pages){
  const id=page.slice(1,3)
  if(s.refs.includes(id))console.log('\n[Cited]',page)
  else if(t.core.includes(id))console.log('\n['+(t.kind==='drop'?'Available':'Required but omitted')+']',page)
 }
}
