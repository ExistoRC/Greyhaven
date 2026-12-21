import {at,MINUTE} from '../schedule.mjs'
import {formatTime} from '../clock.mjs'
import {record} from '../evolution.mjs'
import {linked,streetSlots} from './routine.mjs'
import {actualSite} from './presence.mjs'

const note=(w,text)=>w.events.push({turn:w.turn,time:formatTime(w.clock.nowMs),text})
const handover=at(9,52)
const knock=at(10)
export const written=w=>w.relay?.spoken>0
const inSight=(w,place)=>w.where===place&&!w.lamp?.room&&!w.watch.returns?.inside
export function setRequest(w){
 if(!linked(w)||w.turn>1||w.knock||w.act.request==='none')return
 const now=w.clock.nowMs,help=w.act.request==='help'
 const answer=w.chat.at(-1)
 if(written(w)){
  if(!help&&answer?.id==='noah'){
   answer.a='我能替您留条。可奈莉已经听见了，我没法把话收回来。'
   answer.event='诺亚已开过口。留下便条不会撤回那句托付。'
  }
  return
 }
 const start=Math.max(at(9,43,0,21),now)
 const visit=help&&start+110000<=at(9,57,0,36)
 const depart=visit&&start<handover?Math.max(handover,start+90000):null
 w.relay={branch:w.work.branchId,ordered:now,start,visit,depart,spoken:0,named:false,heard:0,complete:0}
 w.act.relayHeard=false
 if(!help)return
 if(answer?.id==='noah'){
  answer.a=visit?'我去梨市问奈莉。格蕾丝常在她摊前挑梨，听见名字，怕是会先跑去提醒里德太太。':'只够我赶去敲门了。等这趟送完，我才能替她问人。'
  answer.event=visit?'诺亚答应去梨市问替班。消息还没到东街。':'来不及在敲门前跑完这一趟。'
  const previous=w.events.at(-1)
  if(previous?.text.startsWith('诺亚去托人换班。'))previous.text=answer.event
 }
}
export function nextRelay(w){
 const r=w.relay
 if(!linked(w)||!r?.visit||!w.clock.early||w.turn!==1)return
 if(!r.spoken)return r.start+MINUTE
 if(r.named&&!r.complete)return r.depart+420000
}
export function processRelay(w){
 const r=w.relay,ms=w.clock.nowMs
 if(!r.spoken){
  const slots=streetSlots(w,ms-1)
  const spoken=slots.noah?.activity==='tell'&&actualSite(w,'noah',ms-1)==='market'&&w.watch.postings.nelly==='market'
  r.spoken=ms
  if(!spoken){r.visit=false;r.depart=null;return}
  record(w,'nelly','诺亚托梨摊替里德家找人换班','private-shift-request',null,'当面转述')
  r.named=!!r.depart&&slots.grace?.activity==='pears'
  if(r.named)record(w,'grace','我在梨摊听见诺亚替里德太太找人顶班。','private-heard-at-stall',null,'当面转述')
  if(inSight(w,'market')){
   r.sawMarket=true
   note(w,r.named?'梨摊边，诺亚说出里德太太的名字。格蕾丝放下梨，转头望向东街。':'诺亚来问替班，格蕾丝已经离开梨摊。')
  }
 }else{
  r.complete=ms
  // Completion wins only if strictly before the knock, even on a long skip.
  const reach=streetSlots(w,ms-1).grace?.to==='front'&&actualSite(w,'martha',ms)==='east'
  if(reach&&ms<knock){
   r.heard=ms
   w.act.relayHeard=true
   w.act.gossip=true
   record(w,'martha','梨摊正替里德家找人换班','public-shift-rumour',null,'当面转述')
  }
  if(inSight(w,'east')){
   r.sawDoor=true
   note(w,r.heard?'格蕾丝赶到门前。玛莎隔门回她，“我没叫人替班。”':'格蕾丝赶到时，门环已经响过。她没能赶在投递前说完。')
  }
 }
}
export function relayLine(w,id){
 const r=w.relay
 if(!r?.visit)return
 if(id==='grace'&&r.named&&r.complete)return r.heard?'我去找她，想叫她赶紧跟工头讲清楚。她隔着门说，自己从没开口找人顶班。':'我一路赶到三号，还是晚了。等我把话说完，邮差早敲过门了。'
 if(id==='nelly'&&r.spoken)return r.named?'诺亚问谁能顶里德太太的班。格蕾丝听见她的名字，梨都没拿就走了。':'诺亚问我的时候，格蕾丝早挑完梨走了。她没听见这句。'
 if(id==='martha'&&r.heard)return '格蕾丝隔着门喊，说梨摊已经在替我找人了。先生，我连假都没请过，凭什么先给我开罚单？'
}
export const relayTopic='那天的替班，您亲眼见到了哪一段？'
// The notebook can cite a scene or somebody's actual reply, never the hidden trace.
export function courierReceipt(w){
 const r=w.relay
 if(!linked(w)||!r||(!r.visit&&w.act.request!=='help'))return
 const said=id=>w.chat.findLast(c=>c.id===id&&c.q===relayTopic)?.a
 const first=r.sawMarket?(r.named?'我看见格蕾丝听到里德家的名字，放下了梨。':'诺亚问替班时，格蕾丝已经走了。'):said('nelly')
 const last=r.sawDoor?(r.heard?'我听见玛莎隔门否认自己请过假。':'我看见格蕾丝赶晚了。诺亚已经敲了门。'):said('martha')||said('grace')
 return {stamp:formatTime(r.ordered),first:first||(!w.clock.early?'原定下午投递。玛莎十一点要去上工。':!r.visit?'诺亚说来不及了。他得先去送信。':'我托诺亚找替班。要知道谁听见了，可以去梨市问奈莉。'),
  last:last||(!w.knock?'玛莎还没见到信。她自己决定签不签收。':'我没听清门前说了什么。等格蕾丝回北堤酒馆，可以去问问她。'),
  outcome:w.knock?.witnessed||w.turn>=2?w.knock?.outcome??'':''}
}
export function validRelay(w){
 const r=w.relay
 if(!r)return true
 const valid=t=>Number.isSafeInteger(t)&&t>=0&&t<=w.clock.nowMs
 return r.branch===w.work.branchId&&[r.ordered,r.spoken,r.complete,r.heard].every(valid)&&
  r.start===Math.max(at(9,43,0,21),r.ordered)&&(!r.spoken||r.spoken===r.start+MINUTE)&&
  (!r.named||!!r.spoken&&r.depart===Math.max(handover,r.start+90000))&&
  (!r.complete||r.named&&r.complete===r.depart+420000)&&
  (!r.heard||r.complete===r.heard&&r.heard<knock)&&!!r.heard===w.act.relayHeard
}
