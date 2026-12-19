import {month} from '../associations/desks.mjs'
import {handover} from '../associations/handover.mjs'

// 复用 5.7 相同起点的两种真实交班结果。这里没有 D29 提前灾变或联保从未成立的分支。
export function ledger(){
 const base=month({asks:17,renew:1,relief:true})
 const result={}
 for(const action of ['seal','driver','fund']){
  const pick=({control,handover,payer})=>({control,handover,payer})
  const a=handover(base,{action})
  const b=handover(base,{action,proof:true})
  if(!a.today.moved||!a.next.moved||!a.trip?.timely)throw Error('联保交接前提失效')
  result[action]={incident:a.leaked,order:a.today.order,unproved:pick(a.next),proved:pick(b.next)}
 }
 return result
}

