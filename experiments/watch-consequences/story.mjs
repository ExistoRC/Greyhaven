import {command,create,stops,view} from '../../world/watch.mjs'
import {hhmm} from '../../world/clock.mjs'
import visits from '../../localization/visit.json' with {type:'json'}

// Replay one volume in memory. The clock, the visit and the verdict all belong
// to watch.command. The caller can do the day's office work in this same world.
export async function playStory(route,onDuty=async()=>{}){
 if(!['A','B','C','D'].includes(route))throw RangeError('未知的主线路线')
 const world=create(),log=[]
 const early=route==='A'||route==='C'
 const run=(type,args)=>command(world,{type,...args})
 const go=where=>run('travel',{where})
 const chime=until=>run('chime',{until})
 const note=(action,result)=>{
  const {day,nowMs}=world.clock
  log.push({day:day+1,time:hhmm(nowMs),atMs:nowMs,where:world.where,action,result})
 }
 // Use only the menu that is actually available here, without free dialogue.
 async function ask(id,text){
  const actor=view(world).people.find(p=>p.id===id)
  if(!actor?.options.includes(text))throw Error(`${id} 在此时此地没有这项对话：${text}`)
  await run('talk',{id,text})
  const {a,event}=world.chat.at(-1)
  note(actor.name+' · '+text,event||a)
 }
 async function chapter(choice){
  const {choices}=view(world)
  const start=world.events.length
  if(world.turn===2&&choice===0)await run('ledger',{shares:13})
  else await run('advance',{choice})
  note(choices[choice],world.events.slice(start).map(e=>e.text).join(' '))
 }
 async function visit(){
  const {place,id:eventId}=view(world).visit
  await go(place)
  await run('respond',{eventId,choice:'listen'})
  if(route==='A')await ask('martha','我只核公账，绝不记您的姓名，您放心。')
  if(route==='B'){
   note('听诺亚复述门后的声音',world.events.at(-1).text)
   await run('respond',{eventId,choice:'check'})
   if(!view(world).visit?.sorterId)throw Error('未取得分拣窗核对记录')
   note('与诺亚、分拣员核对退件簿',visits['zh-Hans'].b_result)
  }
  if(route==='C')await ask('martha','罐头厂的工头也听见街上的流言了？')
 }

 await onDuty(world,1)
 await go('desk')
 const [x,z]=stops.desk
 for(const part of ['wax','tide','number'])await run('letter',{x,z,part})
 await chime('copies')
 await run('infer',{answer:'void'})
 note('查验封蜡、逆潮纹和注销孔，等齐四张交接副联',world.events.at(-1).text)
 await run('advance',{choice:early?0:1})
 note(early?'提前投递':'保留原班次',world.events.at(-1).text)
 await chime('seal')
 if(early){
  await go('east')
  await ask('noah',route==='A'?'这事别声张，悄悄给她留张条子就好。':'里德太太怕误工，能帮她找个替班的吗？')
 }else if(route==='B')await go('gate')
 await run('wait',{until:'knock'})
 if(route==='D')note('留在档案馆','没有目击投递，等邮局送回执。')
 else note(early?'在东街三号门前等候':'在罐头厂侧门听点名',world.events.at(-1).text)
 const receiptStart=world.events.length
 await chime('receipt')
 note('收到投递回执',world.events[receiptStart].text)
 if(route==='D'){
  await chime('visit')
  await chime('shiftEnd')
  note('未赴分拣窗之约',world.events.at(-1).text)
 }else{
  await visit()
  await go('desk')
  await ask('lin','愿意替我核实工钱吗？')
  if(route==='C'){
   await go('gate')
   await chime('shiftStart')
   await chime('visit') // 17:54, still time for the three-minute check
   await run('case',{choice:'checkIn'})
   note('查厂门出勤簿',world.events.at(-1).text)
   await go('desk')
  }
 }
 await chapter(route==='D'?1:0)

 await onDuty(world,2)
 if(route==='D'){
  await go('counter')
  await run('case',{choice:'stub'})
  note('补领纸质存根',world.events.at(-1).text)
  await chapter(1)
 }else{
  await go('desk')
  await chapter(0)
  await go('chapel')
  await ask('hermann','为什么每年都要点名？')
  if(route==='B'){
   await go('pier')
   await ask('edward','可以借我看旧图吗？')
  }else{
   await go('inn')
   await ask('grace','汤是给谁的？')
  }
 }
 await chapter(route==='B'?0:1) // 寄养登记
 await chapter(route==='B'?0:1) // 晚报

 await onDuty(world,3)
 if(route==='D'){
  await go('counter')
  await chapter(1)
  await chime('chapter8')
  note('错过纪念点名',view(world).route[1])
 }else{
  await go('pier')
  await chapter(0)
  await go('desk')
  await chapter(route==='B'?1:0)
 }
 return {world,log}
}
