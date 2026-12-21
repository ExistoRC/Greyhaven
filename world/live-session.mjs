import {opportunities,commitDecision,agencyAction,agencyView} from './agency.mjs'
import {prepareTalk,resolveTalk,stillHere,decideOffer} from './deliberation.mjs'
import {dutyPacket} from './duty-packet.mjs'
import {settle} from './watch.mjs'
import {MINUTE,DAY,at,nextEvent} from './schedule.mjs'

// Pending network jobs belong to a window, never to a database snapshot.
// Responses are only applied in a subsequent /world transaction.
function start(remote,packet,fields){
 const abort=new AbortController()
 const task={...fields,abort,done:false}
 Promise.resolve().then(()=>remote(packet,abort.signal)).then(result=>{
  task.answer=result?.answer??null
 }).catch(()=>{task.answer=null}).finally(()=>{task.done=true})
 return task
}
export class LiveSession{
 constructor(remote){
  this.remote=remote
  this.enabled=false
  this.notice=''
 }
 status(){
  return {...(this.remote?.profile?{profile:this.remote.profile}:{}),enabled:this.enabled,available:!!this.remote,pending:this.front?.job.m.id??'',background:!!this.back,notice:this.notice}
 }
 reset(on=false){
  this.front?.abort.abort()
  this.back?.abort.abort()
  this.front=this.back=null
  this.notice=''
  this.enabled=on
 }
 async operate(w,m,normal){
  if(m.type==='ai'){
   if(m.enabled&&!this.remote)throw Error('请先设置对话模型。')
   return {game:w,temporary:true,after:()=>this.reset(m.enabled)}
  }
  if(m.type==='agency'){
   if(w.verdict||w.agency?.entries.find(r=>r.id===m.id)?.action)throw Error('这张单子已经结清。')
   // A face-to-face signature costs one minute. Reject before any deadline.
   const {items,echoes=[]}=agencyView(w)
   if(![...items,...echoes].some(row=>row.id===m.id&&row.actions.some(a=>a.id===m.action)))
    throw Error('请先核对当班地点、经手人和可办理的手续。')
   const end=w.clock.nowMs+MINUTE
   if(end>=Math.min(at(18,0,Math.floor(w.clock.nowMs/DAY)),nextEvent(w.clock)?.atMs??Infinity))throw Error('赶不上这一班了。')
   await settle(w,end)
   return {game:agencyAction(w,m.id,m.action)}
  }
  if(m.type==='talk'&&m.free&&this.enabled){
   const job=prepareTalk(w,m)
   return {game:w,after:()=>{
    this.front?.abort.abort()
    this.front=start(this.remote,job.packet,{job})
    this.notice=''
   }}
  }
  if(w.suggestion?.ai&&['confirm','cancel'].includes(m.type)){
   if(!this.enabled)throw Error('提议已过期。')
   return {game:await decideOffer(w,m)}
  }
  return {game:await normal(w,m)}
 }
 async collect(w,blocked){
  if(!this.enabled||blocked)return
  const task=this.front
  if(task?.done){
   const result=await resolveTalk(w,task.job,task.answer)
   return {changed:result!=='expired',after:()=>{
    this.front=null
    this.notice=result==='expired'?'办理条件已变，旧答复已作废。':result==='fallback'?'本次答复未通过或未送达，已用本地答复。':''
   }}
  }
  if(task||!this.back?.done)return
  const {id,answer}=this.back
  const m=opportunities(w).find(move=>move.id===id)
  const valid=m&&typeof answer?.choice==='string'&&Object.hasOwn(m.choices,answer.choice)
  if(m)commitDecision(w,id,valid?answer.choice:m.fallback,{track:true,via:valid?'model':'fallback'})
  return {changed:!!m,after:()=>{
   this.back=null
   this.notice=m?(valid?'有新的来函，按 R 查阅。':'本班改用本地安排，按 R 查阅。'):''
  }}
 }
 tick(w,playing,accepted,draft){
  if(!this.enabled)return
  if(accepted?.type==='restart'||w.verdict){this.reset(true);return}
  if(this.front&&(!stillHere(w,this.front.job)||accepted&&!['step','letter','search'].includes(accepted.type)&&!accepted.free)){
   this.front.abort.abort()
   this.front=null
   this.notice='先前的谈话已结束。'
  }
  if(!playing||w.verdict||draft||this.front)return
  const moves=w.council?.manual?[]:opportunities(w)
  if(this.back&&!moves.some(m=>m.id===this.back.id)){
   this.back.abort.abort()
   this.back=null
  }
  if(!this.back&&moves.length){
   const m=moves[0]
   this.back=start(this.remote,dutyPacket(w,m),{id:m.id})
  }
 }
}
