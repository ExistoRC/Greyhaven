import {create,command,expose,questions} from './simulation.mjs'
import {at,createClock,formatTime,hhmm,quoteAction,advanceTo,nextEvent} from './clock.mjs'
import {deliveryOutcome} from '../server/game.mjs'
import {lines,menuKey} from '../server/voices.mjs'
import {placeOf} from './evolution.mjs'
import {visitView} from './delivery.mjs'
import {caseEvent,caseAction,caseOptions} from './consequences.mjs'
import {arrived,stepThrough} from './footsteps.mjs'
import {syncAgency,openFirstShifts} from './agency.mjs'
import {ringMargin} from './margin.mjs'
import {setRequest,nextRelay,processRelay} from './wards/relay.mjs'
import {linked} from './wards/routine.mjs'
import {nextTable} from './first-watch/friend-ledger.mjs'
import {resolveTable} from './first-watch/old-friends.mjs'
import {nextBell,processBell,nextPost,dispatchBell} from './wards/bell.mjs'

export const stops={desk:'档案馆',post:'邮局门前',counter:'分拣窗',east:'东街三号',alley:'东街后巷',gate:'罐头厂侧门',pier:'北堤码头',street:'石板街'}
const chapters=[at(9,21),at(9,41),null,at(8,10,1),at(16,40,1),at(21,0,1),at(10,0,2),at(23,58,2),at(7,20,3)]
const minute=60000
const ensure=(condition,msg='现在不能这样做。')=>{if(!condition)throw Error(msg)}
const entry=(w,text)=>w.events.push({turn:w.turn,time:formatTime(w.clock.nowMs),text})
const trail=(w,place,text)=>w.traces.push({actorId:'noah',time:formatTime(w.clock.nowMs),place,text})
const knockTime=w=>w.clock.early?at(10):at(16)
const receiptTime=w=>w.clock.early?at(10,26):at(16,20)
export const waiting=w=>w.turn===0?{kind:'seal',atMs:at(9,41)}:w.turn===1&&!w.knock?
 {kind:'knock',atMs:knockTime(w)}:w.turn===1?{kind:'receipt',atMs:receiptTime(w)}:
 w.turn<8?{kind:'next',atMs:chapters[w.turn+1]}:null

export function townWorld(previous=create()){
 const w=previous
 if(!w.clock){
  // Import only what the legacy save attests. Never re-enact a past knock.
  const nowMs=w.turn===2?(w.act.early?at(10,26):at(16,20)):chapters[w.turn]
  w.clock=createClock(w.work.branchId,{nowMs,early:w.act.early})
  arrived(w)
  w.act.town=true
  w.traces=[]
  if(w.turn===2&&w.visit){
   w.visit.expiresAtMs=w.visit.outcome==='accepted'?at(11):at(18)
   if(w.visit.outcome==='absent'&&w.visit.place==='post')w.visit.place='counter'
  }
  if(w.turn===0)trail(w,'post','邮袋仍挂在分拣窗边。')
 }
 return w
}

