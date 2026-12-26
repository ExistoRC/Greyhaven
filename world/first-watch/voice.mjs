import {z} from 'zod'
import {network} from '../../social-core/ward-time.mjs'
import grid from '../wards/grid.json' with {type:'json'}
import {at,MINUTE,nextEvent} from '../schedule.mjs'
import {PIT,PUMP,REFUGE} from '../cape.mjs'
import {lanes,points} from '../wards/routine.mjs'
import {resolve} from '../ending.mjs'
import {placeOf} from '../evolution.mjs'
import {streetZone} from '../wards/presence.mjs'
import {isShift,get,leaf,sight,stamp,visitDone} from './records.mjs'
import {stampKeys,entry,shiftEnd,castOff,launch,cabinet,trialStart,trialEnd,roll,risk,direction,votes,hasCopy,wallTest,officeOutcome} from './voice-ledger.mjs'

const choices={chart:['mine','pump','unsure'],joel:['open','quiet'],test:['wall','tube','unsure'],begin:['private','public'],finish:votes}
const near=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
const spots={desk:points.duty,counter:points.stamp,south:PIT.STOP,north:PUMP.STOP,shed:REFUGE.STOP}
const names={desk:'档案馆 · 窗边',counter:'邮电所 · 分拣窗',south:'鸦嘴井 · 南侧管夹',north:'六号泵站 · 北口',shed:'北堤 · 救生棚东门'}
const locations={desk:'desk',counter:'counter',south:'mine',north:'mine',shed:'pier'}
const costs={trace:1,counter:4,joel:3,chart:1,south:1,north:1,test:1,call:2,child:3,cade:2}
const road=network(grid,Object.fromEntries(Object.entries(spots).map(([k,p])=>[k,lanes.nearest(p)])))
const closable=w=>w.turn===7&&w.invited&&w.where==='desk'&&!w.lamp?.room&&!w.missedHearing
const inspectable=w=>w.turn===2&&w.visit?.status==='heard'&&w.act.delivery==='accepted'&&w.act.pledge&&!w.act.breached&&w.clock.nowMs+MINUTE<at(10,50)
const ready=w=>isShift(w)&&w.turn>=2&&!w.watch?.returns?.inside&&!w.lamp?.room
const early=w=>w.clock.nowMs<trialStart
const onTime=(now,mins,end)=>now+mins*MINUTE<end
const working=now=>now<at(18)||now>=trialStart&&now<castOff
const local=(w,k)=>near(w.watch.pos,spots[k])<=(k==='desk'?3.1:k==='counter'?2.9:1.65)&&streetZone(w.watch.pos)===streetZone(spots[k])
export const voiceInput=z.object({type:z.literal('voice'),op:z.enum([...stampKeys,'walk','wait','sync']),arg:z.string().max(12).default(''),x:z.number().min(-105).max(105),z:z.number().min(-110).max(105)}).strict()

