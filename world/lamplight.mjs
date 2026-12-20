// Vale's room in the full three-day investigation. Research works only
// from material Vale actually acquired. No NPC memory or model is queried.
import {z} from 'zod'
import {at,DAY,MINUTE,START} from './schedule.mjs'
import {formatTime} from './clock.mjs'
import {points as wardPoints} from './wards/routine.mjs'
import {quote as wardQuote} from './wards/service.mjs'
import {placeOf} from './evolution.mjs'

export const lodgingEnabled=w=>w.margin?.edition===4&&/^(?:test_)?margin_v4$/.test(w.watch?.studySlot)
const places={guest:'market',duty:'desk',shelter:'chapel'}
const names={guest:'黛尔旅店二楼',duty:'档案馆值宿室',shelter:'教区收容舍'}
const ensure=(ok,why)=>{if(!ok)throw Error(why)}
const clamp=x=>Math.max(0,Math.min(100,x))
const row=(op,args={})=>z.object({type:z.literal('lodging'),op:z.literal(op),...args}).strict()
const tiny=z.string().regex(/^[a-z]{2,18}$/)
export const lampInput=z.discriminatedUnion('op',[
 row('file',{turn:z.union([z.literal(2),z.literal(5),z.literal(6)]),choice:z.union([z.literal(0),z.literal(1)]),shares:z.number().int().min(0).max(999).optional()}),
 row('enter',{room:z.enum(['guest','duty','shelter'])}),row('leave'),row('lock'),row('ward'),
 row('study',{id:tiny}),row('pin',{id:tiny}),row('dusk'),row('shelve'),row('postpone'),
 row('sleep',{mode:z.enum(['nap','cycle','morning','alarm']),wake:z.number().int().min(0).max(1439).optional(),
  answer:z.enum(['page','light','still']).optional()}),
])
// Importing an older investigation must not charge a player for missing
// nights when there was no bed in that version.
const defaults=w=>({room:'',locked:false,body:4,mind:3,anchor:w.turn>=6?at(10,0,2):w.turn>=3?at(8,10,1):START,
 load:0,read:[],ward:false,plan:'',sleep:[],answer:''})
