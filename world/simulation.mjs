import {randomUUID} from 'node:crypto'
import {formatTime as townTime} from './clock.mjs'
import {newGame,act,view,presence} from '../server/game.mjs'
import {lines,cast,matchLocal,menuKey} from '../server/voices.mjs'
import {places,ranks,circles,population,hash} from './citizens.mjs'
import {record,memory,tick,placeOf,heardShift} from './evolution.mjs'
import {resolve,routes,epilogue} from './ending.mjs'
import {checkArchive} from './subq.mjs'
import {discussThread,settleThread,streetLife,threadQuestions} from './social.mjs'
import {activityView,recordShift} from './activity.mjs'
import {improvise} from './conversation.mjs'
import {suggestAction} from './intent.mjs'
import {queueVisit,settleVisit,visitView,respondVisit,invalidResponse,receiptText} from './delivery.mjs'

const clock=['29 日  09:21','29 日  09:41','29 日  10:26','30 日  08:10','30 日  16:40','30 日  21:00','31 日  10:00','31 日  23:58','11 月 1 日  07:20']
export const time=w=>w.clock?townTime(w.clock.nowMs):w.turn===2&&!w.act.early?'29 日  16:20':clock[w.turn]
const story=[
 ['寄给死者的信','托马斯·里德，东街三号，十三年前遇难。书上写着邮差下午四点抵达。遗孀十一点就出门上工。','提前至上午十时  ·  耗墨一滴','搁笔，保留原文'],
 ['一个热心人','在邮差抵达前，你可以走近诺亚，请他帮忙，也可以让这一天照常过去。','拨动怀表，等候投递'],
 ['多出来的一份','旧报记载鸦嘴井早已改名。最后一班到底领了多少份津贴？','填写十三份，申请核验','暂时封存账目'],
 ['纸背的针眼','一张纸不够作证。去问问镇上的人，谁肯在工资单上签字？有人一旦卷进来，自己也会去查。','再查一次旧账，核对誊抄页','放下账目，听镇上的声音'],
 ['没有洋葱的汤','一张旧饭票上写着十二份炖肉，另有一份不加洋葱的土豆汤。开票的格蕾丝在北堤酒馆。','提前解封寄养登记  ·  耗墨一滴','等教区按原定日期开卷'],
 ['记者的铅笔','记者想要一个名字。她也在追查自己父亲的签字。公布疑点或许能换来证人，也会令有些人却步。','把疑点交给晚报','只把材料留给见证者'],
 ['给一个活人的邀请','守钟人说，点名还缺一个回答。爱德华始终站在海堤边。连《未定稿》也不能替他开口。','把手写请柬送给爱德华','由他自己度过纪念夜'],
 ['第十三声钟','档案馆的门外挤满了人。幸存者有权拒绝开口。你可以安排场合，不能代答。','关上门，只请见证者留下','敞开大门，让镇民旁听'],
 ['翌晨','雾潮散去。昨夜的事实已经封存。']
]
const say=(w,text)=>w.events.push({turn:w.turn,time:time(w),text})
import {relayLine,relayTopic} from './wards/relay.mjs'
const person=(w,id)=>w.people.find(p=>p.id===id)
const publicNews=(w,where,key,text)=>{w.topic={where,key:'public-'+key,text}}
const check=(ok,m)=>{if(!ok)throw Error(m)}
const senderQuestion='这就能认定是谁寄的吗？'
// Frame the current question using public roles, never an unrevealed identity.
const contacts=[
 ['lin','noah','martha','hermann','nelly'],['noah','martha','nelly','hermann'],
 ['martha','lin','noah','elaine'],['lin','elaine','grace'],['grace','samuel','hermann'],
 ['elaine','hermann','grace'],['edward','hermann','elaine'],['hermann','edward','samuel'],
 ['edward','hermann','martha','noah']
]
const canAskSender=(w,p)=>w.turn===2&&p.id==='martha'&&w.act.delivery==='accepted'&&w.act.pledge&&p.known.includes('private-ink')
function deliveryView(w){
 const outcome=w.act.delivery
 if(w.turn<2||!['accepted','refused','absent'].includes(outcome))return null
 // 旧存档保留了投递结果，当前位置却不能证明投递时在场。
 return {outcome,time:w.act.early?'10:00':'16:00',witnessed:w.deliveryWitnessed===true}
}
export function create(seed='grey-1897'){
 const people=population(),branchId=randomUUID()
 const w={seed,turn:0,act:newGame(),work:{id:'greyhaven',branchId,characterIds:people.map(x=>x.id),chapters:[]},
   people,events:[],offstage:[],touched:[],changes:[],signed:[],verdict:null,ending:null,chat:[],previous:null,where:'desk',
   hasName:false,sawBell:false,invited:false,exposed:false,privateHearing:false,verifiedBy:[]}
 say(w,'九点二十一分。诺亚手里那封信，写给了纪念碑上的一个人。')
 recordShift(w)
 return w
}
export function questions(w,p,activity){
 if(placeOf(w,p)!==w.where||w.verdict)return []
 if(w.clock&&w.turn===1&&w.knock&&['noah','martha'].includes(p.id))return []
 const v=cast[p.id]&&w.turn<=2&&presence(w.act)[p.id]?lines(w.act,p.id).slice(0,-2).map(x=>x.label):[]
 if(canAskSender(w,p))v.unshift(senderQuestion)
 if(relayLine(w,p.id))v.unshift(relayTopic)
 const common=['今天在忙什么？','这几天有什么消息？']
 if(w.verifiedBy.includes(p.id))common.unshift('后来您自己去查了什么？')
 if(w.turn>=2&&w.turn<=6&&w.petitionAt!==w.turn&&!p.asked.includes('核查委托')&&!['edward','austin','finch'].includes(p.id))common.push('愿意替我核实工钱吗？')
 if(p.id==='hermann'&&!w.sawBell)common.push('为什么每年都要点名？')
 if(p.id==='grace'&&w.turn>=3)common.push('汤是给谁的？')
 if(p.id==='edward'&&w.turn>=3)common.push('可以借我看旧图吗？')
 return [...threadQuestions(w,p,activity??streetLife(w).get(p.id)),...v,...common]
}
function chat(w,id,q){
 const p=person(w,id)
 check(p&&placeOf(w,p)===w.where&&q.trim()&&q.length<=180,'对方不在这里，或问题太长。')
 let reply,action='与档案员闲谈',change=''
 const silent=p.literacy.startsWith('识数')
 if(q===relayTopic&&relayLine(w,id))return finish(relayLine(w,id),'',relayTopic)
 const thread=discussThread(w,p,q)
 if(thread)return finish(thread.reply,thread.event||'',thread.label)
 if(canAskSender(w,p)&&(q===senderQuestion||/谁.{0,4}(寄|投递)|寄信人/.test(q))){
  reply='这个「3」收笔时的弯钩，跟他的一样。可我又没守在邮筒边上，哪知道是谁投的。'
  action='谈及寄信人'
 }else if(w.verifiedBy.includes(id)&&/自己去查|复核|查到/.test(q)){
  reply=memory(w,id).find(x=>x.object==='double-check')?.value||'凭据还在档案员手里。'
  action='亲自交代复核经过'
 }else if(/核实工钱|帮我作证|做证人|替我作证/.test(q)&&w.turn>=2&&w.turn<=6&&!['edward','austin','finch'].includes(p.id)){
  check(!p.asked.includes('核查委托'),'对方已经给了答复。')
  check(w.petitionAt!==w.turn,'这一时段已经走访过证人，下一时段再来。')
  w.petitionAt=w.turn
  const willing=p.nature[2]+p.nature[1]*.32+(p.org===2?26:0)+p.trust*12-(heardShift(w,p)?16:0)>52
  reply=willing?(silent?'字我不认得几个。给我三枚一摞地摆，我替你数。':'只签我自己核过的那一栏。先把纸拿来。'):(p.org===4?'我还得替商会做工。把我的名字划了吧。':'您找别人吧。去年那封联名信害了我弟弟。')
  action='核查委托'
  if(willing){
   w.signed.push(id);p.score+=4;p.trust++
   record(w,p.id,'夜班凭据交到手中，接受核查委托','testimony',null,'查档')
   change=p.name+'答应复核工资单。'
  }else change=p.name+'拒绝在工资单上署名。'
 }else if(id==='hermann'&&/点名|钟|名单/.test(q)){
  w.sawBell=true;reply='要给地下的人一个回话的机会。十二声以后，我的手已经松了。你猜，哪来的第十三声？'
  change='赫尔曼愿意在最后一次点名时作见证。';action='答应点名'
 }else if(id==='grace'&&w.turn>=3&&/汤|洋葱|孩子/.test(q)){
  reply='以利亚的。汤里的葱是托马斯给挑的。你这表情，怎么跟见了鬼似的？'
  change='掌柜记得那个孩子的旧名。';w.hasName=true
 }else if(id==='edward'&&w.turn>=3&&/旧图|图纸/.test(q)){
  w.act.survey=true;reply='这就是鸦嘴井。别把图纸折在那条轴线上。';change='爱德华取出了私藏的旧井图。'
 }else if(/今天在忙|忙什么|工作|日子/.test(q)){
  reply=p.asked.includes('谈及生计')?'我还想'+p.goal+'。您倒是有空。':p.voice
  action='谈及生计'
 }else if(/消息|听见|听到|传闻/.test(q)&&!(cast[id]&&w.turn<=2&&presence(w.act)[id]&&lines(w.act,id).some(x=>x.label===q))){
  const latest=memory(w,id).findLast(x=>x.object.startsWith('public-'))
  reply=latest?'我能告诉您的只有这件事。'+latest.value+'。':'您问错人了。我得先'+p.goal+'。'
 }else if(cast[id]&&w.turn<=2&&presence(w.act)[id]){
  const option=matchLocal(lines(w.act,id),q)
  // 第一幕沿用六名人物的业务规则，空间权限由本层判断。
  return act(w.act,{type:'talk',id,place:presence(w.act)[id],text:q}).then(()=>{
   const t=w.act.talk.at(-1)
   finish(t.a,t.change||'',option.label)
  })
 }else reply=p.temper==='护短'?'别在我面前说他的坏话。':silent?'您慢些，我听不懂这个词。':p.voice
 finish(reply,change,action)
 function finish(a,event,label){
  if(!p.asked.includes(label)){p.asked.push(label);p.trust++;p.score+=2}
  if(!w.touched.includes(id))w.touched.push(id)
  if(event&&!w.events.some(e=>e.text===event))say(w,event)
  w.chat.push({id,name:p.name,q,a,event,time:time(w)})
 }
}
// 已经介入的见证者会自己核查。门槛只决定是否主动行动，不能凭升降自动取得私密消息。
function followUp(w){
 if(w.turn<3||w.turn>7)return
 for(const id of w.signed){
  const p=person(w,id)
  if(!p.tier||w.verifiedBy.includes(id)||!memory(w,id).some(k=>k.object==='testimony'))continue
  const method=p.literacy.startsWith('识数')?'我把三十九枚铜子儿一摞摞地摆。三枚一摞，正好十三摞。'
   :p.job==='旧书贩'?'两页纸的针脚合得上。我拿拆书的锥子一个个比过。领款人按了十三个手印。'
   :p.org===2?'互助会的存根上有十三个手印。我认得工头那个歪拇指。'
   :'我沿着装订线把断开的账目抄了一遍。三十九便士，十三份津贴。'
  record(w,id,method,'double-check',null,'查档')
  w.verifiedBy.push(id)
  p.last='主动复核了夜班凭证'
  p.score+=2
  w.act.verdict='thirteen'
  say(w,p.name+'主动送来一张字条。'+method)
  break
 }
}
async function advance(w,i){
 const t=w.turn
 check(Number.isInteger(i)&&story[t][i+2]!==undefined&&i>=0,'该行动不可用。')
 recordShift(w)
 const choose=i===0
 let msg
 if(t===0){
  if(w.clock&&w.order==='early')w.act.ink++ // paid when the edit dried
  await act(w.act,{type:'advance',early:choose})
  msg=w.act.log.at(-1).slice(6)
  record(w,'noah',choose?'投递顺序改为先去东街':'投递顺序为先去码头','route',null,'便条送达')
  publicNews(w,'post','route','邮差已经离开邮局')
 }else if(t===1){
  const witnessed=w.clock?w.knock?.witnessed===true:w.where==='east'
  await act(w.act,{type:'advance'})
  await act(w.act,{type:'lookup'})
  w.deliveryWitnessed=witnessed
  queueVisit(w)
  msg=witnessed?{accepted:'玛莎带着一枚旧铜币来到档案馆。她收了信，只想问一趟夜班的工钱。',refused:'玛莎听见了闲话，当街拒收。她在东街门口攥着一张罚单。',absent:'空屋。信由诺亚带回。工程处送来一箱账本。'}[w.act.delivery]:receiptText(w.act.delivery)
  if(w.act.delivery==='accepted')record(w,'martha','信皮上的“三”有个弯钩，我认得亡夫也这么写','private-ink',null,'查档')
  publicNews(w,'east',w.act.gossip?'shift-rumour':'shift',w.act.gossip?'梨摊正替里德家找人换班':'工厂公布新班表')
 }else if(t===2){
  await act(w.act,{type:'verdict',answer:choose?'thirteen':'unknown'})
  msg=choose?'三十九便士。十三份津贴。纪念碑上只有十二个名字。':'你把问题留在回执的空白处。'
  if(w.act.wageSlip)msg+=' 工头的罚单背面有签收，互助会替玛莎追回工钱。'
  publicNews(w,'desk','ledger',choose?'旧矿区的报销数是十三份':'报销单被暂时封存')
 }else if(t===3){
  if(choose){w.act.trace=true;w.act.verdict='thirteen'}
  msg=choose?'档案员在纸缝里找到了两排针眼。核实领款十三份。':'卖梨人把热汤递给码头上的陌生客人。那人习惯地挑出洋葱。'
  publicNews(w,'pier','meal','酒馆找到了事故夜的饭票')
 }else if(t===4){
  if(choose){w.act.ink--;w.hasName=true}
  msg=choose?'旧寄养簿提前开放。夹层里写着一个旧名字，以利亚·肖。':w.margin?.edition===4&&w.hasName?'卷宗依旧封着。幸好那碗汤已经替我们找回了旧名。':'卷宗依旧封着。也许酒馆掌柜还记得少年的名字。'
  publicNews(w,'desk','seal',choose?'教区开了旧柜':'教区推迟开卷')
 }else if(t===5){
  w.exposed=choose&&!w.act.held
  if(w.exposed)record(w,'edward','晚报追问名册的缺口，我把报纸反扣在桌上','private-press-pressure',null,'查档')
  if(!w.sawBell&&!w.clock){w.sawBell=true;msg='赫尔曼答应到场。'}else msg=''
  msg+=w.exposed?'晚报追问名册的缺口。工程师把报纸反扣在桌上。':w.act.held?'记者因为父亲的签字撤了稿。':'你只留下了一份不署名的复核笺。'
  publicNews(w,'post','press',w.exposed?'晚报追问了失落的一行':'报社改登招租广告')
 }else if(t===6){
  w.invited=choose
  if(choose)record(w,'edward','档案员送来纪念夜的请柬','private-invite',null,'便条送达')
  msg=choose?'爱德华收下请柬，走向档案馆。是否应答仍由他决定。':'爱德华独自留在码头，望着旧矿区。'
  publicNews(w,'pier','bell','纪念仪式开场了')
 }else{
  w.privateHearing=choose
  w.verdict=resolve(w)
  if(w.clock&&w.missedHearing)w.verdict={...w.verdict,responds:false,route:'echo'}
  msg=routes[w.verdict.route][1]
  publicNews(w,'east','morning',w.verdict.responds?'钟声停在第十二下':'海面下又传来一声钟响')
 }
 w.turn++
 say(w,msg)
 tick(w)
 const thread=settleThread(w)
 if(thread)say(w,thread)
 followUp(w)
 settleVisit(w)
 recordShift(w)
}
// A draft belongs to this interaction. JSON saves contain the spoken question
// but never grant permission to perform the action when a save is reopened.
function offer(w,draft){
 Object.defineProperty(w,'suggestion',{configurable:true,value:draft})
}
export async function command(w,m,speak){
 const draft=w.suggestion
 delete w.suggestion
 if(m.type==='restart'){
  const next=create(w.seed)
  next.previous={route:w.verdict?.route??'',ending:w.ending,events:w.events,changes:w.changes}
  return next
 }
 if(m.type==='ending'){
  check(w.verdict&&!w.ending,'没有待写的结局')
  const ending=await epilogue(w)
  const focus=w.people.find(p=>p.name===ending.witness)
  check(focus,'角色不存在')
  // 尾声可包含否定、打算和未证实的想法。随角色存档，不把文学叙述提升为全镇已确认的事实。
  focus.epilogue={title:ending.title,choice:ending.consequence,evidence:ending.evidence}
  focus.last=ending.consequence
  w.ending=ending
  return w
 }
 if(m.type==='go'){
  check(Object.hasOwn(places,m.where),'地点无效')
  w.where=m.where
  return w
 }
 check(!w.verdict,'此分支已经结算')
 if(m.type==='respond')return respondVisit(w,m.eventId,m.choice)
 if(m.type==='confirm'||m.type==='cancel'){
  const p=person(w,m.id),last=w.chat.at(-1)
  check(draft&&p&&draft.token===m.token&&draft.actorId===m.id&&draft.turn===w.turn&&
   draft.where===w.where&&last?.id===m.id&&last.source==='intent'&&placeOf(w,p)===w.where,invalidResponse)
  if(m.type==='confirm'){
   const current=suggestAction(w,p,last.q,last.language,questions(w,p))
   check(current&&current.id===draft.id&&current.label===draft.label,invalidResponse)
   await chat(w,p.id,current.label)
  }
  return w
 }
 if(m.type==='subq'){
  check(w.turn>=2&&!w.official,'档案尚未开放或本卷已经核对。')
  const report=await checkArchive()
  w.official=report
  w.act.archive={ok:true,source:report.model,refs:report.refs}
  say(w,'旧井的复核单和支出正本都找到了。合计'+report.pence+'便士，核准'+report.shares+'份，未冲销。')
  return w
 }
 if(m.type==='advance')await advance(w,m.choice)
 else if(m.type==='talk'&&m.free){
  const p=person(w,m.id),q=m.text.trim()
  check(p&&placeOf(w,p)===w.where&&q&&q.length<=180,'对方不在这里，或问题太长。')
  const {suggestion,...turn}=await improvise(w,p,q,m.lang,speak,questions(w,p))
  if(suggestion)offer(w,{...suggestion,token:randomUUID(),actorId:p.id,turn:w.turn,where:w.where})
  w.chat.push({...turn,time:time(w)})
 }
 else if(m.type==='talk'){
  const p=person(w,m.id),q=menuKey(m.text.trim())
  check(p&&placeOf(w,p)===w.where&&q&&q.length<=180,'对方不在这里，或问题太长。')
  // Non-menu text in old clients must not enter the fuzzy action matcher.
  // This also keeps off-topic words out of relationship and promotion scores.
  const options=questions(w,p)
  if(options.includes(q)||q==='做证人'&&w.petitionAt===w.turn)await chat(w,m.id,q)
  else{
   const {suggestion,...reply}=await improvise(w,p,q,m.lang,undefined,options)
   if(suggestion)offer(w,{...suggestion,token:randomUUID(),actorId:p.id,turn:w.turn,where:w.where})
   w.chat.push({...reply,time:time(w)})
  }
 }
 else throw Error('未知动作')
 return w
}
export function expose(w){
 const [title,description,...choices]=story[w.turn]
 const street=streetLife(w)
 const spoken=new Set(w.chat.map(t=>t.id))
 const leads=new Set([...(w.verifiedBy??[]).slice(-1),w.thread?.owner,w.thread?.other,...contacts[w.turn]].filter(Boolean))
 const people=w.people.map(p=>{
  const place=placeOf(w,p)
  return {
   id:p.id,name:p.name,job:p.job,age:p.age,place,gender:p.sex,rank:p.tier,origin:p.initial,group:circles[p.org],
   type:p.type,goal:p.goal,temper:p.temper,last:place==='factory'?'在北岸罐头厂上工，下午六时下工。':p.last,
   lead:leads.has(p.id),spoken:spoken.has(p.id),known:p.known.length,education:p.literacy,options:questions(w,p,street.get(p.id)),...street.get(p.id)
  }
 })
 const count=ranks.map((_,i)=>people.filter(p=>p.rank===i).length)
 return {title,description,choices,where:w.where,time:time(w),turn:w.turn,ink:w.act.ink,people,count,delivery:deliveryView(w),
  visit:visitView(w),suggestion:w.suggestion??null,leads:[...leads],shifts:activityView(w,street),
  expectedDelivery:w.turn===1?(w.act.early?'10:00':'16:00'):null,
  changes:w.changes,events:w.events,contacts:w.signed.length,transfers:w.offstage.length,can_ask:w.turn!==w.petitionAt,
  bellInquiry:w.thread?{owner:w.thread.owner,other:w.thread.other??'',done:Boolean(w.thread.done)}:null,
  news:w.offstage.map(x=>({turn:x.turn,from:person(w,x.from).name,to:person(w,x.to).name,channel:x.channel,
   text:w.work.chapters.find(c=>c.id===person(w,x.to).memory.find(m=>m.key===x.key)?.chapterId)?.storyMemory.records[0].value})),
  chat:w.chat.slice(-12),records:view(w.act).records,official:w.official??null,
  route:w.verdict?routes[w.verdict.route]:[],ending:w.ending,previous:w.previous,
  clues:[w.act.verdict==='thirteen'?'十三份已核':'账目待核',w.hasName?'旧名已知':'旧名待查',w.sawBell?'守钟人到场':'待访守钟人',w.signed.length+' 人联署']}
}
