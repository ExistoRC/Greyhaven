import {validTable,availableTable} from './friend-ledger.mjs'
import {validVoice} from './voice-ledger.mjs'
import {at,DAY,MINUTE,nextEvent} from '../schedule.mjs'
import {formatTime} from '../clock.mjs'
import streetPeople from '../wards/cast.json' with {type:'json'}
// The sailmaker appears in the municipal index under her current canonical
// name. An earlier draft spelling is a search alias, never a second actor.
const index={b0819:{id:'b0819',name:'玛德琳·福斯特',job:'缝帆工'}}

// Saved decisions are small. All labels, navigation and deadlines are computed
// from the original act, clock and agency accounts, never a second quest state.
export const leaf=w=>w.watch?.folio
export const active=w=>leaf(w)?.version===13&&leaf(w).branch===w.work?.branchId&&!w.council?.manual
export const inkCases=[
 {key:'type',title:'诺拉为何要赔一枚铅字？',speaker:'nora',witness:'joel',paper:'铅字印样',start:at(9,21),end:at(17,30),street:'market',desk:'hall',price:3,
  line:'诺拉在梨市排活字。坏字要是早在她上工前就退回邮局，报馆就没理由扣她的钱。',
  way:'去分拣窗找乔尔。退盘单会记下退回活字的日期。也可以先问诺拉想怎么办。'},
 {key:'chart',title:'阿黛尔量错了水深吗？',speaker:'ada',witness:'ida',paper:'雾航测标图',start:at(8,10,1),end:at(15,30,1),street:'pier',desk:'mine',price:5,
  line:'救生艇在雾里搁浅。阿黛尔说，测水深那天，岸边的尺子还在老地方。现在要她赔复测的船钱。',
  way:'去北堤码头找阿黛尔。对照换尺的告示和当时的水线，再决定把哪一张纸交出去。'},
 {key:'boiler',title:'停炉后，谁还在敲管子？',speaker:'otto',witness:'hermann',paper:'试铃封套',start:at(10,0,2),end:at(20,30,2),street:'gate',desk:'chapel',price:4,
  line:'奥托撤了火，管子里还在敲。工头说他偷懒，要扣工钱。圣维尔堂留着当晚试铃的时刻。',
  way:'到工厂侧门听奥托说完，或去圣维尔堂核对试铃封套。工钱和警讯可能要用同一张原件。'}
]
export const areaNames={desk:'档案馆',post:'邮电所',counter:'分拣窗',east:'东街三号',alley:'东街后巷',gate:'工厂侧门',pier:'北堤码头',chapel:'圣维尔堂',hall:'市政厅',market:'梨市',mine:'旧矿区',inn:'北堤酒馆',street:'石板街'}
export const locations={desk:'duty',post:'post',counter:'stamp',east:'front',alley:'back',gate:'gate',pier:'quay',chapel:'church',hall:'ledger',market:'market',mine:'mineGate',inn:'inn',street:'streetEntry'}
const actors=['lin','ruth']
export const publicPost={lin:'desk',ruth:'desk',noah:'post',hermann:'chapel',nelly:'market',grace:'inn',martha:'east',nora:'market',otto:'gate',ada:'pier',joel:'counter',howe:'hall',ida:'mine',carter:'gate',frost:'inn',opal:'chapel',samuel:'chapel',arthur:'hall',rose:'post',dale:'market',finch:'gate'}
export const atStage=w=>!w.verdict&&w.turn<8
export const isShift=w=>active(w)&&atStage(w)
export const get=(w,id)=>w.people.find(p=>p.id===id)??(Object.hasOwn(streetPeople,id)?{id,...streetPeople[id]}:Object.hasOwn(index,id)?index[id]:null)
export const short=(w,id)=>get(w,id)?.name.split('·')[0]??''
export const stamp=ms=>ms?formatTime(ms):''
export const currentDay=w=>Math.floor(w.clock.nowMs/DAY)
export const visitDone=w=>w.visit?.outcome==='accepted'?!!w.act.pledge:w.visit?.outcome==='refused'?!!w.act.wageSlip:w.visit?.status==='checked'||!!w.visit?.sorterId
export const outstanding=w=>w.turn===2&&['pending','deferred','heard'].includes(w.visit?.status)&&!visitDone(w)&&w.clock.nowMs<w.visit.expiresAtMs
export function openRegister(w){
 w.watch.folio={version:13,branch:w.work.branchId,accepted:{},tracked:'',sights:[],cover:'none',file:0,collected:0,follow:''}
}
// A street is a public approach, not an address book. A sighting is written
// only on direct contact, never when rendering a remote character or opening T.
export function sight(w,id,kind='talk',where=w.where,ms=w.clock.nowMs){
 const f=leaf(w)
 if(!active(w)||!get(w,id)||!Object.hasOwn(areaNames,where)||w.lamp?.room)return
 const last=f.sights.findLast(r=>r.id===id)
 if(last&&last.where===where&&last.kind===kind&&ms-last.at<MINUTE)return
 f.sights.push({id,kind,where,at:ms})
 if(f.sights.length>160)f.sights.shift()
}
export function onExchange(w,prior,m){
 if(!isShift(w))return
 if(w.chat.length>prior){
  const id=w.chat.at(-1)?.id
  if(id)sight(w,id)
 }
 if(m?.type==='ward'&&m.op==='passer')sight(w,m.id,'meet')
 if(m?.type==='respond'&&['listen','check'].includes(m.choice)&&w.visit)sight(w,w.visit.actorId)
 if(m?.type==='agency'){
  const who=w.agency.entries.find(e=>e.id===m.id)?.actorId??w.agency.ledger?.cases.find(c=>c.id===m.id)?.closed?.who
  if(who)sight(w,who,'duty')
 }
}
export function validRegister(w){
 const f=leaf(w)
 if(f===undefined)return true
 const valid=t=>Number.isSafeInteger(t)&&t>=0&&t<=w.clock.nowMs
 const ids=new Set([...w.people.map(x=>x.id),...Object.keys(streetPeople)])
 if(!active(w)||!validVoice(w)||!validTable(w)||!f.accepted||typeof f.accepted!=='object'||Array.isArray(f.accepted)||typeof f.tracked!=='string'||f.tracked.length>90||
    !['none','lin','ruth'].includes(f.cover)||!['','return','sealed'].includes(f.follow)||
    ![f.file,f.collected].every(valid)||f.collected&&(!f.file||f.collected<f.file+13*MINUTE)||
    f.follow&&(!f.file||w.visit?.outcome!=='accepted'||f.cover!==(f.follow==='return'?'lin':'ruth'))||
    !Array.isArray(f.sights)||f.sights.length>160)return false
 for(const [key,t] of Object.entries(f.accepted)){
  const c=inkCases.find(c=>c.key===key)
  if(!valid(t)||!t||(key==='water'?t<at(10,26)||t>=at(21):!c||t<c.start||t>=c.end))return false
 }
 return f.sights.every(r=>ids.has(r?.id)&&valid(r.at)&&Object.hasOwn(areaNames,r.where)&&['talk','meet','duty'].includes(r.kind))
}
export function availability(w){
 const day=currentDay(w),now=w.clock.nowMs
 const seat=w.agency?.ledger?.seats?.[day]??''
 const office=day<3&&now>=at(8,10,day)&&now+MINUTE<at(18,0,day)
 return {day,seat,office,free:!seat&&office,asks:Number(w.turn>=2&&w.turn<=6&&w.petitionAt!==w.turn),bell:Number(!w.thread&&w.turn<=5)}
}
export function visibleDemand(w,c){
 if(!isShift(w)||w.clock.nowMs<c.start||w.clock.nowMs>=c.end)return false
 if(c.key==='type')return !!w.turn||w.watch.marks.includes('number')||w.chat.some(x=>x.id==='nora')||w.margin.diverted
 return true
}
export const waterKnown=w=>w.turn===2&&w.clock.nowMs>=at(10,26)&&w.clock.nowMs<at(21)&&(!outstanding(w)||w.wards?.seen?.includes('pump')||w.wards?.asked||w.where==='alley')
export function canTake(w,key){
 if(!isShift(w)||leaf(w).accepted[key])return false
 if(key==='table')return availableTable(w)
 if(key==='water')return !!waterKnown(w)&&!w.wards?.asked
 const c=inkCases.find(x=>x.key===key)
 return !!c&&visibleDemand(w,c)&&!w.margin.request
}
export function rememberDemand(w){
 const f=leaf(w),s=w.margin,c=inkCases[s.index]
 if(!isShift(w))return
 if(c&&s.request&&!f.accepted[c.key])f.accepted[c.key]=s.request.at||w.clock.nowMs
 // Showing Nora the original or the rubbing is an explicit intervention
 // even when the player never used the offers page. Later conversations
 // cannot create an obligation after the pay run.
 const delivered=w.watch.returns?.delivered
 if(delivered&&delivered<inkCases[0].end&&!f.accepted.type)f.accepted.type=delivered
 if(w.wards?.asked&&!f.accepted.water)f.accepted.water=w.wards.asked
}
export function fallback(w){
 const f=leaf(w)
 if(!f||!w.visit||visitDone(w)||w.turn<2||outstanding(w))return null
 const now=w.clock.nowMs
 const request=!!f.file
 const ready=request&&now>=f.file+10*MINUTE
 const person=w.visit.outcome==='absent'?'noah':'martha'
 const remaining=request?Math.max(0,f.file+10*MINUTE-now)+3*MINUTE:16*MINUTE
 const expired=!f.collected&&now+remaining>=at(18,0,2)
 const open=!expired&&now>=at(8,10,currentDay(w))&&now+3*MINUTE<at(18,0,currentDay(w))
 return {person,request,ready,open,expired,handled:!!f.collected}
}
export const mayCover=w=>isShift(w)&&w.turn<=2&&!w.lamp?.room&&!leaf(w).follow&&
 (w.turn<2||outstanding(w)&&w.visit.outcome==='accepted')
