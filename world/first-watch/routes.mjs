import {tableSlots} from './old-friends.mjs'
import {voiceSlots} from './voice.mjs'
import {at,MINUTE,DAY} from '../schedule.mjs'
import {points,lanes} from '../wards/routine.mjs'
import {quote} from '../wards/service.mjs'
import {active,currentDay,locations,areaNames,stamp,leaf,inkCases,outstanding,availability,fallback} from './records.mjs'
import {bellWindow} from '../wards/bell.mjs'
const measure=(p,k)=>{
 const road=locations[k]
 const meters=lanes.meters(p,road)
 if(!Number.isFinite(meters))return {minutes:-1,meters:-1}
 // An arterial journey follows the surveyed lane at a brisk walking pace.
 // Walking up stairs and knocking on a door have separate approach costs.
 return {meters:Math.round(meters),minutes:meters<=1.45?0:Math.ceil((meters/1.4+2)/60)}
}
export function fare(w,k){
 if(!active(w))return {minutes:w.where===k?0:1}
 const road=measure(w.watch.pos,k)
 const back=measure(points[locations[k]],'desk')
 return {...road,returnMinutes:back.minutes}
}
export function itinerary(w){
 const now=w.clock.nowMs,day=currentDay(w),f=leaf(w),slots=[]
 const add=(id,time,title,where,minutes,why,warning=true)=>{
  if(!time||now>=time)return
  const ride=where?fare(w,where).minutes:0
  const arrive=ride<0?-1:now+(ride+minutes)*MINUTE
  slots.push({id,at:time,stamp:stamp(time),title,where,minutes,ride,why,warning,arrive,late:arrive<0||arrive>=time})
 }
 if(!w.turn&&!w.order)add('seal',at(9,41),'封袋前定下投递时间','',2,'过时仍按下午四点投递。')
 if((w.turn===1||w.order)&&!w.knock&&w.turn<=1)add('knock',w.clock.early?at(10):at(16),'东街三号敲门','east',0,'回执能补看，亲眼所见不能补。')
 if(outstanding(w))add('visit',w.visit.expiresAtMs,w.visit.outcome==='accepted'?'玛莎要赶厂车':w.visit.outcome==='refused'?'玛莎带着罚单等你':'诺亚要关分拣窗',w.visit.place,w.visit.outcome==='absent'?5:0,
  w.visit.outcome==='accepted'&&f.cover!=='none'?'值房只能代收。私话还得当面听。':'错过就只能回馆另查公开存根。')
 if(w.agency?.entries.some(e=>e.day===day&&!e.action)||w.agency?.ledger?.cases.some(c=>!c.closed))
  add('desk',at(18,0,day),'值房收班',w.agency?.entries.find(e=>e.day===day&&!e.action)?.where??'',1,availability(w).seat?'今日正式复查已用。普通来函仍可办。':'这班没办完，来人可能要自己垫钱。')
 const c=inkCases[w.margin.index]
 if(c&&f.accepted[c.key]&&!w.margin.request&&!w.agency?.ledger?.seats[w.margin.index]&&(!w.margin.tried||w.margin.needProof))
  add('reviewCall',Math.min(c.end,at(18,0,w.margin.index)),'问本人是否签字复查',c.street,6,'本人愿意且收件后，才会占用今天的名额。')
 if(c&&f.accepted[c.key])add('civil',c.end,c.paper+'交接',w.margin.diverted?c.street:c.desk,0,'未到场只能收到交接回条。')
 if(f.accepted.water&&!w.wards?.result)add('water',at(21),'换水牌的蓝匣关闭','market',1,'少一家同意也不能换班。')
 const bell=bellWindow(w)
 if(bell)add('bell',bell,'小钟便条预计送到','desk',0,'可以稍后回去拆阅。',false)
 if(f.file&&!f.collected)add('file',f.file+10*MINUTE,'公账存根可以取了','desk',3,'当班时间回馆领取。',false)
 const file=fallback(w)
 if(day===2&&file&&!file.handled&&!file.expired)add('fileClose',at(18,0,2),'公账补查最后一班','desk',file.request?3:16,'收班前要亲自取件。错过的私话补不回来。')
 if(w.turn===2&&!w.pendingChapter)add('ledger',at(8,10,1),'夜班工钱账交接','desk',0,'未交卷会暂存。请人作证要另谈。')
 if(w.turn===3)add('review',at(16,40,1),'旧卷复核','',0,'稍后还可找证人。')
 if(w.turn===4&&!w.hasName)add('name',at(21,0,1),'教区关柜','inn',0,'先问格蕾丝那碗汤给谁。')
 if(w.turn===5&&!w.pendingChapter)add('press',at(10,0,2),'晚报截稿','',0,'不选就不公开。')
 if(w.turn===6)add('roll',at(23,58,2),'档案馆纪念点名','desk',0,'请柬要先寄，见证者也要赶回来。')
 voiceSlots(w,add)
 tableSlots(w,add)
 return slots.sort((a,b)=>a.at-b.at)
}
export function journeys(w,slots){
 const routes={}
 for(const key of Object.keys(locations)){
  const q=fare(w,key),finish=w.clock.nowMs+q.minutes*MINUTE
  const conflicts=slots.filter(a=>a.warning&&(a.at<=finish||finish+((a.where?measure(points[locations[key]],a.where).minutes:0)+a.minutes)*MINUTE>=a.at))
  routes[key]={...q,finish,arrival:stamp(finish),conflict:conflicts[0]?.title??'',allowed:q.minutes>=0&&!w.verdict}
 }
 const rooms={}
 for(const id of ['duty','guest','shelter']){
  const outward=quote(w,id)
  const home=points[id]
  const back=measure(home,'desk')
  const first=slots.find(t=>t.warning)
  const returnMinutes=first?.where?measure(home,first.where).minutes:back.minutes
  const spare=first?Math.floor((first.at-outward.finish)/MINUTE)-returnMinutes-first.minutes-1:null
  rooms[id]={minutes:outward.minutes,back:back.minutes,returnMinutes,spare,allowed:outward.allowed}
 }
 return {routes,rooms}
}
