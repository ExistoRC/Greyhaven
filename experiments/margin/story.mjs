import {boundary,command,create,settle,stops,view} from '../../world/watch.mjs'
import {at} from '../../world/clock.mjs'

// The four itineraries follow watch-consequences/story.mjs. Changes to B are
// made at the choice itself, never by editing a witness or a completed world.
export async function playMarginStory(route,edition,{omit=[],days={},waitAt}={}){
 if(!['A','B','C','D'].includes(route)||![0,1,2,3,4].includes(edition))throw RangeError('未知的路线或版本')
 const w=create(edition===4?'test_margin_v4':''),log=[]
 const early=route==='A'||route==='C'
 const run=async(type,args={})=>{
  const {stamp,eventId,...details}=args
  const start=w.clock.nowMs
  await command(w,{type,...args})
  log.push({type,...details,start,end:w.clock.nowMs,where:w.where,ink:w.act.ink})
 }
 const go=where=>run('travel',{where})
 const chapter=choice=>run('advance',{choice})
 function margin(op){
  const {actions,stamp}=view(w).margin
  if(!actions.some(a=>a.id===op))throw Error(`页边此刻无此操作「${op}」`)
  return run('margin',{op,stamp})
 }
 async function onDuty(day){
  for(const op of days[day]??[]){
   if(Object.hasOwn(stops,op))await go(op)
   else await margin(op)
  }
 }
 async function chime(until){
  // The C and D itineraries still stop at the 17:54 appointment reminder.
  // A newly inserted 17:30 bell must be handled first, in place.
  while(['hearingCall','marginBell','deskClosing','deskOpening'].includes(boundary(w)?.kind))
   await run('chime',{until:boundary(w).kind})
  await run('chime',{until})
 }
 async function ask(id,text){
  const actor=view(w).people.find(p=>p.id===id)
  if(!actor?.options.includes(text))throw Error(`${id} 此刻无法回答「${text}」`)
  await run('talk',{id,text})
 }

 if(edition&&!w.margin)await margin('v'+edition)
 await onDuty(1)
 await go('desk')
 const [x,z]=stops.desk
 for(const part of ['wax','tide','number'])await run('letter',{x,z,part})
 await chime('copies')
 await run('infer',{answer:'void'})
 await chapter(early?0:1)
 await chime('seal')
 if(early){
  await go('east')
  await ask('noah',route==='A'?'这事别声张，悄悄给她留张条子就好。':'里德太太怕误工，能帮她找个替班的吗？')
 }else if(route==='B')await go('gate')
 await run('wait',{until:'knock'})
 await chime('receipt')
 if(route==='D'){
  await chime('visit')
  await chime('shiftEnd')
  await chapter(1)
 }else{
  const {place,id:eventId}=view(w).visit
  await go(place)
  await run('respond',{eventId,choice:'listen'})
  if(route==='A')await ask('martha','我只核公账，绝不记您的姓名，您放心。')
  if(route==='B')await run('respond',{eventId,choice:'check'})
  if(route==='C')await ask('martha','罐头厂的工头也听见街上的流言了？')
  await go('desk')
  if(!omit.includes('witness'))await ask('lin','愿意替我核实工钱吗？')
  if(route==='C'){
   await go('gate')
   await chime('shiftStart')
   await chime('visit')
   await run('case',{choice:'checkIn'})
   await go('desk')
  }
  await run('ledger',{shares:13})
 }

 await onDuty(2)
 if(route==='D'){
  await go('counter')
  await run('case',{choice:'stub'})
  await chapter(1)
 }else{
  await go('desk')
  await chapter(0)
  await go('chapel')
  if(!omit.includes('bell'))await ask('hermann','为什么每年都要点名？')
  if(route==='B'){
   await go('pier')
   if(!omit.includes('map'))await ask('edward','可以借我看旧图吗？')
  }else{
   await go('inn')
   await ask('grace','汤是给谁的？')
  }
 }
 await chapter(route==='B'&&!omit.includes('name')?0:1)
 await chapter(route==='B'?0:1)

 await onDuty(3)
 if(waitAt){
  await go(waitAt)
  const start=w.clock.nowMs
  await settle(w,at(20,30,2))
  log.push({type:'settle',start,end:w.clock.nowMs,where:w.where,ink:w.act.ink})
 }
 await go(route==='D'?'counter':'pier')
 await chapter(route==='D'||omit.includes('invite')?1:0)
 if(route==='D'||omit.includes('hearing'))await chime('chapter8')
 else{
  await go('desk')
  await chapter(route==='B'?1:0)
 }
 return {world:w,log}
}

if(import.meta.main){
 const rows=[]
 async function show(edition,route,action,options){
  const {world:w}=await playMarginStory(route,edition,options)
  const rounds=w.margin?.rounds
  rows.push({版本:edition||'关',路线:route,行程:action,余墨:w.act.ink,
   工钱损失:rounds?.reduce((sum,r)=>sum+r.loss,0)??'—',试铃:rounds?.at(-1).assurance??'—',
   信心:w.verdict.confidence,结卷:view(w).route[0]})
 }
 for(const edition of [0,1,2,3]){
  for(const route of 'ABCD')await show(edition,route,'原行程')
  await show(edition,'B','未借图，留码头',{omit:['map'],waitAt:'pier'})
  await show(edition,'B','未借图，去教堂',{omit:['map'],waitAt:'chapel'})
  if(edition){
   await show(edition,'B','未借图，在厂门等',{omit:['map'],waitAt:'gate'})
   await show(edition,'B','未借图，改送厂门',{omit:['map'],days:{3:['divert']},waitAt:'gate'})
   await show(edition,'B','改送后仍去教堂',{omit:['map'],days:{3:['divert']},waitAt:'chapel'})
   await show(edition,'B','借图，前两日改送',{days:{1:['divert'],2:['divert']},waitAt:'pier'})
  }
  if(edition>=2){
   await show(edition,'B','未借图，请林寄函',{omit:['map'],days:{3:['desk','ask']},waitAt:'chapel'})
   await show(edition,'B','已请林核账，寄函',{days:{3:['desk','ask']},waitAt:'chapel'})
   await show(edition,'B','未请林核账，寄函',{omit:['witness'],days:{3:['desk','ask']},waitAt:'chapel'})
  }
  if(edition===3){
   const both={1:['divert'],2:['chapel','divert']}
   await show(edition,'B','第二笔前去教堂',{days:both,waitAt:'pier'})
   await show(edition,'B','第二笔前加做净线',{days:{...both,2:['chapel','ward','divert']},waitAt:'pier'})
   await show(edition,'B','第三日还笔',{days:{...both,3:['yield']},waitAt:'pier'})
   await show(edition,'B','还笔后请林寄函',{days:{...both,3:['yield','desk','ask']},waitAt:'pier'})
   await show(edition,'B','未借图，只拓读',{omit:['map'],days:{3:['peek','inn']},waitAt:'chapel'})
   await show(edition,'B','未借图，核实寄出',{omit:['map'],days:{3:['peek','inn','send']},waitAt:'chapel'})
  }
 }
 console.table(rows)
}