function nextSite(w,a){
 if(w.turn===7)return w.invited?'desk':''
 const now=w.clock.nowMs
 if(!hasCopy(a)&&inspectable(w))return 'desk'
 if(early(w))return !a.joel&&now<at(18)?'counter':''
 if(!a.chart||now>=trialEnd)return ''
 const start=a.guess==='pump'?'north':'south'
 if(!a.north&&!a.south)return start
 if(!a.south)return 'south'
 if(!a.north)return 'north'
 if(!a.test)return local(w,'south')?'south':'north'
 if(!a.call&&now<shiftEnd)return local(w,'south')?'south':'north'
 if(a.call&&now<castOff){
  if(!a.child||a.joel&&!a.cade)return 'shed'
  if(!a.joel)return 'counter'
 }
 return ''
}
function available(w,a){
 const now=w.clock.nowMs
 if(!ready(w))return []
 if(w.turn===7)return !closable(w)?[]:!a.begin?['begin']:[...direction(w)&&!a.listen&&!a.pause?['listen']:[],...a.pause?[]:['pause'],'finish']
 const list=[]
 if(!hasCopy(a)&&inspectable(w)&&local(w,'desk')&&placeOf(w,get(w,'martha'))==='desk')list.push(a.borrow?'trace':'borrow')
 if(local(w,'counter')&&working(now)&&placeOf(w,get(w,'joel'))==='counter'){
  if(!hasCopy(a)&&onTime(now,4,shiftEnd))list.push('counter')
  if(hasCopy(a)&&!a.joel&&onTime(now,3,castOff))list.push('joel')
 }
 if(now>=trialStart&&now<trialEnd){
  if(!a.chart)list.push('chart')
  else {
   for(const side of ['south','north'])if(local(w,side)){
    if(!a[side])list.push(side)
    else if(wallTest(a)&&!a.test)list.push('test')
    else if(a.test&&!a.call&&onTime(now,2,shiftEnd))list.push('call')
   }
  }
 }
 if(a.call&&local(w,'shed')){
  if(!a.child&&now<launch)list.push('wait')
  if(!a.child&&now>=launch&&onTime(now,3,castOff))list.push('child')
  if(a.child&&!a.cade&&a.joel&&onTime(now,2,castOff))list.push('cade')
 }
 return list.filter(op=>{
  const end=now+(costs[op]??0)*MINUTE
  return end<nextEvent(w.clock).atMs&&(op!=='counter'&&op!=='joel'||working(end))&&(!['south','north','chart','test'].includes(op)||end<trialEnd)
 })
}
function destinations(w,a,target){
 const now=w.clock.nowMs,list=new Set()
 if(w.turn===7){if(w.invited)list.add('desk')}
 else{
  if(!hasCopy(a)&&inspectable(w))list.add('desk')
  if(!a.joel&&working(now)&&(hasCopy(a)?now<castOff:now<shiftEnd))list.add('counter')
  if(a.chart&&now<trialEnd&&(!a.test||!a.call&&now<shiftEnd)){list.add('south');list.add('north')}
  if(a.call&&now<castOff&&(!a.child||!a.cade&&a.joel))list.add('shed')
 }
 const rides=[]
 for(const k of list){
  const here=local(w,k),meters=here?0:road.meters(w.watch.pos,k)
  if(!Number.isFinite(meters))continue
  const minutes=here?0:Math.max(1,Math.ceil((meters/1.4+2)/60))
  const finish=now+minutes*MINUTE
  const cutoff=k==='desk'?w.turn===7?at(7,20,3):at(10,49):k==='counter'?now<trialStart?at(18):!hasCopy(a)?shiftEnd:castOff:k==='shed'?castOff:trialEnd
  rides.push({key:k,where:locations[k],name:names[k],x:spots[k][0],z:spots[k][1],meters:Math.round(meters),minutes,here,arrival:stamp(finish),
   allowed:ready(w)&&!here&&finish<Math.min(cutoff,nextEvent(w.clock).atMs),target:target===k})
 }
 return rides.sort((a,b)=>Number(b.target)-Number(a.target))
}

export function voiceView(w){
 if(!isShift(w)||w.turn<2)return
 const f=entry(w)??{},now=w.clock.nowMs
 const target=nextSite(w,f)
 const state=Object.fromEntries(Object.entries(f).filter(([k])=>k!=='branch'&&k!=='version'))
 return {state,ops:available(w,f),target,rides:destinations(w,f,target),
  family:!!(!hasCopy(f)&&inspectable(w)),accessible:ready(w),chart:now>=trialStart&&now<trialEnd,
  posted:f.publication==='open'&&now>=cabinet,canTalk:!!(f.joel&&hasCopy(f)),
  invited:!!(w.turn===7&&w.invited),...f.begin?{interruption:risk(w),learned:!!f.test,guard:w.sawBell}:{}}
}

export function voiceAfter(w){
 const a=entry(w)
 if(!a?.finish||!w.verdict)return
 return {review:officeOutcome(w),responds:w.verdict.responds,closing:a.closing,private:w.privateHearing,wrong:risk(w),checked:!!a.listen}
}