const log=(w,text)=>w.events.push({turn:w.turn,time:formatTime(w.clock.nowMs),text})
const filing=(turn,choice)=>({
 2:['已签账目。三十九便士，十三份津贴。纪念碑上只有十二个名字。','账目暂存。仍可寻找当班证人。'],
 5:['已交稿。记者要查的是名册的缺口。等明早的报纸。','材料只留给见证者。没有向报馆投稿。'],
 6:['请柬已托人送去。能否等到应答，要看今晚。','没有送出请柬。今晚仍可去听钟。']
})[turn]?.[choice]??''
const filed=w=>w.pendingChapter?.turn===w.turn
const known=(s,id)=>s.read.includes(id)
const early=w=>w.order==='early'&&w.clock.sealedEarly===true
const notices=(w,s,until)=>early(w)&&!s.answer&&until>=at(20)
const canShelve=(w,s)=>s.room==='guest'&&s.locked&&s.load>0&&s.shelved!==w.clock.day
const studies=[
 ['wax','残缺的七枝灯','外封蜡印',25,w=>w.watch.marks.includes('wax'),
 '缺齿在印模上。要是印钳借过人，盖印者就未必供职教区。去问神父。','samuel',
 '借来的印钳，事后能查到谁用过吗？','借条上有领用人的名字。谁在什么纸上盖过印，借条可没长眼睛。'],
 ['hook','退件号的反钩','穿孔号拓记',20,w=>w.watch.marks.includes('number'),
 '字盘留下的钩和笔锋朝向相反。去分拣窗借旧字盘，让诺拉认字。','nora',
 '纸上的钩，会不会是排字留下的？','把纸翻过来，对着灯看。要认是谁的字盘，您得带点实物来。'],
 ['time','丢掉的六个钟头','投递回执与原班次',30,w=>early(w)&&w.turn>=2&&w.watch.stage===4,
 '书改了这一趟的时辰，却未抹掉旧班次。看过两联的人，有可能发现时间差。','noah',
 '若要查那六个钟头，先查哪一联？','排班看票根，送没送到看回条。两样要是对不上，挨问的头一个准是我。'],
 ['seam','缺页还是漏名','借阅核号或工钱证人',35,w=>w.signed.length>0||w.watch.sites.includes('desk'),
 '姓名可以刮掉，针眼的位置却骗不了人。明天复查誊抄页，先看装订线。','lin',
 '能从针眼断定有人抽过一页吗？','旧纸换过线也会多一排针眼。要能找到同一批的誊本，咱们才有把握。'],
 ['wave','逆潮纹的方向','外封浪纹与蜡印笔记',35,(w,s)=>w.watch.marks.includes('tide')&&known(s,'wax'),
 '印心向外，暗浪却朝名字卷去。把灯移开，暗浪就停了。留下双层拓图，可布一道门印。','','','',1],
 ['knot','让线头留在门外','石板街红线与逆潮拓图',45,(w,s)=>w.watch.sites.includes('street')&&known(s,'wave'),
 '扣住线头，只让它记下一次震动。以后在客房布门印不再耗费神性负荷。','','','',1],
 ['lamp','试一盏没有名字的灯','逆潮拓图',50,(w,s)=>known(s,'wave'),
 '念到空白处，灯芯也会向纸面弯下去。下回听见有人应到，先问守钟人等了几息。','hermann',
 '如果名册上有空行，您会怎么念？','我会等三息。万一人站在后面，赶不及开口呢。',2],
 ['bowl','被挑掉的洋葱','旧菜单或饭票',25,w=>w.watch.sites.includes('inn')||w.turn>=4,
 '托马斯自己爱吃洋葱。那碗特意关照过的汤，或许不是给他自己的。去北堤问格蕾丝。','grace',
 '那份不放洋葱的清汤，是客人自己点的吗？','我记得有人替他端出去。您要问喝汤的人，得把那顿夜饭的事说清楚。'],
 ['coin','多付的一份工钱','核定的账目与旧井铜牌',40,w=>(w.act.verdict==='thirteen'||w.turn===2&&w.pendingChapter?.choice===0)&&w.watch.sites.includes('mine'),
 '工钱数和铜牌数差一份。能证明有人领钱，不能单凭这笔钱认定谁死了。','lin',
 '那多出的一份会是代领的吗？','钱归谁和谁来拿，是两栏。总账上只有数目。'],
 ['reverse','一行反排的字','诺拉已核过退盘单或拓纸',30,w=>!!w.watch.returns?.delivered,
 '反字能核左右。把它拿去比航标之前，先问阿黛尔手里那张纸是否已经交了账房。','ada',
 '一张校样能既抵船钱又送锅炉房吗？','账房要留原纸。给两边办事，得另找能对上的凭据。'],
 ['bell','两声钟之间','点名缘由与空灯试验',55,(w,s)=>w.sawBell&&known(s,'lamp'),
 '钟声能催人开口，却不能证明谁在回答。让能认出声音的人独立作证。','','','',1],
 ['seal','给书页留一处空白','逆潮拓图与一次偏移警告',40,(w,s)=>known(s,'wave')&&!!s.answer,
 '名字下留白，警告仍在，纸页却安静下来。消退一层神性负荷。没有抹除任何追查。','','','',-1]
]
// The regular bookmark loader already knows how to recover a previous good
// revision. Reject incomplete room pages there, before opening the UI.
const noteIds=new Set(studies.map(row=>row[0]))
const validRows=rows=>Array.isArray(rows)&&rows.every(r=>r&&['id','who','source','line'].every(k=>typeof r[k]==='string'))
export function validLodging(w){
 const s=w.lamp
 if(s===undefined)return true
 const now=w.clock.nowMs
 if(!s||!lodgingEnabled(w)||!['',...Object.keys(places)].includes(s.room)||
    s.room&&(w.turn>=7||w.where!=='street'||w.watch.returns?.inside)||
    typeof s.locked!=='boolean'||s.locked&&s.room!=='guest'||typeof s.ward!=='boolean'||
    typeof s.plan!=='string'||!['','light','page','still'].includes(s.answer)||
    !Number.isSafeInteger(s.anchor)||s.anchor<START||s.anchor>now||
    ![s.body,s.mind].every(n=>Number.isFinite(n)&&n>=0&&n<=100)||
    !Number.isInteger(s.load)||s.load<0||s.load>4||
    !Array.isArray(s.read)||s.read.some(id=>!noteIds.has(id))||new Set(s.read).size!==s.read.length||
    !Array.isArray(s.sleep)||s.sleep.length>4||s.sleep.some(r=>!r||!validRows(r.people)||!validRows(r.recap)||
      !Number.isSafeInteger(r.wake)||r.wake>now||typeof r.dream!=='string'||typeof r.time!=='string'))return false
 if(!s.prompt)return true
 const p=s.prompt
 return !!s.room&&!s.answer&&early(w)&&p.warning===true&&p.at===now&&p.at>=at(20)&&
   ['nap','cycle','alarm','morning'].includes(p.mode)&&validRows(p.before)&&
   [p.from,p.start,p.wake].every(Number.isSafeInteger)&&p.from<=p.start&&p.start<=now&&now<=p.wake&&
   p.wake-p.start<=600*MINUTE&&(p.mode!=='alarm'||Number.isInteger(p.alarm)&&p.alarm>=0&&p.alarm<1440)
}
function fatigue(w,s){
 const hours=Math.max(0,w.clock.nowMs-s.anchor)/(60*MINUTE)
 return {body:clamp(s.body+hours*3.55),mind:clamp(s.mind+hours*3.9)}
}
export function lampVitals(w){
 if(!lodgingEnabled(w)||w.verdict||w.lamp?.room)return
 const f=fatigue(w,w.lamp??defaults(w))
 return {body:Math.round(f.body),mind:Math.round(f.mind)}
}
function charge(w,s,mental=0){
 const f=fatigue(w,s)
 Object.assign(s,{body:f.body,mind:clamp(f.mind+mental),anchor:w.clock.nowMs})
}
function windowEnd(w,wait){
 // Only an explicit filing may cross a chapter in bed. Other rest and all
 // research stop short of an unanswered decision, including the last roll.
 return [2,5].includes(w.turn)&&filed(w)?wait.atMs:wait.atMs-MINUTE
}
function research(w,s,wait){
 const f=fatigue(w,s)
 return studies.map(([id,title,need,base,ready,result,actor,,,cost=0])=>{
  const done=known(s,id),available=!!ready(w,s)
  const minutes=base+(f.mind>=68?10:0)+(f.body>=80?5:0)
  let reason=''
  if(!done){
   if(!available)reason='还缺材料'
   else if(s.room==='shelter')reason='通铺只能休息'
   else if(cost&&s.room!=='guest')reason='需要私人客房'
   else if(cost&&!s.locked)reason='先闩好门'
   else if(cost>0&&s.load+cost>4)reason='负荷过重，先去旅行箱封存拓图'
   else if(cost>0&&f.mind>=90)reason='已经无法集中精神，先睡一会儿'
   else if(w.clock.nowMs+minutes*MINUTE>=wait.atMs)reason='赶不上下一场交接'
  }
  return {id,title,need,minutes,cost,done,reason,available,result:done?result:'',actor:done?actor:''}
 })
}
export function studyQuestions(w,id){
 if(!lodgingEnabled(w)||w.lamp?.room||!w.lamp?.read.length)return []
 return studies.filter(a=>a[6]===id&&known(w.lamp,a[0])).map(a=>[a[7],a[8]])
}
const interviewLeads={
 wax:'问神父谁能借印钳',hook:'请诺拉认字盘上的钩',time:'问诺亚该查哪一联',seam:'请林辨认装订针眼',
 lamp:'问赫尔曼空行怎么念',bowl:'向格蕾丝打听那碗汤',coin:'问林是否有人代领',reverse:'问阿黛尔原纸去了哪儿'
}
function planOptions(w){
 if(w.turn>=7)return []
 const places=[
  ['lin','请林核实夜班工钱','desk',!w.signed.includes('lin')],
  ['joel','到分拣窗借旧字盘','counter',w.clock.nowMs<at(15,30,1)&&!w.watch.returns?.item&&!w.watch.returns?.permit],
  ['nora','问诺拉那行反字','market',!w.watch.returns?.delivered&&(w.turn>=2||!!w.watch.returns?.item)],
  ['hermann','问赫尔曼为何点名','chapel',w.turn>=2&&!w.sawBell],
  ['grace','找格蕾丝问旧饭票','inn',!w.hasName&&(w.turn>=3||w.watch.sites.includes('inn'))],
  ['otto','去工厂侧门看锅炉','gate',w.turn>=3],
  ['archive','回档案馆核对原卷','desk',true]
 ]
 const options=places.filter(a=>a[3]).map(([id,title,place])=>({id,title,place}))
 for(const [key,,,,,,actor,q] of studies){
  if(!actor||!w.lamp?.read.includes(key)||w.chat.some(c=>c.id===actor&&c.q===q))continue
  const person=w.people.find(p=>p.id===actor)
  const place=person&&placeOf(w,person)
  if(!['desk','post','counter','gate','pier','market','inn','chapel','street','east','hall','alley','mine'].includes(place))continue
  if(actor==='noah'&&w.turn===1&&w.knock)continue
  options.push({id:'ask'+key,actor,title:interviewLeads[key],place})
 }
 return options
}
// Each line is supported by a receipt, a spoken commitment or an act of
// Vale's. A missed opportunity is not evidence that Vale caused a loss.
function wageReceipt(r,w){
 const first=r.worker==='nora'
 let line=r.act+'。'
 if(first&&r.diverted)line='你把印样改送梨市。诺拉拿到了原件，保住了 3 便士重排钱。'
 else if(first&&r.local)line='你在梨市请人重算，报馆撤了那笔重排费。'
 else if(first&&w.margin.history.some(h=>h.title==='诺拉拿来了退盘单'))
  line='你交给她的退盘单证明铅字早已退库。账房撤了余下的扣款。'
 else if(first&&r.loss===3)line='印样照旧送到市政厅。报馆从她的工钱里扣了 3 便士重排费。'
 else if(!first&&r.diverted)line='你改送的雾航图到了北堤。她保住了复测的船钱。'
 else if(!first&&r.local)line='你到北堤请人重算，她不必再垫付复测的船钱。'
 else if(!first&&r.initiative==='contest'&&r.loss===2&&!r.bond)
  return '她把一行反字交给账房，追回 3 便士，仍少领 2 便士。原纸留在账房，不能再寄去锅炉房。'
 else if(!first&&r.loss===5)line='雾航图送到了旧井。她为复测垫了 5 便士船钱。'
 if(r.initiative==='filed')line+='当天的联名席也用掉了。'
 if(first&&r.initiative==='warn')line+='她另寄了封件，收件人是阿黛尔。你只见过封皮。'
 if(!first&&r.initiative==='contest')line+='她把反字交给账房，原纸不能再转寄。'
 if(!first&&['warn','sounding'].includes(r.initiative))line+='她另封了一张便条给锅炉房。'
 return line
}
export function echoes(w){
 const book=w.agency?.ledger, out=[]
 const add=(id,who,source,line)=>out.push({id,who,source,line})
 if(w.turn>=2){
  const receipt=w.act.delivery==='accepted'?
   (w.act.pledge&&!w.act.breached?'她签收了。你答应只核公账，不记下她的姓名。':'她收下了信。回执没有说信是谁寄的。'):
   w.act.delivery==='refused'?'她拒绝收信。你没有读过信的正文。':'无人应门。诺亚带回了那封信。'
  add('martha','玛莎 · 托马斯的遗孀','投递回执',(early(w)?'你把投递提前了六小时。':'诺亚按原班次敲了门。')+receipt)
 }
 if(w.watch.returns?.logged)add('joel','乔尔 · 分拣窗','借阅登记',w.watch.returns.permit?'乔尔登记了你的名字。你获准查验字盘正面的记录。':'看守带你回到窗口。具名借阅仍然可行。')
 const round=id=>w.margin.rounds.find(r=>r.worker===id)
 const n=round('nora'),a=round('ada'),o=round('otto')
 if(n)add('nora','诺拉 · 印刷工','工钱联',wageReceipt(n,w))
 if(a)add('ada','阿黛尔 · 气象记录员','账房收条',wageReceipt(a,w))
 const lin=book?.cases.find(c=>c.applicant==='lin')
 const otto=book?.cases.find(c=>c.applicant==='otto')
 if(lin?.closed||lin?.loss)add('lin','林 · 档案见习员','借阅单',lin.closed?
  (lin.closed.reason==='sponsor'?'你用当日的申复席与林联名。':'借阅争议已结。')+(lin.loss?'此前垫付的 '+lin.loss+' 便士仍记在账上。':'没有再垫钱。'):
  '借阅争议还没办结。林已垫付 '+lin.loss+' 便士。')
 if(o||otto?.loss){
  const rows=[]
  if(otto?.loss)rows.push('报修未及时办结，盯炉误工 '+otto.loss+' 便士。')
  if(o)rows.push(o.loss?(o.to==='chapel'?'封套送到了圣维尔堂。':'')+'试铃另扣 '+o.loss+' 便士。':'试铃这笔工钱保住了。')
  if(otto?.loss&&o?.loss)rows.push('两笔合计 '+(otto.loss+o.loss)+' 便士。')
  if(lin&&book.seats[2]===lin.id&&otto?.loss)rows.push('当天的联名席已给了林。')
  add('otto','奥托 · 锅炉工','值房与工钱联',rows.join(''))
 }
 if(w.turn>=6&&w.exposed)add('press','晚报 · 名册缺口','已刊报道','报馆追问了少掉的一行。看报的人愿不愿意作证，尚待当面问。')
 if(w.sawBell)add('hermann','赫尔曼 · 守钟人','当面口供','你问过点名的缘由。守钟人可以见证，不能替本人回答。')
 return out
}
function summary(w,s,wait){
 const now=w.clock.nowMs, f=fatigue(w,s)
 const available=planOptions(w),has=!!filed(w)
 const wake=windowEnd(w,wait)
 const sleepOK=w.turn>=2&&w.turn<7
 const reports=echoes(w)
 const last=s.sleep.at(-1)
 const press=w.turn===5&&has&&w.pendingChapter.choice===0
 return {room:s.room,locked:s.locked,ward:s.ward,body:Math.round(f.body),mind:Math.round(f.mind),load:s.load,
  notes:s.read.length,answer:s.answer,plan:available.find(p=>p.id===s.plan)??null,plans:available,
  filed:has,filing:has?filing(w.turn,w.pendingChapter.choice):'',wake,canSleep:sleepOK,
  overnight:sleepOK&&[2,5].includes(w.turn)&&has,
  prompt:s.prompt?{mode:s.prompt.mode,wake:s.prompt.alarm??null}:null,afterHours:now%DAY>=at(18)||now%DAY<at(6),prior:last??null,
  shelved:s.shelved===w.clock.day,canShelve:canShelve(w,s)&&now+30*MINUTE<wait.atMs,
  people:reports,studies:s.room?research(w,s,wait):[],
  due:press?'早晨再看记者是否刊出。':w.turn===6?'夜里要在档案馆主持点名。':w.turn===2&&['pending','deferred'].includes(w.visit?.status)&&w.visit.expiresAtMs>now?'来访者还在等你。睡过约定就见不到了。':'',
  imminent:w.agency?.ledger?.cases.filter(c=>!c.closed&&c.day<=w.clock.day).length??0}
}
export function lampView(w,wait){
 if(!lodgingEnabled(w)||!wait||w.verdict)return
 return summary(w,w.lamp??defaults(w),wait)
}

