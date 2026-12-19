// The experimental desk postpones the opening roster. Every bill, signature,
// journey and receipt still passes through the ordinary three-day game.
import {create,command,view,stops} from '../../world/watch.mjs'
import {opportunities,commitDecision,agencyView} from '../../world/agency.mjs'
import {duty} from '../../world/duty-catalog.mjs'
import {LiveSession} from '../../world/live-session.mjs'
import {at,DAY,MINUTE,nextEvent} from '../../world/schedule.mjs'
import {marginView,hasMarginReceipt} from '../../world/margin.mjs'
import {evidence,willing} from '../../world/hearing.mjs'
import {memory,placeOf} from '../../world/evolution.mjs'

export const caseIds=Object.freeze(['A','B','C'])
const people=[
 {actorId:'nora',where:'market',place:'梨市',clerk:'frost',title:'铅字印样',fee:3,
  strip:'只寄反字，隐去父名，提醒阿黛尔核对航标图。'},
 {actorId:'ada',where:'pier',place:'北堤码头',clerk:'ida',title:'雾航测标',fee:5,
  strip:'只寄测标时刻，提醒奥托核对停炉簿。'},
 {actorId:'otto',where:'gate',place:'工厂侧门',clerk:'carter',title:'停炉试铃',fee:4,
  strip:'另封停炉警讯交给爱德华，不代他作证。'}
]
const resident=(w,id)=>w.people.find(p=>p.id===id)
const check=(condition,why)=>{if(!condition)throw Error(why)}
const clockDay=w=>Math.floor(w.clock.nowMs/DAY)
const openCase=(w,i)=>w.agency.ledger.cases.filter(c=>!c.closed&&c.day<=i)

function task(w,move,title,where,extra){
 const {actorId,kind,scene,question,choices,fallback}=move
 const day=clockDay(w)+1
 const facts=[
  {id:'P'+day+'A',owner:'town',scope:'public',text:'值房十八时收班。当面签收一张来函用一分钟，轮值官可拒绝。'},
  {id:'P'+day+'B',owner:'town',scope:'public',text:'页边和来函共用每日一席具名申复，公布新任务不等于受理。'}
 ]
 const personal=[scene,...extra]
 for(const [i,text] of personal.entries())facts.push({id:actorId.toUpperCase()+day+String.fromCharCode(65+i),owner:actorId,scope:'private',text})
 return {id:kind+'-'+day+'-'+actorId,actorId,kind,title,where,scene,question,choices,fallback,
  allowed:facts.map(f=>f.id),facts}
}

// Only include authored duty records for this speaker. Never forward the
// player's dialogue, the manuscript, or another applicant's sealed papers.
function personal(w,p,keys){
 const records=memory(w,p.id)
 return keys.flatMap(k=>{
  if(!hasMarginReceipt(w,p,k))return []
  const r=records.find(row=>row.object===k)
  return r?[r.value]:[]
 })
}

function roster(w,move,i){
 const ask=move.kind==='initiative'
 const p=resident(w,move.actorId)
 const title=ask?duty(i).paper+' · 托付':(i?duty(i-1).paper:'接件簿')+' · 交班'
 const extra=ask?personal(w,p,['margin-worker-0','margin-type-slip-sent','margin-sounding','margin-sounding-seal']):[]
 if(move.impact?.本联)extra.push(move.impact.本联)
 return task(w,move,title,w.watch.postings[p.id],extra)
}

function appeal(w,i){
 const {actorId,where,clerk,title,fee,strip}=people[i]
 const p=resident(w,actorId),desk=resident(w,clerk)
 if(!p||!desk||placeOf(w,p)!==where)return
 const now=w.clock.nowMs,travel=w.where===where?0:MINUTE
 const verified=evidence(w,hasMarginReceipt,i)
 const local={...w,where}
 const menu=marginView(local).actions
 const before=Math.min(at(18,0,i),nextEvent(w.clock)?.atMs??Infinity)
 const possible=(code,n)=>menu.some(a=>a.id===code)&&now+travel+n*MINUTE<before
 const choices={wait:'暂不发起，等新凭证或留待本人再作决定。'}
 if(willing(p)&&verified&&desk.org===p.org&&w.watch.postings[clerk]&&placeOf(w,desk)===w.watch.postings[clerk]&&possible('joint',6))
  choices.joint='请轮值官到场商议具名申复，原件留柜。受理占一席，六分钟。'
 if(willing(p)&&(i!==2||verified)&&possible('strip',4))
  choices.strip=strip+'四分钟，不用申复席。'
 const scene='你是'+p.job+p.name+'，'+p.temper+'，'+p.literacy+'。你想'+p.goal+'。'+title+'这次争议可能让你少领'+fee+'便士。'
 const extra=personal(w,p,['margin-type-slip','margin-type-slip-seal','margin-yard-bearing','margin-sounding','margin-sounding-seal','margin-proof-'+i])
 extra.push(verified?'本次核对所需的凭据齐备。':'现有材料不足以具名申复。')
 return task(w,{actorId,kind:'appeal',scene,choices,fallback:'wait',
  question:'今天想请轮值官来商量什么？只表达自己的意愿，不代替任何人签字。'},title+' · 去向',where,extra)
}

