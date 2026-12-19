import {at,MINUTE} from './schedule.mjs'
import {record,placeOf} from './evolution.mjs'
import {takeHearing} from './desk-effects.mjs'
// A slip gives a particular person one use of a record. Public filing and
// private forwarding compete for that same physical record.
const people=['nora','ada','otto']
const names=['诺拉','阿黛尔','奥托']
const locations=['梨市','北堤码头','工厂侧门']
const index=w=>w.margin.index
const employee=(w,i=index(w))=>w.people.find(p=>p.id===people[i])
const incoming=['','margin-type-slip','margin-sounding']
const desks=['frost','ida','carter']
const local=(w,c)=>w.where===c.street&&placeOf(w,employee(w))===c.street
// A casual warning may be used to question a bill. The clerk wants a verified
// copy, or in Otto's case a matching, separately checked boiler number.
export function evidence(w,has,i=index(w)){
 if(i===0)return true
 const p=employee(w,i)
 if(i===1&&has(w,p,'margin-yard-bearing'))return true
 if(w.margin.sent&&has(w,p,'margin-proof-'+i))return true
 if(!has(w,p,incoming[i]))return false
 if(has(w,p,incoming[i]+'-seal'))return true
 return i===2&&w.agency.ledger.cases.some(c=>c.sourceDay===1&&c.applicant==='otto'&&
  c.clerk==='carter'&&['pair','check'].includes(c.mark)&&['issue','review'].includes(c.closed?.reason)&&
  c.closed.atMs<=w.clock.nowMs&&has(w,p,c.id+'-resolve-2'))
}
const reservation=w=>w.agency?.ledger?.seats[index(w)]
const appealsClose=w=>at(18,0,index(w))
export const willing=p=>p.trust>=0&&p.nature[2]+p.trust*8>=40
const paper=['父亲那版的校样','雾航的测标时刻','停炉的时刻']
const next=['阿黛尔','奥托','爱德华']
const inOffice=(w,i)=>{
 const clerk=w.people.find(p=>p.id===desks[i])
 return clerk&&clerk.org===employee(w,i).org&&w.watch.postings[clerk.id]&&placeOf(w,clerk)===w.watch.postings[clerk.id]
}

function offerHearing(w,c,offer,has){
 const s=w.margin,i=s.index
 if(!local(w,c)||s.request)return
 if(i===1&&w.watch.tide?.stage===3&&has(w,employee(w),'margin-tide-check')&&willing(employee(w)))
  offer('sound','留复测联抵船钱，捎普通时刻 · 4 分',4)
 const retry=s.needProof&&evidence(w,has)
 if((!s.tried||retry)&&!reservation(w)&&w.clock.nowMs+6*MINUTE<appealsClose(w))
  offer('joint','问能否具名申复 · 占今日席 6 分',6)
 if(!s.noStrip||retry)offer('strip',['请她封寄反字，隐去父名 · 4 分','请她留时刻给锅炉房 · 4 分','请他另封停炉警讯 · 4 分'][i],4)
}

function askHearing(w,c,id,has,slip){
 const s=w.margin,i=s.index,p=employee(w),joint=id==='joint'
 if(!local(w,c)||s.request)throw Error('这一趟请托已经错过。')
 if(id==='sound'){
  if(i!==1||w.watch.tide?.stage!==3||!has(w,p,'margin-tide-check')||!willing(p))throw Error('复测联须由阿黛尔自己确认。')
  s.request={kind:'sound',who:p.id,at:w.clock.nowMs}
  record(w,p.id,'复测联留给船行抵复测费，给锅炉房捎一张普通时刻条。','margin-tide-choice',null,'在场')
  slip(w,'复测联留在北堤','「这一趟的两便士我能讨。给奥托捎个钟点吧，叫他自己核炉号。我不把整本簿子交出去。」')
  return
 }
 if(joint)s.tried=true
 if(!willing(p)||!inOffice(w,i)&&joint||!evidence(w,has)&& (joint||i===2)){
  s.needProof=willing(p)&&(!joint||!!inOffice(w,i))&&!evidence(w,has)
  const reason=!willing(p)?'「您先回去吧。我自己的事，暂时不劳您经手。」':
   !inOffice(w,i)&&joint?'对面没有当班的收件人。没有占席。':
   i===1?'「乡亲给的便条只能问问。要签，就得有封过的反字，或市政厅的换标告示。」':
   '「没封过的钟点得另核炉号。实在不行，找酒馆那张发票。我可不敢凭一句话停炉。」'
  slip(w,names[i]+'把纸推回来',reason)
  if(!joint)s.noStrip=true
  return
 }
 if(joint){
  const seat=takeHearing(w,p,i)
  s.request={kind:'joint',who:p.id,at:w.clock.nowMs,seat}
  record(w,p.id,'我把'+paper[i]+'交了申复席，具名只核这一次扣款。',seat,null,'在场')
  record(w,desks[i],p.name+'交了一张具名申复单，限查本次扣款。',seat+'-in',null,'便条送达')
  slip(w,'当日唯一一席 · '+names[i],['「我自己签。请他们也查查父亲那一版。别把这张纸寄走。」',
   '「五便士够雇一条船了。把时刻留给我，我自己去争。」','「先领工钱。我要养家，不能靠你们一句准修过冬。」'][i]+' 原联入柜，今天值房不能再联名。')
 }else{
  s.request={kind:'strip',who:p.id,at:w.clock.nowMs}
  record(w,p.id,'我同意只把核对用的记号另封给'+next[i]+'。', 'margin-strip-'+i,null,'在场')
  slip(w,'一张不署名的封套',[
   '「字背朝哪边，她一看就懂。我爹的名字别往上抄。」只送字样，家里的旧案还得等。',
   '「这次我不拿它讨船费了。你叫锅炉房看看，那一声究竟是谁先敲的。」',
   '「我去守炉，试铃的时候让爱德华听听。火都撤了，到底还有谁在敲？」这封信没替他讨工钱。'
  ][i])
 }
}

