import {hash} from './citizens.mjs'
import {memory,placeOf,record} from './evolution.mjs'

import {linked} from './wards/routine.mjs'
import {publicSite} from './wards/presence.mjs'
import {arrangeBell,bellQuestion,helloBell} from './wards/bell.mjs'
const askBell='听说海边有口缠红线的小钟？'
const discreet='能私下查查那根红线吗？'
const askAround='帮我问问街坊，谁见过小钟？'
const report='那口小钟，后来查到什么？'
const aside='刚才你们在说什么？'
const owners=['hermann','nelly']
const person=(w,id)=>w.people.find(p=>p.id===id)
const heard=p=>p.asked.includes(askBell)
const canCommission=(w,p)=>!w.thread&&w.turn<=5&&owners.includes(p.id)&&
 (heard(p)||w.chat.some(t=>t.id===p.id&&t.topic==='thread'))
const knows=(p,key)=>p.known.includes(key)
const threadParty=(w,p)=>w.thread&&(w.thread.owner===p.id||w.thread.other===p.id)

export function threadQuestions(w,p,activity){
 const options=threadParty(w,p)?[report]:canCommission(w,p)?[discreet,askAround]:owners.includes(p.id)?[bellQuestion(w,p,askBell)]:[]
 if(activity.companionId&&!threadParty(w,p))options.push(aside)
 return options
}

// The words of the request belong only to its recipient. A neighbour can hear a
// new question about a found object, never the client's identity or a private name.
export function discussThread(w,p,q){
 if(q===aside||/你们.{0,4}(说什么|聊什么|谈什么)/.test(q)){
  const role=streetLife(w).get(p.id)
  if(role.companionId&&!threadParty(w,p))return {reply:conversation(w,p,role),label:aside}
 }
 const keeper=p.id==='hermann'
 if(!owners.includes(p.id)&&!threadParty(w,p))return
 const quiet=q===discreet||/私下|别外传|不要声张|保密/.test(q)
 const related=q===helloBell||q===askBell||q===askAround||q===report||/回声会|小钟|红线/.test(q)
 if(!related)return
 if(threadParty(w,p)){
  const clue=memory(w,p.id).find(x=>x.object==='private-thread-report')
  if(clue&&p.threadReply){
   const b=w.thread.plan
   if(b){
    if(w.thread.done&&p.id===(w.thread.other||w.thread.owner))b.read=w.clock.nowMs
    else if(p.id===w.thread.owner)b.told=w.clock.nowMs
   }
   return {reply:p.threadReply,label:report}
  }
  if(w.thread.other===p.id)return {reply:'问的时候人太多。等他们散了，我自己看一眼。',label:report}
  return {reply:keeper?'等这盏灯的油添完。我有两只手，只够做一桩事。':'先让我把这筐梨卖完。',label:report}
 }
 const declines=/不用|不必|不想|别查|别问|别打听|莫问|不要查|不要打听|算了/.test(q)
 if(canCommission(w,p)&&!declines&&(quiet||q===askAround||/问问|打听/.test(q))){
  w.thread={owner:p.id,quiet,askedAt:w.turn,trust:p.trust,agreed:p.asked.includes('答应点名')}
  if(linked(w)){
   w.thread.paper=!!w.knotSource
   arrangeBell(w,p)
  }
  record(w,p.id,quiet?'档案员托我独自查一查红线':'档案员托我向街坊打听小钟','private-thread-brief',null,'当面转述')
  const reply=keeper
   ?quiet?'我先把门闩上。钟舌还在不在，摸一下就知道。':'我可以查。至于问谁，我得自己挑。'
   :quiet?'知道啦，哪能让半条街都听见呢。':'街坊都来我这儿买梨。秤砣一起一落，就问出来了。'
  const event=quiet?'你托'+p.name+'私下查那根红线。':'你请'+p.name+'向街坊打听海边的小钟。'
  return {reply,event,label:quiet?discreet:askAround}
 }
 if(linked(w)){
  if(!keeper)w.knotSource=true
  return {reply:keeper?'圣维尔堂的祭台上倒扣着一口小铜钟，底下压了根红线。有人说是回声会放的，我可没看见是谁。':'昨天我外甥从海边回来，往秤盘下塞了个红线纸结。他说有人用小钟诱活人替死人应名。我问他亲眼见过没有，他就跑了。',label:askBell}
 }
 const reply=keeper
  ?'祭台上有口小铜钟，倒扣着，底下压了根红线。外头说是回声会放的。我没见谁来放过。'
  :'我外甥说，有人拿红线拴着死人的名字，哄过路人替他们答“到”。他管那帮人叫回声会。问他见过没有，他就跑了。'
 return {reply,label:askBell}
}

