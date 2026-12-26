import {at,MINUTE} from '../schedule.mjs'
import {get,publicPost,leaf,mayCover,areaNames,short,stamp,inkCases,visibleDemand,outstanding} from './records.mjs'
import {bellReceipt} from '../wards/bell.mjs'
import {extraQuestions} from './friend-talk.mjs'
import {notebook} from './friend-view.mjs'
import {tableChapter} from './old-friends.mjs'
import {itinerary,journeys} from './routes.mjs'
import {tasks,cashier} from './tasks.mjs'

const publicRoles={
 r139:'在北堤酒馆后柜做工。午饭后上工，六点歇十分钟。想请她加班，得跟她谈工钱。',
 r088:'夜校的告示上留着她的名字。她替学生借桌，谁来收拾要另外商量。',
 stan:'旧井的退休领班。矿难那一夜，他经手过酒馆送去的账单。',
 lin:'见习员负责找卷号。她能替我核公账，不能替我向来人许诺。',
 ruth:'替档案馆保管来件。她只收封件，不会代我读信。',
 noah:'见习邮差。投递时间听排班，收不收由收信人决定。',
 martha:'托马斯的遗孀，在罐头厂上工。十一点的厂车决定了什么时候可能见到她。',
 hermann:'在圣维尔堂管钟。问清点名的规矩，和请他核工钱是两件事。',
 nelly:'梨市的梨贩。她常替邻居找人，托她打听前，想清楚谁也会听见。',
 grace:'北堤酒馆掌柜。她记得常客怎样点汤，未必愿意谈客人的私事。',
 joel:'邮电所电报员。分拣窗登记留下签字人的姓名，领件还得亲自去。',
 edward:'港口工程师。愿不愿意参加点名，要由他自己答复。'
}
const aliases={r139:['克莱尔','Claire Hawkins'],r088:['伊夫琳','Evelyn Kestrel'],stan:['斯坦','Stan Perry'],b0819:['内莉·费恩','Madeline Foster'],nelly:['奈礼','奈礼·沃克','奈莉','梨贩','Nelly Walker','Nellie'],hermann:['守钟人','Hermann Ward'],martha:['遗孀','里德太太','Martha Reed'],noah:['邮差','Noah'],lin:['档案见习员','Lin Mason'],joel:['电报员','Joel Thompson'],grace:['酒馆掌柜','Grace'],ruth:['保管人','Ruth']}
const pubs={...publicPost}
function trace(w,rows){
 const f=leaf(w),records=new Map()
 const profile=id=>{
  const p=get(w,id)
  if(!p)return
  if(!records.has(id))records.set(id,{id,name:p.name,job:p.job,aliases:aliases[id]??[],bio:publicRoles[id]??'只记下公开的职业。别的事，等本人愿意再谈。',post:pubs[id]??'',events:[],tasks:[]})
  return records.get(id)
 }
 const add=(id,ms,where,kind,text)=>{
  const row=profile(id)
  if(!row||!ms||ms>w.clock.nowMs||where&&!Object.hasOwn(areaNames,where))return
  if(!row.events.some(a=>a.at===ms&&a.kind===kind&&a.where===where))row.events.push({at:ms,stamp:stamp(ms),where,kind,text})
 }
 for(const task of rows)for(const id of task.people){
  const row=profile(id)
  if(row)row.tasks.push(task.id)
 }
 // Names appearing on notice boards are public. Never inspect secret goals,
 // remote schedules or private memory to complete a trail.
 for(const id of ['lin','ruth','noah','martha','joel','hermann','nelly','grace','b0819'])profile(id)
 for(const r of f.sights)add(r.id,r.at,r.where,'seen',r.kind==='duty'?'当面办理公务':r.kind==='meet'?'在街上打过照面':'当面交谈')
 for(const e of w.watch.sources??[]){
  if(!e.atMs||e.source!=='sight'&&w.watch.stage<4)continue
  add('noah',e.atMs,e.place,e.source==='sight'?'seen':'receipt',e.source==='sight'?'跟随邮差时亲眼看见':'交接副联，未见本人')
 }
 if(w.knock?.witnessed){
  add('noah',w.knock.atMs,'east','seen','看见邮差上门')
  if(w.knock.outcome!=='absent')add('martha',w.knock.atMs,'east','seen',w.knock.outcome==='accepted'?'亲眼见她签收':'亲眼见她退信')
 }else if(w.turn>=2&&w.knock)add('noah',w.knock.atMs,'east','receipt','投递回执，未亲眼见到')
 if(w.relay?.sawMarket){
  for(const id of ['nelly','noah',...(w.relay.named?['grace']:[])])add(id,w.relay.spoken,'market','seen','梨摊前的替班问话')
 }
 if(w.relay?.sawDoor)add('grace',w.relay.complete,'east','seen','我在门前看见她')
 const receipt=bellReceipt(w),plan=w.thread?.plan
 if(receipt){
  if(plan.witnessed)for(const id of [w.thread.owner,w.thread.other])add(id,plan.met,w.thread.owner==='nelly'?'market':'chapel','seen','看见两人交谈，没听到私话')
  if(plan.sent)add(receipt.id,plan.sent,'desk','receipt','便条送到了，不能据此断定本人到场')
 }
 for(const id of w.verifiedBy??[])profile(id)
 for(const p of records.values()){
  p.events.sort((a,b)=>b.at-a.at)
  p.last=p.events.find(e=>e.kind==='seen')??null
  p.old=!!p.last&&w.clock.nowMs-p.last.at>=20*MINUTE
  p.events=p.events.slice(0,20)
 }
 return [...records.values()].sort((a,b)=>(b.last?.at??0)-(a.last?.at??0)||a.id.localeCompare(b.id))
}
function pins(w,card,people){
 const list=[]
 const put=(id,where,kind,line)=>{
  if(!where||!Object.hasOwn(areaNames,where)||list.some(p=>p.id===id&&p.where===where&&p.kind!=='rumour'))return
  list.push({id,where,kind,line,name:id?get(w,id)?.name??'':areaNames[where]})
 }
 if(!card)return list
 put('',card.place,'goal',card.title)
 if((card.id==='bell'||card.id==='knot')&&w.knotSource)put('nelly','market','rumour','梨摊听来的说法')
 for(const id of card.people){
  const p=people.find(i=>i.id===id)
  if(!p)continue
  if(outstanding(w)&&id===w.visit.actorId)put(id,w.visit.place,'appointment',stamp(w.visit.expiresAtMs))
  if(p.last)put(id,p.last.where,p.old?'old':'seen',p.last.stamp)
  if(id==='noah'&&w.turn===1&&!w.knock)put(id,'east','expected',w.clock.early?'10:00':'16:00')
  if(id==='martha'&&w.turn<=1)put(id,'east','expected','信封上的地址')
  else if(p.post&&id!=='martha')put(id,p.post,'public','公布的岗位')
 }
 return list
}
const colors={none:'书页平静',unknown:'墨还没干',yellow:'黄环 · 有人察觉',red:'红弧 · 有人追查',grey:'灰雾 · 无法预见',black:'断环 · 致命危险'}
export function warning(w){
 const m=w.margin,f=leaf(w),early=w.order==='early'||w.clock.early
 const first=early&&(w.lamp?.answer||w.clock.nowMs>=at(20))
 const salt=m.attention??0,privateStudy=w.lamp?.read??[]
 const traced=!!(salt>=1&&(m.request?.kind==='joint'||Object.values(w.agency?.ledger?.seats??{}).some(s=>String(s).startsWith('margin-hearing-'))||w.exposed)||m.attention>=2)
 const unknown=salt>=2||!!f.registerOpened&&early||w.lamp?.load>=3
 const learned=privateStudy.includes('wave')||w.sawBell&&w.thread?.plan?.read
 const inner=unknown&&learned?(traced?'red':'yellow'):''
 const tone=unknown?'grey':traced?'red':first||salt?'yellow':early?'unknown':'none'
 const answer={none:'还没有看到异常。',unknown:'这一笔会惊动谁，我还读不出来。',yellow:'至少一名超凡者察觉了偏移。眼下没有追到我门前的迹象。',red:'改动留下了可追到经手人的痕迹。再签字之前，先想想谁能看到这张纸。',grey:'像有东西隔着纸吸气。这一笔可能碰到了神明，无法可靠预见后果。'}
 const signal=unknown?(learned?'replacement':'blocked'):salt?'salt':'clear'
 return {tone,title:colors[tone],inner,trace:traced,signal,refused:!!(m.surrendered||salt>=2),
  note:answer[tone],detail:unknown?(learned?'逆潮的笔迹和原文不合。纸上的预感可能被替换，先找本人核实。':'纸背被水声盖住。看不清，不能当作安全。'):salt?'盐印会跟着下一次观测。':'只有条件能改。见证、同意和记忆都属于本人。'}
}
function chapters(w,warning,v){
 const m=w.margin,ink=w.act.ink
 const chapters=[]
 const put=(id,task,title,state,field,why,aim,impact,price,echo,op='')=>chapters.push({id,task,title,state,field,why,aim,impact,price,echo,op})
 const locked=w.order||w.turn>0
 put('post','letter','退件 413 · 东街班次',locked?'sealed':w.watch.inferred&&v.canRewrite?'write':'locked','投递时刻　16:00 → 10:00','签名已经干透。对过副联，就能看出邮袋里哪一笔还没定。','趁玛莎还没去上工，让她自己决定开不开门。','诺亚的路线、玛莎的见面机会和我的目击地点。','1 滴墨 · 2 分钟 · 09:41 前办完',locked?(w.clock.early?'第一站改在东街。':'仍走原班。')+(w.turn>=2?({accepted:'玛莎签收。',refused:'玛莎退了信。',absent:'没有人开门。'}[w.act.delivery]??''):''):!w.watch.inferred?'先验外封、等副联，弄清哪一联作了废。':v.canRewrite?'我还看不清改动的后果。':'来不及写完了，保留原定时间。',!locked&&w.watch.inferred?'post':'')
 for(const [i,c] of inkCases.entries()){
  const r=m.rounds[i]
  if(!r&&!visibleDemand(w,c))continue
  const edited=r?.diverted||i===m.index&&m.diverted
  const option=i===m.index&&v.margin.actions.find(a=>a.id==='divert'||a.id==='pledge')
  const grant=option?.id==='pledge'
  const closed=!!r||edited
  put('ink'+i,c.key,c.paper+' · 交接地点',closed?'sealed':option?'write':'locked',
   areaNames[c.desk]+' → '+areaNames[c.street],'两处都有人能接件，寄单上的地点还没有干。原件只能交一处。',c.line,
   short(w,c.speaker)+'能否拿到原件，以及我得去哪里才能亲眼看见交接。',grant?'1 滴墨 · 4 分钟 · 留下代答痕迹':'1 滴墨 · 2 分钟 · '+stamp(c.end)+' 前',
   r?(r.seen?'我在场。':'我只见了回条。')+r.act:edited?'已经改送。交接尚未发生。':!ink?'余墨耗尽。':warning.refused&&!option?'维尔合上了页边，拒绝再写。':m.ward?'净线能替下一笔挡一次盐。':'改送会留下盐印。也可以不动笔，自己去问。',!closed&&option?option.id:'')
 }
 if(w.turn>=4)put('register','oldname','教区寄养簿 · 开柜时间',w.turn>4?'sealed':!w.hasName&&ink?'write':'locked','开柜时刻　按期 → 今晚','旧簿已经送进柜子，铜锁还没扣死。','赶在关柜前查出旧名。','教区开柜会留下痕迹。也可去酒馆问格蕾丝。','1 滴墨 · 今晚决定',leaf(w).registerOpened?'柜门提前打开了。':w.hasName?'已有旧名，省下这滴墨。':w.turn>4?'没有提前开柜。':'只能改开柜时间，不能改写旧名。',w.turn===4&&!w.hasName&&ink?'register':'')
 tableChapter(w,put)
 return chapters
}
function tutorial(w){
 if(!w.turn){
  if(!w.watch.marks.length)return ['林 · 第一班交接','维尔先生，退件四一三的收信人死了十三年。先看外封，别替家属拆信。','F 验外封　·　R 查职责']
  if(w.watch.marks.length<3)return ['林 · 职责到哪儿为止','蜡印、水痕、穿孔号都能看。旁边是别人的私信，手先停在封口外。','F 继续验封　·　J 记疑问']
  if(w.watch.stage<4)return ['林 · 两种查法','副联由邮局送来。可以跟着诺亚看，也可以把表拨过去。等到的纸上没有你没看见的事。','C 等副联　·　Q 看方向']
  return ['维尔 · 书里有一行没干','玛莎四点该在工厂。若东街三号还有人应门，那会是谁？','B 撰写篇章　·　M 查路线']
 }
 if(w.turn===1)return ['维尔 · 听谁说，亲眼见','信能照常投递。我若去东街，就能分清亲眼见到的和后来听说的。','M 去东街　·　T 查已知行迹']
 if(outstanding(w))return {accepted:['林 · 有人来找你','玛莎带着旧铜币来问亡夫最后一班的工钱。她要赶十一点的厂车，先听她说。','R 看来意　·　E 当面谈'],refused:['林 · 东街的罚单','玛莎没收信。她连假都没请过，为什么厂里已经给她开了罚单？','M 去东街　·　J 查口信'],absent:['林 · 邮差有话没写','诺亚带着原信在分拣窗等你。回执只写无人签收，听见的事得问他本人。','R 看来意　·　M 去分拣窗']}[w.visit.outcome]
 if(leaf(w)?.tracked==='table'&&leaf(w).friends&&!leaf(w).friends.end)return []
 if(w.turn===2&&!leaf(w)?.friends&&!leaf(w)?.tracked)return ['林 · 夜校来了张告示','掌柜肯借桌，伙计却把排班纸退了。您想过问就按 G。先办工钱账也行，夜校等到明晚。','G 民间委托　·　J 人物往来']
 if(w.turn===2)return ['林 · 接下来由你安排','R 是值房公务，G 是街坊求助。答应过的私事收在 J 里。夜里想研究那本书，得先回房闩门。','J 调查手记　·　N 住处与休息']
 return []
}
// Questions about the source are available only after the speaker has
// actually mentioned that subject. No private memories enter a follow-up.
export function provenance(w,id){
 const said=w.chat.filter(c=>c.id===id)
 const out=extraQuestions(w,id)
 const add=(q,a)=>out.push([q,a])
 if(id==='hermann'&&said.some(c=>/祭台|钟舌/.test(c.a))){
  add('那口钟是您亲眼见的，还是别人告诉您的？','我在圣维尔堂收拾祭台时见的，钟口朝下，底下压着红线。至于谁放的，我开门时屋里已经没人了。')
 }
 if(id==='nelly'&&w.knotSource&&said.some(c=>/外甥|纸结/.test(c.a))){
  add('您外甥把纸结放在哪儿了？','就在梨市，我这架秤的秤盘底下。纸结我摸过，小钟我没见过。海边的事，得问我外甥。')
 }
 if(id==='noah'&&w.turn===2&&w.visit?.outcome==='absent'&&['heard','checked'].includes(w.visit.status)){
  add('那声“到”是从哪里传来的？','我站在东街三号的台阶上，耳朵正对着门缝。声儿像是从屋里传来的。门没开，人我一个也没瞧见。')
 }
 if(id==='martha'&&w.act.pledge&&w.act.delivery==='accepted'){
  add('那个带钩的三，您是在哪儿看见的？','信封上，门牌末尾那个三。我跟托马斯过了那么些年，认得他的手。可把信丢进邮筒的人，我没瞧见。')
 }
 if(id==='lin'&&(w.turn>=2||said.length)){
  add('来问工钱的人，归值房管吗？','来查公账，我就替她调卷号。想核实工钱，得请知情人帮忙。真要翻一笔扣薪，才动用当天唯一的复查名额。')
 }
 if(id==='joel'&&(w.watch.marks.includes('number')||w.turn)){
  add('退盘单是谁填的？','分拣窗收回坏铅字时，我们要在退盘单上写日期。拿这个日期跟诺拉上工的日子一对，就知道该不该扣她的钱。')
 }
 return out
}
export function atlas(w,v){
 const rows=tasks(w),fol=leaf(w),people=trace(w,rows)
 const slots=itinerary(w)
 const selected=rows.find(r=>r.id===fol.tracked&&r.status==='open'&&r.list!=='G')
 const order=w.turn<=1?['letter','answer']:['visitor','recheck','payroll','roll','wages','oldname','bell']
 const defaultTask=order.map(id=>rows.find(t=>t.id===id&&t.status==='open')).find(Boolean)??rows.find(t=>t.status==='open'&&t.list!=='G')
 const id=(selected??defaultTask)?.id??''
 for(const card of rows)card.pins=pins(w,card,people)
 const warn=warning(w)
 return {tasks:rows,id,friends:notebook(w,people),tracked:selected?.id??'',people,slots,...journeys(w,slots),cash:cashier(w),warning:warn,
  chapters:chapters(w,warn,v),cover:fol.cover,mayCover:mayCover(w),delivered:fol.follow,lesson:tutorial(w),pump:!!w.wards?.asked}
}
