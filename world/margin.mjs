import {at,MINUTE,nextEvent} from './schedule.mjs'
import {formatTime,hhmm} from './clock.mjs'
import {record,placeOf,memory} from './evolution.mjs'
import {hash} from './citizens.mjs'
import {openFirstShifts} from './agency.mjs'
import {askHearing,offerHearing,hearingPage,hearingResult,evidence} from './hearing.mjs'

// Each consignment and the dispute at the other end are simultaneous.
// Only changing the consignment's destination can put them in one place.
const cases=[
 {opens:at(9,21),bell:at(17,30),paper:'铅字印样',desk:'hall',clerk:'howe',street:'market',worker:'nora',
  threat:'报馆要扣诺拉的重排钱',levy:3,clue:'纸没沾水，空着的签收栏却慢慢浮出一枚湿指印。',reply:'他们要我赔那枚铅字。我连装它的那个格子都没碰过。'},
 {opens:at(8,10,1),bell:at(15,30,1),paper:'雾航测标图',desk:'mine',clerk:'ida',street:'pier',worker:'ada',
  threat:'救生艇搁了浅，阿黛尔要赔复测的船钱',levy:5,clue:'两条水线之间，湿指印一寸寸朝岸上挪。',reply:'船上的人还在雾里。现在叫我签字认错，我不签。'},
 {opens:at(10,0,2),bell:at(20,30,2),paper:'试铃封套',desk:'chapel',clerk:'hermann',street:'gate',worker:'otto',
  threat:'工头想扣奥托停炉试铃的工钱',levy:4,clue:'蜡缝里渗出水珠。维尔把封套拢在掌中，没让门外那声「到」钻进去。',reply:'听见有人在管子里敲，我还能把火再添上去？'}
]
const places={hall:'市政厅',market:'梨市',mine:'旧矿区',pier:'北堤码头',chapel:'圣维尔堂',gate:'工厂侧门'}
// A rubbing gives a lead, never proof. The paper must be sought on site.
const rubbings=[
 {where:'post',place:'邮局门前',hint:'包纸上压着一串反字。去邮局门前查被退回的字盘清单。',finding:'退盘单先于排版，坏字早就退了'},
 {where:'hall',place:'市政厅',hint:'航标号后有一道刮痕。去市政厅找雾航换标的告示。',finding:'换标告示盖印晚于出航'},
 {where:'inn',place:'北堤酒馆',hint:'印痕里夹了煤灰。去北堤酒馆找那张锅炉修理发票。',finding:'修理发票注明停炉试铃'}
]
const person=(w,id)=>w.people.find(p=>p.id===id)
const first=(w,id)=>person(w,id).name.split('·')[0]
const valid=w=>w.clock.branchId===w.work.branchId&&(!w.margin||w.margin.branch===w.work.branchId)
const fail=msg=>{throw Error(msg)}
const has=(w,p,key)=>p.known.includes(key)&&memory(w,p.id).some(r=>r.object===key&&r.branchId===w.work.branchId&&
 r.status==='confirmed'&&r.timeScope==='current'&&p.memory.some(t=>{
  const c=w.work.chapters[r.order-1]
  return t.id===r.id&&t.key===key&&t.chapterId===r.chapterId&&t.channel===r.action&&
   Number.isInteger(t.turn)&&t.turn>=0&&t.turn<=w.turn&&c?.id===r.chapterId&&c.id==='beat-'+t.turn+'-'+c.order&&
   c.povOverride===p.id&&c.branchId===w.work.branchId&&c.content===r.sourceQuote&&c.content.endsWith('：'+r.value)
 }))