// The receipt is the only authority. A missing clerk, a withdrawn sheet or
// an old book cannot contribute an identity or a second witness.
function hearingResult(w,worker,loss,has,slip){
 const s=w.margin,i=s.index,r=s.request
 const privateUse=r?.kind==='strip'&&r.who===worker.id&&has(w,worker,'margin-strip-'+i)
 const filed=r?.kind==='joint'&&r.who===worker.id&&r.seat===reservation(w)&&
  has(w,worker,r.seat)&&has(w,w.people.find(p=>p.id===desks[i]),r.seat+'-in')
 if(filed){
  slip(w,'申复席退回了存根',loss?names[i]+'拿自己的签名换回了余下的'+loss+'便士。原联留柜。':'这笔钱已经保住。原联仍在柜里，今天的名额也没退。')
  return {saving:loss,initiative:'filed'}
 }
 const available=placeOf(w,worker)===w.watch.postings[worker.id]
 if(i===1&&r?.kind==='sound'){
  if(!available||placeOf(w,worker)!=='pier'||r.who!==worker.id||w.watch.tide?.stage!==3||!has(w,worker,'margin-tide-check')||!has(w,worker,'margin-tide-choice')){
   slip(w,'交班簿缺了签收','这一趟没有结算，锅炉房也没收到时刻条。')
   return {saving:0}
  }
  const saving=Math.min(loss,2)
  record(w,worker.id,'复测联留给船行，我请人把普通时刻条送给奥托。','margin-sounding-sent',null,'在场')
  record(w,'otto','我收到一张测标时刻便条。还要另核炉号。','margin-sounding',null,'便条送达')
  slip(w,'北堤 · 船行收下复测联',(saving?'抵去 '+saving+' 便士。':'船钱已结清。')+'奥托收到一张没盖印的时刻条，须另核炉号。')
  return {saving,initiative:'sounding'}
 }
 const proof=s.sent&&has(w,worker,'margin-proof-'+i)
 const register=i===0&&has(w,worker,'margin-yard-receipt')
 const received=i>0&&has(w,worker,incoming[i])
 const resolve=worker.nature[2]+worker.trust*8+Math.min(12,worker.dutyAccount?.lostPence??0)
 // The separate postal receipt can cover Nora's pay while the original
 // private typesetting sample is still available to send to the quay.
 const recovered=available&&register&&resolve>=40?loss:0
 if(recovered)slip(w,'诺拉拿来了退盘单','排印之前就退库了。账房划掉余下的 '+recovered+' 便士。她手里的旧校样还在。')
 // 阿黛尔要保自己的船，也可能已另许把时刻送去锅炉房。只有同一张纸，不能两头用。
 if(!recovered&&!privateUse&&available&&loss&&((proof&&resolve>=40)||(received&&resolve>=50))){
  const saving=proof?loss:Math.min(loss,i===1?3:2)
  slip(w,'当事人自己去找了账房',names[i]+'用'+(proof?'实物誊件':i===1?'一行反字':'测标时刻')+'争回了'+saving+'便士。交上去的纸不能再转寄。')
  return {saving,initiative:proof?'petition':'contest'}
 }
 // Even after the bill is paid, the daughter wants the earlier edition checked.
 // The last warning requires the worker's own specific agreement.
 const send=available&&(privateUse||!r&&i<2&&resolve>=40&&(i===0||loss>0||received))
 if(!send)return {saving:recovered,...(recovered?{initiative:'petition'}:{})}
 const key=i===2?'margin-quiet-bell':incoming[i+1]
 const to=i===2?'edward':people[i+1]
 const content=['我收到一行反排的铅字，得对一对航标图的左右。','我收到了测标时刻，可以拿来对停炉簿。','停炉条记着试铃时已经熄火。我愿再听那位轮值官一句。'][i]
 record(w,worker.id,'我把'+paper[i]+'的记号另封送走了。',key+'-sent',null,'在场')
 record(w,to,content,key,null,'便条送达')
 if(privateUse&&i<2)record(w,to,'封缄完好，只准核对这一次争议的记号。',key+'-seal',null,'便条送达')
 slip(w,names[i]+'自己交了封件','只见收条上的名字，收件人是'+next[i]+'。'+(i===0?'她请人再查一次旧版。':i===1?'锅炉房有人接了。':'没人替爱德华答到。'))
 // A second pair of ears earns the one-penny inspection rate, not the
 // whole shift. Never turn a private warning into a public appeal.
 const inspection=i===2&&privateUse&&w.watch.works?.stage===3&&has(w,worker,'margin-furnace-check')&&evidence(w,has,i)
 const credit=inspection?Math.min(loss,1):0
 if(credit)slip(w,'二号炉 · 核听工钱','两个人核听过，账房另付 1 便士。警讯里没有抄录轮值官的名字。')
 return {saving:recovered+credit,initiative:i===2?'alarm':'warn'}
}