function syncDate(w){
 const ms=w.clock.nowMs
 w.act.time=hhmm(ms)
 w.act.hour=Math.floor(ms/3600000)%24
}
async function due(w,{kind,atMs}){
 syncDate(w)
 if(w.agency?.ledger)syncAgency(w)
 if(kind==='chapter3'||kind==='chapter6')openFirstShifts(w)
 delete w.suggestion
 if(kind==='marginBell'){
  ringMargin(w)
 }else if(kind==='seal'){
  await command(w,{type:'advance',choice:w.clock.early?0:1})
  trail(w,w.clock.early?'street':'pier',w.clock.early?'诺亚沿着石板街往东走。':'邮袋的影子掠过北堤。')
  if(w.watch&&w.watch.stage<4&&!w.watch.closed){
   w.watch.closed=true
   entry(w,'九点四十一分，邮局的封袋钟响了，那一行字终究干透在纸上。也罢，既然赶不上改早，下午四点我就亲自去东街三号候着——哪怕真是退件，总该有个交代。')
  }
 }else if(kind==='knock'){
  // The receipt belongs to the later interval. Freeze perception now even
  // if the archivist is reading, travelling, or looking down from above.
  w.knock={where:w.where,atMs,outcome:deliveryOutcome(w.act),witnessed:w.where==='east'}
  trail(w,'east','邮袋在东街三号停留。')
  if(w.knock.witnessed)entry(w,{accepted:'你看见玛莎在门前签了字。',refused:'玛莎把信退了回去。',absent:'诺亚敲了三次门。门没有开。'}[w.knock.outcome])
  if(w.where==='alley')entry(w,'隔着一堵砖墙，你听见铜环敲了三下。')
 }else if(kind==='receipt'){
  ensure(w.knock&&w.knock.outcome===deliveryOutcome(w.act),'投递记录不一致。')
  await command(w,{type:'advance',choice:0})
  trail(w,'post','邮袋又出现在邮局。')
 }else if(kind.startsWith('chapter')){
  const choice=w.pendingChapter?.turn===w.turn?w.pendingChapter.choice:null
  if(w.turn===7&&choice===null)w.missedHearing=true
  delete w.pendingChapter
  await command(w,{type:'advance',choice:choice??1})
 }
 syncDate(w)
 caseEvent(w,kind)
 if(w.verdict)return {stop:true}
}
export async function settleTime(w,targetMs){
 if(w.verdict)return []
 const events=[]
 // A trip can straddle multiple contacts. Advance to each handoff, preserving
 // the original clock's priority for decisions and the knock on equal times.
 for(let n=0;n<64;n++){
  const relay=nextRelay(w),bell=nextBell(w),post=nextPost(w),table=nextTable(w)
  const when=Math.min(relay??Infinity,bell??Infinity,post??Infinity,table??Infinity)
  if(when<w.clock.nowMs)throw Error('街巷记录的时刻不一致，请读取较早的存档。')
  const until=Math.min(targetMs,when)
  events.push(...await advanceTo(w.clock,until,event=>due(w,event)))
  if(w.verdict||when>targetMs)break
  syncDate(w)
  if(when===relay)processRelay(w)
  if(when===bell)processBell(w)
  if(when===post)dispatchBell(w)
  if(when===table)resolveTable(w,events)
  if(when===relay||when===bell||when===post)events.push({kind:'streetContact',atMs:when})
 }
 syncDate(w)
 if(w.agency?.ledger)syncAgency(w)
 return events
}

