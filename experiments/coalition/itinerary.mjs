// 只取六人的原路时格。会面点是新拟的，住处用所在片区的公共地标近似。
import {start} from '../../docs/chronicles/daily-life/households.mjs'
import {simulate} from '../../docs/chronicles/daily-life/daily.mjs'
import {clockAt,when,traveler,plan,dayOf,local} from '../../world/port/travel.mjs'

export const ids={海蒂:'b0817',蒂莉:'b0834',玛蒂:'b0824',卢克:'b0706',沃尔特:'b0764',奥利弗:'r049'}
const origin={'旧市政高地':'square','北堤旧居':'arch','东街':'eastwell'}
function roster(){
 const town=start()
 const people=Object.fromEntries(town.persons.map(p=>[p.id,p]))
 const days=simulate(town,'原路',28)
 return Object.fromEntries(Object.entries(ids).map(([name,id])=>[name,{
  from:origin[people[id].zone],slots:days.map(d=>d.rows[id].a)
 }]))
}
const book=roster(),cache=new Map()
export function occupiedBy(name,from,to,label){
 if(!(from<to)||dayOf(from)!==dayOf(to-1))return false
 const slots=book[name].slots[dayOf(from)-1]
 const l=Math.floor(local(from)/10),r=1+Math.floor(local(to-1)/10)
 return !!slots&&slots.slice(l,r).every(t=>t===label)
}
export function walk(from,to,at){
 const key=[from,to,at].join('|')
 if(!cache.has(key)){
  const trip=plan(traveler(from,at),to)
  cache.set(key,trip?Object.freeze({from,to,at,arrive:trip.arrival,meters:trip.distance}):null)
 }
 return cache.get(key)
}
export function visit(name,to,at,start,end,stop){
 const from=book[name].from
 const out=walk(from,to,at),via=stop&&walk(to,stop.place,end)
 const back=walk(stop?.place??to,from,stop?.until??end)
 const ok=!!(out&&back&&out.arrive<=start&&start<end&&(!stop||via&&via.arrive<stop.until)
  &&occupiedBy(name,at,back.arrive,'家中机动'))
 return {name,to,day:dayOf(at),ok,at:when(at),arrive:out&&when(out.arrive,true),start:when(start),end:when(end),
  stop:via?{arrive:when(via.arrive,true),until:when(stop.until)}:null,home:back&&when(back.arrive,true),
  meters:out&&back?out.meters+back.meters+(via?.meters??0):null}
}
export function atWork(name,d,h,m,site){
 const at=clockAt(d,h,m)
 return occupiedBy(name,at,at+3*60000,'当班·'+site)
}

