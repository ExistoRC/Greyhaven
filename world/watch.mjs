// The survey is shared with Godot. Read only the numeric Vector2 / Rect2 literals.
import {readFileSync} from 'node:fs'
import {z} from 'zod'
import {menuText} from '../server/voices.mjs'
import {townCommand,townView,townWorld,settleTime,waiting} from './town.mjs'
import {placeOf,memory} from './evolution.mjs'
import {formatTime,nextEvent,at} from './clock.mjs'
import {touch,beginMargin,marginBoundary,marginView,playMargin,marginInterview,hearingCall} from './margin.mjs'
import {capeInput,capeAction,capeView} from './cape.mjs'
import {worksInput,worksAction,worksView,OTTO} from './works.mjs'
import {tideInput,tideAction,tideView,ADA} from './tide.mjs'
import {yardAction,yardView,privateLane,nora} from './yard.mjs'
import {lampInput,lampAction,lampView,studyQuestions,echoes as privateReceipts,lodgingEnabled} from './lamplight.mjs'
import {enabled as wardEnabled,letterDay,streetSlots,onStairs,lanes,pointNow,points as doorPoints} from './wards/routine.mjs'
import {bellReceipt,readBell,bellWindow} from './wards/bell.mjs'
import {active as hasRegister,isShift,openRegister,handleRegister,onExchange,rememberDemand,rollRegister} from './first-watch/records.mjs'
import {voiceAction,voiceInput,voiceView,voiceAfter} from './first-watch/voice.mjs'
import {atlas,provenance} from './first-watch/atlas.mjs'
import {tasks as listTasks} from './first-watch/tasks.mjs'
import {fare} from './first-watch/routes.mjs'
import {courierReceipt} from './wards/relay.mjs'
import {applyOccupations} from './wards/neighbours.mjs'
import {streetZone} from './wards/presence.mjs'
import {wardAction,wardView,wardInput} from './wards/service.mjs'
import {motionChanged} from './wards/routine.mjs'
import {askFriends,friendsInput,onDuty,resolveTable,tableHorizon,results as tableResults} from './first-watch/old-friends.mjs'
import {recordOf,afterTable,firstShift,lastOffer,lastSeat,supper} from './first-watch/friend-ledger.mjs'
export function wardMotion(w,previous){
 if(motionChanged(w,previous))return true
 if(!isShift(w)||w.turn<2)return false
 const a=recordOf(w)
 return (a?[supper,lastSeat,at(11)]:[firstShift(w),lastOffer]).some(t=>previous<t&&t<=w.clock.nowMs)
}
export {yardStep,yardView} from './yard.mjs'
export {lampVitals} from './lamplight.mjs'
export const marginPulse=w=>marginView(w,waiting(w))

const survey=readFileSync(new URL('../godot/town09/plan.gd',import.meta.url),'utf8')
function geometry(name,kind){
 const src=survey.split('const '+name+'=')[1].split('}')[0]
 return Object.fromEntries([...src.matchAll(/"(\w+)":(Vector2|Rect2)\(([\d., -]+)\)/g)]
  .filter(m=>m[2]===kind).map(m=>[m[1],m[3].split(',').map(Number)]))
}
export const stops=geometry('STOPS','Vector2')
export const zone=streetZone
if(Object.keys(stops).length!==13||Object.keys(stops).some(k=>zone(stops[k])!==k))throw Error('镇区测绘数据有误')
const point={x:z.number().min(-105).max(105),z:z.number().min(-110).max(105)}
export const patrolInput=z.object({...point,fx:z.number().min(-1).max(1),fy:z.number().min(-1).max(1).optional(),fz:z.number().min(-1).max(1),hold:z.boolean(),low:z.boolean()}).strict()
 .refine(p=>Math.abs(Math.hypot(p.fx,p.fy??0,p.fz)-1)<.001)
