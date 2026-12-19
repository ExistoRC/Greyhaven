import {adjudicate} from './cases.mjs'
import {agencyView} from '../../world/agency.mjs'
import {command,settle} from '../../world/watch.mjs'
import {LiveSession} from '../../world/live-session.mjs'
import {marginConfidence,marginView} from '../../world/margin.mjs'
import {at,MINUTE} from '../../world/schedule.mjs'

// 固定玩家策略，只在实验副本执行。
// 31 日 10:00 依次到梨市、厂门，照办两封来函，再依奥托便条在厂门具名、
// 私寄或不行动。最后回档案馆等待至 20:30。保留第三日申复席有无的差别，
// 不顺手替林或锅炉房联名，不动用保函、匿名接济和墨水，也不在现场听试铃。
// 只计算当日新增的三项开支。值房个人净损失已扣除公账垫付，故只加一次公账。
// 这不是最佳通关策略，也不会写入玩家档案。
const publicPaid=w=>Object.values(w.agency.ledger.offices).reduce((n,o)=>n+o.reliefPence,0)
const bills=w=>Object.fromEntries(w.people.map(p=>[p.id,{desk:p.dutyAccount?.lostPence??0,margin:p.marginLoss??0}]))

export async function project(world,answers){
 const w=structuredClone(world)
 if(w.clock.nowMs!==at(10,0,2)||w.margin?.index!==2)throw Error('投影仅接受第三日上午十点的未决会商。')
 const before=bills(w),paid=publicPaid(w)
 const duties=new LiveSession(null),actions=[]
 adjudicate(w,answers)
 const go=where=>command(w,{type:'travel',where})
 for(const actorId of ['nora','carter']){
  const offer=agencyView(w).items.find(r=>r.actorId===actorId)
  if(!offer?.where)throw Error('来函失效。')
  if(w.where!==offer.where)await go(offer.where)
  const action=answers[actorId].choice
  await duties.operate(w,{type:'agency',id:offer.id,action})
  actions.push(actorId+':'+action)
 }
 const op=answers.otto.choice
 if(op!=='wait'){
  await command(w,{type:'margin',op,stamp:marginView(w).stamp})
  if(w.margin.request?.kind!==op)throw Error('本人未签收。')
 }
 actions.push('otto:'+op)
 await go('desk')
 const linCanAppeal=agencyView(w).echoes.some(item=>item.actorId==='lin'&&item.actions.some(a=>a.id==='sponsor'))
 const minutes=(w.clock.nowMs-world.clock.nowMs)/MINUTE
 await settle(w,at(20,30,2))
 let deskLoss=0,marginLoss=0
 const byActor={}
 for(const [actorId,after] of Object.entries(bills(w))){
  const desk=after.desk-before[actorId].desk
  const margin=after.margin-before[actorId].margin
  if(desk||margin)byActor[actorId]={desk,margin}
  deskLoss+=desk
  marginLoss+=margin
 }
 const publicSpend=publicPaid(w)-paid
 const personalLoss=deskLoss+marginLoss
 const book=w.agency.ledger,key=book.seats[2],round=w.margin.rounds.find(r=>r.index===2)
 const seat=!key?'free':round.request?.seat===key?round.request.who:book.cases.find(c=>c.id===key)?.closed?.who
 if(!seat)throw Error('申复席缺少经手人。')
 return {actions,loss:personalLoss+publicSpend,personalLoss,deskLoss,publicSpend,marginLoss,byActor,seat,
  assurance:marginConfidence(w),linCanAppeal,minutes,notice:!!round.notice}
}
