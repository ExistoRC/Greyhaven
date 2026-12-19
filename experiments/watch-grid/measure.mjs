import assert from 'node:assert/strict'
import {arms,buildPlan,requests,settleBatch,project} from './protocol.mjs'
import {requestBody} from '../../world/savant.mjs'
import {fingerprint} from '../../world/subq-transport.mjs'

const named=(a,b)=>'A'+a+'B'+b
const relevant=day=>day.day>=2
const common=(left,right)=>left.options.includes(right.code)&&right.options.includes(left.code)
const matching=(l,r)=>JSON.stringify(l.options)===JSON.stringify(r.options)
const count=(days,key)=>days.filter(d=>d[key]).length
function cell(rows,a,b){
 const seen=new Map(rows.filter(r=>r.a===a&&r.b===b).map(r=>[[r.arm,r.day,r.kind].join('/'),r]))
 assert.equal(seen.size,28)
 const days=[]
 let priorFailure=false
 for(let day=1;day<=7;day++){
  const [assist,abstain]=arms.map(arm=>{
   const h=seen.get([arm,day,'handoff'].join('/')),i=seen.get([arm,day,'initiative'].join('/'))
   assert(i&&h)
   return {i,h}
  })
  const {h:l,i:s}=assist,{h:r,i:t}=abstain
  // The receiving desk sees yesterday's slip, never today's outgoing request.
  const usable=!priorFailure&&l.via==='model'&&r.via==='model'
  const diverged=l.code!==r.code
  days.push({day,assist,abstain,usable,diverged,menu:!matching(l,r),
   both:diverged&&common(l,r),sameMenuDiff:diverged&&matching(l,r),
   hold:l.code==='hold',return:r.code==='return',issued:['issue','review'].includes(l.code),
   pair:s.action==='pair',pairValid:usable&&s.via==='model'})
  priorFailure=!usable||[s,t].some(x=>x.via!=='model')
 }
 const paired=days.filter(relevant),valid=paired.filter(d=>d.usable)
 return {a,b,id:named(a,b),days,n:valid.length,diff:count(valid,'diverged'),
  raw:count(paired,'diverged'),menu:count(valid,'menu'),both:count(valid,'both'),
  sameMenuDiff:count(valid,'sameMenuDiff'),hold:count(valid,'hold'),
  returned:count(valid,'return'),issued:count(valid,'issued'),
  pairs:days.filter(d=>d.pairValid&&d.pair).length}
}
// Match each switch to its counterpart without changing the other three.
// A day counts once per cell pair. This estimates a descriptive path difference.
export function switches(cells){
 return ['a','b'].flatMap(axis=>[1,2].map(bit=>{
  const pairs=[]
  for(const low of cells.filter(c=>!(c[axis]&bit))){
   const high=cells.find(c=>c[axis]===(low[axis]|bit)&&c[axis==='a'?'b':'a']===low[axis==='a'?'b':'a'])
   assert(high)
   const compare=low.days.filter(l=>relevant(l)&&l.usable&&high.days[l.day-1].usable)
   const before=count(compare,'diverged')
   const after=compare.filter(l=>high.days[l.day-1].diverged).length
   pairs.push({low:low.id,high:high.id,n:compare.length,before,after})
  }
  const sum=k=>pairs.reduce((n,p)=>n+p[k],0)
  return {axis,bit,pairs,n:sum('n'),before:sum('before'),after:sum('after')}
 }))
}
// Contrast responses to the exact same receipt, desk and authorized menu.
// No repeated hash pair or local fallback gets credit for a new response.
export function direct(data){
 const branches=buildPlan(),blocks=new Map()
 for(let day=1;day<=7;day++){
  const tasks=requests(branches,day)
  for(const {w,a,b,move,hash} of tasks){
   const k=move.kind,level=k==='initiative'?a:b
   const group=fingerprint(requestBody(project(w,move,0,0)))
   if(!blocks.has(group))blocks.set(group,{k,day,variants:new Map()})
   const v=blocks.get(group).variants
   if(v.has(level))assert.equal(v.get(level),hash)
   v.set(level,hash)
  }
  settleBatch(tasks,data.calls)
 }
 return ['initiative','handoff'].flatMap(kind=>[1,2].map(bit=>{
  const result={kind,bit,n:0,changed:0,excluded:0,first:0,second:0,comparisons:[]}
  for(const {k,day,variants:v} of blocks.values()){
   if(k!==kind||kind==='handoff'&&day===1)continue
   for(const [level,hash] of v){
    if(level&bit||!v.has(level|bit))continue
    const other=v.get(level|bit)
    assert.notEqual(hash,other)
    const l=data.calls[hash],r=data.calls[other]
    if(!l.choice||!r.choice){result.excluded++;continue}
    const focus=k==='initiative'?'check':'hold'
    result.n++
    if(l.choice!==r.choice)result.changed++
    if(l.choice===focus)result.first++
    if(r.choice===focus)result.second++
    result.comparisons.push({day,level,actor:l.actor,left:l.choice,right:r.choice,hash,other})
   }
  }
  return result
 }))
}
export function summarize(data){
 assert(data.live,'正式计分只读实测文件')
 const cells=Array.from({length:16},(_,i)=>cell(data.rows,i%4,Math.floor(i/4)))
 const attempts=Object.values(data.calls)
 const completed=attempts.filter(c=>c.choice!==null)
 const ms=completed.map(c=>c.ms).sort((a,b)=>a-b)
 const usage=key=>completed.reduce((s,c)=>s+(c[key]??0),0)
 const q=p=>ms[Math.ceil(p*ms.length)-1]??null
 return {calls:attempts.length,valid:completed.length,input:usage('input'),output:usage('output'),p50:q(.5),p95:q(.95),
  failures:attempts.filter(c=>!c.choice),fallbacks:data.rows.filter(r=>r.via==='fallback').length,
  cells,switches:switches(cells),direct:direct(data)}
}
