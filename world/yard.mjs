import {at,DAY,MINUTE,nextEvent} from './schedule.mjs'
import {formatTime} from './clock.mjs'
import {placeOf,record} from './evolution.mjs'
// Fourth volume of the margin study. The client supplies feet, gaze and keys,
// never an identity, a guard result or an elapsed duration for inspecting.
const permitCost=6*MINUTE, rack=[33.88,17.3], last=at(15,30,1)
const counter=[30,31.35], nora=[20.7,-19.1]
const cover=[[34,23.1,1.8,1.3,2.1],[34.75,19.6,1.5,1.1,1.35],[33.25,16.5,.9,1.6,1.12]]
// West, north, east and south edges. The client paints and guards this
// same rectangle, including approaches that do not pass the counter.
const boundary=Object.freeze([33,15.5,37.45,28.5])
const privateLane=([x,z])=>x>boundary[0]&&z>boundary[1]&&x<boundary[2]&&z<boundary[3]
const dist=([x,z],[a,b])=>Math.hypot(x-a,z-b)
const resident=(w,id)=>w.people.find(p=>p.id===id)
const eligible=w=>w.margin?.edition===4&&w.margin.branch===w.work.branchId&&w.clock.branchId===w.work.branchId
const open=w=>eligible(w)&&!w.verdict&&w.clock.nowMs<last
const paper=w=>(w.watch.returns??={})
const light=t=>t%DAY>=at(6)&&t%DAY<at(18)
function note(w,title,text){
 const time=formatTime(w.clock.nowMs)
 w.margin.history.push({time,title,text})
 w.events.push({turn:w.turn,time,text:title+'。'+text})
}
function station(ms){
 const t=(ms%20000)/1000, a=t<10?t:20-t
 const north=t<10?-1:1
 return {x:37.6,z:26-8.5*Math.min(a/8,1),dx:0,dz:north}
}
// Ray through a footprint, projected to the actual eye height along the ray.
function crosses(a,b,r,pad=0){
 let lo=0,hi=1
 for(const i of [0,1]){
  const u=r[i]-pad,v=r[i]+r[2+i]+pad,d=b[i]-a[i]
  if(Math.abs(d)<1e-8){if(a[i]<u||a[i]>v)return null;continue}
  const t=(u-a[i])/d,k=(v-a[i])/d
  lo=Math.max(lo,Math.min(t,k));hi=Math.min(hi,Math.max(t,k))
  if(lo>hi)return null
 }
 return hi
}
function sense(t,p,low,speed){
 const g=station(t),q=[g.x,g.z],distance=dist(q,p)
 const behind=cover.some(r=>{
  const f=crosses(q,p,r)
  return f!==null&&1.62-(low?.59:0)*f<=r[4]
 })
 const lit=dist(p,rack)<2.15||light(t)
 const sight=!behind&&distance<(lit?9:6.2)&&(distance<1.65||g.dz*(p[1]-g.z)>.48*distance)
 const loud=speed>4.6
 const heard=speed>.28&&distance<(loud?6.8:low?1.15:3.6)*(behind?.72:1)
 return {g,behind,lit,sight,heard,
  risk:(sight?(lit?53:34)*(low?.72:1):0)+(heard?(loud?61:26):0)}
}
function status(w,session){
 if(!eligible(w))return
 const y=w.watch.returns??{},now=w.clock.nowMs
 const valid=session?.branch===w.work.branchId?session:null
 return {active:open(w)&&!y.delivered,boundary,permit:!!y.permit,logged:!!y.logged,blocked:!!y.blocked,
  item:y.item??'',delivered:!!y.delivered,inside:!!y.inside,read:valid?.read??0,
  alert:Math.round(valid?.alert??0),cue:valid?.cue??'',desk:now<at(17,30)||now>=at(8,10,1)&&now<last,
  route:y.message??'',night:!light(now)}
}
function out(w,y,why){
 const repeat=y.blocked
 y.inside=false
 y.blocked=true
 y.logged=true
 // A furtive rubbing can be confiscated while still inside. No old facts,
 // rights or signed copies elsewhere in the town are rewritten.
 if(y.item==='trace')delete y.item
 y.message=why
 w.where='counter'
 w.watch.pos=[...counter]
 w.watch.at=w.clock.nowMs
 if(repeat)return
 record(w,'joel','值守人领维尔回到分拣窗，登记了这次越界。','margin-yard-stop',null,'便条送达')
 note(w,'分拣窗 · 被带回',why)
}
// Each live window holds one short-lived sample, only significant events
// require a full save. Save entry and exit so reconnecting cannot bypass a stop.
function sample(w,old,m){
 const none={cursor:null,changed:false,eject:false}
 if(!eligible(w))return none
 const now=w.clock.nowMs,y=w.watch.returns??{}
 if(!open(w)||y.delivered){
  if(y.inside){y.inside=false;return {...none,changed:true}}
  return none
 }
 const lastMove=old?.branch===w.work.branchId?old:null
 if(!m&&!y.inside)return none
 const p=m?[m.x,m.z]:lastMove?.p??w.watch.pos
 const inside=privateLane(p)
 if(!inside&&!y.inside&&dist(p,[36,22])>13)return none
 const prev=lastMove?.p??w.watch.pos
 const elapsed=Math.max(0,(now-(lastMove?.time??w.watch.at))/1000)
 const dt=Math.min(2,elapsed)
 const step=dist(prev,p)
 const current={branch:w.work.branchId,time:now,p,alert:lastMove?.alert??0,read:0,cue:''}
 const answer={cursor:current,changed:false,eject:false}
 const eject=reason=>{
  out(w,paper(w),reason)
  return {...none,changed:true,eject:true}
 }
 // Only the local neighbourhood is sampled. The first outdoor point
 // can follow a long walk from another district, outside sensor range.
 const invalid={...none,invalid:true,cursor:lastMove,back:prev}
 const budget=!lastMove&&!inside&&!y.inside?elapsed:dt
 if(step>6.35*budget+1.1)return invalid
 if(!inside&&!y.inside)return answer
 if(y.blocked&&!y.permit)return eject('侧院已挂上禁入牌。白天可按规矩登记。')
 if(cover.some(r=>crosses(prev,p,r,.2)!==null)||
    (prev[0]<33&&prev[1]<29.1&&prev[1]>14.9))
  return invalid
 if(inside!==!!y.inside){
  paper(w).inside=inside
  answer.changed=true
  w.watch.pos=p
  w.watch.at=now
  w.where='street'
 }
 if(!inside){
  current.alert=0
  if(y.item)paper(w).message='纸在手里。把它送到梨市，亲自听诺拉认字。'
  return answer
 }
 const speed=step/Math.max(.001,dt),low=!!m?.low&&speed<2.55
 const eyes=sense(now,p,low,speed)
 const risk=y.permit?0:eyes.risk
 current.cue=y.permit?'permit':eyes.sight?'seen':eyes.heard?'heard':eyes.behind?'cover':eyes.lit?'lit':'dark'
 current.alert=Math.min(100,Math.max(0,current.alert+(risk||-32)*dt))
 if(current.alert>=100)return eject('看守认出了维尔'+(y.item==='trace'?'，收走了未盖章的拓纸':'')+'。仍可在分拣窗具名借阅。')
 const vertical=.93-(low?1.03:1.62)
 const focus=m?.hold&&dist(p,rack)<2.05&&p[0]>=34.4&&speed<.4&&
  (m.fx*(rack[0]-p[0])+m.fz*(rack[1]-p[1])+(m.fy??0)*vertical)>.88*Math.hypot(dist(p,rack),vertical)
 if(!y.item&&focus){
  current.read=(lastMove?.holding&&dt<=.65?lastMove.read+Math.round(dt*1000):0)
  current.holding=true
  if(current.read>=1500){
   const s=paper(w)
   s.item=s.permit?'receipt':'trace'
   s.message=s.permit?'领到盖印的退盘单。交给诺拉，能查她那三便士。':'字盘背面刻着反向的「413」。先避开提灯，把拓纸带出去。'
   note(w,s.permit?'字盘架 · 退盘单':'字盘架 · 反刻',s.message)
   w.watch.pos=p
   w.watch.at=now
   current.read=0
   answer.changed=true
  }
 }
 return answer
}
async function yardAction(w,m,settle){
 if(!['permit','show'].includes(m.op))throw Error('这项查验没有登记。')
 if(!open(w))throw Error('这批字盘已经收走。')
 const y=paper(w),now=w.clock.nowMs
 if(y.delivered||y.inside)throw Error('先核对手里的东西和所在位置。')
 const atDesk=m.op==='permit'
 const finish=now+(atDesk?permitCost:2*MINUTE)
 if(finish>=Math.min(last,nextEvent(w.clock)?.atMs??Infinity))throw Error('下一声钟快响了，等交接以后再办。')
 if(atDesk){
  if(y.item||y.permit||w.where!=='counter'||dist(w.watch.pos,counter)>2.65||
    placeOf(w,resident(w,'joel'))!=='counter')throw Error('须到分拣窗当班人跟前登记。')
  if(now>=at(17,30)&&now<at(8,10,1))throw Error('分拣窗已关，明早 08:10 再来。')
  await settle(w,finish)
  y.permit=true
  y.blocked=false
  y.logged=true
  y.message='乔尔登记了维尔的姓名。沿外墙向北，到红绳字盘前按住 F。'
  record(w,'joel','维尔具名申请查阅旧字盘的正面退盘单。','margin-yard-permit',null,'在场')
  note(w,'分拣窗 · 借阅联',y.message)
 }else{
  const person=resident(w,'nora')
  if(!y.item||w.where!=='market'||dist(w.watch.pos,nora)>3.25||placeOf(w,person)!=='market')
   throw Error('带上材料，到梨市当面问诺拉。')
  if(now>=at(21,10)&&now<at(8,10,1))throw Error('诺拉下工了。明早 08:10 后再去问。')
  if(now<at(21,10)&&finish>=at(21,10))throw Error('长哨已经响了，明早再问。')
  await settle(w,finish)

  const signed=y.item==='receipt'
  const matched=w.watch.marks.includes('number')
  const question=signed?'这只字盘，您认得吗？':matched?'托马斯的退信上，手写号底下也有一道反钩。您认得这只字盘吗？':'您认得这只字盘背面的刻痕吗？'
  const quote=signed?'「你看，铅字比我上工早一天退回去。把这张留给我，我去找管账的。」':
   '「这钩是我爹刻的。四一三……像是旧船位号。'+(matched?'你说给死人的信上，也有？':'怎么会在邮局？')+'」'
  record(w,'nora',signed?'维尔交来有章的退盘单。铅字在排印前已经退回。':'我认出拓纸上的反刻，父亲刻的四一三与旧船位号写法相同。','margin-yard-'+y.item,null,'在场')
  const soon=w.margin.index===0
  if(!signed&&matched)record(w,'nora','维尔说托马斯的退信上也压着一道反钩。','margin-rubbing-match',null,'在场')
  if(!signed||!soon){
   // Nora authorises only a comparison mark. The recipient learns neither
   // her family story nor who entered the yard.
   record(w,'ada','印版的左右方向已由印工对过。这一笔可用来核对航标方向。','margin-yard-bearing',null,'便条送达')
   y.message=quote+' 诺拉另送了一道核向记号给阿黛尔。'
  }else y.message=quote+' 她有了另一张能核薪的凭据。'
  y.delivered=finish
  note(w,'梨市 · 诺拉认出了旧字',y.message)
  w.chat.push({id:'nora',name:person.name,q:question,a:quote,event:'',turn:w.turn,time:formatTime(now),source:'interview'})
 }
 return w
}
export {sample as yardStep,status as yardView,yardAction,privateLane,sense,station,nora}