function sleepPlan(w,s,m,wait){
 const now=w.clock.nowMs
 ensure(w.turn>=2&&w.turn<7,'先处理投递或今晚的点名。')
 const end=windowEnd(w,wait)
 let start=now, wake
 if(m.mode==='morning'){
  ensure((w.turn===2||w.turn===5)&&filed(w),'请先在《未定稿》决定如何处理手里的事。')
  wake=end
  start=Math.max(now,wake-9*60*MINUTE)
 }else if(m.mode==='alarm'){
  ensure(Number.isInteger(m.wake)&&m.wake>=0&&m.wake<1440,'请核对闹钟。')
  wake=w.clock.day*DAY+m.wake*MINUTE
  if(wake<=now)wake+=DAY
  ensure(wake-now<=10*60*MINUTE,'闹钟最多拨到十小时后。')
 }else wake=now+(m.mode==='nap'?20:90)*MINUTE
 ensure(wake<=end,'这样会错过下一次决定。请提前醒来。')
 ensure(wake-now>=MINUTE,'不够一分钟。请先处理眼前的事。')
 ensure(!m.answer,'此时书页没有动静。')
 return {start,wake,from:now,mode:m.mode,alarm:m.wake,warning:notices(w,s,wake)}
}
function recover(s,ms,strain){
 const quality=s.room==='guest'?1:s.room==='duty'?.87:.76
 const hours=ms/(60*MINUTE)
 s.mind=clamp(s.mind-hours*11.5*quality*(strain?.72:1))
 s.body=clamp(s.body-hours*12*quality)
}
async function sleep(w,s,m,wait,settle){
 const now=w.clock.nowMs
 const room=s.room
 const strain=s.load>=3&&!(room==='guest'&&s.ward)
 const plan=s.prompt??sleepPlan(w,s,m,wait)
 const {start,wake,from,warning}=plan
 if(s.prompt){
  ensure(m.answer&&plan.mode===m.mode&&plan.alarm===m.wake&&plan.at===now,'请先决定怎样回应维尔。')
  s.answer=m.answer
  delete s.prompt
 }else{
  // Town events must happen before Vale hears a warning. Cancelling the
  // conversation cannot turn the clock back or count waiting as sleep.
  await settle(w,start)
  charge(w,s)
  plan.before=echoes(w)
  if(warning){
   plan.at=Math.max(start,at(20))
   await settle(w,plan.at)
   recover(s,plan.at-start,strain)
   s.anchor=plan.at
   s.prompt=plan
   if(!s.heardAt){
    s.heardAt=plan.at
    log(w,'熄灯前，纸上浮出一道黄印。有人察觉投递时刻变了。')
   }
   return
  }
 }
 await settle(w,wake)
 const mins=Math.floor((wake-start)/MINUTE)
 recover(s,wake-(plan.at??start),strain)
 s.anchor=w.clock.nowMs
 const dream=warning?{page:'书页在他指下翻了一页。维尔写道，下一次，请在我落笔以前告诉我。',
  light:'灯芯向纸面轻轻弯下去。维尔把灯挪远了一寸。下一次，先提醒我。',
  still:'维尔等了很久。你没有回应。他还是在页边写了四个字，先提醒我。'}[m.answer]:
  strain?'潮水一直漫到床沿。他醒来时，鞋还是干的。神性负荷妨碍了休息。':
  mins<90?'门外有人轻轻放下水盆。':'梦里托马斯隔着餐桌挑走洋葱。这回他什么也没问。'
 if(mins>=90&&room==='guest')s.ward=false
 const recent=echoes(w)
 const updates=recent.filter(r=>!plan.before.some(p=>p.id===r.id&&p.line===r.line))
 const changed=recent.filter(r=>!s.sleep.at(-1)?.people?.some(p=>p.id===r.id&&p.line===r.line))
 const recap=[...new Map([...updates,...changed.reverse()].map(r=>[r.id,r])).values()].slice(0,3)
 s.sleep.push({start,wake,from,mins,room,dream,warning,people:recent,recap,
  note:strain&&warning?'神性负荷妨碍了休息。':'',time:formatTime(wake)})
 if(s.sleep.length>4)s.sleep.shift()
 log(w,names[room]+' · 休息 '+mins+' 分钟。'+dream)
 return w
}

