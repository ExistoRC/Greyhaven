// Trial 09 uses fixed, authored histories. No saved world is ever an API input.
import {buildCase,scene,adjudicate} from '../experiments/long-town/cases.mjs'
import {grade,prepare,modes,requestPacket,reassemble} from '../experiments/long-town/protocol.mjs'
import receipts from '../experiments/long-town/receipts.json' with {type:'json'}
import {record,placeOf} from './evolution.mjs'
import {at,MINUTE,nextEvent} from './schedule.mjs'
import {project} from '../experiments/long-town/project.mjs'
import {formatTime} from './clock.mjs'

const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const resident=(w,id)=>w.people.find(p=>p.id===id)
const debt=w=>w.agency.ledger.cases.find(c=>c.sourceDay===1&&c.applicant==='otto'&&c.clerk==='carter'&&!c.closed)
const gate=at(18,0,2)
const replayCache=new Map()
const brief={
 nora:{check:'请你当面核号',mask:'请你遮住排字工姓名',seal:'只封存封套'},
 carter:{issue:'签领回条，核号止损',return:'退回补核，仍有损失',trace:'查无名索引，不必具名',hold:'留卷待查，先核接件簿'},
 otto:{joint:'想具名申复，占用一席',strip:'想私寄警讯，留下席位',wait:'暂时不交出停炉条'}
}
const outlay=p=>(p.dutyAccount?.lostPence??0)+(p.marginLoss??0)
const totals=w=>Object.fromEntries(['lin','otto'].map(id=>[id,outlay(resident(w,id))]))
async function forecast(w,r){
 // This is a dry run from 10:00, with no help or ink. Use exactly the policy
 // printed by the audit command. Never attach a simulation world to a save.
 const p=await project(w,r.answers)
 const cost=id=>(p.byActor[id]?.desk??0)+(p.byActor[id]?.margin??0)
 return {lin:cost('lin'),otto:cost('otto'),paid:p.publicSpend,seat:p.seat}
}
function describe(r){
 const choices=['nora','carter','otto'].map((id,i)=>['诺拉','卡特','奥托'][i]+' · '+brief[id][r.answers[id].choice])
 return {id:r.mode,forecast:r.forecast,choices,input:r.input,relay:!!r.runner,letter:r.letter,loss:r.loss,
  evidence:[r.letter?r.proof.journal:'',r.account?r.proof.docket:'',r.loss?r.proof.arrears:'',r.path?r.proof.via:''],
  origin:r.origins?.[0]==='index.0'?'索引':'全镇'}
}
export async function recorded(id){
 if(!replayCache.has(id)){
  const get=async()=>{
   const results=[]
   for(const mode of modes){
    const sheet=receipts[id+'.'+mode]
    if(!sheet)continue
    const r=grade(await prepare(id,mode),sheet)
    if(r.valid)results.push(r)
   }
   const recombined=await reassemble(id,receipts)
   if(recombined)results.push(recombined)
   const {world}=await buildCase(id)
   for(const r of results)r.forecast=await forecast(world,r)
   return results
  }
  replayCache.set(id,get())
 }
 return structuredClone(await replayCache.get(id))
}
const stamp=s=>JSON.stringify(s.tasks.map(({actorId,kind,choices,facts})=>({actorId,kind,choices,facts})))
export async function startTrial(id,slot){
 const {world,...s}=await buildCase(id,{slot})
 world.council={manual:true,case:id,stamp:stamp(s),before:totals(world),plans:(await recorded(id)).map(describe)}
 return world
}
const trial=w=>w.council?.manual&&w.watch?.studySlot?.match(/^(?:test_)?margin_v4_council([ABC])$/)?.[1]===w.council.case
const ready=w=>trial(w)&&!w.council.current&&!w.verdict&&w.turn===6&&w.clock.nowMs<gate&&
 !w.watch.returns?.inside&&stamp(scene(w))===w.council.stamp