const messages={
 borrow:'玛莎把一只旧工钱袋按在玻璃上。「我拿着。只许您看这个门牌，不许描，更不许把袋子带走。」',
 trace:'玛莎把两张纸分开。工钱袋的三字下沿破了一小块，信封上连这道缺口都用墨描了出来。她把两件东西都收回了。',
 counter:'乔尔把两张公件推到窗下。退盘单压过的墨点，在四一三号的试印纸上也有。字盘在退件之后又上过机。里面的信我没见过。',
 south:'鸦嘴井的管夹上系着半截旗绳。我在墙南听到一短一长，最后那一下像在耳边。',
 north:'北口的铜喇叭对着泵房。绳头在墙外摆动，短促一擦，接着是长长一声。铜管把声音送得很近。',
 call:'我请水手按绳上的白布去找人，别只守着声音最响的那面墙。他说午后把船划回救生棚，要我去东门等。',
 child:'湿透的孩子揪住毯角。多萝西娅教他把答复留到明天。凯德也蹲下来，和他一起说了一遍。',
 cade:'凯德承认准许拿一户人家试传声。他说自己吩咐投递员不准喊真名。谁把四一三号放回邮袋，他没有回答。',
 listen:'我请大家先别出声，移开笔尖，分清哪边传来的回响。'
}
function log(w,text){
 w.events.push({turn:w.turn,time:stamp(w.clock.nowMs),text})
}
function fail(){throw Error('这次得亲自在场。按 Z 看约见的时间和可以去的地方。')}
export async function voiceAction(w,m,{settle,advance}){
 if(!ready(w))fail()
 const a=entry(w)??{version:14,branch:w.work.branchId}
 const {op,arg}=m,now=w.clock.nowMs
 if(op==='sync'&&!arg)return w
 if(op==='walk'){
  const ride=destinations(w,a,nextSite(w,a)).find(r=>r.key===arg&&r.allowed)
  if(!ride)throw Error('这时赶不过去。先核对怀表上的交接时间。')
  w.where='street'
  await settle(w,now+ride.minutes*MINUTE)
  w.watch.at=w.clock.nowMs
  w.watch.pos=[...spots[arg]]
  w.where=streetZone(w.watch.pos)
  return w
 }
 if(!available(w,a).includes(op)||(choices[op]?!choices[op].includes(arg):!!arg))fail()
 if(op==='wait'){await settle(w,launch);return w}
 if(costs[op])await settle(w,now+costs[op]*MINUTE)
 if(a[op])fail()
 leaf(w).voice=a
 a[op]=w.clock.nowMs
 if(messages[op])log(w,messages[op])
 if(['borrow','trace'].includes(op))sight(w,'martha')
 if(['counter','joel'].includes(op))sight(w,'joel')
 if(op==='joel'){
  a.publication=arg
  log(w,'乔尔说，「是我把那盒门牌铅字交给了救生所。来人拿着凯德医生签的借条，说要试一试隔墙喊人。」')
  log(w,arg==='open'?'我签字问印房借样，只写退件编号。印房收到问询就得把原样封存。':'我合上借还簿，没有往印房递问询。乔尔愿意当面认这盒字。')
 }
 if(op==='chart'){
  a.guess=arg
  log(w,arg==='mine'?'我先押鸦嘴井。转送条上的「收」字，会不会被我看漏了？':arg==='pump'?'我先押泵站。收下孩子的地方，会是他出来的地方吗？':'先把两张地号纸分开。我得去墙两边听一听。')
 }
 if(op==='test'){
  a.reading=arg
  a.side=local(w,'north')?'north':'south'
  log(w,'我用掌心堵住铜口。绳子仍拍着铁皮，凑在耳边的那一下却没了。松手，声音又近了。')
 }
 if(op==='begin'){
  a.gate=arg
  log(w,risk(w)?'席边传来一声「到」。爱德华的嘴唇还抿着，他按住我的笔。':'人群向前挤了一步。爱德华把手按在喉头。「容我想一想。」')
 }
 if(op==='pause'){
  a.recalled=resolve({...w,privateHearing:a.gate==='private'}).responds
  log(w,a.recalled?'他指着那行「他说他马上就上来」纠正了我。「是我说的。」我把开头的他改成我，没替他写到。':'我把笔放下。爱德华往后退了一步，摇了摇头。')
 }
 if(op==='finish'){
  a.closing=arg
  log(w,arg==='omit'?'我把那一格留空。今晚听见的回声，不能算他答应。':arg==='return'?'我把记有答声的一页交还给本人。让他自己保管。':arg==='private'?'我请旁听的乡亲到门外等，让他自己决定开不开口。':'笔放回墨水瓶旁。我等他自己说。')
  return advance(arg==='private'||a.gate==='private'?0:1)
 }
 return w
}

