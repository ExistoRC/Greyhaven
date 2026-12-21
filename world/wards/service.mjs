// Street requests are bound to this branch and to a particular doorstep.
// The client never sends a result, an encounter time or a resident's consent.
import {z} from 'zod'
import {readFileSync} from 'node:fs'
import {at,DAY,MINUTE,nextEvent} from '../schedule.mjs'
import {formatTime} from '../clock.mjs'
import {enabled,letterDay,points,lanes,price,areaReport,pointNow,actors,streetSlots,shifts} from './routine.mjs'
const strings=JSON.parse(readFileSync(new URL('./text.json',import.meta.url),'utf8'))
export const lists=[
 ['front','back','pump','hearth','seam','wright','tailor'],
 ['stairs','guest','watch','print','bake','salt'],
 ['slip','soup','net','row','loft','boat']
]
const places=lists.flat()
const routes=[...places,'duty','shelter']
const check=(ok,msg='事情已有变化，请重新问一遍。')=>{if(!ok)throw Error(msg)}
const command=shape=>z.object({type:z.literal('ward'),x:z.number().finite().min(-105).max(105),z:z.number().finite().min(-110).max(105),...shape}).strict()
export const wardInput=z.discriminatedUnion('op',[
 command({op:z.literal('sync')}),
 command({op:z.literal('travel'),id:z.enum(places),minutes:z.number().int().nonnegative().max(20)}),
 command({op:z.literal('door'),id:z.enum(places),choice:z.string().regex(/^[a-z0-9]{2,16}$/)}),
 command({op:z.literal('passer'),id:z.string().regex(/^[a-z0-9]{2,16}$/)})
])
const deadline=at(21),start=at(6,20,1),end=at(6,56,1)
const empty=w=>({branch:w.work.branchId,asked:0,seam:0,wright:0,result:'',filed:0,checked:0,bowl:'',served:0,seen:[],log:[]})
const reach=(w,id)=>lanes.meters(w.watch.pos,id)
function available(w,spend=0){
 const t=w.clock.nowMs+spend
 return w.turn>=2&&t<deadline
}
function late(w,s){return !!s.asked&&!s.result&&!available(w)}
const awake=t=>t%DAY>=at(7)&&t%DAY<at(20,59)
function atHome(id,ms,slots){
 const day=shifts(id)[Math.floor(ms/DAY)]
 if(!day||slots[id])return false
 const m=ms%DAY/MINUTE,[a,b]=day
 return a<=b?m>=a&&m<b:m>=a||m<b
}
function stamp(w,s,id){
 check(strings[id])
 if(s.log.some(r=>r.id===id))return
 const ms=w.clock.nowMs
 s.log.push({id,ms})
 w.events.push({turn:w.turn,time:formatTime(ms),text:strings[id][0]})
}
export function validWards(w){
 const s=w.wards
 if(s===undefined)return true
 if(!s||s.branch!==w.work?.branchId||!['','signed','returned'].includes(s.result)||!['','held','served'].includes(s.bowl))return false
 if(![s.asked,s.seam,s.wright,s.filed,s.checked,s.served].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=w.clock.nowMs))return false
 if(!Array.isArray(s.log)||s.log.length>24||s.log.some((row,i)=>!row||typeof row.id!=='string'||!row.id.startsWith('case.')||!strings[row.id]||!Number.isSafeInteger(row.ms)||row.ms<at(9,21)||row.ms>w.clock.nowMs||i&&s.log[i-1].ms>row.ms))return false
 if(!Array.isArray(s.seen)||s.seen.length>places.length||!s.seen.every(p=>places.includes(p))||new Set(s.seen).size!==s.seen.length)return false
 if(!!s.served!==!!s.bowl||s.served>=at(16,30)||!!s.result!==!!s.filed||s.filed>=deadline||s.asked>=deadline)return false
 for(const stamp of [s.letter??0,s.collected??0]){
  if(!Number.isSafeInteger(stamp)||stamp<0||stamp>w.clock.nowMs)return false
 }
 if(s.letter&&(s.letter<at(10,26)||s.letter>=at(12,0,1)))return false
 if(s.collected&&(!s.letter||s.collected<at(12,30,letterDay(s.letter))))return false
 if((s.seam||s.wright||s.checked||s.filed)&&!s.asked)return false
 if([s.seam,s.wright].some(t=>t&&(t<=s.asked||t>=deadline||s.filed&&t>=s.filed)))return false
 if(s.filed&&(s.filed<=s.asked||(s.result==='signed')!==!!(s.seam&&s.wright)))return false
 return !s.checked||s.checked>=end
}
function lead(w,s){
 const ms=w.clock.nowMs
 if(!s.asked)return available(w)?['pump','case.entry']:['','']
 if(s.checked)return ['',s.result==='signed'?'case.success':'case.missed']
 if(ms>=end)return ['pump','case.verify']
 if(s.result)return [s.result==='signed'?'pump':'',s.result==='signed'?'case.check':'case.missed']
 if(late(w,s))return ['','case.past']
 if(!s.seam)return ['seam','case.seam']
 if(!s.wright)return ms<at(16,40)?['slip','case.work']:['wright','case.home']
 return ['watch','case.post']
}
export function quote(w,id,p=w.watch.pos){
 const q=price(p,id)
 if(!q)return {minutes:-1,meters:0,allowed:false}
 const finish=w.clock.nowMs+q.minutes*MINUTE
 const limit=nextEvent(w.clock)?.atMs??Infinity
 return {...q,finish,allowed:finish<limit&&w.turn<7&&(!w.wards?.asked||w.wards.result!==''||w.clock.nowMs>=deadline||finish<deadline)}
}
export function visitOptions(w,id,ms=w.clock.nowMs){
 const s=w.wards??empty(w),options=[]
 const t=ms%DAY,normal=awake(t)
 const active=available(w)&&!s.result
 if(id==='watch'){
  if(active&&s.asked)options.push(s.seam&&s.wright?'file':'proxy')
  if(normal)options.push('bell2','bell3')
 }else if(id==='guest'){
  if(w.turn<7)options.push('guest')
 }else if(id==='stairs')options.push('up')
 else if(id==='slip'||id==='wright'){
  if(active&&s.asked&&!s.wright)options.push('wright')
  options.push(id==='slip'?'work':'knock')
 }else if(id==='seam'){
  if(active&&s.asked&&!s.seam)options.push('ask')
  options.push('workshop')
 }else if(id==='soup'){
  if(!s.bowl&&w.turn>=2&&ms<at(16,30))options.push('soup','quick')
  if(s.bowl)options.push('ration')
  options.push('stove')
 }else if(['pump','hearth'].includes(id)){
  if(active&&!s.asked)options.push('take')
  if(s.asked&&(ms>=deadline||s.result))options.push('result')
  if(id==='hearth')options.push('knock')
 }else if(id==='print'||id==='salt')options.push('read')
 else{
  if(id==='loft'&&!s.letter&&w.turn>=2&&normal&&ms+MINUTE<at(12,0,1))options.push('message')
  if(id==='net'&&s.letter)options.push('collect')
  options.push('knock')
 }
 return options
}
export function wardView(w){
 if(!enabled(w))return null
 const s=w.wards??empty(w),slots=streetSlots(w),[target,hint]=lead(w,s)
 const doors={}
 for(const id of routes){
  const q=quote(w,id)
  doors[id]={...q,near:q.minutes>=0&&reach(w,id)<=2.68,options:visitOptions(w,id)}
 }
 return {lists,doors,previous:s.seen,log:s.log,areas:areaReport(w),walkers:actors(w,slots),target,hint,asked:!!s.asked,
  note:s.letter?(s.collected?'read':'sent'):'',
  marks:Number(!!s.seam)+Number(!!s.wright),checked:!!s.checked,result:s.result||(late(w,s)?'late':''),bowl:s.bowl,
  ...(w.wardReply?{reply:w.wardReply}:{})}
}
function plain(w,id,choice,ms,slots){
 const s=w.wards
 const t=ms%DAY,open=awake(t)
 if(id==='back')return 'case.back'
 if(id==='print'||id==='salt')return 'case.'+id
 if(id==='soup'){
  if(choice==='ration')return s.bowl==='served'?(ms>=at(16,46)?'case.bowlm':'case.now'):ms>=at(18,44)?'case.bowlg':'case.bowlwait'
  if(t<at(5,30)||t>=at(19))return 'case.bowlclosed'
  return 'case.broth'
 }
 if(id==='slip')return slots.r105?.to==='bench'&&slots.r105.from==='bench'?'case.ship':'case.shipaway'
 if(!open)return 'case.sleep'
 if(id==='front'){
  if(w.turn<2)return 'case.frontBefore'
  if(slots.martha||t>=at(11)&&t<at(18,4)&&w.act.delivery!=='refused')return 'case.frontAway'
  if(w.turn===2&&w.act.delivery==='accepted'&&ms<at(11))return 'case.away'
  return 'case.frontReturn'
 }
 if(id==='watch'){
  if(choice==='bell2')return atHome('b0242',ms,slots)?'case.noah':'case.away'
  return atHome('b0190',ms,slots)?'case.nora':'case.away'
 }
 if(id==='hearth')return atHome('b1195',ms,slots)?'case.family':'case.away'
 if(id==='tailor')return t>=at(8)&&t<at(18)&&ms<2*DAY?'case.agnes':'case.away'
 if(id==='seam')return t>=at(7,40)&&t<at(16,40)&&ms<2*DAY?'case.sewing':'case.away'
 if(id==='wright'&&!atHome('r105',ms,slots))return 'case.away'
 if(id==='bake'&&t<at(15))return 'case.hush'
 if(id==='net')return slots.r166?.from==='netpost'&&slots.r166.to==='netpost'?'case.net':'case.away'
 if(id==='row')return atHome('r007',ms,slots)?'case.rowmeg':atHome('r091',ms,slots)?'case.row':'case.rowempty'
 if(id==='boat')return atHome('b0167',ms,slots)?'case.boat':'case.away'
 if(id==='loft')return atHome('b0115',ms,slots)?'case.loft':'case.away'
 return 'case.knock'
}
function answer(w,id,choice){
 const s=w.wards,ms=w.clock.nowMs,slots=streetSlots(w)
 const open=available(w)
 const say=(key,more='')=>({key,more})
 if(choice==='message'){
  check(!s.letter&&ms<at(12,0,1))
  s.letter=ms
  const key=ms<at(12)||ms>=DAY?'case.outgoing':'case.tomorrow'
  stamp(w,s,key)
  return say(key,'case.envelope')
 }
 if(choice==='collect'){
  check(s.letter)
  const day=letterDay(s.letter)
  if(ms<at(12,25,day))return say('case.notyet')
  if(ms<at(12,30,day))return say('case.ontheway')
  if(!s.collected){
   s.collected=ms
   stamp(w,s,'case.collected')
  }
  return say('case.collected','case.caution')
 }
 if(choice==='take'){
  check(open)
  if(id==='hearth'&&!atHome('b1195',ms,slots))return say('case.wait')
  // The pump has a written request. A visit to the porch requires a reply.
  s.asked=ms;stamp(w,s,'case.taken')
  return say('case.listen','case.listen2')
 }
 if(choice==='ask'){
  check(open)
  if(!atHome('b1176',ms,slots))return say('case.handoff')
  s.seam=ms;stamp(w,s,'case.seamed')
  return say('case.talkseam')
 }
 if(choice==='wright'){
  check(open)
  const atBench=slots.r105?.from==='bench'&&slots.r105.to==='bench'
  if(id==='slip'?!atBench:ms<at(17)||!atHome('r105',ms,slots))return say(id==='slip'?'case.shipaway':'case.wait')
  s.wright=ms;stamp(w,s,'case.marked')
  return say('case.talkwright')
 }
 if(choice==='file'||choice==='proxy'){
  check(open&&!!(s.seam&&s.wright)===(choice==='file'))
  s.result=choice==='file'?'signed':'returned'
  s.filed=ms
  const text=s.result==='signed'?'case.file':'case.missing'
  stamp(w,s,text)
  return say(text)
 }
 if(choice==='result'){
  if(ms<end)return say('case.underway')
  if(id==='hearth'&&(!awake(ms)||slots.b1195))return say('case.wait')
  const ok=s.result==='signed'
  if(!s.checked){
   s.checked=ms
   stamp(w,s,ok?'case.success':'case.missed')
  }
  if(id==='pump')return say(ok?'case.success':ms>=at(15,24,1)?'case.later':'case.missed')
  return say(ok?'case.succeeded':ms>=at(15,24,1)?'case.later':'case.failed')
 }
 if(['soup','quick'].includes(choice)){
  check(ms<at(16,30)&&!s.bowl)
  s.served=ms;s.bowl=choice==='soup'?'held':'served'
  const text=choice==='soup'?'case.keep':'case.now'
  stamp(w,s,text)
  return say(text)
 }
 return say(plain(w,id,choice,ms,slots))
}
function passer(w,id){
 const part=streetSlots(w)[id]
 const p=pointNow(w,id)
 check(part&&!part.indoor&&p&&Math.hypot(p[0]-w.watch.pos[0],p[1]-w.watch.pos[1])<3.85,'他已经走远了。')
 if(part.activity==='water'&&w.wards?.result==='signed'&&Math.floor(w.clock.nowMs/DAY)===1){
  const key={b1176:'say.first',r105:'say.middle',b1195:'say.last'}[id]
  if(key)return key
 }
 if(part.activity==='supper'&&w.wards?.bowl&&w.clock.nowMs<DAY&&['r007','r047'].includes(id)){
  if(part.to==='salt')return 'say.bread'
  return id==='r007'?'say.soupMeg':'say.soupGail'
 }
 const key='say.'+part.activity
 if(strings[key])return key
 if(['r007','r091','r105','r133'].includes(id))return 'say.wood'
 if(['r013','r139','b0147','r166'].includes(id))return 'say.cook'
 if(['r093','r163','b0676','b0691'].includes(id))return 'say.river'
 if(['b0242','b1195','b1176','b1008'].includes(id))return 'say.wash'
 if(id==='r011')return 'say.church'
 if(id==='r047')return 'say.nurse'
 if(id==='b0543'||id==='r059')return 'say.cloth'
 return 'say.shift'
}
export async function wardAction(w,m,{settle,zone}){
 check(enabled(w)&&!w.lamp?.room&&!w.watch.returns?.inside,'先回到街上。')
 const now=w.clock.nowMs
 const reply=value=>Object.defineProperty(w,'wardReply',{value,enumerable:false,configurable:true})
 if(m.op==='sync')return w
 if(m.op==='passer'){
  reply({actor:m.id,key:passer(w,m.id)})
  return w
 }
 const id=m.id
 if(m.op==='travel'){
  const q=quote(w,id)
  check(q.allowed&&q.minutes===m.minutes,'交接在即，先处理眼前的事。')
  if(q.minutes>0){
   w.where='street'
   await settle(w,q.finish)
  }
  w.watch.pos=[...points[id]]
  w.watch.at=w.clock.nowMs
  w.where=zone(w.watch.pos)
  return w
 }
 check(reach(w,id)<=2.68,'请走到门前再试。')
 check(!['guest','up'].includes(m.choice)&&visitOptions(w,id).includes(m.choice))
 const finish=now+MINUTE
 check(finish<(nextEvent(w.clock)?.atMs??Infinity)&&!(now<deadline&&finish>=deadline&&available(w)),'交接在即，先处理眼前的事。')
 if(['soup','quick'].includes(m.choice))check(finish<at(16,30))
 await settle(w,finish)
 const s=w.wards??=empty(w)
 if(!s.seen.includes(id))s.seen.push(id)
 const result=answer(w,id,m.choice)
 reply({id,...result})
 return w
}