export {has as hasMarginReceipt}
const destination=(s,c)=>s.diverted?c.street:c.desk
const editions=['','第一版 · 两处钟声','第二版 · 有人先走一步','第三版 · 谁握着笔']
const slip=(w,title,text)=>{
 const time=formatTime(w.clock.nowMs)
 w.margin.history.push({time,title,text})
}
export function beginMargin(w,edition){
 if(![1,2,3,4].includes(edition))fail('缺少有效的页边版本。')
 const index=cases.findIndex(c=>w.clock.nowMs<c.bell)
 if(index<0||w.margin||!valid(w))fail('这卷的页边已经干了。')
 const s=w.margin={branch:w.work.branchId,edition,index,rounds:[],history:[],attention:0,diverted:false}
 w.clock.marginAtMs=cases[index].bell
 if(edition===4){
  openFirstShifts(w)
  slip(w,'梨市来的半张校样','诺拉在同一行字下面画了两个圈。一个圈是新墨，一个圈里，写着她父亲的名字。林的借阅单也到了，按 R 可以当面核号。')
  return s
 }
 slip(w,'维尔的铅笔字','我写了两处地名。只有一处的墨还没干。若把纸送到另一头，我也许能赶上两件事。')
 return s
}
function choices(w){
 if(w.verdict||!valid(w))return []
 const s=w.margin,now=w.clock.nowMs
 if(!s)return now<cases.at(-1).bell?[3,2,1].map(i=>({id:'v'+i,label:editions[i],minutes:0})):[]
 const c=cases[s.index]
 if(!c||now<c.opens||now>=c.bell)return []
 const list=[]
 const offer=(id,label,minutes)=>{
  if(now+minutes*MINUTE<Math.min(c.bell,nextEvent(w.clock)?.atMs??Infinity))list.push({id,label,minutes})
 }
 if(s.edition===4)offerHearing(w,c,offer,has)
 const barred=s.edition>=3&&(s.attention>=2||s.surrendered)
 if(!barred&&!s.diverted&&w.act.ink>0)offer('divert','改送'+places[c.street]+'  ·  一滴墨，2 分钟',2)
 if(s.edition>=2&&!s.used&&!s.asked&&!s.diverted&&w.where==='desk'&&placeOf(w,person(w,'lin'))==='desk')
  offer('ask','请林寄保函  ·  4 分钟，可能被拒',4)
 if(s.edition>=3){
  if(!barred&&!s.peeked&&!s.sent)offer('peek',s.ward?'拓读纸背  ·  1 分钟，消耗净线':'拓读纸背  ·  1 分钟，沾盐',1)
  if(!barred&&!s.used&&!s.ward&&w.where==='chapel')offer('ward','净线挡一次盐  ·  烧保函，4 分钟',4)
  if(s.peeked&&!s.sent&&w.where===rubbings[s.index].where)offer('send','核对实物并寄给本人  ·  3 分钟',3)
  if(s.attention>=2&&s.index>s.refusalIndex&&!s.pledged){
   offer('yield','交还页边笔权  ·  本卷余下停写，1 分钟',1)
   const keeper=person(w,'hermann')
   if(s.index===2&&w.sawBell&&keeper.asked.includes('答应点名')&&w.where==='chapel'&&
      placeOf(w,keeper)===w.where&&w.act.ink>0&&!s.diverted)
    offer('pledge','守钟人见证改送厂门 · 1 墨 4 分钟，留代答',4)
  }
 }
 return list
}
export function touch(w){
 const s=w.margin
 if(s.ward){
  s.ward=false
  slip(w,'白线裂开了',s.capeWard?'奥珀尔缠在纸上的线替这一笔挡了盐。':'替这一笔挡了盐。空保函已经烧掉，下一回，线不会再替我断了。')
  delete s.capeWard
  return
 }
 s.attention++
 if(s.edition>=3&&s.attention>=2){
  s.refusalIndex=s.index
  slip(w,'维尔合上了页边','「书外的那一位，刚才替我答到的是你，还是水里的东西？这支笔，我不能再借给你了。」')
 }
}
function signature(w,list){
 const s=w.margin
 const extra=s?.edition===4?[w.agency?.ledger?.seats[s.index],s.request?.kind]:[]
 return 'edge-'+hash(JSON.stringify([w.work.branchId,w.turn,w.where,w.act.ink,s?.edition,s?.index,s?.history.length,list.map(a=>a.id),...extra])).toString(36)
}
export async function playMargin(w,m,settle){
 const list=choices(w)
 const move=list.find(a=>a.id===m.op)
 if(!move||m.stamp!==signature(w,list))fail('页边的字样已变，请重新看看。')
 if(!w.margin){beginMargin(w,Number(move.id[1]));return w}
 const s=w.margin,c=cases[s.index]
 await settle(w,w.clock.nowMs+move.minutes*MINUTE)
 if(['joint','strip','sound'].includes(move.id)){
  askHearing(w,c,move.id,has,slip)
 }else if(move.id==='divert'){
  w.act.ink--
  s.diverted=true
  slip(w,'改了收件处',c.paper+'从'+places[c.desk]+'改送'+places[c.street]+'。用去一滴墨。人肯不肯帮忙，纸上没有写。')
  touch(w)
 }else if(move.id==='ask'){
  const lin=person(w,'lin')
  s.asked=true
  const owed=w.agency?.ledger?.cases.some(r=>r.applicant===lin.id&&r.missed&&!r.closed)
  const alerted=has(w,lin,'margin-salt')
  const upset=lin.trust<0||owed||alerted
  const full=has(w,lin,'testimony')
  s.bond=upset?0:full?c.levy:Math.min(2,c.levy)
  if(s.bond)s.used=true
  const reason=owed?'「我自己的借阅单还压在您那儿，今天我不签。」':alerted?'「改址联上的印子会动。这样的纸，我不敢签。」':upset?'「这一次，请您另找人吧。」':
   full?'「您肯把那笔账交给我核，这一回，我敢签全额。」':'「我没跟您对过账，只敢担两便士。」'
  slip(w,s.bond?'林把保函塞进信封':'林推回了纸',reason+(s.bond?'寄往'+places[c.street]+'，最高抵'+s.bond+'便士。本卷唯一的保函已寄出，不能收回。':''))
  record(w,'lin',s.bond?'我给'+first(w,c.worker)+'寄了保函，最高担保'+s.bond+'便士。':'我把保函退回给了维尔。','margin-letter-'+s.index,null,'在场')
 }else if(move.id==='peek'){
  s.peeked=true
  slip(w,'擦出的压痕',rubbings[s.index].hint+'纸背的东西，还不能拿去当证据。')
  touch(w)
 }else if(move.id==='send'){
  s.sent=true
  const proof=rubbings[s.index]
  record(w,c.worker,'维尔寄来的誊件上写着，'+proof.finding+'。','margin-proof-'+s.index,null,'便条送达')
  slip(w,'寄出誊件',proof.finding+'。誊件交给了'+first(w,c.worker)+'。要不要拿去争工钱，由本人决定。')
 }else if(move.id==='ward'){
  s.used=true
  s.ward=true
  s.burned=true
  slip(w,'圣维尔堂 · 洗线','维尔把空保函烧成灰，蘸水洗过线结。下一次拓读或改送可以避开盐印，已经留下的印子洗不掉。')
 }else if(move.id==='yield'){
  s.attention--
  s.surrendered=true
  slip(w,'把笔放回他手心','维尔掐断了湿线。那道抢答声退了下去。他允许你继续看。本卷余下的页边归他，过去的墨和损失都留着。')
 }else if(move.id==='pledge'){
  // A narrow exception witnessed in person. Neither a new invitation
  // nor a way to wipe out the earlier counter-signature.
  s.pledged=true
  s.diverted=true
  w.act.ink--
  record(w,'hermann','我亲自在场，看着维尔把试铃封套的收件处改到厂门。','margin-pledge',null,'在场')
  slip(w,'赫尔曼把手按在纸上','「只许改送厂门，名字留白。」维尔点头写完最后一笔。用了整整四分钟和一滴墨。湿线仍连着回条，今晚再也压不住那声代答了。')
 }
 return w
}