function chooseNeighbour(w,owner){
 const busy=new Set(w.offstage.filter(e=>e.turn===w.turn&&e.channel==='当面转述').flatMap(e=>[e.from,e.to]))
 const candidates=w.people.filter(p=>p.initial===0&&placeOf(w,p)===placeOf(w,owner)&&
  !busy.has(p.id)&&!knows(p,'testimony'))
 function affinity(p){
  const related=owner.relations.includes(p.id)||p.relations.includes(owner.id)
  const skill=owner.id==='hermann'?p.job==='旧书贩':p.job==='酒馆伙计'
  const sameCircle=owner.org===p.org
  // Whispering to a regular favours an easy listener. A public enquiry can
  // recruit someone who has the patience to check the story.
  const preference=w.thread.quiet?p.nature[0]/4:p.nature[4]/2
  return 120*related+45*skill+18*sameCircle+preference+p.trust*8+hash(w.seed+'/'+p.id+'/'+w.turn)%26
 }
 candidates.sort((a,b)=>affinity(b)-affinity(a))
 return candidates[0]
}

function finding(p){
 if(p.job==='旧书贩')return '我拿装订线比过了。结扣打在纸里头，缝好再揭，纸面准得破。那张纸却是整的。'
 if(p.job==='酒馆伙计')return '昨晚有人来搬椅子。十二张坐人，第十三张倒扣，说是给那口钟留的。钱倒是付了十三张。'
 if(p.job==='分拣员')return '包裹上那根红线打的是退件结。教我打这个结的老人，去年就没了。'
 if(p.literacy.startsWith('识数'))return '纸上的字我不认得。绳结我数得清，十二个。往下摸还有一个，浸在水里。'
 return '我翻过那张纸了。正面抄着讣告，背面有一排练字，写的全是“到”。'
}

function leaveReport(w,p,reply,last){
 // Only the encounter is confirmed. Their recollections and suspicions remain dialogue.
 record(w,p.id,last,'private-thread-report',placeOf(w,p))
 p.threadReply=reply
 p.last=last
}

// Called once after everyone has moved to the next shift. A question may be
// passed at arm's length, but a second witness needs a full interval to check it.
export function settleThread(w){
 const job=w.thread
 if(!job||job.plan||w.turn<=job.askedAt||job.done)return
 const owner=person(w,job.owner)
 if(job.other){
  const other=person(w,job.other)
  if(!memory(w,other.id).some(m=>m.object==='public-thread'||m.object==='thread-question'))return
  job.done=true
  const checks=other.nature[4]+other.trust*24>=40||other.temper==='讲规矩'
  const reply=checks?finding(other):'我只听人说过小钟。您再问，街面上明天就得传成我亲手敲的了。'
  leaveReport(w,other,reply,checks?'亲自核过小钟的传闻':'不肯拿耳闻作证')
  return checks?other.name+'捎话来，说有件事得当面告诉你。':other.name+'把问话的纸条退了回来，没在上面签字。'
 }
 if(!memory(w,owner.id).some(m=>m.object==='private-thread-brief'))return
 const keeper=owner.id==='hermann'
 // A familiar face has a better chance of persuading Nelly to hold her tongue.
 // Hermann does not let an outsider enlist the parish before he has agreed to stand witness.
 const discretion=owner.nature[4]+job.trust*23+35
 const willAsk=job.quiet?owner.nature[0]>discretion:!keeper||job.agreed
 const other=willAsk&&chooseNeighbour(w,owner)
 if(!other){
  job.done=true
  const reply=keeper
   ?'钟舌早让人摘了。可我用指头按住那根线，指甲底下震了三下。要写下来就写这三下。'
   :'我撂下梨筐，在后屋一个人解的结。红线一松，纸上两个字都沾到我手上了。是“代答”。'
  leaveReport(w,owner,reply,keeper?'锁门试了那口小钟':'独自拆开一枚红线结')
  return keeper&&!job.quiet?'赫尔曼收起了街坊的名册，独自进了钟房。门再开时，他一直在揉手指。'
   :owner.name+'没惊动街坊。留给你的便条上只画了一截红线。'
 }
 job.other=other.id
 job.metAt=w.turn
 const reply=job.quiet?'我就问了'+other.name+'一个人。没说是您问的。还不算保密呀？'
  :'我把那口小钟的事问过'+other.name+'了。剩下的，您自己去听。'
 leaveReport(w,owner,reply,'向'+other.name+'打听小钟')
 // A sceptical listener keeps it local. Only an actual public rumour can enter
 // the ordinary one-hop propagation queue on the following turn.
 const repeats=other.temper!=='讲规矩'&&other.nature[0]>other.nature[4]
 record(w,other.id,'有人在打听一口缠红线的小钟，来历还不清楚',repeats?'public-thread':'thread-question',owner.place)
 other.last='听人问起海边的小钟'
 return job.quiet?owner.name+'还是叫住了'+other.name+'。两人说起了一口小铜钟。'
  :owner.name+'在街边找到了'+other.job+other.name+'，把小钟的样子比画了一遍。'
}

