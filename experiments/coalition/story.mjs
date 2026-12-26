import {clockAt as c,when,dayOf} from '../../world/port/travel.mjs'
import {evaluate,decision,option,local} from '../../docs/chronicles/emotions/model.mjs'
import {rehearse} from '../initiative/case.mjs'
import {walk,visit,atWork} from './itinerary.mjs'

// 所有对白、新车单、匿名家属、押金及交付期限均为试写。居民只从各自收到的事实选择下一步。
export const variants={heard:true,buyer:false,canWait:true,privateTalk:true,lateInvite:false,delay:false,turnBack:true,offer:true}
export const choices={relief:[false,true],inquiry:['silent','sign','post'],dispatch:['file','driver','shift']}
const prior=new Map()
function earlier({relief,buyer,heard}){
 const key=[relief,buyer,heard].join('/')
 if(!prior.has(key)){
  const {sale,yes,channel,reply,callers,rank}=rehearse({relief,buyer,heard})
  prior.set(key,{sale,yes,channel,reply,callers,rank})
 }
 return structuredClone(prior.get(key))
}
export function bargain(funded,offer){
 return decision(evaluate({兴奋:funded?14:44,羞窘:15}),[
  option('守约',2,10,160,{羞窘:.3},local),
  option('交副联',funded?1:8,2,40,{兴奋:.7},{...local,available:offer})])
}
function newBook(){
 const entries=[],views=new Map()
 function add(at,to,fact,source,root){
  if(!views.has(to))views.set(to,new Map())
  const view=views.get(to)
  if(view.has(fact))return
  const event={at,to,fact,source,root}
  entries.push(event)
  view.set(fact,event)
 }
 function tell(at,from,to,fact){
  const held=views.get(from)?.get(fact)
  if(!held||held.at>at)throw Error(from+' 此刻不能交出 '+fact)
  add(at,to,fact,from,held.root)
 }
 return {entries,tell,see:(at,who,fact)=>add(at,who,fact,'亲历',who+'/'+fact),
  has:(who,fact)=>views.get(who)?.has(fact)??false}
}
export function run(input={}){
 const p={relief:false,inquiry:'silent',dispatch:'file',...variants,...input}
 for(const [k,list] of Object.entries(choices))if(!list.includes(p[k]))throw Error('未知选择 '+k)
 for(const k of Object.keys(variants))if(typeof p[k]!=='boolean')throw Error('场景条件错误 '+k)
 const past=earlier(p),{entries,see,tell,has}=newBook()
 const visits=[],plans=[],orders=[]
 const log=(d,name,act,why)=>plans.push({d,name,act,why})
 function attend(...args){
  const v=visit(...args)
  visits.push(v)
  return v.ok
 }
 const H='海蒂',T='蒂莉',M='玛蒂',L='卢克',O='奥利弗',W='沃尔特',V='维尔',D='车夫',A='当班人'
 const printed=p.inquiry==='post',signed=p.inquiry==='sign'
 const full=past.yes>=3
 if(full)see(c(17,14,10),T,'听全逐户问话的分工')
 see(c(17,17,0),H,past.channel)
 log(17,'五班',past.channel+'，'+past.yes+' 票赞成','卢克要有人对敲门负责。沃尔特想提早叫车。里奇太太依然不接班。')
 const onSails=(name,day)=>atWork(name,day,13,25,'帆绳场')
 if(!onSails(H,18))throw Error('发现底联与原排班相冲')
 see(c(18,13,25),H,'两笔同额垫款')
 // 两张代垫条只让她想起以前错怪人的事。原始单据保留在经手人处。
 const move=decision(evaluate({羞窘:32,兴奋:24}),[
  option('请人分头对账',3,10,140,{羞窘:.5},local),
  option('先报有人重领',5,4,60,{羞窘:-.8},local),
  option('只抄下来',2,1,10,{},local)])
 log(18,H,move.choice,'她想当那个能签账的人。上回抢着揭发，害人白跑三趟。这回她想让第二个人自己问。')
 if(!attend(H,'desk',c(20,8,20),c(20,8,22),c(20,8,27)))throw Error('海蒂无法亲送抄件')
 tell(c(20,8,22),H,V,'两笔同额垫款')
 tell(c(20,8,22),H,V,past.channel)
 const receipt=signed?'具名收件回条':printed?'匿名征集车票':null
 if(receipt){
  see(c(20,8,25),V,receipt)
  tell(c(20,8,26),V,H,receipt)
 }
 const recruits=[]
 if(move.choice==='请人分头对账'&&onSails(H,21))for(const name of [T,M]){
  const met=onSails(name,21)
  if(met){
   tell(c(21,13,25),H,name,'两笔同额垫款')
   if(receipt)tell(c(21,13,25),H,name,receipt)
  }
  const willing=name===T?has(T,'听全逐户问话的分工')||has(T,'具名收件回条'):
    !has(M,'匿名征集车票')&&p.privateTalk
  const invited=met&&willing
  const joined=invited&&attend(name,'ferry',c(24,13,10),c(24,13,27),c(24,13,34))
  const why=!met?'两班没碰头。':!willing?(name===T?'没人肯在委托上署名。她怕最后只剩自己的名字。':
    printed?'征票纸贴了出去。她答应过人家，街坊议论起来就不再问。':'那户人不愿作证。她没有替人家答应。'):!joined?'赶不回来。':
    name===T?'她只验车号，得有人跟她一起担责。':'她坚持单独问出钱的人，不让她先听车夫的说法。'
  log(21,name,joined?(name===T?'接下验票':'只接私访'):'谢绝',why)
  recruits.push({name,met,joined})
 }
 const joined=name=>recruits.some(r=>r.name===name&&r.joined)
 const invited=joined(T)
 if(invited)log(23,T,'另请奥利弗来认车','她问车夫，坐在后面的人喊不出声怎么办。车夫才说那辆车少一根铃绳。')
 const heidi=attend(H,'ferry',c(24,13,10),c(24,13,27),c(24,13,34))
 const luke=attend(L,'ferry',c(24,13,10),c(24,13,27),c(24,13,34))
 if(!heidi)throw Error('海蒂不能赴约')
 const tilly=joined(T),mattie=joined(M)
 // 独立来源。两路合起来也只证明两笔去程，不能证明到底有几人赴会。
 if(mattie){
  see(c(24,13,27),M,'两户分别垫钱')
  tell(c(24,13,30),M,H,'两户分别垫钱')
  if(luke)tell(c(24,13,31),M,L,'两户分别垫钱')
 }
 if(tilly){
  see(c(24,13,27),T,'两张去程存根')
  tell(c(24,13,30),T,H,'两张去程存根')
 }
 const pair=has(H,'两户分别垫钱')&&has(H,'两张去程存根')
 if(luke)log(24,L,mattie?'愿垫一趟回程钱':'只肯替人看车号',mattie?'两家都垫过钱。他怕回程没人管，先备好一份。':'他不肯从两笔同额的钱猜出谁答应过谁。')
 log(24,H,pair?'撤下重领疑问，追问谁保回程':'把重领那格空着',pair?'有人逐户问过，有人独立核过票面。':'少了一路见证。她在空格旁写下「还没问全」。')
 const repair=invited&&attend(O,'ferry',c(24,13,p.lateInvite?20:10),c(24,13,27),c(24,13,34))
 let deal=null
 if(repair){
  see(c(24,13,28),T,'渡口交单号')
  tell(c(24,13,29),T,O,'渡口交单号')
  see(c(24,13,33),H,'奥利弗修了车铃')
  deal=bargain(past.sale,p.offer)
  log(24,O,'答应保密，替车夫补好铃绳','只拿车号认车。手艺能修铃，辨响的本领查不了人心。')
 }else if(invited){
  see(c(24,13,27),H,'交车时没见到船匠')
  log(24,O,'没赶上交车','等他收到口信再走，车已经离开渡口。没有拿到副联。')
 }
 if(printed)tell(c(25,8,10),V,W,'匿名征集车票')
 if(deal){
  log(25,O,deal.choice,deal.choice==='交副联'?'为了拿到一季修车活，他随投工单附了车号。知道这违背了答应蒂莉的事。':
    past.sale?'卖板的定钱已经够开铺了。他把副联锁进抽屉。':'这回没人肯拿长工单换一张副联。')
  if(deal.choice==='交副联')tell(c(25,12,0),O,W,'渡口交单号')
 }
 const leak=has(W,'渡口交单号')
 const site=leak||has(W,'匿名征集车票')?'stable':'ferry'
 const went=attend(W,site,c(26,19,30),c(26,19,46),c(26,19,52))
 const saw=went&&site==='ferry'&&atWork(L,26,19,46,'河船渡口')
 // 保留的一辆车。只允许原车夫注销旧单并出下一张，未付的候车优先权在封簿时失效。
 const change=(at,use,by)=>orders.push({at,use,by})
 change(c(24,13,27),'候回','车行暂留')
 if(went){
  log(26,W,site==='stable'?'换在车行交单':'照旧在渡口交单',leak?'从应聘的副联知道有人在查哪辆车。':printed?'他看过告示，决定避开渡口。':'他以为没人盘问，要把车调去接另一拨人。')
  see(c(26,19,46),D,'沃尔特退自己的票')
  see(c(26,19,47),D,'候回改接人')
  change(c(26,19,47),'接人',W)
 }
 if(saw){
  see(c(26,19,47),L,'候回改接人')
  see(c(26,19,48),L,'沃尔特退自己的票')
 }
 const paid=saw&&has(L,'两户分别垫钱')&&p.canWait
 if(paid){
  see(c(26,19,50),L,'回程已付')
  change(c(26,19,50),'回程',L)
 }
 log(26,L,!saw?'在渡口等到换班':paid?'从自己工钱里垫了车费':!p.canWait?'没留住车夫':'记下改派，没垫钱',
  !saw?'没有在岗口看见交单，不知道车去了哪里。':paid?'他只保住这一辆车。沃尔特改走路。':'看见改派和有办法拦住，是两件事。')
 // D27 按人发回执。车行的改派联与司机口述属于同一个来源。
 const returned=attend(H,'ferry',c(27,9,40),c(27,9,50),c(27,9,55),{place:'desk',until:c(27,10,5)})
 const metLuke=attend(L,'ferry',c(27,9,40),c(27,9,50),c(27,9,55))
 if(returned&&metLuke&&saw){
  tell(c(27,9,50),L,H,'候回改接人')
  tell(c(27,9,50),L,H,'沃尔特退自己的票')
  if(paid)tell(c(27,9,50),L,H,'回程已付')
 }else if(returned&&went&&(tilly||printed)){
  tell(c(27,9,51),D,H,'候回改接人')
  tell(c(27,9,51),D,H,'沃尔特退自己的票')
 }
 const report=walk('ferry','desk',c(27,9,55))
 const disclosed=['候回改接人','沃尔特退自己的票','两户分别垫钱','两张去程存根','回程已付','奥利弗修了车铃','交车时没见到船匠']
 if(returned&&report)for(const fact of disclosed)if(has(H,fact))tell(report.arrive,H,V,fact)
 const proof=has(V,'候回改接人')
 const automatic=pair&&has(H,'候回改接人')
 if(automatic){
  tell(c(27,10,5),H,A,'候回改接人')
  tell(c(27,10,5),H,A,'两户分别垫钱')
  tell(c(27,10,5),H,A,'两张去程存根')
  log(27,H,'自己递出一封联署','渡口另有一人捎信给当班人。她亲手给维尔的只是一份抄件。')
 }
 const delivery=p.dispatch==='driver'&&proof&&!has(V,'回程已付')?walk('desk','stable',c(27,10,p.delay?27:20)):null
 const arrived=!!delivery&&delivery.arrive<c(27,10,30)&&p.canWait
 if(p.dispatch==='shift'&&proof)tell(c(27,10,25),V,A,'候回改接人')
 const seized=has(A,'候回改接人')
 if(seized)log(27,A,'收起空白票本，另请一班复查','当班人只能扣住尚未发出的票。车夫手里的单照旧。')
 if(arrived)change(delivery.arrive,'回程',V)
 if(orders.at(-1).use==='候回')change(c(27,10,30),'空驶','未收到车费')
 const ride=orders.at(-1).use==='回程',payer=ride?orders.at(-1).by:null
 const bell=repair&&ride&&p.turnBack
 const end=ride?(p.turnBack?'乘车折返':'自愿留下'):(p.turnBack?'在钟门等车':'自行赴约')
 log(28,'受邀人',end,ride?(p.turnBack?bell?'她拉了绳。车夫没向旁人再问一遍。':'她拍响车板，车夫走过一段才听清。':'她让车继续等，没有人可以替她反悔。'):'第二拨人占了这辆车。第一户还有自己的决定。')
 // 查到交底的人需要反向送达。收了票本并不使海蒂立即知情。
 const exposed=leak&&seized
 if(exposed){
  see(c(29,8,0),A,'副联附在投工单')
  tell(c(29,13,25),A,T,'副联附在投工单')
 }
 const future={
  nextKeeper:has(T,'副联附在投工单')?'换人领号':repair?'仍托奥利弗领号':'暂不外借',
  nextLedger:pair?'海蒂和玛蒂分栏复核':mattie?'家属可单独回话':tilly?'只存票面':'无人接手',
  nextWork:leak?'拿到修车活':past.sale?'用卖板钱开铺':'等下一单',
  nextIssuer:seized?'另班到场才发票':'仍由原班领票'
 }
 if(tilly)log(29,T,future.nextKeeper,exposed?'另班核了退回的副联，才把工单送给她看。':'不凭一次改派给谁定罪。')
 // D30 再来一笔托付。原先的撤信、押金和信任各改变一个动作，不能互相折抵。
 const next={
  canIssue:!seized,
  canCollect:repair&&!has(T,'副联附在投工单'),
  reply:has(H,'具名收件回条')?'海蒂带收条来取具名副本':printed?'另一户人拿着告示来问自己的车费':'海蒂捎来便条，说底稿还在补帆桌',
  hearsay:!!(leak&&!exposed)
 }
 log(30,printed?'另一户人':H,next.reply,future.nextLedger+'。'+(next.canIssue?'原班仍可领票。':'原班得等第二班到场。'))
 return {p,past,recruits,plans,visits,entries:entries.sort((a,b)=>a.at-b.at),orders,deal,printed,signed,tilly,mattie,pair,repair,leak,site,saw,paid,
  packet:entries.filter(x=>x.to===V&&dayOf(x.at)===27).map(x=>x.fact),
  proof,reportAt:when(report.arrive,true),automatic,delivery:delivery&&when(delivery.arrive,true),arrived,seized,ride,payer,bell,end,exposed,future,next}
}