// This is a real delivered warning, not knowledge of the player's itinerary.
// The addressee may use it later, but only to contest their own charge.
function actAlone(w,c,worker,loss){
 const s=w.margin
 if(s.edition<2||!loss)return {saving:0}
 const warning=s.index===1?'margin-type-slip':s.index===2?'margin-sounding':''
 const pressure=worker.nature[2]+worker.trust*8+Math.min(12,worker.dutyAccount?.lostPence??0)
 if(s.edition===3&&s.sent&&has(w,worker,'margin-proof-'+s.index)){
  if(pressure>=40){
   slip(w,'工钱联的背面',first(w,c.worker)+'自己找了经手人，把誊件压在账上，划掉了余下的扣款。')
   return {saving:loss,initiative:'petition'}
  }
  slip(w,'原封退回',first(w,c.worker)+'收下了纸，却怕得罪管账的人，没拿去申诉。')
 }
 const canUse=warning&&has(w,worker,warning)&&pressure>=50
 const saving=canUse?Math.min(loss,s.index===1?3:2):0
 const petition=s.index===1?'阿黛尔拿反排的字样提出异议':'奥托拿测标时刻对上了停炉簿'
 if(saving){
  slip(w,'互助会异议联',petition+'，自己争回了'+saving+'便士。')
  return {saving,initiative:'contest'}
 }
 if(s.index<2&&pressure>=40){
  const to=s.index===0?'ada':'otto',key=s.index===0?'margin-type-slip':'margin-sounding'
  const msg=s.index===0?'诺拉给我寄了反排的铅字条，提醒我核对航标图的左右。':'阿黛尔给我寄了测标时刻，叫我对一对停炉钟。'
  record(w,worker.id,s.index===0?'我给阿黛尔寄了反排的铅字条。':'我给奥托寄了测标时刻。',key+'-sent',null,'在场')
  record(w,to,msg,key,null,'便条送达')
  slip(w,'夹在票根里的寄件联',first(w,worker.id)+'下工后自己寄了张便条，收件人是'+first(w,to)+'。我只看得见封皮。')
  return {saving:0,initiative:'warn'}
 }
 return {saving:0}
}
function settlePeople(w,c,seen,local){
 const s=w.margin
 const worker=person(w,c.worker),clerk=person(w,c.clerk)
 const cause=local?'维尔在场，请他们重算了账':s.diverted?'纸送到手里，'+first(w,c.worker)+'凭原件驳回扣款':''
 if(s.bond)record(w,worker.id,'我收到林的保函，最多能抵'+s.bond+'便士。','margin-bond-'+s.index,null,'便条送达')
 const bond=cause?0:s.bond||0
 const outstanding=cause?0:c.levy-bond
 const {saving,initiative}=s.edition===4?hearingResult(w,worker,outstanding,has,slip):actAlone(w,c,worker,outstanding)
 const loss=cause?0:c.levy-bond-saving
 worker.marginLoss=(worker.marginLoss??0)+loss
 if(local)worker.trust++
 const act=cause||[(bond?'保函抵了'+bond+'便士':''),(saving?'异议追回'+saving+'便士':''),
  loss?'少领了'+loss+'便士':'工钱保住了'].filter(Boolean).join('，')
 const office=s.diverted?'收件簿上留了白。':seen?'当着维尔的面封了件。':'把原件锁进了柜子，留下收件联。'
 record(w,worker.id,act+'。','margin-worker-'+s.index,null,'在场')
 record(w,clerk.id,office,'margin-office-'+s.index,null,'在场')
 return {act,office,loss,initiative,bond}
}