export function scene(w){
 const i=clockDay(w),day=i+1,none={day,tasks:[],conflicts:[]}
 if(!w.council?.manual||w.margin?.edition!==4||!people[i]||w.verdict||w.margin.index!==i||
    w.margin.branch!==w.work.branchId||w.clock.branchId!==w.work.branchId||w.agency?.ledger?.branch!==w.work.branchId||
    w.margin.request||w.council.note?.day===day||w.clock.nowMs<(i===1?at(8,10,1):i===2?at(10,0,2):at(9,21))||
    w.clock.nowMs+MINUTE>=at(18,0,i))return none
 const moves=opportunities(w)
 if(moves.length!==2)return none
 const third=appeal(w,i)
 if(!third)return none
 const tasks=[...moves.map(m=>roster(w,m,i)),third]
 const conflicts=[{resource:'time',limit:Math.floor((at(18,0,i)-w.clock.nowMs)/MINUTE),
  participants:tasks.map(t=>t.actorId+':*'),text:'三件事都需本人到场。换区一分钟，来函每件一分钟。服从更早的交接时刻。'}]
 if(third.choices.joint){
  conflicts.push({resource:'hearing',limit:1,participants:[third.actorId+':joint',...openCase(w,i).map(c=>c.applicant+':sponsor')],
   text:'原件送申复席后，其他来函今天无法联名申复。直接按凭据办结交班不耗席位。'})
  if(third.choices.strip)conflicts.push({resource:'paper',limit:1,participants:[third.actorId+':joint',third.actorId+':strip'],
   text:'同一张原件交柜后无法另封寄出。'})
 }
 return {day,tasks,conflicts}
}

export function adjudicate(w,answers){
 const {day,tasks}=scene(w)
 check(tasks.length===3&&answers&&Object.keys(answers).length===3,'当班提案已失效或不完整。')
 for(const t of tasks){
  const answer=Object.hasOwn(answers,t.actorId)&&answers[t.actorId]
  const {choice,refs}=answer||{}
  check(typeof choice==='string'&&Object.hasOwn(t.choices,choice),'无权提出这项安排。')
  check(Array.isArray(refs)&&refs.length>0&&refs.length<=t.allowed.length&&new Set(refs).size===refs.length&&
   refs.every(id=>t.allowed.includes(id))&&refs.some(id=>t.facts.some(f=>f.id===id&&f.owner===t.actorId&&f.scope==='private')),
   '引用缺失、重复或超出本人权限。')
 }
 // Validate all three ballots before creating either letter. Work on a copy
 // so a stale menu cannot leave half a council committed.
 const copy=structuredClone(w)
 for(const m of opportunities(copy))commitDecision(copy,m.id,answers[m.actorId].choice,{track:true,via:'model'})
 const {actorId,where}=tasks[2],{choice,refs}=answers[actorId]
 const {place,strip}=people[day-1]
 const words={joint:'我想签名争这笔工钱，能来一趟吗？',strip:'想请您帮我递个信。'+strip,wait:'这张纸我先留着，等细节核清再谈。'}
 copy.council.note={day,actorId,where,choice,refs:[...refs],text:resident(w,actorId).name+' · '+place+'　'+words[choice]}
 Object.assign(w,copy)
 return w
}

// Seed only past shifts. These are scripted choices, never attributed to a model.
async function past(w,kind,code,accept){
 const m=opportunities(w).find(x=>x.kind===kind)
 commitDecision(w,m.id,code,{track:true,via:'roster'})
 if(!accept)return
 const offer=agencyView(w).items.find(row=>row.id===m.id)
 if(w.where!==offer.where)await command(w,{type:'travel',where:offer.where})
 await new LiveSession(null).operate(w,{type:'agency',id:m.id,action:code})
}

export async function buildCase(id,{slot='test_margin_v4'}={}){
 check(caseIds.includes(id),'未知推演局势。')
 const world=create('test_margin_v4',{council:true})
 world.watch.studySlot=slot
 const run=(type,data)=>command(world,{type,...data})
 const go=where=>run('travel',{where})
 const choose=choice=>run('advance',{choice})
 const ask=async(actorId,text)=>{
  const p=view(world).people.find(p=>p.id===actorId)
  check(p?.options.includes(text),'当下无此问话。')
  await run('talk',{id:actorId,text})
 }
 const bill=async(where,op)=>{
  await go(where)
  await run('margin',{op,stamp:marginView(world).stamp})
 }
 await past(world,'initiative','check',true)
 await past(world,'handoff','hold',false)
 const [x,z]=stops.desk
 for(const part of ['wax','tide','number'])await run('letter',{part,x,z})
 await run('chime',{until:'copies'})
 await run('infer',{answer:'void'})
 await choose(id==='B'?1:0)
 await run('wait',{until:'seal'})
 await go('east')
 if(id!=='B')await ask('noah',id==='A'?'这事别声张，悄悄给她留张条子就好。':'里德太太怕误工，能帮她找个替班的吗？')
 await run('wait',{until:'knock'})
 await run('wait',{until:'receipt'})
 await go('desk')
 await ask('lin','愿意替我核实工钱吗？')
 await bill('market',id==='C'?'joint':'strip')
 await go('desk')
 await run('ledger',{shares:13})
 await past(world,'initiative',{A:'check',B:'mask',C:'seal'}[id],true)
 await past(world,'handoff','hold',true)
 if(id==='C')await go('pier')
 else await bill('pier','strip')
 await go('chapel')
 await ask('hermann','为什么每年都要点名？')
 await choose(0)
 await go('inn')
 await ask('grace','汤是给谁的？')
 await choose(1)
 await choose(id==='B'?0:1)
 return {id,world,...scene(world)}
}
