import {command,openBook,stops} from '../../world/watch.mjs'

// The three sample books are played locally with ordinary choices. A council
// slot already opens on the morning of the third day, before the invitation.
export async function fixture(route,slot='test_margin_v4'){
 if(!['public','private','echo'].includes(route)||
    !/^(?:test_)?margin_v4(?:_council[ABC])?$/.test(slot))throw Error('没有这份三日样卷。')
 const w=await openBook(slot)
 const send=(type,data)=>command(w,{type,...data})
 const go=where=>send('travel',{where})
 const choose=choice=>send('advance',{choice})
 const ask=(id,text)=>send('talk',{id,text})
 if(w.turn===0){
  const [x,z]=stops.desk
  for(const part of ['wax','tide','number'])await send('letter',{part,x,z})
  await send('chime',{until:'copies'})
  await send('infer',{answer:'void'})
  await choose(route==='private'?1:0)
  await send('wait',{until:'seal'})
  await go('east')
  if(route==='echo')await ask('noah','里德太太怕误工，能帮她找个替班的吗？')
  await send('wait',{until:'knock'})
  await send('wait',{until:'receipt'})
  await go('desk')
  if(route!=='echo')await ask('lin','愿意替我核实工钱吗？')
  await send('ledger',{shares:13})
  await go('chapel')
  await ask('hermann','为什么每年都要点名？')
  await choose(0)
  if(route==='private'){
   await go('inn')
   await ask('grace','汤是给谁的？')
  }
  await choose(route==='public'?0:1)
  await choose(1)
 }else if(route==='public'){
  // Witness the seal on the trial bell, including after the evening report in B.
  await go('chapel')
 }
 await choose(route==='echo'?1:0)
 await go('desk')
 await choose(route==='private'?0:1)
 if(w.verdict?.route!==route)throw Error('样卷未能按原案结算。')
 return w
}