export function voiceTasks(w,add){
 if(!isShift(w)||w.turn<2)return
 const a=entry(w)??{},now=w.clock.nowMs
 const privateNow=inspectable(w)
 if(hasCopy(a)||privateNow||!early(w)||visitDone(w)||w.visit?.expiresAtMs<=now){
  const end=privateNow&&!hasCopy(a)?at(10,50):shiftEnd
  const next=a.trace?'工钱袋破了一角。信封上同一处却是画出来的。有人可能照过旧袋子，她收回了两件原物。':
   a.counter?'公件上的印点对上了。退件后字盘又上过机。谁寄的信，纸上没写。':
   privateNow?'她还没走。按 Z 当面问能不能对着窗光看一眼。十点五十前得还给她。':
   now>=end?'分拣窗的字盘已经清走。旧井的两张地号纸仍可分开查。':'分拣窗留着退盘单。按 Z 看路程，找乔尔比两份公件，留四分钟。'
  add('J','carbon','谁照着门牌写了第二遍？',hasCopy(a)?'done':now>=end?'lost':'open',{
   source:privateNow||a.trace?'玛莎 · 她认得带钩的三':'退件 413 · 邮电所的字盘',
   why:privateNow||a.trace?'玛莎记得丈夫写三的习惯。模仿笔画容易，连纸上的毛病也能一样吗？':'退件穿过注销孔，门牌却还在待送栏。得查查铅字是哪天还回去的。',
   next,end,action:'voice',place:privateNow&&!hasCopy(a)?'desk':'counter',people:privateNow||a.trace?['martha','joel']:['joel']})
 }
 if(hasCopy(a))add('J','handler','这盒门牌铅字借给了谁？',a.joel?'done':now>=castOff?'lost':'open',{
  source:'乔尔 · 分拣窗借还簿',why:'门牌能照着写，谁拿过字盘却得问经手人。只报退件号就够了。',
  next:a.joel?a.publication==='open'&&now>=cabinet?'我递过问询，印房封了原样。乔尔说借条是凯德签的，借字的人来自救生所。':'乔尔亲手交过字盘。借条上签的是凯德，不能据此认定他寄了信。':now>=castOff?'借还簿收走了。这一次没有经手人可问。':'白天去分拣窗，用三分钟听乔尔说完。要不要递正式问询由我定。',
  place:'counter',end:castOff,action:'voice',people:['joel']})
 if(now>=trialStart){
  const side=nextSite(w,a)
  add('J','conduit','北堤六号，孩子从哪儿出来？',a.test?'done':now>=trialEnd?'lost':'open',{
   source:w.caseFile?.disclosure?'报社旧索引与今晨送来的交接图':'档案馆 · 今晨送来的北堤交接图',
   why:'旧井和泵站共用一个地号。交接条写着「泵站收一童」。收下孩子的地方，能证明他从那儿出来吗？',
   next:a.test?'堵住管口，耳边的响声就停了。墙会传声。字条只说泵站收留孩子，没写出口。':now>=trialEnd?'管口已经封存。我没有做完现场比对。':!a.chart?'按 Z 分开两张纸，选一边先走。先猜错也能回来验证。':wallTest(a)?'站在任意一个管口，按 Z 遮住铜管，听听哪声会停。':side==='north'?'按 Z 到六号泵站北口。步行可沿墙往东绕，再折回北边。':'按 Z 去旧井，在墙南的管夹旁听一遍。',
   place:'mine',end:trialEnd,action:'voice',people:[]})
 }
 if(a.test&&(a.test<shiftEnd||a.call)){
  const expired=now>=(a.call?castOff:shiftEnd)
  add('J','shelter','那条白布，是谁在求救？',a.child?'done':expired?'lost':'open',{
   source:a.call?'北堤水手 · 约在救生棚东门':'六号泵站 · 铁皮外的旗绳',
   why:'白布下系着孩子的鞋。水手守在声音最响的泵房门口，可绳子通到岸边。',
   next:a.child?'孩子活着。派克教他，遇到逼他答应一辈子的事，可以请对方明天再问。':expired?'我没赶上。没有亲眼看见的事，不能写进手记。':!a.call?'在一侧管口按 Z，请水手循绳找人。十六点四十收船。':'十三点到十八点，去救生棚东门。按 Z 可以走去，早到可等船。',
   place:a.call?'pier':'mine',end:a.call?castOff:shiftEnd,action:'voice',people:[]})
 }
 if(a.child&&a.joel)add('J','doctor','凯德为什么准许试声？',a.cade?'done':now>=castOff?'lost':'open',{
   source:'救生棚 · 乔尔认得的签字人',why:'刚才劝孩子慢些作答的医生，签过那张借条。',
   next:a.cade?'他承认准许试声，没承认重投。两件事要分开。':now>=castOff?'凯德随船走了。我没听过他的回答。':'十八点前去救生棚，按 Z 当面问他。只说公件，不报家属的名字。',
   place:'pier',end:castOff,action:'voice',people:['joel']})
}

export function voiceSlots(w,add){
 if(!isShift(w)||w.turn<2)return
 const a=entry(w)??{}
 if(!hasCopy(a)&&inspectable(w))add('family',at(10,50),'玛莎收好工钱袋','desk',1,'错过仍能查公件。')
 if(a.test&&!a.call)add('rescue',shiftEnd,'救生艇收缆','mine',2,'需在一处管口把绳结指给水手。')
 if(a.call&&!a.child)add('boat',launch,'救生艇靠岸','pier',0,'早到可在救生棚东门等。',false)
 if(a.call&&(!a.child||a.joel&&!a.cade))add('shed',castOff,'救生棚交班','pier',a.child?2:3,'从码头向南到救生棚东门。')
}
