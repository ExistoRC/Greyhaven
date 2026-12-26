import {z} from 'zod'
import {at,MINUTE,nextEvent} from '../schedule.mjs'
import {points} from '../wards/routine.mjs'
import {placeOf} from '../evolution.mjs'
import {get,stamp,isShift} from './records.mjs'
import {recordOf,freeToAct,afterTable,dueReply,awaiting,hours,closeAt,lastOffer,lastSeat,supper,availableTable} from './friend-ledger.mjs'

// Each row has one speaker and one first-hand account. The two versions
// of an incident are never made available by way of the other person's line.
export const lines={
 host:['grace',2,'夜校借到桌了，怎么还贴着求人的告示？',
  '桌子我白借。可炉子熄了，总得有人洗碗、收桌。克莱尔把排班纸给我退了回来。二十六年前我错扣过她一笔汤钱，可那钱我早就补了呀。'],
 worker:['r139',2,'克莱尔，您为什么退回排班纸？',
  '您看这纸上，收桌那一格连工钱都没写。我给同乡多舀过半碗，她当着两桌人把那周少的汤全算给我。钱补了，另两家店都不肯用我。她去解释过吗？您替我问问，别登报。'],
 apron:['martha',1,'您从前给酒馆洗过围裙吗？',
  '我十三岁那年送反了两条，格蕾丝硬说是她穿错了。她母亲罚她重洗。傍晚我又提了桶水回去。那时我们谁也不用问，另一个人肯不肯来。'],
 coin:['grace',1,'玛莎说起那两条围裙。后来呢？',
  '那天我听见桶碰着门槛，就知道是她。后来她有回多付了一枚铜子。我想悄悄还她，直到现在还搁在匣子里。她也许只是想请人吃顿饭。'],
 ferry:['grace',1,'写告示的老海员为什么叫您“小掌柜”？',
  '我七岁那年，夜渡晚点。我一倒扣凳子，抱孩子的人就转头走了。伊夫琳看在眼里。五十年了，她每次开门还先问我一声，小掌柜，能坐吗？'],
 slip:['grace',1,'矿难那晚，您给领班写过一张什么纸？',
  '斯坦问我几份炖肉。我写了十二。纸太窄，另有一碗汤，只好写在背面。后来公文把十二份炖肉写成了十二个人。您问问他，交纸时可曾翻个面？'],
 foreman:['stan',2,'格蕾丝那张纸，您交上去时翻过面吗？',
  '没有。我只问过她几份炖肉。那阵子常有人替班，追下去，谁都丢不起工。纸是我亲手递的，后头那句“没有漏人”，您得问写公文的人。'],
 sent:['grace',2,'我把补钱的收据留下。您先写明钱已补过，行吗？',
  '这句我敢写。您看，钱如数补还，下面是我的名字。让跑堂的送去，我等她回话。'],
 correct:['grace',2,'您愿意亲笔写明，扣错钱的是您吗？',
  '把那页杂费给我。……是我把泵站那笔钱扣在了她头上。写给当年那两家店，一家一份。收桌的工钱从我的柜上开。这回让她自己答复。'],
 promise:['grace',1,'这次的碗和桌子，我亲自收。别替她排班。',
  '我给您留条围裙。三十日晚上七点三刻以后来，八点十八分就来不及了。您要是回不来，我宁可收起桌子。']
}
const cost={...Object.fromEntries(Object.entries(lines).map(([k,v])=>[k,v[1]])),book:12,ink:2,back:0,covered:12}
const deeds={
 book:'我从市政公账里抄出一八七一年的汤钱凭单。窄纸的反面也透着墨。',
 ink:'酒馆留底的副联提前解封了。我只改了可以拆阅的时刻。纸背上也有字。',
 back:'六号泵站的杂费里已收过这笔钱。克莱尔的工钱又被扣了一遍。补给她钱的人，有没有替她把话说清楚？',
 covered:'我把最后一只碗擦干，手背上起了两道红印。克莱尔按自己的班点走了。'
}
export const echoes={
 host:'格蕾丝说钱早已补过。去酒馆后柜，听听克莱尔怎么说。',
 worker:'克莱尔要人把话说清，还要把收桌算进工时。她只许我当面转达。',
 apron:'玛莎记得有人曾替她认过一次错。',
 coin:'她们一个记得第二桶水，一个还留着没还的铜子。',
 ferry:'一把倒扣的椅子，让抱孩子的客人以为店里不肯收留他。',
 slip:'去旧井找退休领班斯坦，问问他把哪一面递给了办事员。',
 foreman:'斯坦承认没翻纸。谁把菜数写成了人数，还没有证据。',
 sent:'格蕾丝只肯先写钱已补过。留意克莱尔的回条。',
 correct:'格蕾丝把责任写在自己名下，愿意付工钱。等克莱尔亲自答复。',
 promise:'我接下了收桌的活。三十日晚要回酒馆，赶路和干活都要算在内。',
 reply:'克莱尔退回了收据。“钱是收到了。两家店当年拒绝雇我，是因为我穷吗？”',
 signed:'克莱尔自己签了晚班。“收桌十二分钟，算工钱。两封更正信，请她明早亲自去送。”'
}
export const results={
 paid:'格蕾丝写明自己扣错了钱，克莱尔才接下有薪的晚班。夜校开了饭。散席时，两个人各洗了一半的碗。',
 helped:'我按约回来收桌。夜校赶上了热汤，克莱尔没有白做工。那两家店仍没听见格蕾丝改口。',
 missed:'我答应收桌，却没能回来。格蕾丝没把活推给克莱尔。学生们在门口分了冷面包。',
 declined:'格蕾丝只写了钱已补过。克莱尔没签字，夜校散了。那张收据还压在没人坐的桌上。',
 shut:'没人接下收桌的活。酒馆把凳子倒扣起来。夜校的学生只在门口站了一会儿。'
}
const district={host:'inn',worker:'inn',coin:'inn',slip:'inn',ferry:'inn',foreman:'mine',sent:'inn',correct:'inn',promise:'inn',book:'desk',ink:'inn',covered:'inn'}
export const friendsInput=z.object({type:z.literal('friends'),op:z.enum(Object.keys(cost)),x:z.number().min(-105).max(105),z:z.number().min(-110).max(105)}).strict()
export const onDuty=(w,atMs=w.clock.nowMs)=>hours.some(([start,end])=>atMs>=start&&atMs<end)
const working=(w,a)=>a&&isShift(w)&&!a.end&&!w.lamp?.room&&!w.watch.returns?.inside
const prepare=w=>w.act.ink>0&&w.margin.attention<2&&!w.margin.surrendered
function open(w,a,k,preview=false){
 const now=w.clock.nowMs,end=now+cost[k]*MINUTE
 if(!working(w,a)||a[k]||end>=closeAt||end>=(nextEvent(w.clock)?.atMs??Infinity))return false
 if(district[k]&&district[k]!==w.where)return false
 const near=(key,r)=>preview||Math.hypot(...points[key].map((x,i)=>x-w.watch.pos[i]))<=r
 if(k==='book'&&!near('duty',5)||['ink','covered'].includes(k)&&!near('inn',6)||k==='worker'&&!near('bar',6))return false
 if(k in lines){
  const id=lines[k][0],p=get(w,id)
  if(!p||placeOf(w,p)!==w.where)return false
  if(id==='grace'&&(now<at(11)||end>=at(21)&&now<at(8,10,1)))return false
 }
 const both=a.host&&a.worker,ready=both&&freeToAct(a)
 switch(k){
  case 'host':return true
  case 'worker':return hours.some(([l,r])=>now>=l&&end<r)
  case 'apron':return !!w.act.pledge&&!w.act.breached&&['desk','east'].includes(w.where)&&(w.where!=='desk'||end<at(10,50))
  case 'coin':return !!(a.apron&&a.host)
  case 'ferry':return !!a.host
  case 'slip':return !!a.host&&now>=at(8,10,1)
  case 'foreman':return !!a.slip
  case 'book':return ready&&!a.ink&&now>=at(8,10,Math.floor(now/86400000))&&end<at(18,0,Math.floor(now/86400000))
  case 'ink':return !!(ready&&!a.book&&prepare(w)&&(end<at(21)||now>=at(8,10,1)))
  case 'back':return !!(ready&&(a.book||a.ink))
  case 'sent':return !!(ready&&a.back&&!a.foreman&&dueReply(end))
  case 'correct':return !!(ready&&a.back&&(a.foreman||a.reply)&&dueReply(end))
  case 'promise':return !!ready&&end<lastSeat
  case 'covered':return !!a.promise&&now>=supper&&now<lastSeat
 }
 return false
}
const pending=a=>a.correct&&!a.signed||a.sent&&!a.reply
function note(w,ms,text){w.events.push({turn:w.turn,time:stamp(ms),text})}
export function resolveTable(w,events=[]){
 // Pulse delivery and long skips share the same receipt. Persist each exactly once.
 const a=recordOf(w)
 if(!a||a.end||a.branch!==w.work.branchId)return
 const now=w.clock.nowMs,when=awaiting(a)
 if(when&&when<=now){
  const k=a.correct?'signed':'reply'
  a[k]=when
  events.push({kind:'tableReply',atMs:when})
  note(w,when,echoes[k])
  const worker=get(w,'r139')
  if(!w.touched.includes(worker.id))w.touched.push(worker.id)
  worker.score+=2
  if(k==='signed')worker.trust=Math.min(5,worker.trust+1)
 }
 if(now>=closeAt){
  a.end=closeAt
  events.push({kind:'tableEnd',atMs:closeAt})
  const result=afterTable(a)
  note(w,closeAt,results[result])
  const keeper=get(w,'grace')
  if(result==='paid'){
   // They can now call on one another for work. Relations are contact
   // edges only. No facts, private statements or signatures are copied.
   const worker=get(w,'r139')
   for(const [p,q] of [[keeper,worker],[worker,keeper]]){
    p.relations=[q.id,...p.relations.filter(id=>id!==q.id)]
   }
  }
  if(result==='missed')keeper.trust=Math.max(-5,keeper.trust-1)
  if(result==='paid'||result==='helped')keeper.trust=Math.min(5,keeper.trust+1)
 }
}
function warning(w,k){
 if(k==='sent'&&w.clock.nowMs+14*MINUTE>=lastSeat)return '她读完这封信，就来不及再收第二封了。若她退回，需要立刻决定是否由我收桌。'
 return guards[k]??''
}
const guards={sent:'这封信只说退了钱。克莱尔得自己决定是否接受。等她回信后再谈。',correct:'更正信交给原来两家店。克莱尔仍可拒绝。答应后就不能另抢她的晚班。',promise:'三十日 19:45 至 20:18 前到酒馆，留出十二分钟。答应后这晚的收桌由我负责。'}
export function friendsMenu(w){
 const a=recordOf(w)
 if(!working(w,a))return []
 return Object.keys(cost).filter(k=>open(w,a,k,true)).map(k=>({op:k,minutes:cost[k],id:lines[k]?.[0]??'',q:lines[k]?.[2]??'',risk:warning(w,k)}))
}
export async function askFriends(w,op,settle,touch){
 const a=recordOf(w)
 if(!Object.hasOwn(cost,op)||!open(w,a,op))throw Error('时辰或地点变了。请翻开手记，看看谁还在当班。')
 // A missing or forgotten interview cannot be fabricated from the text box.
 const line=lines[op]
 const start=w.clock.nowMs
 const reaction=op==='host'&&a.worker?'格蕾丝以为这件事早已了结。克莱尔说，那两家店一直没人去解释。':echoes[op]
 if(cost[op])await settle(w,start+cost[op]*MINUTE)
 if(op==='ink'){
  w.act.ink--
  touch(w)
 }
 a[op]=w.clock.nowMs
 if(line){
  const [id,,q,answer]=line,p=get(w,id)
  if(!w.touched.includes(id))w.touched.push(id)
  p.score+=1
  w.chat.push({id,name:p.name,q,a:answer,source:'old-friends',exchange:op,time:stamp(a[op]),turn:w.turn,event:reaction})
 }
 note(w,a[op],reaction||deeds[op])
 return w
}
export function tableHorizon(w,before){
 const a=recordOf(w),now=w.clock.nowMs
 if(!isShift(w)||!a||a.end)return
 if(pending(a))before('tableReply',awaiting(a),'克莱尔的回信','她看完了纸，才会决定肯不肯接这班。')
 if(!a.worker){
  for(const [start] of hours)if(start>now){before('tableWorker',start,'克莱尔回到酒馆后柜','她已经吃完这顿饭，现在可以当面问她。');break}
 }
 if(!a.host)before('tableHost',at(11),'酒馆开门','格蕾丝回到北堤酒馆，能谈借桌的事了。')
 if(a.promise&&!a.covered){
  before('tableSupper',supper,'夜校散课','去北堤酒馆，留下十二分钟擦桌收碗。')
  before('tableLast',lastSeat-5*MINUTE,'离收桌只剩五分钟','现在还来得及回酒馆帮忙。')
 }
 before('tableEnd',closeAt,'夜校晚饭','翻开调查手记，看看最后一张桌留给了谁。')
}
export function tableSlots(w,add){
 const a=recordOf(w)
 if(!a||a.end)return
 if(!a.host)add('tableHost',at(11),'酒馆开门','inn',0,'格蕾丝回到北堤酒馆，能谈借桌的事了。',false)
 if(!a.worker)for(const [start] of hours)if(start>w.clock.nowMs){add('tableWorker',start,'克莱尔回到后柜','inn',0,'等她吃完再问。',false);break}
 if(pending(a))add('tableReply',awaiting(a),'克莱尔回信','',0,'等到她答复再作打算。',false)
 if(a.promise&&!a.covered)add('tableSupper',supper,'夜校散课','inn',0,'到酒馆收桌。',false)
 add('tableEnd',closeAt,'夜校晚饭','inn',a.promise&&!a.covered?12:0,'只借到桌，没有人收碗，夜校就开不了饭。',!a.signed&&!a.covered)
}
export function tableNext(w,a){
 const now=w.clock.nowMs
 const goal=(text,place='inn',who='',op='')=>({text,place,who,op})
 const ask=(text)=>goal(text,'inn','grace','host')
 if(!a)return ask('到北堤酒馆问掌柜。克莱尔在后柜，头两天 12:50 至 18:00、18:10 至 21:10 当班。')
 if(a.end)return goal(results[afterTable(a)])
 if(a.signed)return goal('克莱尔已接下有薪晚班。三十日 20:30 后来看结果。')
 if(a.covered)return goal('碗洗好了。三十日 20:30 后，翻手记看夜校的回信。')
 if(pending(a))return goal('信已送到后柜。等她自己看完。按 C 可以拨表。')
 if(a.promise)return now<lastSeat?goal('三十日 19:45 起回酒馆。20:18 前开始收桌，干完要十二分钟。','inn','','covered'):goal('已经赶不上收桌了。20:30 看酒馆的回信。')
 if(now+MINUTE>=lastSeat)return goal('这个时辰已没人来得及接班。20:30 去看酒馆的回信。')
 if(!a.host&&now>=at(21)&&now<at(8,10,1))return ask('酒馆已打烊。明早八点十分再来找格蕾丝。')
 if(!a.host)return ask(now<at(11)?'酒馆十一点开门。按 C 等开门，再去北堤问格蕾丝。':'北堤酒馆的格蕾丝愿意借桌。问她还缺什么。')
 if(!a.worker)return goal(onDuty(w)?'到酒馆后柜问克莱尔本人。别把掌柜的话当作她的答复。':'克莱尔头两天 12:50 上工，18:00 歇十分钟。按 C 看她何时回到后柜。','inn','r139','worker')
 if(now+7*MINUTE>=lastSeat)return ask('已经来不及写信。要帮忙，趁现在跟格蕾丝说好，再按 J 收桌。')
 if(a.reply)return ask('她退回了只谈补钱的信。请格蕾丝把错扣的原因也写清楚，或由我亲自收桌。')
 if(!a.book&&!a.ink){
  const late=now>=at(17,48,1)
  if(late&&!prepare(w))return ask('公账柜台已来不及，维尔也没法再写。问问格蕾丝，我能不能留下收桌。')
  if(now>=at(17,48)&&now<at(8,10,1))return goal('今晚来不及抄账了。明早 08:10 再到档案馆，或趁酒馆开着去查副联。','desk','','book')
  return goal(late?'公账柜台来不及了。在酒馆按 B 提前拆阅副联，或当面答应替夜校收桌。':'回档案馆花十二分钟查公账，或留在酒馆按 B 改拆阅时间。也可自己收桌。',late?'inn':'desk',late?'grace':'','book')
 }
 if(!a.back)return goal('把手里的凭单翻过来，找另一笔相同的汤钱。',w.where,'','back')
 if(a.foreman)return ask('把那两张只写了一半的纸拿给格蕾丝看，请她向当年那两家店改口。')
 if(a.slip)return goal('去旧井问斯坦交的是哪一面，或先回酒馆给格蕾丝看收据。','mine','stan','foreman')
 return ask('找格蕾丝谈谈收据。三十日起还可以问她，矿难那晚写给领班的纸有没有背面。')
}
export function tableTask(w,add){
 const a=recordOf(w)
 if(!a&&!availableTable(w))return
 const r=tableNext(w,a),lost=['missed','declined','shut'].includes(afterTable(a))
 add(a?'J':'G','table','谁来收最后一张桌？',a?.end?lost?'lost':'done':'open',{
  source:'北堤酒馆 · 夜校借桌的告示',why:'老海员伊夫琳为夜校借到了桌子。掌柜格蕾丝说，克莱尔退回了排班纸。三十日晚谁肯来收桌？',
  next:r.text,end:a?closeAt:lastOffer,place:r.place,who:r.who,people:['grace','r139',...a?.slip?['stan']:[],...a?['r088']:[]],
  action:a?'friends':'accept',cost:a?'交谈一到两分钟。手抄公账和收桌各十二分钟。':'接下后仍可选做法。错过不影响点名。'})
}
export function tableChapter(w,put){
 const a=recordOf(w)
 if(!a?.host||!a.worker)return
 const sealed=!!(a.ink||a.book||a.promise||a.end)
 const allowed=open(w,a,'ink',true)
 const echo=a.ink?'封签已经松了。凭单上的文字没有变。':a.book?'我已经手抄了一份公账。':sealed?'这张副联不用再动了。':w.where!=='inn'?'拆阅日写在酒馆的封签上，得先到北堤酒馆。':w.clock.nowMs+2*MINUTE>=at(21)&&w.clock.nowMs<at(8,10,1)?'酒馆已打烊。明早八点十分再来找格蕾丝。':!prepare(w)?'没有可用的墨，或维尔不肯再写。可以回馆手抄，或自己收桌。':'桌子可以借，工时和名声还得当面谈。'
 put('table','table','酒馆副联 · 拆阅日',sealed?'sealed':allowed?'write':'locked','拆阅日　31 日 08:10 → 本班','两人都提过同一笔汤钱，酒馆副联的拆阅日期还没干。','赶在夜校散课前看清账目，省去回馆抄账。','只改封签。克莱尔要不要接班，仍由她自己决定。','1 滴墨 · 2 分钟 · 可能引起注意',echo,allowed?'table':'')
}