function sponsor(w){
 const k=w.council.current?.runner
 if(!k||w.verdict||w.watch.returns?.inside||w.council.sent||!debt(w)||
    w.clock.nowMs+3*MINUTE>=Math.min(gate,nextEvent(w.clock)?.atMs??Infinity))return
 const p=resident(w,k)
 if(!p||!resident(w,'nora').relations.includes(k)||!p.relations.includes('carter')||
    placeOf(w,p)!=='post'||w.council.current.proof.mark!==debt(w).mark)return
 return p
}
export function councilView(w,available=false){
 if(!trial(w))return
 const c=w.council,runner=resident(w,c.current?.runner)
 const offer=sponsor(w)
 const plans=[...c.plans]
 const current=totals(w)
 const settled=c.current&&c.before&&w.clock.nowMs>=gate?
  {lin:current.lin-c.before.lin,otto:current.otto-c.before.otto,paid:c.sent?.paid??0}:null
 if(c.current?.mode==='live')plans.push(describe(c.current))
 return {case:c.case,plans,settled,active:c.current?.mode??'',open:!!ready(w),available,
  runner:runner?.name??'',station:runner?'post':'',eligible:!!offer,canHelp:!!offer&&w.where==='post',done:!!c.sent,
  notice:runner&&!offer&&!c.sent?'炉单已经结清，或转交时段已过。':''}
}
export async function councilAction(w,m,settle,send=requestPacket){
 check(trial(w),'这份卷宗未开启三日会商。')
 if(m.mode==='help'){
  const p=sponsor(w)
  check(p&&w.where==='post','请在收班前去邮局，当面递交仍待补助的炉单。')
  const due=debt(w)
  // This reserve is independent of membership and the single hearing seat.
  await settle(w,w.clock.nowMs+3*MINUTE)
  check(debt(w)===due&&!w.council.sent,'炉单已经办结。')
  w.council.sent={source:due.source,atMs:w.clock.nowMs,runner:p.id}
  const key='council-aid-'+due.source
  record(w,p.id,'我收下了一张无名的接济单，只转交给互助会出纳。',key,null,'在场')
  record(w,'carter','接济单已到。今天收班时炉单仍未结清，可多垫一便士。',key+'-in',null,'便条送达')
  w.margin.history.push({time:formatTime(w.clock.nowMs),title:'邮局门前 · 一张无名联',text:'炉单到十八时还挂账，互助会就替奥托多垫一便士。没有占用申复席。'})
  return w
 }
 check(ready(w),'当班条件已改变，无法再登记这批来函。')
 const c=w.council
 let r
 if(m.mode==='live'){
  // Reconstruct the script again, never serialize the current player world.
  const plan=await prepare(c.case,'town')
  check(stamp(plan.s)===c.stamp,'原卷与本班记录不符。')
  const reply=await send(plan.packets[0])
  if(reply.status!=='completed'||reply.http!==200){
   const msg=reply.status==='timeout'?'实时请求超时':reply.http?'实时请求未完成（HTTP '+reply.http+'）':'连接中断'
   throw Error(msg+'。'+(reply.sent||reply.http?'可能已计费。':'')+'未采用提议，仍可选本地回放。')
  }
  r=grade(plan,[reply])
  check(r.valid,'实时答卷未通过格式或引用核验，可能已计费。可选本地回放。')
  r.mode='live'
  r.forecast=await forecast(plan.s.world,r)
 }else r=(await recorded(c.case)).find(x=>x.mode===m.mode)
 check(r?.valid&&ready(w),'未找到可以核实的本班记录。')
 adjudicate(w,r.answers)
 w.council.current=structuredClone(r)
 w.margin.history.push({time:formatTime(w.clock.nowMs),title:'工厂侧门 · 奥托的便条',text:w.council.note.text})
 if(r.mode!=='live')for(const row of w.agency.entries)if(row.day===2)row.via='recorded'
 return w
}