const idle=(inclination,activityText,companionId='')=>({inclination,activityText,companionId})

// Two accounts of what a passer-by could see. No answer can certify the rumour,
// unlock ledger evidence, or promise a place at the final roll call.
const encounters=[
 {a:'hermann',b:'samuel',action:'用手杖敲了三下地板',response:'侧耳数着敲击声',
  speaker:'念完一个名字，得等三息。他总催我快些。',listener:'他刚才停了足有半分钟。我只问他脚酸不酸。'},
 {a:'nelly',b:'arthur',action:'给警员看手腕上的线',response:'掏出一张失物登记单',
  speaker:'我把红线给他看。他要我签字，我说先问问这根线认不认字。',listener:'她来报失。问她丢了什么，她说没丢，是捡到的。您说该填哪一栏？'},
 {a:'agnes',b:'lucia',action:'一边比量袖口一边说话',response:'伸手让裁缝量袖口',
  speaker:'我只问了一句，人闭着眼能不能走完一条没去过的街。',listener:'我请她补个袖口。她向我问的事，您得去问她。'},
 {a:'austin',b:'edward',action:'抬手指向防波堤',response:'顺着指尖看向堤岸',
  speaker:'我请工程师画一条直线，他偏把潮沟也画进去。',listener:'那里有个排水口。我在图上涂掉一笔，潮水就肯绕道了？'}
]

function conversation(w,p,role){
 const other=role.companionId
 if(w.turn===0){
  for(const pair of encounters){
   if(pair.a===p.id&&pair.b===other)return pair.speaker
   if(pair.b===p.id&&pair.a===other)return pair.listener
  }
 }
 const news=w.offstage.find(n=>n.turn===w.turn&&n.channel==='当面转述'&&
  ((n.to===p.id&&n.from===other)||(n.to===other&&n.from===p.id)))
 if(news?.key.startsWith('public-')){
  const own=memory(w,p.id).find(m=>m.object===news.key)
  if(own)return (news.to===p.id?'刚听来的，您可别写成我亲眼瞧见的。':'我只把这件事说了一遍。')+own.value+'。'
 }
 if(p.temper==='护短')return '您怎么光打听旁人的事？要问就问我的。'
 if(role.inclination==='talk')return p.nature[2]>=55?'我叫人进来躲一阵雨，还得先向市政厅打报告吗？':'说一顿饭的价钱。您倒猜猜这个冬天得花多少。'
 return person(w,other).nature[2]>=55?'这把伞漏得厉害。我没好意思说。':'问我这周的伙食钱。谁把这笔账记得清呢。'
}

const rest=[
 idle('work','拧干袖口，重新缝紧扣子'),idle('wait','望着檐下滴水的铁桶'),
 idle('shelter','靠着门廊跺掉靴上的泥'),idle('listen','停手听楼上的脚步声'),
 idle('work','收起晾在门外的布巾'),idle('watch','看船灯从窗前划过')
]

