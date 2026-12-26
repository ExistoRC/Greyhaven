// 第十张桌。这里的组织、委托和授权均为试拟，只以现存人物、生活表和先前试演作底。
import {readFileSync} from 'node:fs'
import {start} from '../../docs/chronicles/daily-life/households.mjs'
import {simulate,sequence,hour} from '../../docs/chronicles/daily-life/daily.mjs'
import {run as carriage} from '../coalition/story.mjs'
import {traveler,plan,when,clockAt,local} from '../../world/port/travel.mjs'

export const desks=[
 {id:'work',name:'东街工时簿',people:['iris','martha','r087'],place:'罐头厂门外',
  cases:[[6,'水行两班分别记工'],[10,'六箱交货的时刻']],petition:'两户托人按工段另存底联',
  old:'工人互助会',sign:'互助会无涉值事与出纳',asset:'一班代核工时的帮手',regular:'整班有章的熟工',priority:'只留下一段箱号的临工',
  limit:'能排下一位见证人，不能替人领薪或开启钱匣。',review:'工时复核时容许分段作证',probe:[12,19]},
 {id:'hull',name:'开舱同伴',people:['r049','r105','r091'],place:'船坞外工棚',
  cases:[[2,'救生艇夹层'],[14,'东街临时筏板']],petition:'两船主愿共同出借验舱工时',
  old:'北岸商会',sign:'船主与当值工头',asset:'一次独立开舱复查',regular:'赶潮交货的商船',priority:'报过夹层敲击的旧艇',
  limit:'能让另一条船先借工，不能发航令，听见旧响也不能替人销名。',review:'查舱误工单把实查与听声分栏',probe:[16,23]},
 {id:'press',name:'听报人小组',people:['r037','r024','r025'],place:'鱼市收摊后',
  cases:[[20,'东街鱼贩那一家'],[21,'另一户没等到更正']],petition:'两家委托另留一趟更正回访',
  old:'《晨星报》',sign:'报馆值版与签样人',asset:'一趟不带原文的更正回访',regular:'订户街上的整排门牌',priority:'只在鱼市听过一次的人',
  limit:'可以先送安全的更正提示，不能批准刊印或复述危险原文。',review:'互助会追记没听到更正的住户',probe:[23,30]},
 {id:'door',name:'侧门守夜人',people:['r019','r075','r025'],place:'收容舍侧门',
  cases:[[9,'收衣后无人陪坐'],[22,'留宿与报信分开问']],petition:'两位住客分别托付晚间陪坐',
  old:'圣维尔教区',sign:'教区当班管事及住客本人',asset:'一晚自愿陪坐的替班',regular:'有介绍信的寄宿客',priority:'不愿留下住址的来客',
  limit:'能决定谁先得到额外陪坐，不能分配教区的床或交出住址。',review:'留宿与报信各问一次',probe:[24,30]},
 {id:'fare',name:'回程联保',people:['b0817','b0834','b0824'],place:'补帆桌',
  cases:[[24,'两个家庭各垫一趟'],[27,'另一户托查候回改派']],petition:'新一户愿意委托留车和对账',
  old:'回声会',sign:'原车夫收押，当事人决定去留',asset:'下一趟私募候回押金',regular:'领港人想接的下一拨人',priority:'临时反悔的受邀人',
  limit:'只排下一趟私募车的押金。已经派出的车仍须车夫本人撤单。',review:'去程、候回分开签收',probe:[29,30]}
]
export const policies=[{name:'只留一家',live:1,ever:2},{name:'两家并存',live:2,ever:3},
 {name:'三家并存',live:3,ever:4},{name:'取消名额限制',live:5,ever:5}]
