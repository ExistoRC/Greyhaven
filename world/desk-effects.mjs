import {at,DAY,MINUTE} from './schedule.mjs'
import {placeOf,record} from './evolution.mjs'
import {duty} from './duty-catalog.mjs'

const harm=c=>duty(c.sourceDay)
const resident=(w,id)=>w.people.find(p=>p.id===id)
const dayOf=w=>Math.floor(w.clock.nowMs/DAY)
const bounded=n=>Math.max(-8,Math.min(8,n))
const emptyOffice=()=>({open:0,reputation:0,field:0,desk:0,reliefPence:0})
const blank=()=>({lostPence:0,standing:0,exposure:0,conscience:0})
const wallet=p=>p.dutyAccount??=blank()
const office=(book,org)=>book.offices[org]??=emptyOffice()
const bookOf=w=>w.agency?.ledger?.branch===w.work.branchId&&w.clock.branchId===w.work.branchId?w.agency.ledger:null
const current=(w,c)=>resident(w,c.applicant)?.org===c.org&&resident(w,c.clerk)?.org===c.org
const pending=c=>!c.closed
export function openLedger(w){
 if(w.verdict||w.clock.branchId!==w.work.branchId)throw Error('这卷已经封存或不在本分卷。')
 w.agency??={entries:[]}
 if(w.agency.ledger&&!bookOf(w))throw Error('不能沿用另一分卷的联单。')
 return w.agency.ledger??={version:1,branch:w.work.branchId,started:dayOf(w),lastClose:dayOf(w)-1,
  cases:[],offices:{},seats:{},history:[]}
}
// G 与 R 是同一个申复席。受理当刻占席，事后有人垫款或维尔赶到也不补开第二席。
export function takeHearing(w,p,day){
 const book=bookOf(w),key='margin-hearing-'+day
 if(!book||day!==dayOf(w)||w.clock.nowMs>=at(18,0,day)||book.seats[day])throw Error('今天的申复席已无法受理。')
 book.seats[day]=key
 wallet(p).exposure++
 const o=office(book,p.org)
 o.field=bounded(o.field+1)
 return key
}
function note(w,book,c,atMs,kind,text){
 book.history.push({atMs,id:c.id,kind,text})
 c.last=text
 const key=c.id+'-'+kind+'-'+Math.floor(atMs/DAY)
 // Each party gets a separate receipt. Never put this on the town gossip bus.
 const receipt=kind==='loss'?'登记联记载当班损失'+c.lastExpense+'便士。':'收到止损登记。'
 record(w,c.applicant,harm(c).paper+'，'+text,key,null,'便条送达')
 record(w,c.clerk,harm(c).paper+'，'+receipt,key,null,'便条送达')
}
export function receivedSlip(w,r){
 const book=bookOf(w)
 if(!book||!r.tracked||book.cases.some(c=>c.source===r.id))return
 const c={id:'echo-'+r.id,source:r.id,sourceDay:r.day,day:r.day+1,org:r.org,applicant:r.actorId,clerk:r.to,
  fieldWhere:r.where,deskWhere:r.dest,mark:r.action??'unsigned',missed:0,loss:0}
 if(!current(w,c)||c.applicant!==harm(c).from||c.clerk!==harm(c).to)return
 office(book,c.org).open++
 book.cases.push(c)
}
function contest(w,book,c){
 const o=office(book,c.org)
 const a=resident(w,c.applicant),b=resident(w,c.clerk)
 const harmLevel=harm(c).severity
 const self=a.dutyAccount??blank(),boss=b.dutyAccount??blank()
 const field=o.field+self.standing+Math.floor(a.nature[2]/30)+Math.max(-2,Math.min(2,a.trust))+
  (c.mark==='pair'?2:c.mark==='check'?1:0)+harmLevel+c.missed-self.exposure
 const desk=o.desk+boss.standing+Math.floor(b.nature[3]/25)+3+boss.exposure-boss.conscience+Math.sign(o.reputation)
 const advocated=field>=desk
 return {field,desk,advocated,actor:advocated?a:b,where:advocated?c.fieldWhere:c.deskWhere}
}
function settleCase(w,book,c,atMs,reason,who){
 const o=office(book,c.org),actor=resident(w,who),owner=resident(w,c.applicant),clerk=resident(w,c.clerk)
 c.closed={atMs,reason,who}
 o.open--
 o.reputation=bounded(o.reputation+1)
 const field=who===c.applicant
 const faction=field?'field':'desk'
 o[faction]=bounded(o[faction]+1)
 wallet(actor).standing=bounded(wallet(actor).standing+1)
 const pressure=wallet(clerk)
 pressure.conscience=Math.max(0,pressure.conscience-1)
 if(reason==='sponsor'||reason==='witness'){
  wallet(actor).exposure++
  book.seats[Math.floor(atMs/DAY)]=c.id
  if(reason==='sponsor')owner.trust++
 }else if(reason==='trace')owner.trust++
 const label={issue:'签领回条',review:'签领复查号',trace:'核过无名索引',sponsor:'联同轮值官具名申复',witness:'自行具名申复'}[reason]
 note(w,book,c,atMs,'resolve',actor.name+label+'，垫支到此为止。')
}
const relief=c=>c.missed?0:c.mark==='pair'?2:c.mark==='check'?1:0
export function afterReceipt(w,r){
 const book=bookOf(w)
 if(!book||!r.source)return
 const c=book.cases.find(x=>x.source===r.source)
 if(!c||!pending(c)||!current(w,c)||r.actorId!==c.clerk)return
 if(['issue','review','trace'].includes(r.action))settleCase(w,book,c,w.clock.nowMs,r.action,c.clerk)
}
// Settle once per closing bell, even if the clock jumped several days.
// A delayed docket incurs a marginal expense per missed close. A witness
// may spend the same scarce hearing that the player could have secured.
export function closeDockets(w,d){
 const book=bookOf(w)
 if(!book||d<=book.lastClose)return
 const stamp=at(18,0,d)
 const open=book.cases.filter(c=>pending(c)&&c.day<=d&&current(w,c))
 for(const c of open){
  const o=office(book,c.org),owner=resident(w,c.applicant),clerk=resident(w,c.clerk)
  const {loss:story,category,fee,severity}=harm(c)
  const a=wallet(owner),b=wallet(clerk)
  // A checked stub entitles its holder to a one-off mutual aid allowance.
  // The office pays its share even if the incoming clerk shelves the matter.
  const extra=d===2&&c.applicant==='otto'&&c.clerk==='carter'&&w.council?.sent?.source===c.source&&w.council.sent.atMs<stamp&&
    clerk.known.includes('council-aid-'+c.source+'-in')?1:0
  const paid=Math.min(fee,relief(c)+extra)
  if(extra)w.council.sent.paid=paid-Math.min(fee,relief(c))
  o.reliefPence+=paid
  a.lostPence+=fee-paid
  c.lastExpense=fee-paid
  c.loss+=c.lastExpense
  c.missed++
  b.conscience=Math.min(12,b.conscience+severity+(clerk.nature[2]>=60?1:0))
  b.standing=bounded(b.standing-1)
  o.reputation=bounded(o.reputation-1)
  o.field=bounded(o.field+1)
  if(c.missed===1){
   if(['check','pair','mask','seal'].includes(c.mark))owner.trust--
   else if(c.mark==='decline')owner.trust--
  }
  note(w,book,c,stamp,'loss',story+'，'+category+fee+'便士'+(paid?'，公账垫了'+paid+'便士':'')+'。')
 }
 if(!book.seats[d]){
  const contenders=[]
  for(const c of open){
   const clerk=resident(w,c.clerk),b=wallet(clerk)
   const {field,desk}=contest(w,book,c)
   // Witnessed loss, individual risk and the ability of subordinates to
   // challenge the desk all matter. The afternoon's damage is irreversible.
   const drive=b.conscience+Math.max(0,Math.min(3,field-desk))+Math.floor(clerk.nature[2]/35)-b.exposure
   const threshold=5+Math.ceil(clerk.nature[3]/33)
   const alarm=c.missed>=2||harm(c).severity>=3||clerk.temper==='敢出头'
   if(alarm&&drive>=threshold&&w.watch.postings[clerk.id]===c.deskWhere&&placeOf(w,clerk)===c.deskWhere)
    contenders.push({c,drive})
  }
  contenders.sort((a,b)=>b.drive-a.drive||a.c.day-b.c.day)
  if(contenders.length){
   const c=contenders[0].c
   settleCase(w,book,c,stamp,'witness',c.clerk)
  }
 }
 book.lastClose=d
}
function rowFor(w,c,completing=false){
 const book=bookOf(w),today=dayOf(w),now=w.clock.nowMs
 const {paper:title,category,fee}=harm(c)
 const hand=w.agency.entries.find(r=>r.source===c.source)
 const amount=c.loss?'已损失'+c.loss+'便士。':''
 let detail='',where='',actorId=c.closed?.who??c.clerk
 const actions=[]
 if(c.closed)detail=c.last.replace('垫支到此为止。','这笔开支停了。')+amount
 else if(!current(w,c))detail='经手岗位已变，原联封存。'
 else{
  const contestNow=contest(w,book,c)
  const {actor,advocated}=contestNow
  actorId=actor.id
  const wait=now<at(8,10,today)||now+(completing?0:MINUTE)>=at(18,0,today)||w.verdict
  const cost=category+'每日'+fee+'便士。'+(relief(c)?'首日公账垫'+relief(c)+'便士。':'')
  const issue=hand&&!hand.action&&['issue','trace','review'].includes(hand.code)&&today===c.day
  const why=advocated?'当班人争到了陈情权':'主管握着处置权'
  const reminder=issue?'今天先去来函领凭据。':!c.missed&&!hand?'等今日交班，逾期明早可直接申复。':!c.missed&&!hand.action?'先办今日交班。':
    book.seats[today]?'今日申复名额已用。':wait?'请在下一班来。':'18 时前可联名，签字人担责。'
  detail=(c.missed?c.last+amount:cost)+why+'，找'+actor.name+'。'+reminder
  if(!wait&&!book.seats[today]&&(c.missed||hand?.action)&&w.watch.postings[actor.id]===contestNow.where&&placeOf(w,actor)===contestNow.where){
   where=contestNow.where
   if(w.where===where)actions.push({id:'sponsor',label:'联名申复'})
  }
 }
 return {id:c.id,title:((c.closed?'已结':c.missed?'积压':'待办')+' · '+title),detail,where,actorId,actions}
}
export function echoes(w){
 const book=bookOf(w)
 return book?book.cases.slice().reverse().map(c=>rowFor(w,c)):[]
}
export function sponsor(w,id,action){
 const book=bookOf(w),c=book?.cases.find(x=>x.id===id)
 const offer=c&&!w.verdict&&rowFor(w,c,true)
 if(!offer||!offer.actions.some(a=>a.id===action))throw Error('请核对申复名额、经手人和收班时间。')
 settleCase(w,book,c,w.clock.nowMs,'sponsor',offer.actorId)
 return w
}
export function stakes(w,p,source){
 const book=bookOf(w)
 if(!book)return
 const o=book.offices[p.org]??emptyOffice(),account=p.dutyAccount??blank()
 const c=source&&book.cases.find(x=>x.source===source&&x.clerk===p.id&&current(w,x))
 if(!c&&!o.open&&!o.field&&!o.desk&&!p.dutyAccount)return
 const profile={积压:o.open,部门声誉:o.reputation,一线话语权:o.field,主管话语权:o.desk,
  本人损失便士:account.lostPence,本人考评:account.standing,本人具名次数:account.exposure,目睹损失后的压力:account.conscience}
 if(c){
  const {category,fee}=harm(c)
  const {advocated}=contest(w,book,c)
  profile.本联='收班未处理会产生'+category+fee+'便士，首日公账垫'+relief(c)+'便士。留存只记收件，补核仍需联名。领到回条、复查号或核过索引后可止损。损失使经手人考评下降，主动具名要承担风险。'
  profile.内部处置权=advocated?'当班人争得了陈情权':'主管掌握处置权'
 }
 return profile
}
