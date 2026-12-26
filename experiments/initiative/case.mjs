import {plan,traveler,step,account,clockAt,when} from '../../world/port/travel.mjs'
import {evaluate,decision,option,local} from '../../docs/chronicles/emotions/model.mjs'
import {play} from '../../docs/chronicles/echo/deliberations.mjs'
import {start} from '../../docs/chronicles/daily-life/households.mjs'
import {hour,sequence,simulate} from '../../docs/chronicles/daily-life/daily.mjs'

// 作者试算。首周只取原排班，不将后续事件或临时缺勤写回名户。
const week=simulate(start(),'原路',2)
function shift(id){
 const a=sequence(week[1].rows[id].a).find(([, ,label])=>label.startsWith('当班'))
 if(!a) throw Error('该人当天原无班次 '+id)
 return hour(a[0])
}
export const shifts={oliver:shift('r049'),daniel:shift('r105'),heidi:shift('b0817'),tilly:shift('b0834')}
export function walk(start,to,mode,via){
 const trip=plan(start,to,mode,{via})
 if(!trip)throw Error('路线缺失')
 const facts=[]
 let state=start
 for(const leg of trip.steps){
  const moved=step(state,leg)
  state=moved.state
  const news=account(moved.record)
  if(news)facts.push(news)
  if(moved.record.held)break
 }
 return {facts,state}
}
function night(back){
 const s=traveler('inn',clockAt(1,22,5),back?{}:{permitUntil:clockAt(2,5,0)})
 const {facts}=walk(s,'pier',back?'sneak':'walk',back?'rescue':null)
 return facts.find(x=>x.spot==='rescue'&&!x.who&&x.kind==='传来脚步声')??null
}
const routes=[night(false),night(true)]
// 只取说到本人耳里的消息。情绪和收益是这一出戏的试填值。
export function chooseLead(tip,covered){
 const mood=evaluate({害怕:tip?34:18,兴奋:tip?24:4})
 const actions=[
  option('去救生所',covered?2:-7,12,12,{兴奋:.9,害怕:-.3},{...local,known:!!tip}),
  option('先查换班簿',2,6.5,24,{},local),
  option('留在工位托人捎话',5,2,120,{害怕:.45},local)]
 return decision(mood,actions)
}
export function keepBoard(buyer){
 return decision(evaluate({兴奋:buyer?50:12}),[
  option('收定钱交板',10,3,120,{兴奋:.9},{...local,available:buyer}),
  option('留板试第二回',2,11,90,{兴奋:.1},local)]).choice
}
// D28 上午的试拟工单。工头仍要求开舱核人，奥利弗可以改变谁来核、下一班能拿到什么。
export function workshop(rank,sale,manifest){
 if(sale)return {order:'他拿定钱雇了帮工，接下两处查舱。商人收走旧板，另一户家属来借时只拿到商号的地址。',crew:2,boards:false}
 if(rank===2)return {order:'他请同听过的堂弟带人开舱，自己改写教本。堂弟划掉了「两人都能证明」那一行。两个人只交一份听声记录，另附一份实查。',crew:2,boards:true}
 if(rank===1)return {order:'他先封好自己的记录，再请堂弟开舱点人。工头答应把见闻与实查分栏，往后的旧响不能单独用来销名。',crew:2,boards:true}
 if(manifest)return {order:'他怕再把松钉听成人声，向工头要了一位同伴。两个人各查半边舱，岸边的补漏活只好顺延。',crew:2,boards:true}
 return {order:'他给夹层装了能从里面顶开的活板。第二天一个新工敢在交船前说，自己也还没查过里面。',crew:1,boards:true}
}
// 一次接触只占一个来源。常人的器物借用、非自愿试验和欠下未付的代价不能充作晋阶记录。
// 同一块板的两名共听者永远只有一份感知来源，另收的独立见证只用来校验，不是又一场遇险。
export function review(events){
 const usable=events.filter(e=>e.native&&e.paid&&e.source&&e.day>0&&e.real&&
  (e.kind==='sense'||(e.kind==='guide'&&e.consent&&e.receiver&&e.prepared)))
 function distinct(list,guide){
  return list.some((e,i)=>list.slice(i+1).some(f=>e.day!==f.day&&e.source!==f.source&&
   e.witness&&f.witness&&e.witness!==f.witness&&e.witness!==e.receiver&&f.witness!==f.receiver&&
   (!guide||e.receiver!==f.receiver)))
 }
 const sensed=usable.filter(e=>e.kind==='sense')
 const control=events.filter(e=>e.kind==='control'&&e.corrected)
 const sortedDays=[...new Set(usable.map(x=>x.day))].sort((a,b)=>a-b)
 const first=sortedDays.find(d=>control.some(e=>e.day<=d)&&distinct(sensed.filter(e=>e.day<=d),false))
 const shared=usable.filter(e=>e.kind==='guide'&&e.day>first)
 const second=first&&sortedDays.find(d=>distinct(shared.filter(e=>e.day<=d),true))
 return {rank:second?2:first?1:0,first,second,manifest:usable.some(e=>e.kind==='guide')?2:sensed.length?1:0}
}
export const switches=[
 ['back','维尔从救生所背后绕行','改走钟门，持牌留名'],
 ['relay','值夜人亲口转告船坞','值夜人没有提昨夜的事'],
 ['slip','堂弟把救生所的急修单压在刨子下','堂弟出门前没留字条'],
 ['covered','互助会已谈妥短时替工','离岗要扣半班工钱'],
 ['answered','两场救险的旧板确有余响','木头里只有普通的裂响'],
 ['records','两次盲验各有独立底稿','第二份记录抄自第一人'],
 ['buyer','收旧木的商人愿付开铺定钱','商人没有出价'],
 ['prior','旧学徒册证实他早年练过传声','他这辈子第一次学传声'],
 ['consent','第二位听者自愿到场','第二位听者临时反悔'],
 ['relief','有人接手海蒂的送衣差事','送衣的差事仍归海蒂'],
 ['heard','蒂莉亲耳听全承诺','帘子挡住了后半句']
]
export function rehearse(options={}){
 const p={back:true,relay:true,slip:false,covered:true,answered:true,records:true,buyer:false,prior:false,consent:true,relief:true,heard:true,...options}
 const tip=p.relay?routes[Number(p.back)]:null
 const choice=chooseLead(tip||p.slip,p.covered).choice
 const left=choice==='去救生所'
 const [h,m]=shifts.oliver.split(':').map(Number)
 const arrived=left?when(walk(traveler('yard',clockAt(2,h,m+1)),'rescue','walk').state.now,true):null
 const early=left&&arrived<'08:00:00'
 const seen=[],add=(day,source,witness,receiver)=>{
  // 只有已发生的作用才结账，先登记手上付出的代价，再交给复核。
  const time=day===2?clockAt(2,7,55):day===14?clockAt(14,14,0):clockAt(day,19,30)
  const lost=receiver?12:3
  const until=time+lost*3600000
  seen.push({day,source,witness,receiver,time,until,lost,kind:receiver?'guide':'sense',
   prepared:true,consent:!!receiver,native:true,paid:until>time,real:true})
 }
 if(early&&p.answered)add(2,'搁浅救生艇的舱板','船坞检修人')
 seen.push({day:9,kind:'control',corrected:true})
 if(p.answered)add(14,'东街临时筏板',p.records?'东街住户':'船坞检修人')
 const training=review(seen)
 const sale=keepBoard(p.buyer)==='收定钱交板'
 const qualified=training.rank===1&&p.prior&&!sale
 if(qualified)add(24,'搁浅救生艇的舱板','外班修船人','堂弟')
 if(qualified&&p.consent)add(27,'东街临时筏板','另一户救护员','值夜人')
 const result=review(seen)
 const numb=seen.reduce((v,e)=>v+(e.lost||0),0)
 const {meeting,door}=play({free:p.relief,heard:p.heard})
 const callers=meeting.callers.map(n=>n==='蓓丝'?'蒂莉':n)
 return {p,tip,choice,arrived,early,sale,numb,events:seen,...result,work:workshop(result.rank,sale,result.manifest),
  action:sale?'交板开铺':result.rank===2?'邀人同听':result.rank===1?'独自辨响':result.manifest?'带人逐间敲舱':'带木匠查夹层',
  callers,yes:meeting.yes,channel:door.channel,reply:door.known}
}
export function rows(){
 return Array.from({length:2**switches.length},(_,i)=>rehearse(Object.fromEntries(
   switches.map(([k],j)=>[k,!!(i&(1<<j))]))))
}