export async function lampAction(w,m,{settle,wait,stops}){
 ensure(lodgingEnabled(w)&&wait&&!w.verdict,'本卷没有开放夜宿。')
 const now=w.clock.nowMs
 const s=w.lamp??defaults(w)
 ensure(!s.prompt||['sleep','postpone'].includes(m.op),'请先决定怎样回应维尔。')
 const spend=async minutes=>{
  ensure(now+minutes*MINUTE<wait.atMs,'时间不够，先处理眼前的交接。')
  await settle(w,now+minutes*MINUTE)
 }
 if(m.op==='file'){
  ensure(!s.room&&m.turn===w.turn&&[2,5,6].includes(w.turn)&&!filed(w),'这一页已经交过或不在本时段。')
  if(w.turn===2&&m.choice===0){
   ensure(w.where==='desk','请到档案馆亲手核对原卷。')
   ensure(m.shares===13,'三十九便士，每人三便士。再核一次，没有消耗时间。')
  }
  w.pendingChapter={turn:w.turn,choice:m.choice}
  log(w,filing(w.turn,m.choice))
 }else if(m.op==='enter'){
  ensure(!s.room&&Object.hasOwn(places,m.room)&&w.turn<7,'点名在即，先回档案馆。')
  const travel=wardQuote(w,m.room)
  ensure(travel.allowed&&travel.finish<wait.atMs,'交接在即，来不及赶路。')
  w.where='street'
  if(travel.minutes)await spend(travel.minutes)
  s.room=m.room
  s.locked=false
  w.watch.pos=[...wardPoints[s.room]]
  w.watch.at=w.clock.nowMs
 }else if(m.op==='pin'){
  ensure(m.id==='none'||planOptions(w).some(p=>p.id===m.id),'没有这项调查。')
  s.plan=m.id==='none'?'':m.id
 }else{
  ensure(s.room,'请回到住处。')
  switch(m.op){
   case 'leave':
    w.where=places[s.room]
    w.watch.pos=[...wardPoints[s.room]]
    w.watch.at=now
    s.room=''
    s.locked=false
    break
   case 'lock':
    ensure(s.room==='guest','这里是共用的房间。')
    s.locked=!s.locked
    break
   case 'postpone':
    ensure(s.prompt,'此时书页没有动静。')
    delete s.prompt
    break
   case 'shelve':
    ensure(canShelve(w,s),'每天只能在闩门的客房里封存一次拓图。')
    await spend(30)
    s.shelved=w.clock.day
    charge(w,s,2)
    s.load--
    log(w,'拓图封入铅匣。神性负荷减轻一层，人间的追查仍在。')
    break
   case 'dusk':
    ensure(w.turn===2&&filed(w)&&now<at(21),'今晚已经开始了。')
    await settle(w,at(21))
    log(w,'楼下的酒客渐渐散了。回条已放在书桌上。')
    break
   case 'study':{
    const item=research(w,s,wait).find(r=>r.id===m.id)
    ensure(item&&!item.done,'这份笔记已经完成或缺少出处。')
    ensure(!item.reason,item.reason)
    await spend(item.minutes)
    charge(w,s,item.cost>0?8:3)
    s.load=Math.max(0,s.load+item.cost)
    s.read.push(item.id)
    log(w,item.title+'。'+studies.find(a=>a[0]===item.id)[5])
    break
   }
   case 'ward':
    ensure(s.room==='guest'&&s.locked&&known(s,'wave')&&!s.ward,'先在客房闩门，读懂逆潮拓图。')
    ensure(known(s,'knot')||s.load<4,'负荷过重，先去旅行箱封存拓图')
    await spend(15)
    // The ritual only protects this night's dream. It never conceals an edit.
    s.ward=true
    if(!known(s,'knot'))s.load++
    log(w,'门上系了一道逆潮印。它能护住下一次长睡，挡不住人间的追查。')
    break
   case 'sleep':
    await sleep(w,s,m,wait,settle)
    break
   default:throw Error('这项安排无法执行。')
  }
 }
 w.lamp=s
 return w
}
