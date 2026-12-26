// Read-only projection for the council. Status in a ledger, knowing another
// resident and receiving the text of a letter are three different things.
import {population,circles,ranks} from '../../world/citizens.mjs'
import {actorContext,circlePractice} from '../../world/worldbook.mjs'
import {placeOf} from '../../world/evolution.mjs'
import {streetLife} from '../../world/social.mjs'
import {formatTime} from '../../world/clock.mjs'
import {DAY,MINUTE} from '../../world/schedule.mjs'
import {duty} from '../../world/duty-catalog.mjs'
import {marginView} from '../../world/margin.mjs'
import scale from '../../docs/chronicles/census/size.json' with {type:'json'}
import police from '../../docs/chronicles/police/thirty-day-duty.json' with {type:'json'}
import office from '../../docs/chronicles/protection/harbour-duty.json' with {type:'json'}

// Only public occupations, structural capacity and elapsed duty slots are
// projected from the town census. No private lore, future scripts or roster.
const cast=new Map(population().map(p=>[p.id,p]))
const canonicalPlace={desk:'档案馆',post:'邮局门前',east:'东街三号',pier:'北堤码头',factory:'罐头厂',
 counter:'分拣窗',gate:'厂门',alley:'东街后巷',street:'街上',hall:'市政厅',inn:'北堤酒馆',
 mine:'旧井',market:'梨市',chapel:'圣维尔堂',route:'投递途中'}
const place=id=>canonicalPlace[id]??'地点未登记'
const oldPlaces=['desk','post','east','pier','factory','counter','gate','alley','street']
const nowString=t=>formatTime(t).replace(/\s+/g,'')
const occurred=(stamp,now)=>{
 const m=/^(11 月 )?(\d+) 日\s+(\d+):(\d+)$/.exec(stamp)
 if(!m)return false
 const day=Number(m[2])+(m[1]?2:-29)
 return day>=0&&Number(m[3])<24&&Number(m[4])<60&&day*DAY+(Number(m[3])*60+Number(m[4]))*MINUTE<=now
}
const allowedTopics='灰港港务，1881停战，鸦嘴井旧矿事故，工钱账册，红线和小钟'
const levels={heard:'听闻',evidence:'亲历',familiar:'常识或经验'}
const domains={history:'历史',occult:'异闻',life:'生活',discipline:'专长',event:'收件'}
const status=(p)=>p===0?'不熟':p>0?'信任':'戒备'
const amount=v=>Number.isFinite(v)?v:0
const community=[
 ['government','镇务按职权分开。市政厅保管公印，档案馆核原卷和签收次序。借调轮值官能验外封、查存根，不能拆私人信件、替本人签字或裁罪。'],
 ['anniversary','十三年前海水灌进矿井，碑上刻有十二人的名字。走访的户数、领款份数、遇难人数各须有自己的凭据。矿难、旧地名和当夜签收由不同的人知晓。'],
 ['rites','圣维尔教区的守夜礼让人自行开口。钟声、名签和在场者亲口作答要逐件核实。红线可作日常记号，传言、亲眼见绳结与亲眼见人行仪式不可互代。'],
 ['protection','公署的护佑、验关和检疫分掌不同手续。特许暂停和紧急避险要核签发人，另一机构有人当班也不能替护佑处签批。异常痕迹不构成对某教徒的定罪。'],
 ['mail','工友能请轮值官封存、核号或遮名。核过号才可发核号回条，双签才可立复查号。原件留在当班人手中。次日送达的无名登记联只存标题和签注，不含姓名与正文。'],
 ['appeal','值房受理时段为每日08:10至18:00。值房与页边的申复共用当日一个席位。签收、接件、补核和止损需分别核实。已用的席位不能重开。'],
 ['consent','查账、作证和公开姓名各需自己的许可。铅字底样、传声管、挂签和借绳簿各有用途，号码不能当成人名。愿意转交记号不等于交出整本簿子。']
]