export function arrangeCover(w,key){
 const f=leaf(w)
 if(!['none',...actors].includes(key)||!mayCover(w))throw Error('现在来不及改接待安排了。')
 if(key!=='none'&&w.watch.postings[key]!=='desk')throw Error('这班不在档案馆。')
 f.cover=key
}
export function rollRegister(w){
 if(!isShift(w))return
 const f=leaf(w),visit=w.visit
 if(!visit||f.follow||!visit.expiresAtMs||w.clock.nowMs<visit.expiresAtMs||visitDone(w)||visit.status==='declined')return
 if(!['lin','ruth'].includes(f.cover)||visit.outcome!=='accepted'||w.watch.postings[f.cover]!=='desk')return
 // Only the public business card is left. No pledge, signature or sighting
 // follows from a delegate being present instead of Vale.
 f.follow=f.cover==='lin'?'return':'sealed'
 f.file=visit.expiresAtMs
 w.events.push({time:stamp(f.file),turn:w.turn,text:f.cover==='lin'?'玛莎赶车去了。林只记下她要问夜班工钱，把公账卷号留在柜上。':'露丝收下一封留给维尔的封件，没拆。回档案馆可亲自取件。'})
}
export async function handleRegister(w,m,settle,menu){
 if(!isShift(w)||w.lamp?.room||w.watch.returns?.inside)throw Error('先回到街上。')
 const f=leaf(w),now=w.clock.nowMs
 const log=text=>w.events.push({turn:w.turn,time:stamp(w.clock.nowMs),text})
 if(m.op==='accept'){
  if(!canTake(w,m.id))throw Error('这项请求已撤下或已经答应了。')
  if(m.id==='table'){
   f.friends={version:15,branch:w.work.branchId,offer:now}
   f.tracked=m.id
   log('我揭下了夜校的告示。北堤酒馆愿意借桌，还得有人肯收桌。去问问掌柜和当班的克莱尔。')
   return w
  }
  f.accepted[m.id]=now
  f.tracked=m.id
  const c=inkCases.find(x=>x.key===m.id)
  log(c?'我答应过问'+short(w,c.speaker)+'的难处。原件往哪儿送，还得听本人的。':'我答应去洗衣院看看换水牌的事。两家都同意才算数。')
 }else if(m.op==='track'){
  if(m.id&&!menu().some(t=>t.id===m.id&&t.status==='open'&&t.list!=='G'))throw Error('这件事不在待办中。')
  f.tracked=m.id
  if(w.lamp)w.lamp.plan=''
 }else if(m.op==='cover'){
  arrangeCover(w,m.id)
  log({none:'没有托人接待。若错过约见，只能另查公账。',lin:'我托林听一听来人的公事，记下卷号。私话、签字和守密都留给我本人。',ruth:'我托露丝只收封件。来人说的私话，不托她转述。'}[m.id])
 }else if(m.op==='recover'){
  const a=fallback(w)
  if(!a||w.where!=='desk'||!a.open||a.handled||a.request&&!a.ready||now+3*MINUTE>=nextEvent(w.clock).atMs)throw Error('请在值房开门时回案头办理，留出三分钟。')
  await settle(w,now+3*MINUTE)
  if(a.request){
   f.collected=w.clock.nowMs
   log(f.follow==='sealed'?'露丝交还封件。玛莎只写了要查哪一班工钱，信纸仍是她的私物。':a.person==='noah'?'我取到退件存根。它记着无人签收，没记门后有没有人说话。':'公账卷号找到了。去问林那班工钱，至于家里的事，得等玛莎愿意再讲。')
  }else{
   f.file=w.clock.nowMs
   log('已请值房找出公开存根。十分钟后回案头取件，原先的私话补不回来。')
  }
 }else throw Error('未找到这项手续。')
 return w
}
