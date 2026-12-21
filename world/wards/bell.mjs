import {at,MINUTE,DAY} from '../schedule.mjs'
import {formatTime} from '../clock.mjs'
import {hash} from '../citizens.mjs'
import {memory,record} from '../evolution.mjs'
import {linked,shiftList,points,locateIn} from './routine.mjs'
import {shiftsById} from './neighbours.mjs'
import {streetZone,actualSite} from './presence.mjs'

const area=owner=>owner==='nelly'?'market':'chapel'
const get=(w,id)=>w.people.find(p=>p.id===id)
const note=(w,text)=>w.events.push({turn:w.turn,time:formatTime(w.clock.nowMs),text})
const selfKeeper='我闩好圣维尔堂的侧门，翻过祭台上的小钟。钟舌被摘了，手指压住红线，指甲底下却跳了三下。'
const selfMarket='我把外甥留下的纸结拿进后屋，用茶汽熏软了才拆开。上头就两个字，“代答”。他怕自己替谁答应了。'
export const helloBell='您这几天听说什么怪事了吗？'
export const bellFollow='那口小钟，后来查到什么？'
export const relayEmpty='这班没碰上能问的人。你别白等了，不如先到圣维尔堂，问守钟人怎么辨认答声。'
export const shrineEmpty='当班的人没空停下来。别空等，先去梨市问奈莉，她外甥说起过红线。'
export function bellQuestion(w,p,defaultQuestion){
 if(!linked(w))return defaultQuestion
 if(w.watch.sites.includes('street')||w.chat.some(c=>c.topic==='thread'||c.q===helloBell||c.q===defaultQuestion))return defaultQuestion
 return helloBell
}
function candidates(w,owner,from,limit){
 const out=[],place=area(owner.id)
 for(const p of w.people){
  if(p.initial||!shiftsById[p.id]||w.watch.postings[p.id]||p.known.includes('testimony'))continue
  for(const s of shiftList(w,p.id)){
   if(s.indoor||s.from!==s.to||!['work','pears','cover'].includes(s.activity)||streetZone(points[s.to])!==place)continue
   const start=s.start*1000,end=s.end*1000,day=Math.floor(start/DAY)
   // A minute together is required. A vendor on a delivery cannot also be at the stall.
   let meet=Math.max(from,start+10000,at(8,10,day))
   if(owner.id==='nelly'&&meet<at(12,16,1)&&meet+MINUTE>=at(11,38,1))meet=at(12,16,1)
   if(meet+MINUTE>=Math.min(end,at(place==='market'?14:20,place==='market'?30:0,day),limit))continue
   const distance=Math.hypot(points[s.to][0]-points[place==='market'?'stall':'warden'][0],points[s.to][1]-points[place==='market'?'stall':'warden'][1])
   if(distance>7)continue
   // Pick a credible contact rather than an arbitrary nearest name.
   const familiar=owner.relations.includes(p.id)||p.relations.includes(owner.id)
   const skill=owner.id==='nelly'&&p.job==='酒馆伙计'||owner.id==='hermann'&&p.job==='教堂杂役'
   const interest=w.thread.quiet?p.nature[0]:p.nature[4]
   const score=(familiar?75:0)+(skill?100:0)+(owner.org===p.org?16:0)+interest+8*p.trust+
     hash(w.seed+'/'+p.id+'/'+w.turn)%13-(meet-from)/(MINUTE*4)
   out.push({id:p.id,meet,score,stop:s.to})
  }
 }
 return out.sort((a,b)=>b.score-a.score||a.meet-b.meet||a.id.localeCompare(b.id))
}
export function arrangeBell(w,p){
 if(!linked(w))return
 const job=w.thread,now=w.clock.nowMs
 const privateWork=job.quiet&&p.nature[0]<=p.nature[4]+job.trust*23+35
 const refused=!job.quiet&&p.id==='hermann'&&!job.agreed
 const until=Math.min(at(19,0,2),now+DAY)
 const next=refused||privateWork?null:candidates(w,p,now+2*MINUTE,until)[0]
 const kind=refused?'declined':privateWork?'alone':next?'visit':'missed'
 const due=next?next.meet+MINUTE:Math.min(until,now+(refused?1:privateWork?35:90)*MINUTE)
 job.plan={branch:w.work.branchId,ordered:now,kind,target:next?.id??'',stop:next?.stop??'',due,met:0,finished:0,read:0}
}
export function nextBell(w){
 const plan=w.thread?.plan
 if(linked(w)&&plan&&!plan.finished)return plan.due
}
export function finding(p){
 if(p.job==='旧书贩')return '我拿装订线比过了。结扣打在纸里头，缝好再揭，纸面准得破。那张纸却是整的。'
 if(p.job==='酒馆伙计')return '昨晚有人来搬椅子。十二张坐人，第十三张倒扣，说是给那口钟留的。钱倒是付了十三张。'
 if(p.job==='分拣员')return '包裹上那根红线打的是退件结。教我打这个结的老人，去年就没了。'
 if(p.job==='教堂杂役')return '圣维尔堂昨晚熄灯时，我把十三把椅子收了十二把。剩下一把倒扣在祭台旁，椅脚缠着红线。谁放的钟，我没看见。'
 if(p.literacy.startsWith('识数'))return '纸上的字我不认得。绳结我数得清，十二个。往下摸还有一个，浸在水里。'
 return '我翻过那张纸了。正面抄着讣告，背面有一排练字，写的全是“到”。'
}
const refusal='我只听人说过小钟。您再问，街面上明天就得传成我亲手敲的了。'
export function processBell(w){
 const j=w.thread,b=j.plan,owner=get(w,j.owner),ms=w.clock.nowMs,place=area(j.owner)
 const write=(p,text)=>{
  record(w,p.id,'我已把小钟的答复封好。','private-thread-report',null,'便条送达')
  p.threadReply=text
 }
 if(b.kind==='visit'&&!b.met){
  const p=get(w,b.target)
  const seg=p&&locateIn(shiftList(w,p.id),ms/1000)
  const ok=seg&&seg.from===b.stop&&seg.to===b.stop&&!seg.indoor&&
    actualSite(w,p.id)===place&&!w.watch.postings[p.id]&&
    (j.owner==='hermann'?w.turn!==7:w.watch.postings.nelly===place&&actualSite(w,j.owner)===undefined)
  if(ok){
   b.met=ms
   j.other=p.id;j.metAt=w.turn
   j.leak=p.temper!=='讲规矩'&&p.nature[0]>p.nature[4]
   record(w,p.id,'有人在打听一口缠红线的小钟，来历还不清楚',j.leak?'public-thread':'thread-question',null,'当面转述')
   const word=j.quiet?'我只问了'+p.name+'一个人，没提您的名字。':'我问过'+p.name+'了。等对方把话捎到档案馆。'
   write(owner,word)
   if(w.where===place&&!w.lamp?.room){
    b.witnessed=true
    note(w,owner.name+'停下来向'+p.name+'比画了一口小钟。离得远，我没听清答复。')
   }
   b.due=ms+35*MINUTE
   return
  }
  b.kind='missed'
 }
 const replyTo=get(w,j.other)||owner
 const checks=replyTo.nature[4]+replyTo.trust*24>=40||replyTo.temper==='讲规矩'
 let reply
 if(b.met){
  const seen=memory(w,replyTo.id).some(m=>m.object==='public-thread'||m.object==='thread-question')
  reply=seen&&checks?finding(replyTo):refusal
  b.result=seen&&checks?'found':'declined'
 }else if(b.kind==='alone'&&(j.owner==='hermann'||j.paper)){
  reply=j.owner==='hermann'?selfKeeper:selfMarket
  b.result='private'
 }else if(b.kind==='declined'){
  reply='我还没答应替您见证点名。先把自己的名字留在这件事上，我才肯去问别人。'
  b.result='declined'
 }else{
  reply=j.owner==='hermann'?shrineEmpty:relayEmpty
  b.result='missed'
 }
 b.finished=ms
 j.done=true
 write(replyTo,reply)
 b.pickup=ms+15*MINUTE
 b.due=b.pickup
 if(w.where===place&&!w.lamp?.room&&!b.met)note(w,'对方已经查完了。可以当面问答复，或稍后去档案馆拆便条。')
}
export function dispatchBell(w){
 const b=w.thread.plan
 b.sent=w.clock.nowMs
 if(b.read)return
 note(w,'一封写着“小钟”的便条送到档案馆。可回案头拆阅，也可当面问本人。')
}
export function nextPost(w){
 const b=w.thread?.plan
 return linked(w)&&b?.finished&&!b.sent?b.pickup:undefined
}
// The watch needs a return window before the encounter is processed, or a
// single jump can skip both the meeting and the arrival of the reply.
export function bellWindow(w){
 const b=w.thread?.plan
 if(!linked(w)||!b||b.sent||b.read)return
 return b.pickup??b.due+((b.kind==='visit'&&!b.met)?50:15)*MINUTE
}
export function bellReceipt(w){
 const j=w.thread,b=j?.plan
 if(!linked(w)||!b)return
 const contact=get(w,j.owner),other=get(w,j.other)
 const visible=b.witnessed||b.sent||b.read||b.told
 const who=visible&&other?other:contact
 const time=b.read||b.sent||b.told||b.ordered
 const known=b.read&&who.threadReply
 const local=actualSite(w,who.id)??(who.id==='hermann'?'chapel':who.id==='nelly'?'market':'')
 return {who:who.name,id:who.id,origin:contact.name,stamp:formatTime(time),read:!!b.read,delivered:!!b.sent,
  expected:bellWindow(w)?formatTime(bellWindow(w)):'',mode:j.quiet?'private':'street',source:j.owner==='nelly'?'knot':'altar',result:b.read?b.result:'',
  target:b.sent&&!b.read?'desk':area(j.owner),canRead:!!b.sent&&!b.read&&w.where==='desk'&&!w.lamp?.room,
  detail:known|| (b.sent?'回档案馆拆开写着“小钟”的便条。':b.told?contact.threadReply:'已经托人查问。回话会留在档案馆，也可以再去见本人。'),
  here:local===w.where&&!!visible&&!w.lamp?.room}
}
export function readBell(w){
 const b=w.thread?.plan,v=bellReceipt(w)
 if(!v?.canRead||!b||w.verdict)throw Error('请在档案馆领取已经送到的便条。')
 const p=get(w,w.thread.other||w.thread.owner)
 if(!p?.threadReply)throw Error('这封便条还未送到。')
 b.read=w.clock.nowMs
 note(w,p.name+'的便条随手记收好。'+p.threadReply)
}
export function validBell(w){
 const j=w.thread,b=j?.plan
 if(!b)return true
 const valid=t=>Number.isSafeInteger(t)&&t>=0&&t<=w.clock.nowMs
 return b.branch===w.work.branchId&&['nelly','hermann'].includes(j.owner)&&
  ['visit','declined','alone','missed'].includes(b.kind)&&[b.ordered,b.met,b.finished,b.read,b.sent??0].every(valid)&&
  (!j.other||shiftsById[j.other]&&j.other===b.target&&!!b.met)&&
  (!b.met||!!j.other&&b.kind==='visit'&&b.ordered<b.met)&&
  (!b.finished||['found','declined','missed','private'].includes(b.result)&&b.finished>=Math.max(b.met,b.ordered)&&b.pickup===b.finished+15*MINUTE)&&
  (!b.sent||!!b.finished)&&(!b.read||!!b.finished)&&
  (!b.told||valid(b.told)&&b.told>=b.met)&&
  (!!b.finished===!!j.done)&&(!b.sent||b.sent===b.finished+15*MINUTE)&&(!b.read||b.read>=b.finished)&&
  (!!b.sent||Number.isSafeInteger(b.due)&&b.due>=w.clock.nowMs)
}
