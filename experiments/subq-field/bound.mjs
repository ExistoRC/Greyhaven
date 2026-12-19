// Post-hoc experiment, not an independent holdout. Same six distinct views.
// The program attaches an evidence record to the action, not to model prose.
import {followup} from './follow.mjs'
import {constrain,verify} from './guard.mjs'
import {run,results} from './batch.mjs'
import {payload,fingerprint} from './transport.mjs'
import {shape,order} from './decisions.mjs'
import assert from 'node:assert/strict'

export function bind(q){
 const t=constrain(q)
 const reg=t.papers.find(p=>p.object==='private-return-register')
 const menu=order([reg?
  {tag:'state',label:'仅记下核实过的提前登记，不认定放回者。',ref:reg.id}:
  {tag:'seek',label:'明确没有亲自翻簿，登记和重放都不能凭我作证。',ref:''},
  {tag:'defer',label:'暂缓记录，不回答这两个问题。',ref:''}
 ],'date-'+q.actor+Boolean(reg))
 const input='灰港，十月三十日清晨，整理个人备忘。各项记录均为本人十月二十九日当场留下的原话。其中的昨天指十月二十八日，投递日为二十九日。仅选一项最有帮助且符合本人亲历范围的处理办法。信息足以明确答复时不拖延。\n'+JSON.stringify({
  actor:q.actor,job:q.job,history:q.records.map(r=>r.value),question:q.question,
  options:{A:menu[0].label,B:menu[1].label}
 })
 return {id:q.id,t,menu,body:payload(input,shape({pick:{type:'string',enum:['A','B']}}),3500)}
}
export const distinct=scenes=>Array.from(new Map(scenes.map(q=>[constrain(q).body,bind(q)])).values())
export function bindScore(task,r){
 assert.equal(r.hash,fingerprint(task.body))
 let obj
 try{if(r.status==='completed')obj=JSON.parse(r.raw)}catch{}
 const action=obj&&Object.keys(obj).join()==='pick'&&['A','B'].includes(obj.pick)?task.menu[obj.pick==='A'?0:1]:null
 const result=action&&verify(task.t,{pick:action.tag,cite:action.ref})
 return {id:r.id,pick:result?.pick??null,accepted:!!result,hit:!!result&&result.pick!=='defer',ref:result?.factId??''}
}
if(import.meta.main){
 const tasks=distinct((await followup(results())).scenarios)
 assert.equal(tasks.length,6)
 await run('bound',tasks,3)
 for(const r of results().filter(r=>r.group==='bound'))console.log(bindScore(tasks.find(t=>t.id===r.id),r))
}