function hearingPage(w,c,base,has){
 const s=w.margin,i=s.index
 const worker=employee(w)
 const lined=i>0&&has(w,worker,incoming[i])
 const here=local(w,c)
 const checked=i===1&&has(w,worker,'margin-yard-bearing')
 const measured=i===1&&w.watch.tide?.stage===3&&has(w,worker,'margin-tide-check')
 const split=i===1&&s.request?.kind==='sound'
 const line=split?'「我收着副联。那边只捎个钟点，奥托得自己核炉号。」':measured?'「这尺子我洗了两遍。水真涨过。那趟复测，船行欠我两便士。你想把哪张纸给谁？」':checked?'「那印工叫我从背面看。可我们触了礁的时候，水已经漫过鞋了。你上堤头替我认认灯，好吗？」':[
  '「父亲赔过这行字的钱。如今又轮到我。能让人替我们看一眼字背吗？」',
  lined?'「有人说图上的左舷印反了。那我这双灌满了水的靴子，又该找谁赔？」':'「船搁了浅，他们要扣我的船钱。你先去看看那道水印有多高。锅炉房也在问那时候的事。」',
  lined?'「码头把钟点捎来了。炉子明明停了，管子里头怎么还在敲？」':'「我一停炉，他们就扣钱。可要是让这炉子再烧下去，夜班的人往哪儿躲？」'
 ][i]
 const paid=s.request?.kind==='joint'
 const near=base.actions.some(a=>a.id==='joint')
 const onFile=reservation(w)
 const verified=evidence(w,has)
 const reminder=split?'复测联最多抵两便士，锅炉房只收普通便条。':s.request?(paid?'原联已具名，值房今日不能再联名。':'已答应只送记号，另想办法保工钱。'):
  !here?'去'+locations[i]+'找本人，或在交接处验封。':onFile?'值房已用今天的申复席。':
   !verified&&lined?'便条没封过，具名还须补核。':near?'具名会占今天值房唯一一席。':s.tried?'这次没有签名。':'来不及赶这一席。'
 const office=w.agency?.ledger?.cases.find(x=>!x.closed&&x.applicant==='lin')
 const danger=s.attention||s.peeked||s.surrendered||s.ward
 const title=split?'复测联与普通时刻条':s.request?(paid?'本人已经具名':'封套只留记号'):s.tried||s.noStrip?'本人退回了请求':base.heading
 const hint=danger?base.hint:measured&&!s.request?'复测联能抵最多两便士。普通便条给奥托后，还得另核炉号。':i===1&&!s.request&&!measured&&!s.needProof?'H 追查北堤水痕。带上封件、印工记号或换标告示，能请阿黛尔复测。':s.needProof&&!verified?(i===1?'按 K 去市政厅查换标告示，具名抄送不用拓读。':'可查 R 的炉号回条，或按 K 去酒馆查修理发票。'):
   i===0?'R 查林的借阅单。只寄便条能提醒人，封过的字样还能拿去申复。':
   i===2&&!s.request?'K 追查二号炉。核听可保 1 便士，具名申复须在 18:00 前办完。':
   office?'R 查林的补抄费。申复席每日只有一名，早核号能省一次联名。':
   i===2?'具名最迟 18:00 前。试铃时亲验封蜡，或让工程师收到停炉条。':
   '查看第一天的收条。原件留柜，下一家就收不到那张纸。'
 return {...base,heading:title,voice:names[i]+' · '+locations[i]+(here?'　当面':'　来条'),line,
  body:(title===base.heading?'':base.heading+'。')+names[i]+'可能少领 '+c.levy+' 便士。'+reminder,hint}
}
export {askHearing,offerHearing,hearingPage,hearingResult}

