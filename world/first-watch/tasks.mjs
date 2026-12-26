import {at,MINUTE} from '../schedule.mjs'
import {agencyView} from '../agency.mjs'
import {bellReceipt} from '../wards/bell.mjs'
import {inkCases,leaf,stamp,short,get,canTake,currentDay,visitDone,outstanding,fallback,availability} from './records.mjs'

const proofs={sponsor:'共同签名，申请复查',issue:'收下核准凭据',return:'拿回缺材料的通知',review:'签收复查凭据',hold:'核对收件簿',trace:'查无名索引',decline:'这次不办',pair:'凭回条签字确认',mask:'遮去姓名，留存根',seal:'只封存，不拆阅'}
const privateNotice='这一笔只能查公账。没有听过的证词、没看过的笔迹，不能补记。'
const dutyLabel=(a,r)=>a.id==='check'?(r.actorId==='lin'?'替林核对卷号':'当面核对编号'):proofs[a.id]??a.label
export function cashier(w){
 const a=availability(w)
 return {...a,word:a.seat?'今日正式复查已用 1/1':'今日正式复查还可办 1/1',hour:a.office?'18:00 前办完':'柜台暂不受理，08:10 开门'}
}
export function duties(w,add){
 const now=w.clock.nowMs,v=w.visit,post=w.turn>=2
 const memo=leaf(w)
 const seal=w.watch.marks.length<3?'在桌边按 F 验火漆、水痕和穿孔号。只看外封。':w.watch.stage<4?'按 C 等邮局送副联，或跟诺亚走一程。':!w.watch.inferred?'比对退件存根，找出没等签收就作废的一联。':!w.order?'邮袋未锁。按 B 决定要不要改投递时间。':'等邮局封袋。'
 const result={accepted:'玛莎自己签收了。只知道信送到她手里，封内尚无从得知。',refused:'玛莎没有签收。信退回邮局。她想弄清谁在替她请假。',absent:'无人应门。诺亚把信带回分拣窗。回执里没有门后的声音。'}
 add('R','letter','退件 413 该怎样交接？',post?'done':'open',{
  source:'林·梅森交班，邮电所等轮值官核对。',why:'收件人托马斯十三年前就死了。我的职责是查外封、对副联、登记谁接了信。没经家属允许，不得拆信。',
  next:post?result[w.act.delivery]:w.turn===1?w.knock?'等回执送到，才知道这趟交接怎样入账。':'去东街看投递。诺亚会听意见，玛莎自己决定。':seal,
  end:post?0:w.turn===1?w.knock?at(w.clock.early?10:16,w.clock.early?26:20):w.clock.early?at(10):at(16):at(9,41),
  place:!w.turn&&!w.order?'desk':'east',people:['lin','noah','martha'],action:post?'trail':!w.turn&&!w.watch.marks.length?'letter':'book',related:'answer'})
 if(v&&post&&v.outcome){
  const resolved=visitDone(w)
  const a=fallback(w)
  const arrived=outstanding(w)
  const who=v.outcome==='absent'?'noah':'martha'
  const text=v.outcome==='accepted'?['玛莎为什么找我？','她赶十一点的厂车。想查丈夫最后一班的工钱，又怕姓名传进车间。','只核公账、不记姓名。她同意之后才谈笔迹。','我答应守密。玛莎辨出了带钩的三，寄信人仍待查。']:
   v.outcome==='refused'?['谁替玛莎请了假？','玛莎还没进厂就领了罚单。她想知道是谁先说她要找人替班。','在东街听她说完，再问她愿不愿给你看罚单。','她给了我罚单。想知道消息从哪儿来，还得问梨市的人。']:
   ['诺亚第三次敲门时听见了什么？','诺亚带回原信，想核对无人签收的存根。他在分拣窗等到收班。','先问他听见了什么，再花五分钟核对存根。','退件存根已经核过。门后的答声仍只是诺亚的口述。']
  add('R','visitor',text[0],resolved?'done':arrived?'open':'lost',{source:'413 投递回执 · '+get(w,who).name,why:text[1],end:v.expiresAtMs,place:v.place,people:[who],
   next:resolved?text[3]:arrived?text[2]:a?.handled?'已补查公开记录。错过的私话无法补回。':a?.expired?'当面约见和补查都已错过。没有补录私话。':memo.follow==='return'?'林接待了玛莎，只留下夜班的公账卷号。':memo.follow==='sealed'?'露丝只收了封件，等你回档案馆亲自取。':'当面约见已过。可回档案馆查公开存根，不能补出口供。',action:arrived?'map':resolved||!a?'trail':'recheck',related:'answer'})
  if(a)add('R','recheck','错过来人，还能查什么？',a.handled?'done':a.expired?'lost':'open',{source:'档案馆 · 轮值官补查',why:privateNotice,place:'desk',people:['lin','ruth'],next:a.handled?
   a.person==='noah'?'存根只写着无人签收。':'已取到公账卷号，下一步可以查夜班工钱。':a.expired?'这班来不及调卷取件了。公账还能另找林核对，私话没有补录。':!a.request?'值房开门时，在案头申请补查。用三分钟，十分钟后取件。':!a.ready?'正在调卷。可先去做别的事。':'回馆取公开存根或封件。用三分钟，18:00 前办完。',
   completed:stamp(memo.collected),action:a.handled||a.expired?'trail':!a.open||a.request&&!a.ready?'clock':'recover',end:a.request&&!a.ready?memo.file+10*MINUTE:at(18,0,2)})
 }
 const desk=agencyView(w),raw=w.agency?.entries??[]
 for(const item of [...desk.items,...(desk.echoes??[])]){
  const r=raw.find(e=>e.id===item.id)
  const echo=w.agency?.ledger?.cases.find(c=>c.id===item.id)
  const who=item.actorId
  const duty=r?.kind==='initiative'
  const end=at(18,0,r?.day??currentDay(w))
  const lastDay=currentDay(w)>=2&&now>=at(18,0,2)
  const status=r?r.action==='decline'?'lost':r.action?'done':now>=end?'lost':'open':echo?.closed?'done':lastDay?'lost':'open'
  const title=echo?short(w,echo.applicant)+'的'+item.title.split(' · ').at(-1)+'还要复查吗？':duty?short(w,who)+'要我核哪一栏？':item.title
  const detail=readable(item.detail)
  const cause=echo?'申请人是'+get(w,echo.applicant).name+'。共同签名会留两个人的姓名。受理后止住后续开支，已经垫的钱不会退。':duty?'经手人只需要编号或封存记录。今天办完，明早才交下一班，不会传递私人正文。':'接班人收到登记联后才决定怎么办。拿到缺材料的通知，还得补证或申请复查。'
  const where=item.where||r?.where||''
  add('R',item.id,title,status,{source:(echo?'复查回音':'值房来函')+' · '+get(w,who).name,why:cause,place:where,end,people:[who,...echo?[echo.applicant]:[]],
   next:detail,actions:item.actions.map(a=>({...a,label:dutyLabel(a,item)})),action:status!=='open'?'trail':item.actions.length?'desk':where?'map':'clock',official:!!echo,actor:who})
 }
 for(const r of raw){
  if(r.day>=currentDay(w))continue
  const related=w.agency.ledger?.cases.find(c=>c.source===r.id)
  const name=get(w,r.actorId).name
  const label=r.kind==='initiative'?name+'的登记联':name+'的交班回执'
  const done=r.action&&r.action!=='decline'
  add('R',r.id,label,done?'done':'lost',{source:stamp(r.atMs)+' · 值房留档',why:'当时的登记只记下这一班做过的事。',next:done?
   (proofs[r.action]||'已核对编号')+'。'+(r.kind==='handoff'&&r.code==='return'?'还缺材料，申请人的损失仍可能增加。':related?'交班已送达。下一班的处理另见复查回音。':'这一班已处理。'):
   (r.action==='decline'?'我婉拒了。':'收班前没能办理。')+'没有代签。',people:[r.actorId],action:'trail',end:at(18,0,r.day)})
 }
 if(w.turn>=2)add('R','payroll','最后一班发了几份津贴？',w.pendingChapter?.turn===2||w.turn>2?(w.act.verdict==='thirteen'||w.pendingChapter?.choice===0&&w.turn===2?'done':'lost'):'open',{
  source:'工程处送来的公账 · 档案馆',why:'夜班共支了三十九便士。每份三便士。先数津贴份数，不能拿它当井下人数。',next:w.turn===2&&!w.pendingChapter?'在档案馆核算原卷。证人可以另外请，不占正式复查。':w.act.verdict==='thirteen'||w.pendingChapter?.turn===2&&w.pendingChapter.choice===0?'十三份津贴。碑上十二个名字。谁用了谁的工牌？':'账目暂存，仍可去问知情人。',place:'desk',action:w.turn===2&&!w.pendingChapter?'business':'trail',end:at(8,10,1),people:['lin','hermann'],related:'wages'})
 if(w.turn>=6)add('R','roll','今晚由谁亲口应到？','open',{source:'纪念点名 · 轮值官主持',why:'请柬只给本人一个选择。有人回答，也不能让旁人代他应声。',next:w.turn===6&&!w.pendingChapter?'先决定要不要递请柬，再赶回档案馆。':'回档案馆，决定由谁在场听答。',place:'desk',action:'business',people:['hermann','edward'],end:at(23,58,2)})
}
export function inquiries(w,add){
 const f=leaf(w),v=w.visit,b=bellReceipt(w),s=w.wards
 if(w.watch.marks.length||w.turn||w.chat.length){
  const answered=!!(w.turn>=2&&visitDone(w)),recheck=fallback(w)
  const next=w.turn<2?(!w.knock?'按 B 看还能动哪一笔。想亲眼确认，就到东街看投递。':'等回执。门口的事和回执上写的，未必一样。'):
    !answered&&outstanding(w)?'先去听来人讲完。能问什么，取决于这次投递发生了什么。':
    f.collected?'只能查到公账，门后的答声还没有亲证。':
    answered?w.act.delivery==='accepted'?'她认得笔迹。先查夜班工资和工牌，别急着认定寄信人。':w.act.delivery==='refused'?'罚单早于请假。到梨市追问第一句替班的话。':'没有签收人。诺亚听见的答声究竟是谁的？':
    recheck?.expired?'约见和补查都已错过。没有听见的事，不能补进记录。':'这次见面没赶上。回值房补查存根，或先找林查夜班公账。'
  add('J','answer',w.turn<2?'东街三号，谁会应门？':'东街三号，谁应了门？',answered?'done':w.turn>2||f.collected?'lost':'open',{source:w.watch.marks.length?'退件 413 · 我验过的外封':'退件 413 · 邮局登记',why:'信是寄给亡友托马斯的，能收信的却只有他的遗孀。玛莎十一点去工厂，原定投递却在下午四点。谁有机会替里德家开口？',next,action:w.turn<2?'book':outstanding(w)?'map':answered?'trail':recheck?'recheck':'trail',place:outstanding(w)?v.place:'east',people:['martha','noah',...w.relay?.visit?['nelly']:[]],related:'letter',end:w.turn>=2?v?.expiresAtMs??0:w.knock?0:w.clock.early?at(10):at(16)})
 }
 if(w.turn>=2&&(v?.status==='heard'||v?.status==='checked'||w.signed.length||w.chat.some(c=>c.turn>=2)||w.turn>=3||f.collected||visitDone(w))){
  const signed=w.signed.map(id=>short(w,id)).join('、')
  const checked=w.verifiedBy.map(id=>short(w,id)).join('、')
  add('J','wages','谁能替我核实夜班工钱？',checked?'done':w.turn===7?'lost':'open',{source:'公账以外的一份独立证词',why:'值房核卷号只查编号。核工资得另找当年账目的知情人。对方可以拒绝。',next:checked?checked+'已经复核，原话记在人物回条里。':signed?signed+'答应了。等下一班回话，答应不等于已经复核。':w.petitionAt===w.turn?'这一时段已经问过一人。下次交接后再问。':'找林或守钟人当面问。只可请一人，用三分钟，拒绝也算一次。',place:signed?'':'desk',people:[...new Set([...w.signed,'lin','hermann'])],action:signed?'people':'map',end:at(23,58,2),related:'payroll'})
 }
 if(b||w.knotSource||w.chat.some(c=>c.topic==='thread'||/小钟|听说什么怪事/.test(c.q))){
  const done=b?.read
  add('J','bell','小钟为什么缠着红线？',done?['declined','missed'].includes(b.result)?'lost':'done':!b&&w.turn>5?'lost':'open',{source:b?.origin??(w.knotSource?'奈莉的外甥 · 转述':'守钟人 · 亲见'),why:w.knotSource?'外甥把纸结藏在梨秤下。祭台上的线和水槽里的线是否同源，还需分开查。':'守钟人说祭台上的钟压着一根线。他没看见是谁放的。',next:b?.detail??(w.turn>5?'来不及委托。听来的话只能留作旁证。':'只能托一个人。可以请对方私下查，也可以问街坊。用三分钟。'),action:b?'thread':'map',place:b?.target??(w.knotSource?'market':'chapel'),people:b?[w.thread.owner,b.id]:['nelly','hermann'],end:b?0:at(10,0,2)})
 }
 if(w.turn>=3)add('J','oldname','那碗汤究竟是给谁的？',w.hasName?'done':w.turn>=7?'lost':'open',{source:'北堤酒馆 · 旧饭票',why:'汤碗是一个人吃过饭的线索。拿到旧名也不能替他承认身份。',next:w.hasName?'我已经知道旧名。把它留在私人手记里。':'先问格蕾丝。教区开柜是另一条路，要用一滴墨。',place:'inn',people:['grace','hermann'],action:w.hasName?'trail':'map',end:at(23,58,2)})
 if(w.watch.sites.includes('street'))add('J','knot','水槽里的线是哪来的？',w.knotSource||b?'done':'open',{source:'石板街排水槽 · 亲见',why:'我只认出了退件结，没见过谁把线丢在那里。',next:'向守钟人和梨摊打听。相同的颜色不能证明是同一根线。',people:['nelly','hermann','joel'],place:'market',action:'map'})
 if(s?.letter)add('J','net','网房能替水手答到吗？',s.collected?'done':w.turn>=7?'lost':'open',{source:'旧居十六号 · 寄给网房的便条',why:'水手还没回来。留着一张床，能不能证明他上过岸？',next:s.collected?'桑德斯太太愿意留床，不能替他答到。':'等午班送到网房窗口，再去取回条。',place:'pier',door:'net',people:[],action:'doors'})
 if(s?.bowl)add('J','soup','今晚的蓝碗留给谁？','done',{source:'北堤汤棚 · 一只蓝碗',why:'只够留一份汤，另一个人得绕路买面包。',next:s.bowl==='held'?'给夜班的盖尔留了汤。梅格得另买面包。':'梅格下工就能喝汤。盖尔得另买面包。',place:'pier',door:'soup',people:[],action:'doors'})
}
function transferStatus(w,c,i,r){
 if(r){
  const pence=r.loss?'这班少领了 '+r.loss+' 便士。':'这班没有扣钱。'
  const outcome={
   filed:'本人签字申请复查，原件留在了柜里。',
   petition:i===0&&w.watch.returns?.item==='receipt'&&w.watch.returns.delivered<c.end?'诺拉拿着退盘单找了账房。':'本人带凭据找了账房。',
   contest:i===2?'奥托拿测标时刻去争工钱，原件留在账房。':'她拿纸去争船钱，锅炉房便收不到这份原件了。',
   warn:i===0?'诺拉另封了字样，请阿黛尔核对旧版。':'阿黛尔把测标时刻转给了奥托。',
   sounding:'阿黛尔留下复测联抵船钱。奥托只收到时刻，还得另核炉号。',
   alarm:'奥托把停炉警讯送给了爱德华。'
  }[r.initiative]
  return '交接回条 · '+pence+(outcome||'')+(r.seen?'我在场看了交接。':'我没到场，回条只证明交给了谁。')
 }
 const m=w.margin,y=w.watch.returns
 if(m.index!==i)return c.way
 if(m.request?.kind==='joint')return '本人已经签字，原件留在值房。等交接回条，看账房究竟扣不扣钱。'
 if(m.request?.kind==='strip')return ['诺拉同意另封字样给阿黛尔，隐去父亲的名字。等交接回条再看结果。','阿黛尔愿意把时刻给锅炉房，自己可能要赔船钱。交接后看回条。','奥托愿意把停炉警讯另封给爱德华。工钱还得看交接回条。'][i]
 if(m.request?.kind==='sound')return '阿黛尔要留复测联抵船钱，另给锅炉房捎个钟点。交接后看回条。'
 if(i===0&&y?.delivered)return y.item==='receipt'?'诺拉收下了盖章的退盘单。她能自己去争工钱，交接后看回条。':'诺拉认出了拓纸上的字，给阿黛尔捎了记号。拓纸不能替她证明退货日期。'
 if(i===0&&y?.item)return '把手里的纸带到梨市，当面交给诺拉。'
 if(i===0&&y?.permit)return '乔尔已登记借阅。进分拣侧院，在红绳字盘前按住 F 看退盘单。'
 if(m.needProof)return i===1?'阿黛尔还缺封过的反字或换标告示。带回凭据再问她。':'奥托还得核对炉号，或找北堤酒馆的修理发票。'
 if(m.sent)return '誊件已寄给本人。谁去争这笔工钱，得等交接后看回条。'
 return c.way
}
export function civil(w,add){
 const f=leaf(w),s=w.wards
 for(const [i,c] of inkCases.entries()){
  const accepted=f.accepted[c.key],r=w.margin.rounds[i]
  if(!accepted&&!canTake(w,c.key))continue
  const lost=r?.loss??0
  const title=short(w,c.speaker)+' · '+c.paper
  const result=transferStatus(w,c,i,r)
  const waiting=w.margin.request||w.margin.sent||i===0&&w.watch.returns?.delivered
  const place=r?r.to:waiting?w.margin.diverted?c.street:c.desk:i===0&&!w.watch.returns?.item?'counter':c.street
  const seat=w.agency?.ledger?.seats?.[i]||w.clock.nowMs+6*MINUTE>=Math.min(c.end,at(18,0,i))
  const cost=r||waiting?'':'可能少领 '+c.price+(seat?' 便士。今天已不能再申请正式复查。':' 便士。问本人要六分钟，签字受理才占复查名额。')
  add(accepted?'J':'G',c.key,c.title,!r?'open':lost?'lost':'done',{source:title,why:c.line,next:result,end:c.end,place,people:[c.speaker,c.witness],action:accepted?r?'round':'margin':'accept',related:'ink'+i,round:i,cost})
 }
 if(f.accepted.water||canTake(w,'water')){
  const signed=s?.result==='signed',accepted=f.accepted.water
  const missed=!signed&&(w.clock.nowMs>=at(21)||s?.result==='returned')
  const door=!s?.asked?'pump':!s.seam?'seam':!s.wright?(w.clock.nowMs>=at(16,40)?'wright':'slip'):!s.filed?'watch':'pump'
  add(accepted?'J':'G','water','谁能让四号晚一点打水？',missed?'lost':signed?'done':'open',{source:'洗衣院水柱 · 四号的外婆',why:'女儿没下工，孩子离不开人。要让外婆晚一点提水，另两户都得愿意。',next:signed?s.checked?'三家顺利换了班。外婆按时烧上了早饭。':'两份同意已入蓝匣。明早六点五十可亲自去水柱确认。':missed?'换班没办成。得等家里人回来再提水。':!s?.asked?'去洗衣院水柱取下请求。':!s.seam?'去缝纫间问第一家。':!s.wright?'找船匠本人问第二家。':'把两家同意交到钟表铺蓝匣。',door,place:door==='slip'?'pier':door==='watch'?'market':'alley',people:[],action:accepted?'doors':'accept',end:at(21),cost:'两家各自同意，当晚九点前入匣。'})
 }
}
export function readable(s){
 return (s||'').replaceAll('联名申复','共同签名申请复查').replaceAll('联同轮值官具名申复','和轮值官共同签名申请复查')
  .replaceAll('具名申复','签字申请复查').replaceAll('申复席','正式复查名额').replaceAll('申复','申请复查').replaceAll('联名','共同签名')
  .replaceAll('具名借阅','签字确认借阅').replaceAll('具名','签字确认').replaceAll('签收补核单','拿回缺材料的通知').replaceAll('签领回条','收下核准凭据')
}
import {tableTask} from './old-friends.mjs'
import {voiceTasks} from './voice.mjs'
export function tasks(w){
 const all=[]
 const add=(list,id,title,status,data)=>all.push({list,id,title,status,...data,due:stamp(data.end),people:[...new Set(data.people??[])]})
 duties(w,add);inquiries(w,add);voiceTasks(w,add);civil(w,add);tableTask(w,add)
 return all
}
