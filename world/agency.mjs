import {circles,hash} from './citizens.mjs'
import {memory,placeOf,record} from './evolution.mjs'
import {at,DAY} from './schedule.mjs'
import {openLedger,receivedSlip,closeDockets,afterReceipt,echoes,sponsor,stakes} from './desk-effects.mjs'
import {duty} from './duty-catalog.mjs'

const today=w=>Math.floor(w.clock.nowMs/DAY)
const opening=d=>at(8,10,d)
const closing=d=>at(18,0,d)
const entries=w=>w.agency?.entries??[]
const entry=(w,d,kind)=>entries(w).find(r=>r.day===d&&r.kind===kind)
const person=(w,id)=>w.people.find(p=>p.id===id)
const staffed=(w,p,where)=>p&&w.watch?.postings?.[p.id]===where&&placeOf(w,p)===where
const current=w=>w.clock.branchId===w.work.branchId
const open=(w,d)=>current(w)&&!w.verdict&&w.clock.nowMs>=opening(d)&&w.clock.nowMs<closing(d)
const key=r=>'agency-'+r.id
const receiveKey=r=>key(r)+'-in'
const signed=r=>r.action==='check'||r.action==='pair'
const marks={pair:'凭回条加签核号',check:'当面核号',seal:'只封存封套',mask:'遮名待核'}
const head=r=>marks[r.action]??'无轮值官签注'
const stamp=r=>duty(r.day).paper+'，'+head(r)+'。未附人名和正文。'

// The receiving clerk may only use an actually delivered, confirmed record.
// Looking up the one expected receipt never exposes other records to a model.
function receipt(w,p,r){
 if(!r.deliveredAtMs||r.deliveredAtMs>w.clock.nowMs||r.to!==p.id||p.org!==r.org)return false
 const k=receiveKey(r)
 return p.known.includes(k)&&memory(w,p.id).some(m=>m.object===k&&m.value===stamp(r)&&m.status==='confirmed'&&
  m.branchId===w.work.branchId&&m.timeScope==='current'&&m.action==='便条送达'&&
  p.memory.some(link=>link.id===m.id&&link.chapterId===m.chapterId&&link.key===k&&link.channel===m.action&&
   Number.isInteger(link.turn)&&link.turn>=0&&link.turn<=w.turn))
}

// Replaying a skipped interval delivers its mail in order. No retroactive
// decisions, no new duties on a closed book, no advancement of the clock.
export function syncAgency(w){
 if(w.verdict||!current(w))return w
 const book=w.agency?.ledger
 if(book&&book.branch!==w.work.branchId)return w
 const deliver=d=>{for(const r of entries(w)){
  if(r.kind!=='initiative'||r.deliveredAtMs||r.day+1>d||w.clock.nowMs<opening(r.day+1))continue
  const p=person(w,r.to)
  if(!staffed(w,p,r.dest)||p.org!==r.org)continue
  record(w,p.id,stamp(r),receiveKey(r),null,'便条送达')
  r.deliveredAtMs=opening(d)
  if(receipt(w,p,r))receivedSlip(w,r)
 }}
 if(!book){
  for(const r of entries(w))if(r.kind==='initiative'&&!r.deliveredAtMs)deliver(r.day+1)
  return w
 }
 for(let d=book.lastClose+1;d<=today(w);d++){
  if(w.clock.nowMs>=opening(d))deliver(d)
  if(w.clock.nowMs>=closing(d))closeDockets(w,d)
 }
 return w
}

function initiative(p,d){
 const {paper,clue,mark,risk}=duty(d)
 const choices={seal:'请轮值官当面封存，只认封套，次班仍得补核。'}
 if(p.trust>=0)choices.check='请轮值官当面对照'+mark+'，给次班留一张不署名的核号回执。'
 choices.mask='请轮值官当面遮住'+risk+'姓名，再留一张待核的无名存根。'
 return {scene:'你手上有一份'+paper+'。'+clue+'不得转交正文或透露'+risk+'姓名。',
  question:'要托轮值官帮哪件忙？按自己的顾虑权衡追查与保密，不能替对方答应。',
  choices,fallback:p.trust>=0&&p.nature[0]>=50?'check':'seal'}
}