export function ringMargin(w){
 const s=w.margin,c=cases[s?.index]
 if(!s||!valid(w)||!c||w.clock.nowMs!==c.bell||w.verdict||w.clock.marginAtMs!==c.bell)fail('页边时刻与本卷不符。')
 const to=destination(s,c),seen=w.where===to,local=w.where===c.street
 const {act,office,loss,initiative,bond}=settlePeople(w,c,seen,local)
 const worker=first(w,c.worker)
 const risk=s.attention>=2
 if(s.edition>=2&&risk&&s.diverted&&!has(w,person(w,'lin'),'margin-salt')){
  record(w,'lin','我收到了退回的改址联，盐印在两张纸上同时挪动。','margin-salt',null,'便条送达')
  slip(w,'退件处的铅笔圈','改址联退到了档案馆。林用铅笔圈了一道盐印。再看时，印子在圈外。')
 }
 const verdict=seen?c.clue:'没在'+places[to]+'接件。回条只证明送到了，封里有什么，我没看见。'
 const evidence=(seen?'亲见':'回条')+' · '+c.paper
 slip(w,evidence,verdict)
 slip(w,worker+(local?'当面说':'的工钱联'),(local?'「'+c.reply+'」':'')+act+'。'+(s.bond&&!bond?'保函没有动用，寄出的那张已作废。':''))
 const result={index:s.index,atMs:c.bell,to,where:w.where,seen,local,diverted:s.diverted,loss,worker:c.worker,office,act}
 if(initiative)result.initiative=initiative
 if(bond)result.bond=bond
 if(s.index===2){
  // This can affect willingness alone. The archive, name, witness,
  // invitation and a hearing are still independently required.
  const quiet=s.edition===4&&initiative==='alarm'&&has(w,person(w,'edward'),'margin-quiet-bell')
  const watchman=person(w,'hermann')
  const extra=s.edition===4&&w.watch?.cape?.choice==='keeper'&&to==='chapel'&&
   placeOf(w,watchman)==='chapel'&&watchman.trust>=0&&has(w,watchman,'margin-cape-seal')
  if(extra){
   result.checked=true
   record(w,'edward','赫尔曼在试铃时亲手核对了蜡封，只送来一张验封回条。','margin-cape-checked',null,'便条送达')
   slip(w,'北口借还联 · 守钟人验封','赫尔曼守在圣维尔堂，工程师收到了验封回条。没人把号码念成人名。')
  }
  result.assurance=risk?-1:seen||quiet||extra?1:0
  if(quiet)result.notice=true
  const message=extra&&!seen&&!quiet&&!risk?'守钟人的回条上有他按的蜡纹。这封信我愿意听一听。':quiet&&!seen&&!risk?'我收到了锅炉房的停炉条。那时候炉子已经熄了，我得听听维尔怎么说。':result.assurance>0?'我收到了维尔亲手封的试铃封套，封蜡依旧完好。':risk?
   '我闭着嘴，试铃回条却先用我的声音答了到。':'只收到了试铃回条，封蜡待验。'
  record(w,'edward',message,'margin-bell',null,'便条送达')
  slip(w,'工程师退回的便条',message+(risk?'「我若开口，你能担保落在纸上的是我的声音吗？」':seen?'「这封蜡我认，今晚我会听你把话说完。」':''))
 }
 s.rounds.push(result)
 if(s.edition===4){
  if(s.request)result.request=s.request
  delete s.request
  delete s.tried
  delete s.noStrip
  delete s.needProof
 }
 s.index++
 s.diverted=false
 s.bond=0
 s.asked=false
 s.peeked=false
 s.sent=false
 if(cases[s.index])w.clock.marginAtMs=cases[s.index].bell
 else delete w.clock.marginAtMs
 w.events.push({turn:w.turn,time:formatTime(c.bell),text:evidence+'。'+worker+(loss?'少领了'+loss+'便士。':'保住了这笔工钱。')+'按 G 查看页边。'})
}
export function marginConfidence(w){
 if(!w.margin||!valid(w))return 0
 const r=w.margin.rounds.find(r=>r.index===2)
 if(!r||r.atMs>w.clock.nowMs||!has(w,person(w,'edward'),'margin-bell'))return 0
 if(!r.seen&&r.assurance>0&&(r.notice||r.checked)){
  const engineer=person(w,'edward')
  if(!(r.notice&&has(w,engineer,'margin-quiet-bell'))&&!(r.checked&&has(w,engineer,'margin-cape-checked')&&has(w,person(w,'hermann'),'margin-cape-seal')))return 0
 }
 return r.assurance
}
// The worker can tell the player about a petition. The counterfoil itself
// never contains this dialogue or authorises a remote interview.
export function marginInterview(w,id){
 const s=w.margin
 if(!s||!valid(w)||w.verdict)return
 const p=person(w,id)
 if(!p||placeOf(w,p)!==w.where)return
 if(id==='edward'&&has(w,p,'margin-bell')){
  const effect=marginConfidence(w)
  const bell=s.rounds.find(r=>r.index===2)
  if(effect>0&&bell?.checked&&!bell.seen&&!bell.notice)return ['您拿到守钟人的回条了？','他验过蜡。他没替我开口，这点我信他。']
  if(effect>0&&bell?.notice&&!bell.seen)return ['锅炉房的条子上写了什么？','火熄了，炉子凉了。我还是听见里面有人敲。你说，我怎么还能怪烧锅炉的人？']
  const reply=effect<0?'我把手贴在嘴上试了三遍。纸里还是有个人，比我先开口。':
   effect>0?'我摸过那圈蜡。我至少知道，从收件到封口，有个人一直守着。':'只见着一张回条。经了几双手？这上头可没写。'
  return ['您摸过试铃的封蜡吗？',reply+(w.act.survey?'那天您借图，知道避开那道折痕。我记得。':'')]
 }
 if(id==='lin'&&has(w,p,'margin-salt'))return ['退回来的改址联怎么了？','您看我画的圈。盐印就在圈里头，我一转身，它就到圈外头去了。您让我怎么敢在这纸上签字？']
 if(s.edition===4&&id==='ada'&&s.index===1&&has(w,p,'margin-tide-check'))
  return ['您也听见木板下那几声了？','头两下，我还当船钩碰了桩。等我探出头去，第三下就在我脚底下。别拿这事替我向船行讨钱。']
 if(id==='hermann'&&has(w,p,'margin-cape-seal'))return ['借还联上的数字该怎么念？','我只查蜡，不叫人。谁想拿个衣钩当人头数，让他自己去。']
 if(id==='opal'&&has(w,p,'margin-cape-wrap'))return ['没有名字也能收下借还联？','能回家就够了。若有人照着簿子念，谁能保证只有一个人答应？']
 if(s.edition===4&&s.index===1&&id==='howe'&&has(w,p,'margin-copy-1'))
  return ['有人会查到我领过告示吗？','签名就在存根上。我替你把那枚印章的钟点也抄全了。往后可别说我动过原簿。']
 if(s.edition===4&&s.index===2&&id==='grace'&&has(w,p,'margin-copy-2'))
  return ['发票原件还在您这儿？','你签字取走的是副本。我还指着原票找那几位修理工讨饭钱呢。']
 if(s.edition===4&&s.index===2&&id==='otto'&&has(w,p,'margin-furnace-check'))
  return ['最后那一下，你听得真切吗？','我数到二，手都离开了阀门。第三下，是从铜皮里头透出来的。']
 if(s.edition===4&&s.index===2&&id==='otto'&&has(w,p,'margin-sounding')&&evidence(w,has)&&!has(w,p,'margin-sounding-seal')&&!has(w,p,'margin-proof-2'))
  return ['码头送来的时刻条，够用吗？','出纳回了炉号。跟时刻条一对，停炉的事我能作证了。']
 if(s.edition===4&&id==='otto'&&s.index===2&&has(w,p,'margin-sounding')&&!has(w,p,'margin-sounding-seal'))
  return ['码头送来的时刻条，够用吗？',has(w,p,'margin-proof-2')?'钟点我对过了，发票写的是停炉试铃。只等我自己下决心。':'纸上只有个钟点。我得拿它对上值房的炉号回条，或者对上酒馆那张修理发票。光这张纸，我可不签。']
 const r=s.rounds.find(r=>r.worker===id&&r.atMs<=w.clock.nowMs)
 if(!r||!has(w,p,'margin-worker-'+r.index))return
 const question='那张'+cases[r.index].paper+'，后来怎么算的钱？'
 const last=r.loss?'还是少了'+r.loss+'便士。':'那笔工钱一文也没少。'
 if(s.edition===4){
  if(id==='nora'&&has(w,p,'margin-yard-trace'))return ['四一三是船位号？','爹刻的三，底下带一小道钩。'+(has(w,p,'margin-rubbing-match')?'您说退信上也有。':'')+'先别把他的名字写在公文里。']
  if(id==='ada'&&r.initiative==='sounding')return [question,'复测那一趟我拿副联抵了。给奥托的是张便条，炉号得请他自己核。'+last]
  if(r.initiative==='filed')return [question,'原联锁进柜里了，签名是我自己写的。'+last]
  if(r.initiative==='alarm')return [question,'我把停炉的钟点寄给工程师了。试铃那会儿，炉里根本没火。'+last]
  if(r.initiative==='warn')return [question,(id==='nora'?'我把字样寄给码头的人了。我爹那一版，还有人肯替他查吗？':'我把时刻寄给奥托了。我拿什么跟他们争船费？')+last]
 }
 const saved=cases[r.index].levy-(r.bond||0)-r.loss
 const voice=r.initiative==='warn'?(id==='nora'?'我把反排的那行字剪下来，寄给阿黛尔了。可轮到我自己，':'我把时刻抄给了奥托。他要能用上，谁少挨一次罚也好。我自己') :
  r.initiative==='contest'?(id==='ada'?'我把诺拉寄来的反字摊在账房面前，':'我拿阿黛尔的测标时刻对了停炉簿，')+'争回了'+saved+'便士。':
  r.initiative==='petition'?'您寄的誊件我看懂了。趁管账的还没走，我自己找他去了。':
  r.bond?'林签的保函，替我抵了'+r.bond+'便士。':r.local?'您那时在场，他们才肯从头算。':r.diverted?'纸竟直接送到我手上。我拿去给他们看。':'我连那张纸都没摸到。'
 return [question,voice+last]
}