// Calendar sources use ten-minute cells. Clip even the current day at the
// observation time. Personnel not in the game are capacity only, never new NPCs.
function dutyWindows(mask,day,now){
 const windows=[]
 const start=(day-1)*DAY
 let open=-1
 for(let i=0;i<=144;i++){
  const ms=start+i*10*MINUTE
  if(ms<=now&&mask?.[i]==='1'){if(open<0)open=ms}
  else if(open>=0){windows.push(nowString(open)+'至'+(ms>now?'此刻':nowString(ms)));open=-1}
 }
 return windows.join('，')||'无已登记当班'
}
function civic(now,add){
 for(const [id,text] of community)add('I:'+id,text)
 add('I:census','镇务核算的常住人口是容量底账。分卷只有具名人物可以行动，未具名岗位不自动获得线索或出场。')
 for(const [n,row] of scale.population.entries())add('N:'+n,row.join(' / '))
 for(const [n,[sector,industry,facility,total,,detail]] of scale.sectors.entries())
  add('B:'+n,sector+' / '+industry+' / '+facility+' / 常住主业'+total+'人 / '+detail)
 for(const [n,[boat,count,crew,note]] of scale.boats.entries())
  add('V:'+n,boat+' / 登记'+count+'艘 / 每艘配'+crew+'人 / '+note)
 for(const [n,row] of scale.berths.entries())add('H:'+n,row[0]+' / 泊位'+row[1]+' / '+row[2])
 for(const [dept,staff,days] of [['警署',police.team,police.days],['驻港公署',office.staff,office.days]]){
  for(const [i,p] of staff.entries()){
   const item=dept==='警署'?'police':'office'
   add('I:'+item+':'+i,[dept,p.unit,p.role,p.power||p.scope].filter(Boolean).join(' / '))
   for(const day of days){
    if((day.day-1)*DAY>now)continue
    const mask=day.slots?.[p.id]??day.roster?.find(s=>s.id===p.id)?.available
    add('W:'+item+':'+i+':'+day.day,dept+' '+(p.unit||'')+p.role+' '+(day.label||day.date)+' '+dutyWindows(mask,day.day,now))
   }
  }
 }
}

function story(w,add){
 const now=w.clock.nowMs
 // Only fixed, freshly scripted experiments are accepted at this boundary.
 // Skip imported rows, replies and user-sourced notes, even in tests.
 const authored=e=>!e.source&&!e.q&&!e.a&&!e.role&&!e.user&&(!e.branchId||e.branchId===w.work.branchId)
 for(const [i,e] of w.events.entries())if(authored(e)&&Number.isInteger(e.turn)&&e.turn>=0&&e.turn<=w.turn&&occurred(e.time,now))
  add('S:'+i,'轮值手记 '+e.time+' '+e.text)
 for(const [i,e] of (w.margin?.history??[]).entries())if(authored(e)&&occurred(e.time,now))
  add('G:'+i,'页边 '+e.time+' '+e.title+' / '+e.text)
 if(w.margin){
  const m=marginView(w)
  if(!m.closed&&m.line)add('G:now',[m.heading,m.clock,m.voice,m.line,m.body].filter(Boolean).join(' / '))
  for(const r of w.margin.rounds)if(r.atMs<=now)add('M:'+r.index,
   [nowString(r.atMs),r.worker,'交接地'+place(r.to),r.seen?'已验封':'未验封',r.office,r.act].join(' / '))
 }
 const book=w.agency?.ledger
 for(const e of w.agency?.entries??[]){
  if(e.atMs>now)continue
  const paper=e.kind==='initiative'?duty(e.day).paper:e.source?duty(e.day-1).paper:'接件簿'
  const decision=e.actedAtMs<=now?e.action+' '+nowString(e.actedAtMs):'尚无签注'
  const delivered=e.deliveredAtMs<=now?'已向'+e.to+'送无名联 '+nowString(e.deliveredAtMs):'未见送达'
  add('R:'+e.day+':'+e.kind,[nowString(e.atMs),paper,e.actorId,place(e.where),'选择'+e.code,decision,e.kind==='initiative'?delivered:'交班'].join(' / '))
 }
 for(const [i,e] of (book?.history??[]).entries())if(e.atMs<=now)add('D:'+i,nowString(e.atMs)+' '+e.text)
 for(const c of book?.cases??[]){
  if(c.day*DAY>now||!w.agency.entries.some(r=>r.id===c.source&&r.deliveredAtMs<=now))continue
  const h=duty(c.sourceDay)
  add('L:'+c.sourceDay,[h.paper,'申请人'+c.applicant,'经手'+c.clerk,c.mark,'误班'+c.missed,'损失'+c.loss+'便士',
   c.closed?.atMs<=now?'已结 '+c.closed.reason:'积压中'].join(' / '))
 }
 for(const [day,id] of Object.entries(book?.seats??{}))if(Number(day)*DAY<=now&&id)
  add('T:'+day,'第'+(Number(day)+1)+'日申复席已占用')
 for(const [i,r] of (w.changes??[]).entries())if(r.turn<=w.turn&&cast.has(r.id))
  add('J:'+i,'第'+r.turn+'时段 '+r.id+' 社会参与度变化 '+r.from+'至'+r.to)
 for(const [i,r] of (w.offstage??[]).entries()){
  if(r.turn>w.turn||r.atMs>now||!r.key.startsWith('public-'))continue
  const dst=w.people.find(p=>p.id===r.to),src=w.people.find(p=>p.id===r.from)
  if(!dst?.memory.some(m=>m.key===r.key&&m.turn===r.turn&&m.channel===r.channel)||
     !src?.memory.some(m=>m.id===r.sourceId&&m.turn<r.turn&&m.key===r.key))continue
  add('F:'+r.turn+':'+i,'第'+r.turn+'时段 '+r.from+' 以'+r.channel+'向 '+r.to+' 传递 '+r.key+'，只证明听说。')
 }
}