function handoff(w,p,source){
 if(!source)return {scene:'接班簿里没有待接的核号联。你可以安排今日接件手续，空白回条只能证明核号资格。',
  question:'打算给轮值官留哪种手续？',choices:{issue:'预留一张空白核号回条，须本人签领，次日可加签一次。',hold:'只开当面查验窗口，不发回条。'},
  fallback:'issue'}
 if(!receipt(w,p,source))return
 const choices={hold:'先留存，轮值官可当面核对交接簿上的收件状态。'}
 if(signed(source))choices.issue='承认这次核号，留一张次日有效的核号回条，由轮值官当面领取。'
 else choices.return='登记为待补核，请轮值官当面领走补核单。'
 if(source.action==='mask')choices.trace='把无名存根另编索引，允许当面查索引。'
 if(source.action==='pair')choices.review='凭双签立复查号，请轮值官来核验立号，次日准再加签一次。'
 return {scene:'早班送来的无名联上写着「'+stamp(source)+'」没有核号不得发新回条，双签才能立复查号。',
  question:'你会怎样交接这张联单？只处理送达的这张联单。',
  choices,fallback:source.action==='pair'?'review':signed(source)?'issue':'return'}
}

export function opportunities(w){
 const d=today(w)
 if(!open(w,d))return []
 const result=[]
 for(const kind of ['initiative','handoff']){
  if(entry(w,d,kind))continue
  const incoming=kind==='handoff'&&entry(w,d-1,'initiative')
  const actorId=kind==='initiative'?duty(d).from:d===0?'howe':duty(d-1).to
  const p=person(w,actorId),where=w.watch?.postings?.[actorId]
  if(!where||!staffed(w,p,where))continue
  if(kind==='initiative'){
   const recipient=person(w,duty(d).to)
   if(!recipient||p.org!==recipient.org||!w.watch.postings[recipient.id])continue
  }
  const decision=kind==='initiative'?initiative(p,d):handoff(w,p,incoming)
  if(!decision)continue
  const profile='你是'+circles[p.org]+'的'+p.job+p.name+'。你'+p.temper+'，'+p.literacy+'。你想'+p.goal+'。'+
   (p.trust<0?'你不太信任轮值官。':p.trust>0?'你信得过轮值官。':'')
  const scene=profile+decision.scene+'当日十八时收班。'
  const impact=stakes(w,p,incoming?.id)
  // Bind pending replies to one branch and the current legal menu. An old
  // completion from an earlier shift or a restarted game has no authority.
  const received=kind==='initiative'&&w.margin?p.known.filter(k=>k.startsWith('margin-')):[]
  const token=hash(JSON.stringify([w.work.branchId,d,kind,actorId,where,scene,decision.choices,...(impact?[impact]:[]),...received])).toString(36)
  result.push({id:kind+'-'+d+'-'+token,kind,actorId,...decision,scene,...(impact?{impact}:{})})
 }
 return result
}

export function commitDecision(w,id,code,{track=false,via}={}){
 const previous=entries(w).find(r=>r.id===id)
 if(previous&&previous.code===code)return w
 const move=opportunities(w).find(m=>m.id===id)
 if(!move||typeof code!=='string'||!Object.hasOwn(move.choices,code))throw Error('本班没有这项安排，或交班条件已变。')
 const day=today(w),{actorId,kind}=move
 if(track)openLedger(w)
 const row={id,day,kind,actorId,code,org:person(w,actorId).org,atMs:w.clock.nowMs,where:w.watch.postings[actorId]}
 if(w.agency?.ledger)row.tracked=true
 if(via)row.via=via
 if(kind==='initiative'){
  row.to=duty(day).to
  row.dest=w.watch.postings[row.to]
 }else{
  row.source=entry(w,day-1,'initiative')?.id??null
 }
 const memo=paper(row)+'，'+move.choices[code]
 record(w,actorId,memo,key(row),null,'查档')
 w.agency??={entries:[]}
 w.agency.entries.push(row)
 return w
}

// 第四版的来函按真实交班时点入簿。只填早已约定的班次，不重选已由人物办过的事。
export function openFirstShifts(w){
 if(w.margin?.edition!==4||!current(w)||w.margin.branch!==w.work.branchId)return
 if(w.council?.manual){openLedger(w);return}
 const day=today(w)
 for(const move of opportunities(w)){
  const planned=day===0?move.actorId==='lin':
   day===1?['howe','otto'].includes(move.actorId):day===2&&move.actorId==='carter'
  if(!planned)continue
  if(move.kind==='handoff'&&!entry(w,day-1,'initiative')?.deliveredAtMs)continue
  commitDecision(w,move.id,move.fallback,{track:true,via:'roster'})
 }
}