function timedRequest(w,m){
 if(m.type==='confirm')return ['help','quiet'].includes(w.suggestion?.id)
 if(m.type!=='talk'||m.free||m.id!=='noah')return false
 return lines(w.act,'noah').some(x=>['help','quiet'].includes(x.id)&&x.label===m.text)
}
async function spend(w,action){
 const q=quoteAction(w.clock,action)
 ensure(q.ok,'来不及在截止前完成。没有扣费。')
 ensure(q.endMs<nextEvent(w.clock).atMs||action==='register','对方即将离开。请稍后重新确认。')
 await settleTime(w,q.endMs)
}
export async function townCommand(w,m,speak){
 if(m.type==='talk'&&!m.free&&typeof m.text==='string')m={...m,text:menuKey(m.text)}
 if(m.type==='restart')return townWorld(await command(w,m))
 if(m.type==='ending')return command(w,m,speak)
 ensure(!w.verdict,'此分支已经结算。')
 if(!['confirm','cancel'].includes(m.type))delete w.suggestion
 if(m.type==='go'||m.type==='travel'){
  ensure(Object.hasOwn(stops,m.where),'道路没有开放。')
  if(m.where===w.where)return w
  if(m.type==='go'){
   ensure(stepThrough(w,m.where,m.x,m.z),'请从街道进入。')
  }else{
   w.where='street'
   await settleTime(w,w.clock.nowMs+minute)
  }
  if(!w.verdict){
   w.where=m.where
   if(m.type==='travel')arrived(w)
  }
  return w
 }
 if(m.type==='wait'){
  const wait=waiting(w)
  ensure(wait&&wait.kind===m.until)
  await settleTime(w,wait.atMs)
  return w
 }
 if(m.type==='advance'){
  ensure(m.choice===0||m.choice===1)
  if(w.turn===0){
   ensure(!w.order,'邮袋已经排好顺序。')
   if(m.choice===0){
    ensure(w.act.ink>0)
    await spend(w,'rewrite')
    w.act.ink--
    w.clock.early=true
   }
   w.order=m.choice===0?'early':'normal'
   entry(w,m.choice===0?'书上只剩上午十时的字样。':'下午四时的墨迹已经干了。')
  }else if(w.turn===1){
   ensure(m.choice===0)
   await settleTime(w,waiting(w).atMs)
  }else{
   ensure(w.turn!==4||m.choice!==0||w.act.ink>0)
   w.pendingChapter={turn:w.turn,choice:m.choice}
   await settleTime(w,chapters[w.turn+1])
  }
  return w
 }
 if(m.type==='case'){
  const action=caseOptions(w).find(x=>x.choice===m.choice)
  ensure(action)
  const end=w.clock.nowMs+action.minutes*minute
  ensure(end<nextEvent(w.clock).atMs,'来不及了。请先核对当前日程。')
  await settleTime(w,end)
  caseAction(w,m.choice)
  return w
 }
 if(m.type==='talk'){
  const p=w.people.find(p=>p.id===m.id)
  ensure(p&&placeOf(w,p)===w.where,'对方不在这里。')
  const options=questions(w,p)
  ensure(options.length&&(m.free||options.includes(m.text)),'这次谈话已经结束。')
 }
 const sending=timedRequest(w,m)
 if(sending)await spend(w,'errand')
 if(m.type==='talk'&&!m.free&&['愿意替我核实工钱吗？','能私下查查那根红线吗？','帮我问问街坊，谁见过小钟？'].includes(m.text)){
  const end=w.clock.nowMs+3*minute
  ensure(end<nextEvent(w.clock).atMs,'来不及了。请等下一个时段。')
  await settleTime(w,end)
 }
 if(m.type==='respond'&&m.choice==='check'){
  const visit=visitView(w)
  ensure(visit&&visit.id===m.eventId&&visit.local&&visit.status==='heard'&&visit.outcome==='absent')
  ensure(w.visit?.expiresAtMs===undefined||w.clock.nowMs+5*minute<w.visit.expiresAtMs,'分拣窗马上关门，来不及核对了。')
  await spend(w,'register')
 }
 const game=await command(w,m,speak)
 if(sending&&linked(game))setRequest(game)
 if(game.chat.length&&['talk','confirm'].includes(m.type))game.chat.at(-1).turn=game.turn
 return game
}

export function townView(w){
 const v=expose(w),wait=waiting(w)
 // Non-local records are a directory, never a live feed. Keep stable IDs
 // for existing notebook links, and remove remote witnesses and postures.
 for(const p of v.people){
  const local=p.place===w.where
  if(!local)Object.assign(p,{place:'unknown',inclination:'',activityText:'',companionId:'',last:'',pose:'',options:[]})
  Object.assign(p,{temper:'',goal:'',last:'',known:0})
 }
 v.shifts={ids:[],places:[],frames:[],factory:'去向未明'}
 v.news=[]
 v.transfers=0
 // A visible exchange only provides two people to approach. It never
 // reveals what they said, a private message, or a conversation elsewhere.
 const exchange=w.offstage.find(n=>n.turn===w.turn&&n.channel==='当面转述'&&
  v.people.some(p=>p.place===w.where&&p.id===n.from&&p.companionId===n.to)&&
  v.people.some(p=>p.place===w.where&&p.id===n.to&&p.companionId===n.from))
 v.exchange=exchange?[exchange.from,exchange.to]:[]
 v.hatch=w.turn===0?'bag':w.turn===1?'away':w.turn===2?(w.clock.nowMs>=at(18)?'closed':'return'):'open'
 // Neither a conversation nor opening the previous volume authorises
 // disclosing the simulation's promotion reasons or private goals.
 v.changes=[]
 if(v.previous)v.previous={...v.previous,changes:[]}
 const deadline=wait?{kind:wait.kind,time:formatTime(wait.atMs),atMs:wait.atMs}:null
 return {...v,nowMs:w.clock.nowMs,deadline,order:w.order??'',traces:w.traces,body:w.steps?.point,
  cases:w.verdict?[]:caseOptions(w),canRewrite:!w.order&&quoteAction(w.clock,'rewrite').ok,
  visitDeadline:v.visit&&w.visit?.expiresAtMs?hhmm(w.visit.expiresAtMs):'',
  expectedDelivery:w.turn===1?hhmm(knockTime(w)):null}
}