export const samples=[
 {title:'无人再托付',asks:0,renew:0,note:'原来几拨人照旧帮忙。没人把下一项资源交给他们。'},
 {title:'工厂和渡口',asks:17,renew:1,note:'东街工友先试着自己记账。后来，海蒂接到了一笔新委托。'},
 {title:'后桌只借半小时',asks:7,renew:3,note:'工厂与船坞都有人续约。试着让其中一家只办一周，看看谁能去酒馆谈下一份规矩。'},
 {title:'争同一个人',asks:12,renew:4,note:'读报的和收容舍都想请梅格接申诉。她答应哪一边，另一边就得等。'},
 {title:'五家都来',asks:31,renew:31,note:'试着给全部团体两周经费。早来的工友多办一周，后来的人就可能错过机会。'}
]
const people=start()
const canon=JSON.parse(readFileSync(new URL('../../docs/canon/cast-master.json',import.meta.url),'utf8')).cast
const profiles=Object.fromEntries(people.persons.map(p=>[p.id,p]))
const used=[...new Set(desks.flatMap(d=>d.people))]
export const names=Object.fromEntries(used.map(id=>[id,canon.find(x=>x.id===id)?.zh??profiles[id].name]))
const origins={'梨市邮坡':'market','东街':'eastwell','北堤旧居':'arch','河岸园圃':'ferry','旧市政高地':'square'}
export const paths={}
export const attendance={}
// 不重复调拨旧案资源。发起、代办、接申诉各做一次二十分钟的居家准备，可错时，委托由当事人递进。
function diary(){
 const calendar=simulate(people,'原路',30)
 for(const id of [...used,'grace']){
  const home=origins[profiles[id].zone],t=clockAt(24,15,50)
  const there=plan(traveler(home,t),'union'),back=plan(traveler('union',clockAt(24,16,35)),home)
  const free=calendar[23].rows[id].a.slice(95,Math.ceil(local(back.arrival)/10)).every(x=>x==='家中机动')
  paths[id]={home,arrival:when(there.arrival,true),back:when(back.arrival,true),ready:free&&there.arrival<=clockAt(24,16,5)}
 }
 for(const i of [117,123]){
  const counts=people.persons.filter(p=>p.tier==='居民').map(p=>calendar.filter(d=>d.rows[p.id].a.slice(i,i+6).every(x=>x==='家中机动')).length)
  attendance[hour(i)]={people:counts.length,six:counts.filter(n=>n>=6).length}
 }
 return Object.fromEntries(used.map(id=>[id,calendar.map(d=>{
  const ranges=sequence(d.rows[id].a).filter(([,,t])=>t==='家中机动')
  for(const [l,r] of ranges){
   for(let i=Math.max(43,l);i+2<=Math.min(r,129);i++){
    if(d===calendar[23]&&i<101&&i+2>95)continue
    return hour(i)+'–'+hour(i+2)
   }
  }
  return null
 })]))
}
const windows=diary()
const rides=[false,true].map(relief=>{
 const r=carriage({relief,inquiry:'silent',dispatch:'file'})
 return {pair:r.pair,proof:r.proof,seized:r.seized,payer:r.payer,reply:r.past.reply,repair:r.repair}
})
const bit=(n,i)=>Boolean(n & (1<<i))
const desc=(d,day,type,why)=>({id:d.id,day,type,why})
export function eligible(members,receipts,day){
 return members.length===3&&new Set(members).size===3&&members.every(id=>!!profiles[id])
  &&new Set(members.map(id=>profiles[id].h)).size>=2
  &&new Set(receipts.filter(([t,root])=>t<day&&root).map(([,root])=>root)).size>=2
}
// 另开一张桌须能把一项决定交给下一班。会内小组可以继续个案，不能凭等待切走旧桌的资源。
export function month({asks=17,renew=1,policy=1,relief=true,accept=true,missing=null,rotation=false,cooperate=true}={}){
 if(!Number.isInteger(policy)||!policies[policy]||![asks,renew].every(x=>Number.isInteger(x)&&x>=0&&x<32)
   ||![relief,accept,rotation,cooperate].every(v=>typeof v==='boolean'))throw Error('试演参数不在范围内')
 const limit=policies[policy],ride=rides[Number(relief)]
 const states=desks.map((d,i)=>({
  d,i,requested:bit(asks,i),opens:d.cases[1][0]+1,expires:Math.min(d.cases[1][0]+3,30),
  born:0,until:0,status:'未成约',held:0,legacy:0,wait:'',renewed:false,appeal:0
 }))
 const history=[],log=[],decisions=[],work=[]
 let founded=0,hearing
 const live=s=>s.status==='自立'
 const ready=(id,day)=>id!==missing&&windows[id][day-1]
 function sign(s,day,extend=false){
  const who=extend?s.d.people.slice(1):s.d.people
  if(!who.every(id=>ready(id,day)))return false
  for(const id of who)work.push({day,id,desk:s.d.id,slot:ready(id,day),job:extend?'续约':'交接'})
  return true
 }
 for(let day=1;day<=30;day++){
  // 一个签约期七天，至多再续一期。旧约到期先结账。续约不会产生一个新身份。
  for(const s of states.filter(x=>live(x)&&x.until<day)){
   const {d,i}=s
   if(!s.renewed&&s.held&&bit(renew,i)&&sign(s,day,true)){
    s.renewed=true
    s.until=day+6
    log.push(desc(d,day,'续约','代办人经手过一户，第二周的资源已经交来。'))
   }else{
    s.status='结清'
    log.push(desc(d,day,'结清',s.legacy?'停发新委托，旧机构沿用已签的办法。':'原单仍要履行，下一份交还原经手处。'))
   }
  }
  // 候补按第二宗委托完成的先后。旧团体未到期不强拆，来迟者能与原有机构合办一次。
  for(const s of states){
   if(day<s.opens||s.born||s.status==='合办'||s.status==='散约')continue
   const {d,requested}=s
   if(!requested||(d.id==='fare'&&!(ride.pair&&ride.proof&&ride.seized))){
    s.status='散约'
    log.push(desc(d,day,'散约',!requested?'没有人把下一份工时或物件交出来。':'海蒂没有收到两路核实和改派回音，只有这一次帮忙。'))
    continue
   }
   const current=states.filter(live)
   const busy=d.people.find(id=>current.some(x=>x.d.people.includes(id)))
   let reason=''
   if(!eligible(d.people,d.cases,day))reason='经手人或独立委托不足'
   else if(busy)reason=names[busy]+'已在别处接班'
   else if(founded>=limit.ever)reason='整月新立的名额已满'
   else if(current.length>=limit.live)reason='同一时段能维持的独立组织已满'
   else if(!sign(s,day))reason='接手人没能留出时间'
   if(reason){
    if(s.wait!==reason)log.push(desc(d,day,'待办',reason+'。'))
    s.wait=reason
    s.status='候补'
    if(day>=s.expires||founded>=limit.ever){
     s.status='合办'
     log.push(desc(d,day,'合办','转给'+d.old+'。居民可要求复看下一件，不能独立排下一班。'))
    }
    continue
   }
   s.born=day
   s.until=day+6
   s.status='自立'
   founded++
   log.push(desc(d,day,'自立',names[d.people[1]]+'可以代办。'+names[d.people[2]]+'负责接申诉。'))
  }
  // 每条线固定两次新请求。次序可变，最后签字权始终留在原权限范围内。
  for(const s of states.filter(x=>x.d.probe.includes(day))){
   const {d}=s
   const id=d.people[1]
   const available=ready(id,day)&&!work.some(w=>w.day===day&&w.id===id)
   const moved=Boolean(live(s)&&available)
   // 散户也能争取复看一次。只推迟本单的最后确认，不取得第二单或调度资格。
   const review=Boolean(s.status==='合办'&&!s.appeal&&available&&cooperate&&
    !states.some(x=>live(x)&&x.d.people.includes(id))&&eligible(d.people,d.cases,day))
   if(review){
    s.appeal=day
    work.push({day,id,desk:d.id,slot:ready(id,day),job:'附议'})
    log.push(desc(d,day,'附议',d.old+'同意先听取「'+d.priority+'」的异议，原先排在前面的人等一轮复核。仅此一单。'))
   }
   if(moved){
    work.push({day,id,desk:d.id,slot:ready(id,day),job:'代办'})
    s.held++
   }
   const legacy=Boolean(s.legacy)
   decisions.push({id:d.id,day,moved,review,legacy,by:moved?d.name:d.old,priority:moved?d.priority:d.regular,
    waits:moved?d.regular:d.priority,sign:d.sign,operator:moved?names[id]:d.old})
  }
  if(day===24){
   // 北堤酒馆只让出一个额外提案。发起人和代办须到场，接申诉的人可以留在工位。
   const valid=states.filter(s=>s.requested&&s.opens<=24&&live(s)&&s.held>0&&
    s.d.people.slice(0,2).every(id=>paths[id].ready&&missing!==id))
   valid.sort((a,b)=>rotation?(a.held-b.held||b.born-a.born):a.born-b.born)
   const seat=paths.grace.ready&&missing!=='grace'?valid[0]:null
   hearing={eligible:valid.map(s=>s.d.id),chair:seat?.d.name??'工人互助会',id:seat?.d.id??null,
    present:seat?seat.d.people.slice(0,2):[],signed:Boolean(seat&&accept),rule:'按原有整单手续复核'}
   if(seat){
    for(const id of [...hearing.present,'grace'])work.push({id,day,slot:'15:50–16:50',desk:seat.d.id,job:'后桌'})
    log.push(desc(seat.d,day,'提出',seat.d.review+'。其余议题延后，申请人仍可单独递条。'))
   }
  }
  if(day===25&&hearing.id){
   const s=states.find(x=>x.d.id===hearing.id)
   if(hearing.signed){
    s.legacy=day
    hearing.rule=s.d.review
   }
   log.push(desc(s.d,day,hearing.signed?'签认':'退回',hearing.signed?'互助会签认，限本会到月底。新手续由值事承接。':'值事未签，沿用原来的手续。'))
  }
  if(day===26){
   const effect={work:'只带一段箱号的工人获准补交另外几段。',hull:'只有听声记录的那张误工单暂缓，另请实查人。',press:'先给鱼市听报人补送更正提示，订户街要多等一趟。'}
   hearing.followup=hearing.signed?effect[hearing.id]:'值事先看材料齐全的旧单，缺页的人还得自己去补。'
  }
  const active=states.filter(live)
  history.push({day,founded,active:active.map(s=>s.d.id),legacy:states.filter(s=>s.legacy&&s.legacy<=day).map(s=>s.d.id)})
 }
 const peak=Math.max(...history.map(h=>h.active.length))
 return {ride,history,decisions,work,log,founded,peak,hearing,live:history.at(-1).active.length,moved:decisions.filter(x=>x.moved).length,
  groups:states.map(({d,status,born,until,held,legacy,wait,renewed,appeal})=>({id:d.id,status,born,until,held,legacy:legacy<=30?legacy:0,wait,renewed,appeal}))}
}
// 只算有委托者的续约，免得重复计算空组的第二周。每种结果是设计压力试验，不是游玩频率。
export function* situations(){
 for(let asks=0;asks<32;asks++)for(let renew=0;renew<32;renew++){
  if((renew&asks)!==renew)continue
  yield {asks,renew,count:desks.filter((_,i)=>bit(asks,i)).length}
 }
}
export function summary(){
 const bin=()=>({n:0,total:0,peak:0,moved:0,distribution:[0,0,0,0,0,0],fare:0})
 return policies.map((p,policy)=>{
  const all=bin(),demand=Array.from({length:6},bin)
  for(const s of situations()){
   const r=month({...s,policy})
   for(const b of [all,demand[s.count]]){
    b.n++;b.total+=r.founded;b.peak+=r.peak;b.moved+=r.moved;b.distribution[r.founded]++
    if(r.groups[4].born)b.fare++
   }
  }
  return {all,demand}
 })
}
export function offline(){
 const houses=Object.fromEntries(used.map(id=>[id,{h:profiles[id].h}]))
 const data={desks,policies,samples,names,windows,rides,paths,profiles:houses,stats:summary()}
 return 'const {desks,policies,samples,names,windows,rides,paths,profiles,stats}='+JSON.stringify(data).replaceAll('<','\\u003c')
  +'\nconst bit='+bit.toString()+'\nconst desc='+desc.toString()+'\n'+eligible.toString()+'\n'+month.toString()+'\n'
}

