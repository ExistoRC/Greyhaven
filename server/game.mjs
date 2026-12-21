import {cast,lines} from './voices.mjs'
import {converse,investigate,archive} from './model.mjs'

export const newGame=()=>({
 phase:0,early:false,ink:3,time:'09:21',hour:9,delivery:'pending',request:'none',gossip:false,
 pledge:false,copy:false,trace:false,survey:false,wageSlip:false,held:false,archive:null,verdict:null,live:false,
 log:['09:21　书上写的事发生了。诺亚果然在灯下停步，系紧邮袋。'],talk:[],previous:null
})
const event=(s,text)=>s.log.push(s.time+'　'+text)
function moveClock(s,t){
 s.time=t;s.hour=Number(t.slice(0,2))
}
export function deliveryOutcome(s){
 return !s.early?'absent':(s.relayHeard??(s.request==='help'))?'refused':'accepted'
}
function advance(s,early){
 if(s.phase===0){
  s.early=early;s.ink-=early?1:0;s.phase=1;moveClock(s,'09:41')
  event(s,early?'墨迹变干。诺亚重新排过邮袋，往东街拐去。':'你搁下了笔。邮差先往码头走，信还在他包里。')
 }else if(s.phase===1){
  // 传话早于投递。好意不一定换来信任。
  s.gossip=s.relayHeard??(s.request==='help')
  const home=s.early
  s.delivery=deliveryOutcome(s)
  s.phase=2
  moveClock(s,home?'10:26':'16:20')
  if(s.gossip)event(s,s.relayHeard?'梨摊的替班口信赶在敲门前传到。玛莎怕厂里以为她要误工，把信退了回去。':'梨摊的婶子挨个找替班，车间里却传成了“里德家的死人又寄钱了”。')
  event(s,s.delivery==='accepted'?'门铃响了。玛莎说她签收了信，只托你查一笔夜班钱。':s.delivery==='refused'?'玛莎隔着门退了信。诺亚低头走过街角。工程处的旧账到了。':'邮局送回执来，东街无人应门。工程处请你核查末班津贴。')
  if(!home)event(s,'医院门口换了下午的出诊牌。')
 }else if(s.phase===2){
  s.phase=3;moveClock(s,s.early?'14:05':'16:45')
  event(s,'诊室准时开门，海风把一张候诊号吹到了街上。')
 }
}
const locs={
 desk:['noah','martha','elaine','austin','lucia','edward'],
 post:['noah','elaine'],east:['martha','lucia'],pier:['edward','austin']
}
export function presence(s){
 return {noah:'post',martha:s.delivery==='accepted'&&s.phase===2?'desk':s.early&&s.phase===2?'east':null,
 elaine:'post',austin:'pier',lucia:'east',edward:'pier'}
}
export function view(s){
 const here=presence(s)
 const people=Object.keys(cast).filter(id=>here[id]).map(id=>({
  id,name:cast[id][0],job:cast[id][1],place:here[id],choices:lines(s,id).slice(0,-2).map(l=>l.label)
 }))
 const records=[
 ['死亡册','D · 1884 / 31','海潮事故 · 死亡登记','托马斯·里德　矿工｜东街三号｜遇难于 1884 年 10 月 31 日｜全册十二人，末页有市政印。'],
 ['住户卡','E · 1897 / 03','东街三号','现住户　玛莎·里德｜与原户主关系　妻子｜北岸罐头厂女工｜同址家属持证可代收准许代领的信。'],
 ['班表','F · 1897 / 29','罐头厂 · 周五','玛莎·里德｜上午十一时，东街上工车发车。｜下午六时，下工。｜今日照常换班。']
 ]
 if(s.copy)records.push(['签字联','B · 1884 / 08','商会的抄件','奥斯汀用指甲在前任签字处掐了一道。｜井下津贴　三先令三便士。｜复核栏也清楚可见，无冲销。'])
 if(s.trace)records.push(['采访笺','I · 1897 / 29','伊莱恩的速记','两排针眼。原本拆过，签名页是后来缝上去的。｜署名的地方沾着一团没干的墨。'])
 if(s.survey)records.push(['施工图','C7 · 北堤','工程师的铅笔线','北堤六号　原鸦嘴井｜一条小路从井口一直通到旧酒馆。'])
 if(s.wageSlip)records.push(['罚单','W · 1897 / 29','一张两面写字的纸','正面　芬奇记玛莎今日缺勤，扣去全天工资。｜背面　开工前验收罐盖六箱，玛莎·里德、芬奇签收。'])
 if(s.archive?.ok)for(const [i,key] of s.archive.refs.entries()){
  const entry=archive.find(a=>a[0]===key)
  records.push([['旧报','旧规程','夜班账','复核簿'][i],key,['泵站合并','津贴计价','报销凭证','冲销与核准'][i],entry[1]+(i===2?'｜账房注　一先令合十二便士。':'')])
 }
 return {...s,records,people}
}
function effect(s,id,line){
 const key=id+'/'+line.id
 if(key==='noah/help'||key==='noah/quiet'){
  if(s.request===line.id)return
  s.request=line.id
  return line.id==='help'?(s.town?'诺亚去托人换班。若想改口，要在敲门前留足三分钟。':'诺亚去托人换班。下一次拨动怀表前还可以叫住他。'):'诺亚把地址折进邮袋内层。'
 }
 if(key==='austin/blame'&&!s.copy){
  if(s.talk.some(t=>t.id===id&&t.intent==='justice'))return '钥匙就缀在他的表链上。奥斯汀把手伸进了口袋。'
  s.copy=true;return '为了把责任推给前任，理事交出带签名的报销联，连背面的复核栏也保住了。'
 }
 if(key==='martha/boss'&&!s.wageSlip){s.wageSlip=true;return '玛莎要你把两面都抄一遍，好让互助会替她讨回工钱。'}
 if(key==='elaine/show'&&!s.held){s.held=true;return '伊莱恩第一次主动撤下了自己的稿子。她要先问家里人。'}
 if(key==='martha/promise'&&!s.pledge){s.pledge=true;return '你答应只核公账。玛莎指给你看信皮上那个带钩的“三”。'}
 if(key==='martha/repair'&&!s.pledge){s.pledge=true;return '你答应替玛莎保密。信还在邮局。'}
 if(key==='elaine/verify'&&!s.trace){s.trace=true;return '记者抽出一页速记。誊抄页的针眼没对齐。'}
 if(key==='edward/plan'&&!s.survey){s.survey=true;return '爱德华借出一张标着旧井名称的施工图。'}
}
function summary(s){
 return {early:s.early,delivery:s.delivery,copy:s.copy,pledge:s.pledge,trace:s.trace,verdict:s.verdict,ink:s.ink,gossip:s.gossip,log:s.log,held:s.held,wageSlip:s.wageSlip}
}
export async function act(s,m){
 const fail=msg=>{throw Error(msg)}
 if(m.type==='rewind')return {...newGame(),previous:s.phase>0?summary(s):s.previous,live:s.live}
 if(s.verdict)fail('这条分支已经合卷。')
 if(m.type==='live'){s.live=!!m.live;return s}
 if(m.type==='advance'){
  if(s.phase===0&&typeof m.early!=='boolean')fail('请决定是否动笔。')
  if(s.phase>0&&m.early!==undefined)fail('邮差已经出发。')
  if(s.phase>=3)fail('今天只剩核账了。')
  advance(s,m.early);return s
 }
 if(m.type==='talk'){
  const {id,text,place}=m
  if(!text?.trim()||!Object.hasOwn(cast,id)||presence(s)[id]!==place||!locs[place]?.includes(id))fail('对方不在这里。')
  const {line,source}=await converse(s,id,text.trim(),lines(s,id))
  const change=effect(s,id,line)
  if(change)event(s,change)
  s.talk.push({id,q:text.trim(),a:line.reply,time:s.time,source,change,intent:line.id})
  return s
 }
 if(m.type==='lookup'&&s.phase>=2&&!s.archive?.ok){
  s.archive=await investigate(s)
  if(s.archive.ok)event(s,'索引对上了。旧报、计价规程、报销单与复核簿已放上桌。')
  return s
 }
 if(m.type==='verdict'&&s.archive?.ok&&['thirteen','unknown'].includes(m.answer)){
  if(s.phase===2)advance(s)
  s.verdict=m.answer
  event(s,m.answer==='thirteen'?'你只写了“十三份”。死亡册里只有十二个名字。':'回执上写了“待核”。未证实的人名一个也没交出去。')
  event(s,s.breached?'你把公账送进工程处。对玛莎许过的诺言，已经没法收回了。':s.pledge?'你锁起私人的那页，只送出了公账。':s.trace&&!s.held?'伊莱恩收下公开记录的抄件，没向你索要信件。':'工程处收到一份没有私人姓名的回执。')
  if(s.held)event(s,'晚报没有开天窗。旧案报道的位置，换成了两则房租广告。')
  if(s.wageSlip)event(s,'互助会把罚单翻给工头看。他当着半车间女工的面，补回了那笔工钱。')
  if(s.copy)event(s,'签名联随回执入卷，工人互助会终于有了能追查的经手人。')
  return s
 }
 fail('这一步没有可用的依据。')
}
