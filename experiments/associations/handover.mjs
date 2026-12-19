// 《第十张桌》收尾试写。D29 夜未提前灾变，D30 尚能照常交班。
// 两天各有一宗新委托。D27 的押金、已执行的车单和家属的原答复都不动。
import {desks, month, names} from './desks.mjs'
import {clockAt, plan, traveler, when} from '../../world/port/travel.mjs'

const fare=desks.find(d=>d.id==='fare')
const deputy=fare.people[1]
const options={
 action:'away', delayed:false, driver:true, breach:true, proof:false,
 terms:true, permit:true, accept:true, willing:true, grant:true
}
const routes={seal:'square',fund:'union',driver:'stable',away:null}
const cutoff=clockAt(29,17,30)
const trips=new Map()
function courier(action,delayed){
 const to=routes[action]
 if(!to)return null
 const depart=clockAt(29,17,delayed?30:20)
 const key=[depart,to].join('/')
 if(!trips.has(key)){
  const trip=plan(traveler('desk',depart),to)
  if(!trip)throw Error('递件路程无法核算')
  trips.set(key,{to,depart:when(depart),arrival:when(trip.arrival,true),timely:trip.arrival<cutoff})
 }
 return {...trips.get(key)}
}

// 借原来那二十分钟，不补开一班。今天只有交接或附议权时，不能据明天的授权倒办今天的车。
function seat(base,day){
 const decision=base.decisions.find(x=>x.id==='fare'&&x.day===day)
 const active=base.history[day-1].active.includes('fare')
 const job=base.work.find(x=>x.desk==='fare'&&x.id===deputy&&x.day===day)
 const group=base.groups.find(x=>x.id==='fare')
 const moved=Boolean(active&&decision.moved&&job?.job==='代办')
 const review=Boolean(!active&&decision.review&&group.appeal===day&&job?.job==='附议')
 return {day,id:'fare-'+day,slot:job?.slot??null,moved,review,sign:decision.sign,
  by:moved?fare.name:fare.old,priority:moved?fare.priority:fare.regular}
}

export function handover(base=month(),input={}){
 const p={...options,...input}
 if(!Object.hasOwn(routes,p.action)||typeof p.action!=='string'||Object.keys(p).some(k=>
  !Object.hasOwn(options,k)||(k!=='action'&&typeof p[k]!=='boolean')))throw Error('交班条件不在本试演内')
 const today=seat(base,29),next=seat(base,30)
 const reviews=[today,next].filter(x=>x.review).map(x=>x.day)
 const notes=[]
 const give=(day,time,from,to,fact)=>notes.push({day,time,from,to,fact})
 const trip=today.moved?courier(p.action,p.delayed):null
 const delivered=trip?.timely?p.action:null
 // 换手点只在有真实经手权时交给蒂莉，维尔只见证委托号。另有原车夫凭号核验的撤单。
 if(today.moved){
  give(29,'17:20','委托人',names[deputy],'本趟换手点')
  give(29,'17:20','委托人','维尔','委托号和限时选办一件的授权')
  if(delivered==='seal')give(29,trip.arrival,'维尔',names[deputy],'分开封存副联')
  if(delivered==='fund')give(29,trip.arrival,'维尔','互助会后桌','领取已募齐的无附款押金凭据')
  if(delivered==='driver'&&p.driver)give(29,trip.arrival,'委托人','原车夫','签收撤单及候回请求')
 }
 // 副联经手人获准对账，未获准向回声会转交。泄露的只有换手点。
 const sealed=delivered==='seal'
 if(today.moved&&!sealed)give(29,'17:30',names[deputy],'对账抄手','本趟换手点')
 const leaked=today.moved&&!sealed&&p.breach
 if(leaked)give(29,'17:35','对账抄手','回声会跑腿人','本趟换手点')
 today.recalled=delivered==='driver'&&p.driver
 today.order=today.recalled?'候回':'接人'
 // 一晚后，遗落到代办人手里的抄件才可成为她拒接的根据。
 const known=leaked&&p.proof&&next.moved
 if(known)give(30,'17:20','见证人',names[deputy],'已转出的抄件')
 const privatePledge=delivered==='fund'
 const terms=p.terms&&!privatePledge
 const accepted=next.moved&&p.grant&&p.willing&&!known
 const available=accepted&&(!terms||(p.permit&&p.accept))
 if(next.moved){
  if(p.grant)give(30,'17:20','委托人',names[deputy],p.permit?'本单可另签优先条款':'本单不得让出排次序权')
  give(30,'17:21',privatePledge?'互助会后桌':'北岸商会',names[deputy],terms?'商会指定一车先接工人':'无附款押金凭据')
  if(available)give(30,'17:35',names[deputy],privatePledge?'互助会后桌':'北岸商会',terms?'签认本单先接工人':'收押金凭据')
 }
 // 名义席位、接班人与实际排次序的主体分列。拒绝附款时押金缺口仍在。
 next.handover=accepted
 next.operator=next.moved?(accepted?names[deputy]:null):fare.old
 next.payer=available?(privatePledge?'居民私募':'北岸商会'):null
 next.control=!next.moved?fare.old:!available?'暂缓':terms?'北岸商会':fare.name
 next.priority=!next.moved?fare.regular:!available?null:terms?'商会指定的工人':fare.priority
 next.reason=!next.moved?'原班排次序':!p.grant?'未获当事人交接许可':!p.willing?'蒂莉不愿接班':
  known?'收到泄密证据，暂停接班':!available?(p.permit?'拒绝附款，尚缺押金':'无权转让次序，尚缺押金'):
  terms?'本单依附款办理':'出资者未取得排次序权'
 return {today,next,trip,sealed,leaked,reviews,notes}
}

export function* variants(){
 const keys=Object.keys(options).filter(k=>k!=='action')
 for(const action of Object.keys(routes))for(let mask=0;mask<2**keys.length;mask++){
  yield {action,...Object.fromEntries(keys.map((k,i)=>[k,Boolean(mask&(1<<i))]))}
 }
}
