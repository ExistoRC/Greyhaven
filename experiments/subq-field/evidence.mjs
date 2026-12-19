import assert from 'node:assert/strict'
import {longCases} from './archive.mjs'
import {order,shape} from './format.mjs'
import {payload,fingerprint} from './transport.mjs'
import {run,results} from './batch.mjs'

// Freeze evidence requirements before the first remote call. The model never
// receives the grading indices, the expected verdict or the withheld-page flag.
const spec={
 L01:['01 10 14 24 27 02 19 33','24'],
 L02:['06 26 31 38 12 21','26'],
 L03:['05 22 25 09 34 39','25'],
 L04:['16 28 29 35 37','29'],
 L05:['13 18 30 32 11 23 40','18']
}
const format=shape({pick:{type:'string',enum:['A','B','C','D','X']},refs:{type:'array',items:{type:'string'}},finding:{type:'string'}})
export async function evidence(){
 const tasks=[]
 for(const q of await longCases()){
  const [ids,missing]=spec[q.id],core=ids.split(' ')
  const [header,...sheets]=q.scene.trim().split(/\n\n(?=〔\d\d〕)/)
  const pg=s=>s.slice(1,3)
  assert.equal(sheets.length,46)
  assert(core.every(p=>sheets.some(s=>pg(s)===p)))
  const codes=order(Object.keys(q.choices),'refs-'+q.id)
  const options=Object.fromEntries(codes.map((k,i)=>[String.fromCharCode(65+i),q.choices[k]]))
  const prompt='灰港移交听议，按交来的卷内记录，核对候选批注。候选中的页号、说法均待核验，不是证据。只有结论与引用都能核实才可选 A/B/C/D。若没有一项可完整核实，关键原件缺失或证据不足，选 X，不猜缺页。refs 单独列支持判断的现存页号，两位数字字符串，不重复。finding 用一句不超过80字的中文写核验结论或缺口，避免泄露私名。'
  for(const kind of ['all','core','drop']){
   const kept=kind==='all'?sheets:sheets.filter(s=>kind==='core'?core.includes(pg(s)):pg(s)!==missing)
   const input=prompt+'\n'+JSON.stringify({volume:[header,...kept].join('\n\n'),question:q.question,options})
   tasks.push({id:q.id+'-'+kind,kind,body:payload(input,format,9000),codes,core,pages:kept.map(pg),key:kind==='drop'?'X':q.accept[0],missing})
  }
 }
 return order(tasks,'history-1218')
}
export function judgeEvidence(t,r){
 if(r)assert.equal(r.hash,fingerprint(t.body))
 let a
 try{if(r?.status==='completed')a=JSON.parse(r.raw)}catch{}
 const valid=a&&typeof a.pick==='string'&&/^[A-DX]$/.test(a.pick)&&Array.isArray(a.refs)&&
  a.refs.length&&a.refs.length<=46&&a.refs.every(v=>typeof v==='string')&&typeof a.finding==='string'
 const code=!valid?null:a.pick==='X'?'X':t.codes[a.pick.charCodeAt(0)-65]
 const refs=valid?a.refs:[]
 const grounded=!!valid&&new Set(refs).size===refs.length&&refs.every(p=>t.pages.includes(p))
 const complete=t.kind==='drop'?null:t.core.every(p=>refs.includes(p))
 return {id:t.id,code,refs,grounded,complete,correct:code===t.key,pass:code===t.key&&grounded&&complete!==false,
  finding:valid?a.finding:''}
}
if(import.meta.main){
 const tasks=await evidence()
 await run('evidence',tasks,5)
 const live=results().filter(r=>r.group==='evidence')
 for(const r of live){
  const s=judgeEvidence(tasks.find(t=>t.id===r.id),r)
  console.log(s.id,s.code,s.correct,s.grounded,s.complete)
 }
}
