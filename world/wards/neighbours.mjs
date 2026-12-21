// Three days of public shifts. A street entrance is a threshold, not a licence
// to see the family inside. Interior work can be delivered to the front desk.
import {readFileSync} from 'node:fs'
export const shiftsById=JSON.parse(readFileSync(new URL('../../social-core/street-shifts.json',import.meta.url),'utf8'))
const offices={
 counter:'sort',tin:'factory',street:'paper',pier:'pier',hospital:'nurse',fire:'post',ways:'bench',book:'print',
 scales:'scales',stable:'grocer',chapel:'podium',coal:'grocer',inn:'pub',tide:'quay',yard:'netyard',sails:'nail',
 sea:'quay',shelter:'shelter',shop:'salt',bank:'ledger',market:'tray',type:'print',hall:'ledger',guest:'bake',
 works:'gate',factory:'factory',paper:'paper',bath:'wash',chamber:'ledger',bridge:'bus',freight:'loftwork',
 alley:'back',weigh:'scales',fish:'fishdesk',post:'post',tank:'tap',kiln:'gate',press:'print',dairy:'grocer',
 lamp:'pier',custom:'pier',port:'pier',ferry:'pier',school:'school',lodging:'net',slip:'slip',garden:'grocer',
 smith:'gate',station:'bus',cape:'quay'
}
const homes={
 alley:'back',mutual:'shared',lodging:'row',shop:'salt',row:'row',laundry:'wash',eastschool:'sheet',
 bridge:'grocer',ropes:'loft',street:'stairs',arch:'keeper',guest:'stairs',eastwell:'hearth',coal:'boat',
 paper:'watch',cord:'net',chapel:'church',inn:'bar',school:'school',market:'pearhome',scales:'boat',
 garden:'grocer',bake:'bake',stable:'chemist',mill:'loftwork',square:'streetEntry',shelter:'keeper',
 dairy:'chemist',book:'watch',sails:'boat',desk:'visitor',learn:'keeper'
}
const openJob=new Set(['counter','chapel','shelter','market','book','inn','fish','pier','post','guest','shop','paper','street','slip','alley','gate'])
export function applyOccupations(w){
 for(const resident of w.people){
  if(resident.id==='arthur'&&resident.job==='警员')resident.job='查访巡警'
  const shift=shiftsById[resident.id]
  if(!shift||resident.initial)continue
  if(resident.job!==shift.job){
   resident.job=shift.job
   resident.activity='照看手里的活'
   resident.voice='我在这儿做'+shift.job+'。'+shift.habit+'，忙完才好跟您聊。'
  }
 }
}
// Pulses and conversations reuse the same time intervals, independent of
// camera load. Only travel and outdoor shifts are sent to the renderer.
export function compose(lanes,walkers,points){
 const days={}
 for(const [id,row] of Object.entries(shiftsById)){
  if(walkers[id])continue
  const list=days[id]=[]
  const from=homes[row.home],to=points['station'+id]?'station'+id:offices[row.work]
  if(!from||!to)throw Error('Missing street entrance '+id)
  // Work starts and ends at the edge of the playable district for sailors.
  const speed=1.03+(+id.slice(1)%21)*.018
  const duration=from===to?0:Math.ceil(lanes.path(from,to).at(-1)[2]/speed)
  const add=(start,end,a,b,activity,indoor=false)=>{
   if(end<=start)return
   list.push({start,end,from:a,to:b,activity,indoor})
  }
  for(const [d,[periods,meals]] of row.days.entries())for(const [open,close] of periods){
   const at=m=>d*86400+m*60
   const start=at(open),end=at(close)
   const indoors=!openJob.has(row.work)||/后厨|上门照护|缝纫/.test(row.job)||['inn','guest','counter'].includes(row.work)&&+id.slice(1)%3===0
   if(open)add(start-duration,start,from,to,'walk')
   let prev=start
   for(const meal of meals){
    const m=at(meal)
    if(m<prev||m+600>end)continue
    add(prev,m,to,to,'work',indoors)
    add(m,m+600,to,to,'eat',indoors)
    prev=m+600
   }
   add(prev,end,to,to,'work',indoors)
   if(close<1440)add(end,end+duration,to,from,'return')
  }
  list.sort((a,b)=>a.start-b.start)
  for(let i=1;i<list.length;i++)if(list[i].start<list[i-1].end||list[i].from!==list[i-1].to)throw Error('Broken walking schedule '+id)
 }
 return days
}
export const workplace=id=>offices[shiftsById[id]?.work]
export const address=id=>homes[shiftsById[id]?.home]