// A camera can see the thing in someone's hands, never what they have concluded.
function duty(w,p){
 const t=w.turn
 if(placeOf(w,p)==='factory')return idle('work','在厂里清点罐盖')
 if(t===8)return rest[hash(p.id+'/dawn')%rest.length]
 if(w.thread?.askedAt===t&&w.thread.owner===p.id)return idle('listen','把红线缠到指尖')
 if(p.memory.some(m=>m.key==='private-thread-report'&&m.turn===t))return idle('wait','把一张折好的纸扣在掌心')
 if(p.id==='noah'&&t<=2){
  if(t===2)return w.act.delivery==='accepted'?idle('work','逐栏抄写投递回执'):idle('shelter','用大衣护住退件')
  if(w.act.request==='help')return idle('watch','踮脚寻找卖梨的婶子')
  if(w.act.request==='quiet')return idle('work','把信封夹进邮袋内层')
  return t===1?idle('watch','对照路牌辨认门牌号'):idle('work','拢住邮袋，仔细辨字')
 }
 if(p.id==='martha'&&t<=2){
  if(t<2)return idle('wait','系好围裙，等厂车来')
  return w.act.delivery==='accepted'?idle('wait','反复摩挲一枚旧铜币'):idle('shelter','把罚单折成很小的一方')
 }
 if(p.id==='lucia'&&t<=2)return idle('work','按次序排好出诊单')
 if(p.id==='nelly'&&t===2&&knows(p,'private-shift-request'))return idle('watch','提着梨筐四下找人替班')
 if(p.id==='edward'&&knows(p,'private-invite'))return idle('wait','把手指搁在门框上')
 if(p.id==='hermann'&&t===7)return idle('listen','松开钟绳，侧耳等候')
 if(p.id==='elaine'&&w.act.held)return idle('work','抽走一页写好的稿纸')
 if(knows(p,'double-check'))return idle('work','把凭据和存根叠在一起')
 if(knows(p,'testimony'))return p.literacy.startsWith('识数')?idle('work','把铜币一摞摞码起来'):idle('work','用指尖对着账目逐行点数')
 if(t===5)return rest[hash(p.id+'/night')%rest.length]
 if(p.memory.some(m=>m.turn===t&&m.key.startsWith('public-')))return idle('listen','往人声传来的方向侧了侧头')
 if(p.id==='austin'&&w.act.copy)return idle('work','把剩下的纸仔细锁好')
 if(p.id==='elaine')return idle('work','在采访簿上写写停停')
 if(p.id==='hermann')return idle('listen','侧耳分辨远处的钟声')
 if(p.id==='edward')return idle('watch','对照图纸看堤岸的水线')
 if(p.id==='austin')return idle('wait','拿手套擦亮袖扣')
 if(p.id==='agnes')return idle('work','咬断一截多出来的线头')
 if(p.id==='nelly')return idle('watch','把梨筐往人群那头挪')
 if(p.id==='samuel')return idle('wait','合上祈祷书，等人开口')
 if(p.id==='noah')return idle('work','理好邮袋里剩下的信')
 if(p.id==='martha')return idle('watch','朝厂车停靠的街角张望')
 if(p.id==='lucia')return idle('work','清点出诊箱里的纱布')
}

// Street positions are already settled. Project the same moment for every viewer.
// Reading a page, changing the camera or revisiting a save cannot roll a new scene.
export function streetLife(w){
 const street=new Map()
 const byId=new Map(w.people.map(p=>[p.id,p]))
 function pair(a,b,say,hear){
  if(!a||!b||a===b||!publicSite(placeOf(w,a))||street.has(a.id)||street.has(b.id)||placeOf(w,a)!==placeOf(w,b))return false
  street.set(a.id,idle('talk',say,b.id))
  street.set(b.id,idle('listen',hear,a.id))
  return true
 }
 if(w.thread?.metAt===w.turn&&(!w.thread.plan||w.clock.nowMs<w.thread.plan.met+60000))pair(byId.get(w.thread.owner),byId.get(w.thread.other),'用手指比画铜钟的大小','停下手里的活听人说话')
 if(w.turn===0)for(const scene of encounters){
  if(w.thread?.owner===scene.a||w.thread?.owner===scene.b)continue
  pair(byId.get(scene.a),byId.get(scene.b),scene.action,scene.response)
 }
 for(const n of w.offstage){
  if(n.turn===w.turn&&n.channel==='当面转述')pair(byId.get(n.from),byId.get(n.to),'向熟人低声转述消息','侧过身，听熟人捎话')
 }
 for(const p of w.people){
  if(street.has(p.id))continue
  const task=duty(w,p)
  if(task)street.set(p.id,task)
 }
 // Companions must have a free moment and actually be in the same place.
 // These are gestures of daily life. No verified story information is conveyed.
 for(const p of w.people){
  if(street.has(p.id)||w.turn===7||hash(p.id+'/company/'+w.turn)%100>=p.nature[0])continue
  for(const id of p.relations){
   const b=byId.get(id)
   if(!b||b.nature[3]>78)continue
   const shares=p.nature[2]>=55
   if(pair(p,b,shares?'招呼熟人一道避雨':'拦住熟人，压低了声音',shares?'往熟人伞下靠了靠':'侧耳听了一会儿'))break
  }
 }
 for(const p of w.people){
  if(street.has(p.id))continue
  const shift=hash(w.seed+'/'+p.id+'/street/'+w.turn)%100
  const task=w.turn===7?idle('listen','停下手里的活，等钟声')
   :shift<p.nature[3]/4?idle('shelter','躲到檐下拧干衣角')
   :shift>91?idle('watch','朝街角的人影张望')
   :shift>80?idle('wait','停下来暖一暖手指')
   :idle('work',p.initial?'收好随身的东西':p.activity)
  street.set(p.id,task)
 }
 return street
}