const notices={
 hold:['留卷待查','核对收件簿','已核对收件簿，原件留存。'],
 return:['还缺一次核号','签收补核单','已领补核单，原件仍待核。'],
 issue:['核号回条','签领回条','回条已签领，明日可用它加签一次。'],
 trace:['无名索引','查无名索引','已核对匿名索引，原件仍待核。'],
 review:['复查立号','签领复查号','复查号已签领，明日可用它加签一次。']
}
function paper(r){
 if(r.kind==='initiative')return duty(r.day).paper
 return r.source?duty(r.day-1).paper:'接件簿'
}
function offer(r){
 const {mark,risk}=duty(r.day)
 if(r.code==='seal')return ['只替我封住封套，别翻里面的纸。','当面封存']
 if(r.code==='mask')return ['替我遮住'+risk+'的名字，只留无名存根。','遮名留根']
 return ['劳你对照一下'+mark+'，别抄'+risk+'的名字。','当面核号']
}
function voucher(w,r){
 if(r.kind!=='initiative'||r.code!=='check')return
 const prior=entry(w,r.day-1,'handoff')
 if(prior?.action==='issue'||prior?.action==='review')return prior
}
function outcome(r){
 if(r.action==='decline')return '已当面婉拒，次班只能收到未签注的登记联。'
 if(r.kind==='initiative')return head(r)+'。'
 return notices[r.code][2]
}

function item(w,r){
 const {id,actorId,where}=r,p=person(w,actorId),ask=r.kind==='initiative'
 const slip=voucher(w,r),name=paper(r)
 const title=ask?'托付 · '+name:'交班 · '+notices[r.code][0]
 let detail=ask?duty(r.day).clue+offer(r)[0]:name+'，'+notices[r.code][1]+'。'
 const actions=[]
 const active=!r.action&&open(w,r.day)&&staffed(w,p,where)&&p.org===r.org
 if(r.action){
  detail=outcome(r)
  if(ask&&r.action!=='decline')detail+='明早只移交登记联。'
  const c=!ask&&r.source&&w.agency?.ledger?.cases.find(c=>c.source===r.source)
  if(c&&!c.closed)detail+='请看回音，留存或补核单还不能止损。'
 }else if(!active){
  detail=w.verdict?'案卷已封存。':open(w,r.day)?'经手人不在岗。':'已收班，未代你签字。'
 }else{
  if(slip)detail+='可用昨日回条加签。'
  detail+=' 18:00 收班。'
  if(w.where===where){
   if(ask)actions.push(slip?{id:'pair',label:'凭回条加签'}:{id:r.code,label:offer(r)[1]},{id:'decline',label:'婉拒'})
   else actions.push({id:r.code,label:notices[r.code][1]})
  }
 }
 return {id,title,detail:(p?.name??'值班人')+' · '+detail,actorId,where:active?where:'',actions}
}

export function agencyView(w){
 if(!current(w))return {items:[]}
 return {items:entries(w).filter(r=>r.day===today(w)).map(r=>item(w,r)),
  ...(w.agency?.ledger?{echoes:echoes(w)}:{})}
}

export function agencyAction(w,id,action){
 if(typeof id==='string'&&id.startsWith('echo-'))return sponsor(w,id,action)
 const r=entries(w).find(r=>r.id===id)
 if(r&&r.action&&r.action===action)return w
 if(!r||!item(w,r).actions.some(a=>a.id===action))throw Error('须在本班当面办理，且只能签领一次。')
 const p=person(w,r.actorId)
 const done={...r,action}
 const result=action==='decline'?'选择退还申请，登记联留空。':outcome(done)
 record(w,p.id,paper(r)+'，轮值官'+result,key(r)+'-reply',null,'在场')
 r.action=action
 r.actedAtMs=w.clock.nowMs
 if(r.kind==='handoff')afterReceipt(w,r)
 if(r.kind==='initiative'&&action!=='decline'){
  p.trust++
  if(action==='pair')r.voucher=voucher(w,r).id
 }
 return w
}