function closingNote(w){
 const s=w.margin,r=s.rounds.at(-1)
 const sum=s.rounds.reduce((n,x)=>n+x.loss,0)
 const position=r.assurance<0?'代答声让工程师起了戒心。':r.assurance>0?r.checked&&!r.seen&&!r.notice?'守钟人的回条让工程师肯多听一句。':r.notice&&!r.seen?'停炉条让工程师肯多听一句。':'维尔验过封蜡，工程师肯多听一句。':'工程师只收到了回条。'
 let outcome='纪念点名还没有结束。'
 if(w.verdict)outcome=w.missedHearing?'维尔错过了主持的钟点。':!w.invited?'请柬没有送到。':!w.verdict.proof?'旧案的凭据还没凑齐。':!w.signed.length?'无人为账目联署。':w.verdict.responds?'他最后亲口应了声。':'他最终还是没开口。'
 return position+outcome+'这几笔交接里，工钱和船费共损失'+sum+'便士。'
}
export function marginBoundary(w){
 const s=w.margin,c=cases[s?.index]
 return c&&valid(w)?{name:c.paper+'交接',detail:'在'+places[destination(s,c)]+'交接。'+places[c.street]+'的争执也在此刻。停表时维尔还在原地，赶路请用街图。'}:null
}
export function hearingCall(w,travel){
 const s=w.margin,c=cases[s?.index]
 if(s?.edition!==4||!valid(w)||!c||w.clock.nowMs<c.opens||s.request||
    s.tried&&!s.needProof||w.agency?.ledger?.seats[s.index])return
 const end=Math.min(c.bell,at(18,0,s.index))
 if(travel){
  const minutes=Math.max(0,travel(c.street))
  return {atMs:end-(7+Math.max(1,minutes))*MINUTE,name:places[c.street]+' · 复查将截止',
   detail:'路上约 '+minutes+' 分钟。问'+first(w,c.worker)+'是否签字要六分钟，须在 '+hhmm(end)+' 前办完。'+
    (end<c.bell?'错过复查仍能在试铃前另封警讯。':'留在原地，就只能看见这里的事。')}
 }
 return {atMs:end-8*MINUTE,name:places[c.street]+' · 申复将截止',
  detail:'去现场至多一分钟。问'+first(w,c.worker)+'是否具名要六分钟，须在 '+hhmm(end)+' 前办完。'+
   (end<c.bell?'错过这席仍能在试铃前另封警讯。':'留在这里会按此处的见闻结算。')}
}
export function marginView(w,deadline){
 const s=w.margin,now=w.clock.nowMs
 const list=choices(w),actions=list.map(({id,label})=>({id,label}))
 const base={edition:s?.edition??0,history:valid(w)?structuredClone(s?.history??[]):[],stamp:signature(w,list),actions,clock:'',warning:'',closed:false}
 if(!valid(w)||w.verdict||s&&!cases[s.index]||!s&&!list.length){
  return {...base,closed:true,heading:'墨已经干了',body:s?.rounds.length&&valid(w)?closingNote(w):'这卷已过交接时刻。',hint:w.verdict?'翻看回执，纸上留下了每一次交接的时刻。':'去找收过件的人，当面听听他们怎么说。'}
 }
 if(!s)return {...base,heading:'同一刻，两处有人喊我',clock:'本卷选定后生效',body:'《未定稿》的页边多了一张寄单。纸送去一处，另一处有人要丢掉工钱。我只有一双脚。你能改动纸的去处，却不能替我作证。',hint:'第三版含全部规则。前两版供对照。三版都与主线共用余墨，另开新卷才可重选。'}
 const c=cases[s.index]
 if(now<c.opens)return {...base,heading:'纸背慢慢干了',clock:formatTime(c.opens)+' 再看',body:'送件的脚步远了。下一张寄单上，只有几道浅浅的压痕。等字迹浮起来再动笔。',hint:'新寄单还没送来。可照常查访或翻阅前情。'}
 const due=hhmm(c.bell),to=destination(s,c)
 const barred=s.edition>=3&&(s.attention>=2||s.surrendered)
 const writing=list.some(item=>item.id==='divert')
 const aid=s.edition<2?'':s.bond?(writing?'改送或亲往':'亲往')+'会让保函作废。':s.burned?'空保函已烧。':s.used?'本卷保函已用。':s.asked?'林今天谢绝了。':s.diverted?'':s.edition===3&&!barred?'空保函仅一张，可在档案馆托林，或在圣维尔堂净线。':'可到档案馆托林寄保函。'
 const help=s.diverted?'原件已改送，可用来保工钱。':writing?'到争执现场或改送原件能保工钱。':'亲赴争执现场仍能保工钱。'
 const body=c.paper+'送往'+places[to]+'。同一刻，'+places[c.street]+'那边，'+c.threat+'，共'+c.levy+'便士。亲到交接处才能验封。'+help+aid
 let hint=s.attention>=2?'纸里已有了第二道嗓音。试铃时若有人先开口，工程师恐怕不肯作证。':'第二次改送会招来代答声。'+(s.diverted?'这次已改过一笔。':!w.act.ink?'墨已用尽。':!list.some(a=>a.id==='divert')?'眼下赶不及落笔。':'用街图赶路，怀表能等到交接。')
 if(s.edition>=3){
  const risk=s.surrendered?'笔已归还，只能查访。':s.pledged?'封套改送厂门，代答声仍在。工程师可能会沉默。':s.attention>=2?
   s.index>s.refusalIndex?'还笔能压住代答。'+(s.index===2&&w.act.ink?'或到圣维尔堂请守钟人见证改送，代答会留下。':'维尔拒绝再写。'):s.index===2?'维尔合书。已来不及阻止试铃时的代答声。':'维尔合书。等下张寄单来时，还可交还笔权。':
   s.ward?'净线可替下一笔挡盐。':s.attention===1?'已有盐印，再拓读或改送会招来代答，维尔将合书。':'拓读或改送会沾盐。第二道印会引来代答声。'
  hint=risk+(s.peeked&&!s.sent?'去'+rubbings[s.index].place+'核对实物。':s.sent?'誊件已寄出。':s.index===2&&s.attention===1&&!s.surrendered?'今晚再沾盐就来不及还笔了。':'')
 }
 const warning=deadline?.atMs>=c.bell?due+' 交接会自行结算    ·    G 查看支线（可选）':''
 const page={...base,heading:c.paper+' · '+places[to],clock:due+' 交接  /  余墨 '+w.act.ink+' 滴',body,hint,warning}
 return s.edition===4?hearingPage(w,c,page,has):page
}