/**
 * Build the social arbitrator's volume or an isolated actor projection from
 * freshly created fictional runs only. Never use an imported save as input.
 * refs.byActor[id] lists the only evidence an individual actor may cite.
 * actors selects recipients; it never graduates private facts to common facts.
 */
export function buildVolume(world,{actors}={}){
 const {work,clock,people,turn}=world
 if(!work?.branchId||work.branchId!==clock?.branchId||!Number.isSafeInteger(clock.nowMs)||
    world.margin&&world.margin.branch!==work.branchId||
    world.agency?.ledger&&world.agency.ledger.branch!==work.branchId)
  throw Error('档案分卷或时钟不一致。')
 const all=actors===undefined
 const roster=new Set(people.map(p=>p.id))
 if(!people.length||roster.size!==people.length||people.some(p=>!cast.has(p.id))||
    !all&&(!Array.isArray(actors)||!actors.length||actors.some(id=>!roster.has(id))))
  throw Error('未找到指定的分卷居民。')
 const selected=all?roster:new Set(actors)
 // Read canonical biographical fields from the published resident generator.
 // Raw dialogue, suggestions, generated endings and previous saves stay out.
 const w={...world,chat:[],people:people.map(p=>{
  const base=cast.get(p.id)
  return {...p,name:base.name,job:base.job,activity:base.activity,goal:base.goal,voice:base.voice,
   age:base.age,temper:base.temper,type:base.type,literacy:base.literacy,
   relations:p.relations.filter(id=>roster.has(id)&&id!==p.id)}
 })}
 const active=w.people.filter(p=>selected.has(p.id))
 const byId=new Map(w.people.map(p=>[p.id,p]))
 const grouped=Object.groupBy(active,p=>p.org)
 const street=streetLife(w)
 const lines=['灰港，1897年10月29日起。截点 '+nowString(clock.nowMs)+'，时段 '+turn+'。每行方括号内为可核对的编号。',
  'C 是镇民常识，O 是本圈层办事习惯。P 与 K 仅限当事人。听闻不能当亲见。认识、同行、同地、同属一处都不授予另一人的记忆或许可。',
  'A 只记录看得见的动作，不能推断说话内容或本人意愿。仅能引用自己的、同地同行者的和当前同地熟人的可见动作。']
 if(all)lines.push('其余编号只供社会推演核对资源、历史与冲突，不能当居民证言。轮值手记和页边有自己的叙述视角。已发生的后果不能撤销，机会须另查时限。')
 const refs={public:[],byActor:{},private:{},global:[],actions:[]}
 const unique=new Set()
 const add=(id,text,readers)=>{
  if(unique.has(id))throw Error('重复档案编号 '+id)
  if(typeof text!=='string'||!text.trim()||/[\r\n]/.test(text)||/(?:\bsk-[\w-]{8,}|bearer\s+\S+|api[_ -]?key\s*[:=：]|[a-z]:[\\/]|https?:\/\/)/i.test(text))
   throw Error('档案含有未获准的内容 '+id)
  unique.add(id)
  lines.push('['+id+'] '+text)
  if(readers===undefined)refs.global.push(id)
  else if(readers==='common')refs.public.push(id)
  else for(const who of readers)refs.byActor[who].push(id)
 }
 if(all)civic(clock.nowMs,add)
 const common=actorContext(w,active[0]).knowledge.filter(k=>k.domain==='common')
 for(const k of common)add('C:'+k.id,k.text,'common')
 for(const p of active){
  refs.byActor[p.id]=[...refs.public]
  refs.private[p.id]=[]
 }
 for(const [org,members] of Object.entries(grouped)){
  add('O:'+org,circles[org]+' / '+circlePractice(members[0]),members.map(p=>p.id))
  if(all){
   const s=w.agency?.ledger?.offices?.[org]??{}
   add('B:org:'+org,circles[org]+' / 本卷'+members.length+'人 / 积压'+amount(s.open)+' / 声誉'+amount(s.reputation)+
    ' / 一线话语权'+amount(s.field)+' / 主管话语权'+amount(s.desk)+' / 已垫'+amount(s.reliefPence)+'便士')
  }
 }
 if(all)story(w,add)
 let edges=0,knowledge=0,delivered=0
 for(const p of active){
  const {actor,knowledge:cards}=actorContext(w,p,allowedTopics)
  const own=(id,row)=>{
   add(id,row,[p.id])
   refs.private[p.id].push(id)
  }
  const peers=p.relations.map(id=>id+'('+cast.get(id).name+')')
  edges+=peers.length
  const fields=[actor.name,p.age+'岁',actor.job,'圈层 O:'+p.org,'现驻'+place(placeOf(w,p)),
   '住在'+place(p.home)+'附近',ranks[p.tier],'性格'+p.type+' '+actor.temper,
   actor.voice,actor.literacy,actor.comprehension,actor.motive,actor.attitude.slice(0,2).join('，'),
   '对轮值官'+status(p.trust)+'('+p.trust+')','可联络熟人 '+(peers.join('、')||'未登记')]
  if(p.dutyAccount){
   const a=p.dutyAccount
   fields.push('损失'+a.lostPence+'便士，考评'+a.standing+'，具名'+a.exposure+'次，压力'+a.conscience)
  }
  own('P:'+p.id,fields.join(' / '))
  const count=new Map()
  for(const k of cards){
   if(k.domain==='common'||k.domain==='circle')continue
   const n=(count.get(k.id)??0)+1
   count.set(k.id,n)
   const id='K:'+p.id+':'+k.id+(n===1?'':':'+n)
   own(id,(domains[k.domain]||k.domain)+' / '+levels[k.level]+' / '+k.text)
   knowledge++
   if(k.domain==='event')delivered++
  }
 }
 const motion=(t,id,where,action,companionId)=>{
  if(!roster.has(id)||!where||!action)return
  // A companion is symmetrical. A directed acquaintance is insufficient for
  // hearing a conversation and cannot be projected into a previous shift.
  const visible=new Set([id])
  if(companionId&&roster.has(companionId))visible.add(companionId)
  if(t===turn)for(const other of active)if(other.relations.includes(id)&&placeOf(w,other)===where)visible.add(other.id)
  const readers=[...visible].filter(who=>selected.has(who))
  if(!readers.length)return
  const ref='A:'+t+':'+id
  add(ref,[id,cast.get(id).name,place(where),action,companionId?'同行 '+companionId:''].filter(Boolean).join(' / '),readers)
  refs.actions.push({id:ref,actorId:id,place:where,turn:t,companionId:companionId||''})
 }
 // The shift recorder cannot resolve all recently added districts. Preserve
 // missing rows as missing rather than backfilling from current locations.
 const ids=w.shifts?.ids??[]
 for(const frame of w.shifts?.frames??[]){
  if(frame.turn>=turn||frame.turn<0)continue
  for(const [i,r] of frame.rows.entries())if(r)
   motion(frame.turn,ids[i],oldPlaces[r[0]],frame.actions[r[1]],ids[r[2]])
 }
 for(const [id,p] of byId){
  const pose=street.get(id)
  if(pose)motion(turn,id,placeOf(w,p),pose.activityText,pose.companionId)
 }
 const text=lines.join('\n')
 const stats={residents:active.length,relations:edges,organizations:Object.keys(grouped).length,actions:refs.actions.length,
  knowledge,delivered,global:refs.global.length,records:unique.size,chars:text.length,bytes:Buffer.byteLength(text,'utf8')}
 return {text,stats,refs}
}