export const action=z.discriminatedUnion('type',[
 z.object({type:z.literal('council'),mode:z.enum(['solo','room','atlas','town','index','separate','combined','live','help'])}).strict(),
 z.object({type:z.literal('bookmark'),id:z.enum(['hand1','hand2','hand3']),token:z.union([z.literal(''),z.string().uuid()]),...point}).strict(),
 z.object({type:z.literal('rewind'),id:z.string().regex(/^(?:hand[123]|phase[0-7]|risk|old|back|rest|dawn)$/),token:z.string().uuid()}).strict(),
 z.object({type:z.literal('readBell')}).strict(),
 z.object({type:z.literal('folio'),op:z.enum(['accept','track','cover','recover']),id:z.string().max(90)}).strict(),
 friendsInput,voiceInput,tideInput,worksInput,capeInput,
 z.object({type:z.literal('yard'),op:z.enum(['permit','show']),...point}).strict(),
 z.object({type:z.literal('margin'),op:z.string().max(20),stamp:z.string().max(48)}).strict(),
 z.object({type:z.literal('chime'),until:z.string().max(24)}),
 z.object({type:z.literal('step'),...point}),
 z.object({type:z.literal('travel'),where:z.enum(Object.keys(stops)),minutes:z.number().int().min(0).max(15).optional()}),
 z.object({type:z.literal('letter'),part:z.enum(['wax','tide','number']),...point}),
 z.object({type:z.literal('observe'),stage:z.number().int().min(0).max(3),...point}),
 z.object({type:z.literal('search'),...point}),
 z.object({type:z.literal('infer'),answer:z.enum(['sender','void','faith'])}),
 z.object({type:z.literal('ledger'),shares:z.number().int().min(0).max(999)})
]).or(lampInput).or(wardInput)
const requireThat=(yes,message)=>{if(!yes)throw Error(message)}
const note=(w,text)=>w.events.push({turn:w.turn,time:formatTime(w.clock.nowMs),text})
const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v)
const inspections={
 wax:'封蜡中央压着圣维尔教区的七枝灯徽记——印模左侧缺了一齿，指腹一按竟还发软，分明是刚封上不久。',
 number:'信背有一排市政厅打下的注销孔，旁侧手写着「退件 413」。按邮局规矩，打了注销孔的信早该封存入档，绝不许再往外送。',
 tide:'侧光下，封蜡底下隐约浮出一道倒卷回海的浪纹。托马斯生前管它叫「逆潮」——回声会一向拿这道记号，标出那些等人应声的物件。'
}
const sights=[
 '诺亚从待送格里抽出四一三号。邮袋还瘪着，他却顺手把那封信揣进怀里，快步拐向了街口。',
 '圣维尔堂的侧门悄悄开了条缝，一只袖口里递出把缺齿的黄铜印钳。诺亚接过钳子收进兜里，却没把那封信交出去。',
 '市政厅石阶前，书记官顺手把蘸红墨的笔塞给诺亚，指了指退件簿上「已退回」那一栏。小伙子没多问，埋头签上了名字。',
 '回到邮局后，诺亚竟把四一三号重新塞回了东街的待送袋。我瞥见架旁的排班票根上写着两行字：上午十点走北堤，下午四点走东街。'
]
export const stations=[[19,26.3],[-19,37.3],[-19,30.5],[19,26.3]]
const lengths=[0,49,6.8,49.2]
// A stamp can be witnessed in person. Otherwise the duty officer gets
// only the corresponding official entry when the carbon copies return.
const dwell=[96000,45000,34000,45000]
const posts=['post','chapel','hall','post']
const copies=[
 '领件栏　退件四一三号由见习邮差诺亚·贝尔领出，寄往东街三号。',
 '圣维尔堂　四一三号过目验封。经手人一栏留空。',
 '市政退件簿　四一三号记作「已退回」，落款诺亚·贝尔，未见收件人签收。',
 '邮袋清单　四一三号现留东街待送格。今日班次：十时走北堤，十六时走东街。'
]
const running=w=>w.turn===0&&w.watch.marks.length===3&&w.watch.stage<4
const returnTime=w=>w.watch.leg+dwell.slice(w.watch.stage).reduce((n,x)=>n+x,0)
function recordLeg(w,seen,stamp){
 const a=w.watch,i=a.stage
 // Migrate an earlier save, which had no way to complete a leg unseen.
 a.sources??=w.traces.slice(0,i).map(t=>({...t,source:'sight'}))
 const row={actorId:'noah',place:posts[i],time:formatTime(stamp),source:seen?'sight':'copy',text:seen?sights[i]:copies[i]}
 if(isShift(w))row.atMs=stamp
 a.sources.push(row)
 if(seen){
  w.traces.push(row)
  note(w,row.text)
 }
 a.stage++
 a.leg=stamp
 if(a.stage===4){
  const missing=a.sources.filter(t=>t.source==='copy')
  if(missing.length){
   for(const row of missing)note(w,'交接副联 · '+row.text)
   note(w,'邮局把四一三号的副联送来了。单子上签得一板一眼，倒像诺亚今天只是规规矩矩走了个过场——可簿子上的话归簿子，没亲眼盯到的那几步，才最让人放不下心。')
  }
 }
}
// Both the watch face and fast time use the same boundary. Never spend ink,
// choose an outcome or play an unwitnessed scene on behalf of the player.
export const rates=[1,5,20,60]
export function boundary(w){
 if(w.verdict)return null
 const now=w.clock.nowMs
 const next=nextEvent(w.clock)
 if(!next)return null
 const names={seal:'邮局封袋',knock:'东街敲门',receipt:'回执送达',shiftStart:'厂车发车',shiftEnd:'罐头厂下工'}
 const atSeal=next.kind==='seal'
 const detail=atSeal&&!w.order?'邮袋一旦落锁封口，书页上那行字便彻底干透了——诺亚仍会按原班次，在下午四点敲响东街三号的门。':
  next.kind==='knock'?'拨动怀表时，维尔会留在原地等候。真想瞧清那封信怎么敲开东街三号的门，你得先走到门前去。':
  next.kind.startsWith('chapter')?'若让指针走过这一刻，眼下尚未落笔的事便算作罢，灰港会顺着原来的日程往前走。':
  '拨动怀表只会让时间往前走，维尔仍会留在原地；真要赶往别处或当面查探，还得迈开步子走过去。'
 let b={kind:next.kind,atMs:next.atMs,name:names[next.kind]??'下一时段',detail}
 if(next.kind==='marginBell')Object.assign(b,marginBoundary(w))
 const before=(kind,atMs,name,detail)=>{
  if(now<atMs&&atMs<b.atMs)b={kind,atMs,name,detail}
 }
 if(atSeal&&!w.order)before('lastCall',at(9,38),'封袋前最后三分钟','指针会停在九点三十八分。若是那会儿已理出头绪，还来得及花两分钟提笔改写。')
 if(running(w))before('copies',returnTime(w),'交接副联送达','诺亚跑完这一圈后，邮局会把副联送来。单凭公文也能理出破绽，不过他沿途递了什么、见了谁，终究只有跟在后头才瞧得真切。')
 if(w.turn===2&&['pending','deferred','heard'].includes(w.visit?.status)){
  before('visit',w.visit.expiresAtMs-6*60000,'赴约截止前六分钟','约好的工夫快到头了——再这么耗下去，怕是要错过当面核对的机会。')
 }
 // A review needs six minutes, the walk to the applicant and time to read.
 // The old rehearsal keeps the original fixed one-minute crossing.
 const mail=bellWindow(w)
 if(mail&&!w.thread.plan.read)before('bellPost',mail,'小钟回话的约定','对方约好把便条留在档案馆。按 J 查看口信。')
 if(isShift(w)&&w.watch.folio.file&&!w.watch.folio.collected)before('fileReady',w.watch.folio.file+600000,'补查存根备妥','回档案馆，在值房公务里亲自领取。')
 if(w.wards?.letter&&!w.wards.collected){
  before('paperReady',at(12,30,letterDay(w.wards.letter)),'网房窗口可以取回条了','按 I 选北堤旧居的网房寄宿屋，去看看十六号的便条送到没有。')
 }
 if(w.wards?.asked&&!w.wards.result){
  before('waterLast',at(20,45),'换班条还有十五分钟封匣','钟表铺的蓝匣九点关闭。按 I 查还缺谁的同意。')
 }
 if(w.wards?.result==='signed'&&!w.wards.checked){
  before('waterFirst',at(6,20,1),'第一户正在提水','三户改过顺序。按 I 找水柱，六点二十开始。')
  if(distance(w.watch.pos,doorPoints.pump)<8){
   before('waterShip',at(6,40,1),'轮到船匠提水','他得赶早班。再过十分钟，才轮到四号的外婆。')
  }
  before('waterLastPail',at(6,50,1),'轮到四号的外婆了','六点五十轮到她。过几分钟，到水柱或四号家门口问问。')
  before('waterDone',at(6,56,1),'水桶应已提回家','可以去看看外婆是否顺利烧上了早饭。')
 }
 tableHorizon(w,before)
 const reminder=hearingCall(w,isShift(w)?key=>fare(w,key).minutes:null)
 if(reminder)before('hearingCall',reminder.atMs,reminder.name,reminder.detail)
 if(w.agency?.ledger?.cases.some(c=>!c.closed)){
  const day=w.clock.day
  before('deskClosing',at(17,55,day),'值房收班前五分钟','值房还有登记联。要申复，按 R 看来函，十八时前办妥。核实工钱得另找证人。')
  before('deskOpening',at(8,10,day+(now>=at(8,10,day)?1:0)),'值房开门','有人在等昨天的回音。今天还能替一件事具名申复。')
 }
 return b
}
const sites={
 desk:'交接簿里夹着一张市政厅批条，墨迹工整得有些刻意：「今日四一三号，验封即交还邮局，切勿拆阅。」偏偏落款处被撕掉了半角，只剩下一枚孤零零的装订针眼。',
 post:'分拣架上挂着「东街」和「北堤」两块活络木牌，伸手便能对调。邮局每天九点四十一分准时摇铃封袋——钟声一落，局长就会亲手把印泥盒锁进抽屉。',
 counter:'分拣窗旁钉着张泛黄的旧邮规，边角卷起了毛。上面白纸黑字写明：凡作退件处理，须有收件人亲笔签字，或是邮差当场找齐两位证人画押。',
 chapel:'圣维尔堂的捐灯名簿翻得起了毛边。里德家十三年来从未欠过一便士灯油钱——可偏偏在今年这一行，签收人的栏里却赫然落着「托马斯」三个字。',
 hall:'市政布告栏的注销清单从四一二跳到了四一四。中间那一行纸面发白，边上起了毛，像是叫人刮过。',
 mine:'锈迹斑斑的旧井围栏上钉着十二块纪念铜牌，最后一块旁边还残着两颗铆钉。十三年前，我登门走过十三户人家。托马斯的母亲还攥着一张没填完的讣告。',
 market:'梨摊旁的木板上贴着一张发潮的旧工价表，写明矿井夜班每人补贴三便士；只是「夜班人数」那一栏，被人拿粗黑墨水死死涂成了一团。',
 inn:'柜台玻璃底下压着半页油渍斑斑的旧菜单，角落里有一行熟悉的字迹：「一份土豆汤，千万别放葱。」这分明是托马斯的手笔——可他自己平时吃汤，向来恨不得撒满一把洋葱。',
 pier:'北堤岸边有块倒砌的旧界石。拨开青苔，背面竟刻着「鸦嘴井」。东岬的石头怎么进了新堤的墙脚？',
 gate:'罐头厂大铁门上钉着块铁皮告示：上午十一点厂车准时从东街发车接工；临时换班须得工头亲笔背书，迟到一刻便扣半日工钱。',
 east:'东街三号的黄铜门环擦得雪亮，在海雾里泛着一点温润的光。门框旁挂着块小木牌，工工整整写着：「玛莎·里德，上午十一点前在家」。',
 alley:'窄巷隔壁的窗台上倒扣着一只厚玻璃杯。隔着潮湿的砖墙贴耳细听，东街三号门环轻碰的声响，竟仿佛是从杯底幽幽传出来的。',
 street:'石板路中央的排水槽里，湿漉漉地嵌着一截褪色的红线，线头还打着邮局惯用的退件结。这根线，究竟想拴住哪一头？'
}
// These are local inquiries. None confers an observation or tells the
// archivist who belongs to the cult. A witness may refuse or be mistaken.
const inquiries={
 lin:['验这种封缄的退信，照规矩得拆开看吗？','哎呀，先生可千万别拆！上个月有个新来的手快拆了一封，活活扣了半个月薪水呢。您只管翻正反面瞧——火漆要是不清楚，把煤气灯往低处压一压，侧着光就看明白了。'],
 noah:['那封四一三号退件，你待会儿要送往哪儿？','东街三号，先生。我是个见习的，照着分拣格拿信。您问谁塞进去的？我还指着圣诞前转正呢，可别叫我瞎猜。'],
 samuel:['神父，教区验封用的印钳，平日里会外借吗？','去冬大雪封港的时候，我确实借过一把给跑腿送药的孩子——没有教区那道七枝灯印，码头的守门人连救命的药包都不肯放行。维尔先生，您非要把一个孩子的名字也记进官署卷宗里么？'],
 howe:['退件簿上四一三号那一栏，是谁提前填好的？','先生，您别拿着章程挑我的刺儿！退件簿历来都是我顺手先填齐的——真要傻等全镇的邮差一个个走回来再落笔，我儿子今晚就别想赶上末班渡船啦。'],
 hermann:['沃德老先生，您还记得托马斯·里德吗？','那晚头一个听见海水响的就是托马斯。大伙儿还舍不得半班工钱、没人肯拉铃，他急得拿鞋跟狠狠磕铁管子。这事我替他记了整整十三年——埃德蒙先生，您今天才肯回来看看啊。'],
 elaine:['默瑟小姐，当年报馆登过鸦嘴井矿难究竟遇难了几个人吗？','头版白纸黑字登的是十二人。可我父亲当年帮着校那一版时，分明在铅字盘的角落里多捡出了一个姓氏。维尔先生，您若是真有实据，肯让我把您这话登在明天的《晨星报》上吗？'],
 grace:['泰勒太太，您还记得托马斯·里德生前常在您这儿点什么吃吗？','洋葱呀，多多益善！那汉子喝土豆汤，恨不得把半锅洋葱都捞进自己碗里。偏偏有一回，他端着碗一根葱花也没留的清汤就往外走，我追出门去数落他糟蹋粮食，他竟头也不回就扎进了雨雾里。']
}
function inquiry(w,p){
 if(!p||p.place!==w.where||p.options.length===0||w.turn>1||!Object.hasOwn(inquiries,p.id))return null
 if(['samuel','noah','howe'].includes(p.id)&&w.watch.marks.length<3)return null
 return inquiries[p.id]
}
// The previous server can still be running. Seed this edition once from a
// consistent read-only snapshot, never share the two servers' writer slot.
export function importBook(source,insert){
 const row=source.prepare(`SELECT t.content,t.revision,c.ms FROM timeline t
   LEFT JOIN town_clock c ON c.slot=t.slot AND t.revision=c.revision
   WHERE t.slot='watch_book' ORDER BY t.revision DESC LIMIT 1`).get()
 if(!row)return
 const w=JSON.parse(row.content)
 if(row.ms!=null)w.clock.nowMs=row.ms
 if(running(w))w.watch.leg=w.clock.nowMs
 // The original street or room may now be built over.
 w.watch.pos=stops[w.where]??stops.street
 w.watch.at=w.clock.nowMs
 insert.run('watch_book',row.revision,JSON.stringify(w))
}
export function create(slot='',{council=false}={}){
 const w=townWorld()
 const postings={lin:'desk',samuel:'chapel',arthur:'hall',finch:'gate',nelly:'market',rose:'post',carter:'gate',
  frost:'inn',stan:'mine',opal:'chapel',howe:'hall',dale:'inn',ida:'mine',iris:'market',miles:'pier',nora:'market',
  joel:'counter',otto:'gate',ruth:'desk',june:'alley',percy:'hall',ada:'pier'}
 w.watch={mapVersion:2,postings,pos:stops.desk,at:w.clock.nowMs,marks:[],sites:[],stage:0,leg:w.clock.nowMs,inferred:false}
 w.events=[]
 note(w,'我叫埃德蒙·维尔，借调来灰港档案馆轮值。案头那封退信寄给了旧友托马斯·里德，他死于十三年前的矿难。我只能验外封。看过蜡印，再问馆里的林。')
 w.traces=[]
 const pinned=/^(?:test_)?margin_v([1234])$/.exec(slot)
 if(pinned){
  w.watch.studySlot=slot
  if(council&&pinned[1]==='4')w.council={manual:true}
  beginMargin(w,Number(pinned[1]))
  if(wardEnabled(w)){
   w.watch.postings.dale='market'
   w.watch.mapVersion=3
   w.watch.routeEdition=12
   applyOccupations(w)
   openRegister(w)
  }
  if(w.council)w.margin.history[0].text='诺拉在同一行字下面画了两个圈。一个圈是新墨，一个圈里，写着她父亲的名字。值房的打算还没送到。'
 }
 return w
}
// The separate rehearsals follow the same travel, consent, delivery
// and deadline rules as the full investigation. They never edit that slot.
export function upgradeSurvey(w){
 const a=w.watch
 if(!a||a.mapVersion>=3)return false
 if(wardEnabled(w)&&a.mapVersion>=2){
  a.postings.dale='market'
  if(!w.lamp?.room&&!w.watch.returns?.inside&&!lanes.nearest(a.pos,.355)){
   // Retain a valid old address. A displaced wall should only move the feet
   // to the adjacent walkable sample, with the district stop as a fallback.
   a.pos=lanes.nearest(a.pos)??[...(stops[w.where]??stops.desk)]
   a.at=w.clock.nowMs
   w.where=zone(a.pos)
  }
  a.mapVersion=3
  return true
 }
 if(a.mapVersion>=2)return false
 // Keep the old investigation and clock. Only migrate the physical footing.
 if(['mine','gate'].includes(w.where)||w.where==='street'&&
    (a.pos[0]>37&&a.pos[1]<-25||a.pos[0]>-10&&a.pos[0]<-3&&a.pos[1]<-45&&a.pos[1]>-56)){
  a.pos=stops[w.where]
  a.at=w.clock.nowMs
 }
 if(a.works){delete a.works.start;delete a.works.feet}
 a.mapVersion=2
 return true
}
export async function openBook(slot=''){
 const council=/^(?:test_)?margin_v4_council([ABC])$/.exec(slot)
 if(council)return (await import('./council.mjs')).startTrial(council[1],slot)
 const match=/^((?:test_)?margin_v4)_(tide|hall|works|cape)$/.exec(slot)
 if(!match)return create(slot)
 const trial=match[2]
 const w=create(match[1])
 w.watch.studySlot=slot
 await command(w,{type:'travel',where:'market'})
 await command(w,{type:'margin',op:trial==='tide'?'strip':'joint',stamp:marginView(w,waiting(w)).stamp})
 await settle(w,trial==='works'?at(10,0,2):at(8,10,1))
 await command(w,{type:'travel',where:{tide:'pier',hall:'hall',works:'gate',cape:'mine'}[trial]})
 return w
}
function locate(w,m){
 const p=[m.x,m.z]
 if(w.margin?.edition===4&&privateLane(p)&&yardView(w).active)
  requireThat(w.watch.returns?.inside,'先从侧院入口走近。')
 requireThat(p.every(Number.isFinite)&&distance(w.watch.pos,p)<=1.1+6.35*(w.clock.nowMs-w.watch.at)/1000,'隔着这几步街面可伸不过手去，先沿着路走近些吧。')
 w.watch.pos=p
 w.watch.at=w.clock.nowMs
 w.where=zone(p)
}
function after(w){
 const a=w.watch
 if(a.routeEdition>=12&&w.turn===2&&w.act.pledge&&w.act.delivery==='accepted')a.goodbye??=w.clock.nowMs
 // Some actions advance the legacy clock internally (e.g. an errand).
 while(running(w)&&a.leg+dwell[a.stage]<=w.clock.nowMs)recordLeg(w,false,a.leg+dwell[a.stage])
 return w
}
export async function settle(w,ms){
 const events=[]
 while(running(w)){
  const next=w.watch.leg+dwell[w.watch.stage]
  if(next>ms||next>=at(9,41))break
  events.push(...await settleTime(w,Math.max(w.clock.nowMs,next)))
  recordLeg(w,false,next)
  events.push({kind:'postalLeg',atMs:next})
 }
 events.push(...await settleTime(w,ms))
 after(w)
 rollRegister(w)
 return events
}
export async function command(w,m,speak){
 const prior=w.chat.length,turn=w.turn
 const game=await perform(w,m,speak)
 resolveTable(game)
 if(isShift(game)){
  onExchange(game,prior,m)
  if(m.type==='advance'&&m.choice===0&&turn===4&&game.turn>4)game.watch.folio.registerOpened=true
  rememberDemand(game)
  rollRegister(game)
 }
 return game
}
async function perform(w,m,speak){
 if(m.type==='restart')return openBook(w.watch.studySlot)
 if(m.type==='ending')return townCommand(w,m,speak)
 requireThat(!w.verdict,'这卷案宗已经落印封存，再动不得笔了。')
 const a=w.watch
 if(a.returns?.inside&&yardView(w)?.active)
  requireThat(m.type==='step','先离开分拣侧院，再办其他事情。')
 requireThat(!w.lamp?.room||m.type==='lodging','先离开住处，再去街上办事。')
 if(w.pendingChapter)requireThat(!['advance','ledger','subq'].includes(m.type),'这份决定已经交出，不能再交一次。')
 if(!['confirm','cancel'].includes(m.type))delete w.suggestion
 if(['step','letter','observe','search','yard','tide','works','cape'].includes(m.type))locate(w,m)
 // Only a stationary step or the matching completion can keep the listening interval.
 if(a.works?.feet&&!(m.type==='works'&&m.op==='heard')&&
    (m.type!=='step'||distance(a.works.feet,a.pos)>.2)){
  delete a.works.start
  delete a.works.feet
 }
 switch(m.type){
 case 'friends':{
  const parsed=friendsInput.parse(m),prior=[w.where,a.pos,a.at]
  locate(w,parsed)
  try{return after(await askFriends(w,parsed.op,settle,touch))}
  catch(e){[w.where,a.pos,a.at]=prior;throw e}
 }
 case 'voice':{
  const parsed=voiceInput.parse(m),prior=[w.where,a.pos,a.at]
  locate(w,parsed)
  try{return after(await voiceAction(w,parsed,{settle,advance:choice=>townCommand(w,{type:'advance',choice},speak)}))}
  catch(e){[w.where,a.pos,a.at]=prior;throw e}
 }
 case 'folio':return handleRegister(w,m,settle,()=>listTasks(w))
 case 'readBell':readBell(w);return w
 case 'ward':{
  const parsed=wardInput.parse(m),prior=[w.where,a.pos,a.at]
  locate(w,m)
  try{return await wardAction(w,parsed,{settle,zone})}
  catch(e){[w.where,a.pos,a.at]=prior;throw e}
 }
 case 'lodging':return lampAction(w,lampInput.parse(m),{settle,wait:waiting(w),stops})
 case 'cape':return capeAction(w,m,settle)
 case 'works':return worksAction(w,m,settle)
 case 'tide':return tideAction(w,m,settle)
 case 'yard':return yardAction(w,m,settle)
 case 'margin':return playMargin(w,m,settle)
 case 'chime':{
  const b=boundary(w)
  requireThat(b&&b.kind===m.until,'怀表指针已经走过了那一刻，先看看眼下的时辰再做打算吧。')
  await settle(w,b.atMs)
  return w
 }
 case 'wait':
  if(m.until==='seal'&&!w.turn){
   await settle(w,at(9,41))
   return w
  }
  break
 case 'step': return w
 case 'subq':
  requireThat(w.margin?.edition===4&&w.turn===2&&w.where==='desk'&&!w.official,'只能在核算工钱时于档案馆查一次原卷。')
  return townCommand(w,m,speak)
 case 'go': throw Error('眼下这卷案簿还办不了这桩事，不妨另寻他径。')
 case 'travel':
  requireThat(Object.hasOwn(stops,m.where),'手头这张灰港街图上，可找不着这个地名。')
  {
   const travel=fare(w,m.where)
   requireThat(travel.minutes>=0&&(m.minutes===undefined||m.minutes===travel.minutes),'出发位置变了，请重新查看路线。')
   if(travel.minutes){
    w.where='street'
    await settle(w,w.clock.nowMs+travel.minutes*60000)
   }
  }
  w.where=m.where
  a.pos=stops[w.where]
  a.at=w.clock.nowMs
  if(a.returns)a.returns.inside=false
  return w
 case 'letter':
  requireThat(!w.turn&&!a.stage&&w.where==='desk'&&distance(a.pos,[17.55,43.5])<=3.3,'那封信还压在档案馆的桌案上呢，得走回桌边才够得着。')
  requireThat(!a.marks.includes(m.part),'这一处的痕迹我已经细细看过、记进手记了。')
  requireThat(m.part!=='tide'||a.marks.includes('wax'),'先借着正光瞧清封蜡上的印心，再压低灯光看底下藏了什么。')
  a.marks.push(m.part)
  note(w,w.margin?.edition===4&&m.part==='number'
    ?'信背有一排市政厅的注销孔。手写的「退件 413」底下还压着一道朝反方向弯的钩。信该封存了，邮局为什么还要送？先核对交接副联。有空再去分拣窗查旧字盘。'
    :inspections[m.part])
  if(a.marks.length===3){
   a.leg=w.clock.nowMs
   note(w,'教区刚盖下还发软的火漆，市政厅却早已打上了作废孔——这封信偏偏两头都说不通。我把信交还诺亚，照例要一份副联；趁他跑腿的工夫，我倒想跟出去瞧瞧他究竟要进哪几扇门。')
  }
  return w
 case 'search':
  requireThat(!a.sites.includes(w.where),'这一处的眉目我已经记进手记里了，不必再翻看一遍。')
  a.sites.push(w.where)
  note(w,sites[w.where])
  return w
 case 'observe':
  requireThat(!w.turn&&a.marks.length===3&&a.stage===m.stage&&a.stage<4,'桌案上那封信还有痕迹没验全，先看仔细再跟出去也不迟。')
  requireThat(distance(a.pos,stations[a.stage])<=6.25,'隔得太远，海雾遮着眼，根本瞧不清诺亚手里接过了什么物件——再凑近几步。')
  requireThat(w.clock.nowMs-a.leg+350>=lengths[a.stage]*1000/2.08,'诺亚这会儿还在路上，等他停下脚步交接时再瞧。')
  recordLeg(w,true,w.clock.nowMs)
  return w
 case 'infer':
  requireThat(!w.turn&&a.stage===4&&!a.inferred,'诺亚这趟差事还没跑完，手头的副联也不齐——等走完这一圈再下断语吧。')
  requireThat(m.answer==='void',m.answer==='faith'?'教区的印钳既能外借，光凭他手里接过一把钳子，可定不了这孩子是回声会的人——再想想真正说不通的地方。':'信封上只落了收件人的姓名，凭这断定不了寄信人是谁。把退件簿和邮袋清单并排搁在一起瞧瞧？')
  a.inferred=true
  note(w,w.margin?.edition===4?'邮差还没去东街，退件簿上却签好了「已退回」。下午四点玛莎早就上工了，岂不正合了这笔账？怀里的《未定稿》烫得灼手，只有「下午四点」还泛着湿光。':'真是见了鬼——邮差压根还没往东街迈步，退件栏里倒先签上了他的名字！就在这时，怀里的《未定稿》骤然发烫。翻开那页，墨迹大半都已凝固，唯独「下午四点」四个字还泛着湿光。')
  return w
 case 'ledger':
  requireThat(w.turn===2&&w.where==='desk','那几卷旧账册摊在档案馆的桌案上呢，回馆里再细细核算吧。')
  requireThat(m.shares===13,'总支出是三十九便士，按每人三便士算，你填下的这份数目可对不上账——再拨拉一遍算盘。')
  return townCommand(w,{type:'advance',choice:0})
 case 'advance':
  if(!w.turn)requireThat(a.inferred,'眼下墨迹还是干的——先把诺亚这几趟经手的来龙去脉理清，再看书页上哪一处松动了。')
  if(w.turn===2&&m.choice===0)throw Error('这笔账容不得含糊，先亲手把核算出的份数填进格子里吧。')
  if(w.turn===7)requireThat(!a.folio?.voice?.begin,'点名已经开始。按 Z 回到那一页，等本人作答。')
  if(w.turn===7)requireThat(w.where==='desk','纪念点名的名册摆在档案馆桌前，得亲自回到馆里去主持。')
  break
 case 'talk':{
  requireThat(!hidden(w,m.id),'眼下这会儿不方便搭话，另找个时机再来吧。')
  const p=townView(w).people.find(c=>c.id===m.id)
  const line=!m.free&&[inquiry(w,p),p?.options.length&&marginInterview(w,m.id),
   ...(p?.place===w.where&&p.options.length?[...studyQuestions(w,m.id),...isShift(w)?provenance(w,m.id):[]]:[])].find(pair=>pair&&pair[0]===m.text)
  if(line&&line[0]===m.text){
   w.chat.push({id:p.id,name:p.name,q:m.text,a:line[1],event:'',turn:w.turn,time:formatTime(w.clock.nowMs),source:'interview'})
   const report=p.name+'说，「'+line[1]+'」'
   if(!w.events.some(e=>e.text===report))note(w,report)
   return w
  }
  break
 }
 }
 return after(await townCommand(w,m,speak))
}
const hidden=(w,id)=>id==='martha'&&w.turn<2||id==='noah'&&w.turn===1&&w.knock
// Show only public shifts and the investigator's own progress. Never infer
// who will agree, a hidden name, private beliefs or a predicted verdict.
function mainLead(w,people){
 const signed=w.signed.some(id=>memory(w,id).some(m=>m.object==='testimony'))
 const missing=[]
 if(w.act.verdict!=='thirteen')missing.push('夜班账')
 if(!signed)missing.push('工钱证人')
 if(!w.sawBell)missing.push('守钟人口供')
 if(!w.hasName)missing.push('旧名')
 if(w.turn>=7&&!w.invited)missing.push('请柬')
 if(w.missedHearing)missing.push('主持点名')
 const guide={missing,job:'',signed,invited:w.invited,nameKnown:!!w.hasName}
 if(w.verdict||w.turn<2)return guide
 const locate=(job,id,action,question)=>{
  const actor=people.find(p=>p.id===id)
  if(!actor||!Object.hasOwn(stops,actor.place))return false
  const local=actor.place===w.where
  const opt=actor.options.find(q=>q.includes(question))
  if(local&&!opt)return false
  if(opt)actor.options.unshift(...actor.options.splice(actor.options.indexOf(opt),1))
  Object.assign(guide,{job,id,place:actor.place,action,option:opt??''})
  return true
 }
 if(w.turn<=6&&!signed&&w.petitionAt!==w.turn){
  for(const id of ['lin','nora','grace','opal']){
   const p=w.people.find(p=>p.id===id)
   if(!p||p.asked.includes('核查委托'))continue
   if(locate('witness',id,'请'+p.name.split('·')[0]+'核实工钱','核实工钱'))return guide
  }
 }
 if(w.turn>=3&&!w.sawBell&&locate('bell','hermann','问赫尔曼为何点名','每年都要点名'))return guide
 if(w.turn>=3&&!w.hasName&&locate('name','grace','问格蕾丝那碗汤给谁','汤是给谁'))return guide
 if(w.turn===2||w.turn===7)Object.assign(guide,{job:'desk',place:'desk',action:w.turn===2?'核算夜班津贴':'主持纪念点名'})
 return guide
}
export function view(w){
 const v=townView(w),a=w.watch
 v.margin=marginView(w,v.deadline)
 const slots=streetSlots(w)
 const counts={}
 const people=[]
 // Only bodies on public shifts are sent to the renderer. Remote questions,
 // relationships and private knowledge stay in the simulation.
 for(const p of v.people){
  const model=w.people.find(c=>c.id===p.id)
  if(hidden(w,p.id))continue
  const place=placeOf(w,model)
  // A moving cast member retains the story conversation only where that
  // person and the player have actually met. No second standing body.
  const scheduled=Object.hasOwn(slots,p.id),contact=w.thread?.other===p.id||p.id==='r139'&&!!recordOf(w)&&onDuty(w)
  if(scheduled&&!(slots[p.id]&&!slots[p.id].indoor&&(model.initial||contact||model.tier>=1)&&place===w.where&&
   p.options.length&&zone(pointNow(w,p.id))===place))continue
  if(!Object.hasOwn(stops,place)&&place!=='route')continue
  if(!model.initial&&!contact&&!scheduled){
   const key=Number(model.id.slice(1))
   if(model.job!=='分拣员'&&(key+7*w.turn)%9!==0)continue
   counts[place]=(counts[place]??0)+1
   if(counts[place]>2)continue
  }
  const {id,name,job,gender,age,type,rank,pose,options}=p
  const question=inquiry(w,p)
  if(question)options.unshift(question[0])
  const follow=options.length&&marginInterview(w,p.id)
  if(follow)options.unshift(follow[0])
  if(options.length&&place===w.where)options.unshift(...studyQuestions(w,id).map(pair=>pair[0]))
  if(isShift(w)&&options.length&&place===w.where)options.unshift(...provenance(w,id).map(pair=>pair[0]))
  const position=wardEnabled(w)&&id==='dale'&&place==='market'?[7,-16]:wardEnabled(w)&&id==='martha'&&place==='desk'?doorPoints.visitor:w.margin?.edition===4&&(id==='nora'&&place==='market'?nora:id==='ada'&&place==='pier'?ADA:id==='otto'&&place==='gate'?OTTO:null)
  const stand=position??(wardEnabled(w)?id==='nelly'?doorPoints.stall:id==='hermann'&&w.turn!==7?doorPoints.warden:null:null)
  const fixed=stand?{x:stand[0],z:stand[1]}:{}
  people.push({id,name,job,gender,age,type,rank,pose,options:options.map(menuText),place,...(contact?{priority:true}:{}),...fixed})
 }
 const stage=w.turn?4:a.stage
 const dossier=(a.sources??w.traces.slice(0,a.stage).map(t=>({...t,source:'sight'}))).filter(t=>a.stage===4||t.source==='sight')
 const knock=w.turn===1&&w.knock?.witnessed?w.knock.outcome:''
 if(!w.turn){
  v.title='四一三号退件'
  v.description='案头压着一封寄给亡友托马斯的退信，先掀灯查验外封再说。'
  v.choices=[]
 }
 if(w.turn===2){
  v.choices[0]='核对矿井夜班津贴账'
  v.description='投递回执下面，压着十三年前鸦嘴井最后一班的工钱账。先请人核实，再提交份数。提交后，怀表会跳到明早。'
 }
 if(w.turn===4)v.description=w.hasName?'格蕾丝还记得那碗汤。旧名已经记进手记，不必再动墨。':'饭票上是十二份炖肉，另有一碗不加洋葱的土豆汤。问问北堤酒馆的格蕾丝，汤是给谁的？这条路不用墨。'
 if(w.turn===6)v.description='十二声钟响完，得有人亲口应到。爱德华愿不愿意来，要等他读过请柬。动笔前，先看看还有谁没问。'
 if(w.turn===7)v.description=w.invited?'档案馆门外聚满了人。关门，只有见证者听得到他的姓名。开门，全镇都会知道。无论哪扇门，爱德华都有权沉默。':'请柬没有寄出，今晚不会有人应到。想补寄，可在街上按 Esc 打开存档，回到「发请柬前」。'
 v.clues[2]=w.sawBell?'已问点名缘由':'待访守钟人'
 v.clues[3]=w.signed.length+' 人核账作证'
 // Localize only the response. Confirmation still compares the key in the stored draft.
 if(v.suggestion)v.suggestion={...v.suggestion,label:menuText(v.suggestion.label)}
 v.chat=v.chat.map(line=>line.source?line:{...line,q:menuText(line.q)})
 const extra=w.margin?.edition===4?{yard:yardView(w),tide:tideView(w),works:worksView(w),cape:capeView(w),
  guide:mainLead(w,people),score:{salt:w.margin.attention??0,yielded:!!w.margin.surrendered,route:w.verdict?.route??'',joint:w.margin.request?.kind==='joint'}}:{}
 const lamp=lampView(w,waiting(w))
 if(w.verdict&&lodgingEnabled(w))extra.receipts=privateReceipts(w)
 if(lamp){
  extra.lamp=lamp
  if(wardEnabled(w)){
   extra.ward=wardView(w)
   if(w.thread?.plan)extra.bell=bellReceipt(w)
   const courier=courierReceipt(w)
   if(courier)extra.courier=courier
  }
  if(extra.ward)extra.ward.walkers=extra.ward.walkers.filter(walker=>{
   const local=people.find(p=>p.id===walker.id)
   if(!local)return true
   local.journey=walker
   return false
  })
  if(w.turn===2)v.description='托马斯最后一班的工钱账，能和纪念碑上的名字对上吗？交卷后仍能调查。回住处按 N。'
  if(lamp.filed)v.description=lamp.filing
 }
 if(isShift(w)){
  extra.folio=atlas(w,{...v,...extra})
  if(w.turn>=2)extra.voice=voiceView(w)
 }
 if(w.verdict&&hasRegister(w)&&afterTable(recordOf(w)))extra.tableAfter=tableResults[afterTable(recordOf(w))]
 if(w.verdict&&hasRegister(w)&&voiceAfter(w))extra.voiceAfter=voiceAfter(w)
 return {...v,...extra,people,knock,dossier,boundary:boundary(w),body:{x:a.pos[0],z:a.pos[1]},marks:a.marks,inspected:a.sites,inferred:a.inferred,
  tail:{stage,seconds:Math.max(0,(w.clock.nowMs-a.leg)/1000)},hasBell:w.sawBell}
}
