// Projection of the roster onto the three walkable streets.
// Compute from absolute game time, never from the number of rendered frames.
import {readFileSync} from 'node:fs'
import {calendar,network,interpolate,areaSample} from '../../social-core/ward-time.mjs'
import {compose} from './neighbours.mjs'
import {DAY,MINUTE} from '../schedule.mjs'
const json=name=>JSON.parse(readFileSync(new URL('./'+name+'.json',import.meta.url),'utf8'))
export const cast=json('cast'),points={...json('points'),...json('posts')},lanes=network(json('grid'),points)
// Recorded council dossiers carry fixed locations and no residential side work.
export const enabled=w=>!w.council?.manual&&w.margin?.edition===4&&/^(?:test_)?margin_v4$/.test(w.watch?.studySlot)&&!w.verdict
export const areaReport=w=>areaSample(w.clock.nowMs/MINUTE)
export const shifts=id=>calendar[cast[id].row][3]
export function onStairs([x,z]){
 const a=Math.PI*16/180,c=Math.cos(a),s=Math.sin(a)
 const u=c*(x+6)-s*(z+11),v=s*(x+6)+c*(z+11)
 return u>4.33&&u<5.88&&v>=-4.9&&v<2.63
}
export function price(p,id){
 const length=lanes.meters(p,id)
 if(!Number.isFinite(length))return null
 const close=length<=1.45
 const elapsed=close?0:Math.ceil((length/1.13+(id==='guest'?22:10))/60)
 return {minutes:elapsed,meters:Math.round(length)}
}
// Household members never share a key by implication. A null post means that
// care is given indoors. Only a trip into public space creates a visible body.
export const jobs={
 r007:['row','netyard',1], r011:['keeper','podium',1], r013:['shared','pub',0],
 r047:['bake','nurse',1], r059:['seam','loom',1], r091:['row','pine',0],
 r093:['chemist','fish',0], r105:['wright','bench',0], r133:['loftwork','nail',1],
 r139:['wash','bar',1], r163:['watch','fishdesk',0], r166:['net','netpost',1],
 b1195:['hearth',null,1], b1176:['seam',null,1], b0795:['hearth','scales',0],
 b0369:['hearth','factory',1], b0242:['watch','cloth',1], b0828:['stairs','loftwork',0],
 b0190:['watch','salt',1], b0147:['net','stove',1], b0100:['row','grocer',0],
 b0167:['boat','porter',1], b1008:['sheet',null,1], b0691:['shared','cart',0],
 b0115:['loft','fair',0], b0676:['watch','quay',0], b0265:['chemist','paper',1],
 b0439:['stairs','sort',0], b0091:['shared','lunch',0], b0543:['pearhome','tailor',1]
}
const speeds={b1195:.94,b1176:1.06,r105:1.27,noah:1.56,martha:1.13,r047:1.02}
const duration=(id,from,to,speed=0)=>Math.max(2,Math.ceil(lanes.path(from,to).at(-1)[2]/(speed||speeds[id]||1.24)))
const sec=(d,m)=>d*86400+Math.round(m*60)
function buildRota(swap,bowl,deliveryDay){
 const tracks={}
 for(const [id,[home,post]] of Object.entries(jobs)){
  const list=tracks[id]=[]
  const add=(start,end,from,to,activity)=>{
   if(end>start)list.push({start,end,from,to,activity})
  }
  const errand=(a,b,from,to,what)=>{
   const len=duration(id,from,to)
   add(a-len,a,from,to,'walk')
   add(a,b,to,to,what)
   add(b,b+len,to,from,'return')
  }
  for(const [d,[,,duty,portions]] of shifts(id).entries()){
   if(post)for(const [start,end] of duty){
    const a=sec(d,start),b=sec(d,end),n=duration(id,home,post)
    if(start>0&&home!==post){
     if(id==='b0115'&&d===deliveryDay){
      // The market hand walks past the boarding house on a booked errand.
      const drop=sec(d,745),back=sec(d,748),arrival=back+duration(id,'net',post)
      add(drop-duration(id,home,'net'),drop,home,'net','walk')
      add(drop,back,'net','net','carry')
      add(back,arrival,'net',post,'walk')
      add(arrival,a,post,post,'ready')
     }else if(id==='r013'){
      // A stop at the pear stand before the mid-day kitchen shift.
      const at=sec(d,745),back=sec(d,749)
      add(at-duration(id,home,'tray'),at,home,'tray','walk')
      add(at,back,'tray','tray','pears')
      add(back,back+duration(id,'tray',post), 'tray',post,'walk')
      add(back+duration(id,'tray',post),a,post,post,'ready')
     }else add(a-n,a,home,post,'walk')
    }
    let last=a
    const gaps=[]
    for(const [t,kind] of portions){
     if(t>=start&&t+10<=end&&kind!==7)gaps.push([sec(d,t),sec(d,t+10),'eat'])
    }
    // George can cover the stand while another seller takes her break.
    if(id==='r093'&&d===0)gaps.push([sec(d,775),sec(d,803),'cover'])
    for(const [s,e,act] of gaps.sort((a,b)=>a[0]-b[0])){
     if(last>s)continue
     add(last,s,post,post,'work')
     add(s,e,post,post,act)
     last=e
    }
    add(last,b,post,post,'work')
    if(end<1440&&home!==post){
     if(id==='r007'&&!d&&bowl){
      const stop=bowl==='held'?'salt':'soup',at=b+duration(id,post,stop)
      add(b,at,post,stop,'walk')
      add(at,at+240,stop,stop,'supper')
      add(at+240,at+240+duration(id,stop,home),stop,home,'return')
     }else add(b,b+n,post,home,'return')
    }
   }
   // Three owners of water turns. On the first morning Vale is already too
   // late. A signed rotation only changes the NEXT morning.
   if(['b1195','b1176','r105'].includes(id)){
    const rotate=swap&&d===1
    const slots=rotate?{b1195:410,b1176:380,r105:400}:{b1195:380,b1176:400,r105:410}
    const t=slots[id]
    if(id!=='b1195'||rotate||d===0)errand(sec(d,t),sec(d,t+4),home,'tap','water')
    else errand(sec(d,918),sec(d,922),home,'tap','latewater')
   }
   if(id==='b1195'&&d===0)errand(sec(d,635),sec(d,648),home,'tap','queue')
   if(id==='b1008'){
    errand(sec(d,570),sec(d,576),home,'tap','water')
    errand(sec(d,926),sec(d,931),home,'tap','water')
   }
   if(id==='b1176')errand(sec(d,617),sec(d,625),home,'cane','linen')
   if(id==='r105'&&!duty.length)errand(sec(d,623),sec(d,643),home,'bench','repair')
   if(id==='r047')errand(sec(d,1115),sec(d,1124),home,!d&&bowl==='held'?'soup':'salt','supper')
   if(id==='b0115')errand(sec(d,565),sec(d,575),home,'soup','supper')
   if(id==='b0190')errand(sec(d,1064),sec(d,1078),home,'print','paper')
  }
  list.sort((a,b)=>a.start-b.start)
  for(let i=1;i<list.length;i++){
   if(list[i].start<list[i-1].end||list[i].from!==list[i-1].to)throw Error('Broken duty route '+id+' / '+i)
  }
 }
 return tracks
}
const rosters=[]
let district
export function streetRoster(){
 return district??=compose(lanes,jobs,points)
}
export function shiftList(w,id){
 if(jobs[id])return rota(w.wards?.result==='signed',w.wards?.bowl,letterDay(w.wards?.letter))[id]
 return streetRoster()[id]
}
export const linked=w=>enabled(w)&&w.watch.routeEdition>=12

export function letterDay(timestamp){
 return !timestamp?-1:timestamp<720*MINUTE?0:1
}
export function rota(changed=false,bowl='',deliveryDay=-1){
 const k=Number(!!changed)+({served:2,held:4}[bowl]??0)+(deliveryDay+1)*6
 return rosters[k]??=buildRota(changed,bowl,deliveryDay)
}
export function locateIn(rows,now){
 const j=rows.findIndex(x=>x.end>now)
 if(j===-1||rows[j].start>now)return null
 return rows[j]
}
function principal(w,now){
 const current={}
 const leg=(id,start,end,from,to,activity='walk')=>{
  if(start<=now&&now<end)current[id]={start,end,from,to,activity}
 }
 // The original walk to collect the carbons still owns Noah until sealing.
 if(w.turn===1){
  if(w.clock.early){
   // The clerk can catch him sorting the East Street round after sealing.
   // Keep the route on the same side of the street as the signed receipt.
   leg('noah',581*60,582*60,'parcel','mailbox')
   leg('noah',582*60,583*60+15,'mailbox','mailbox','post')
   leg('noah',583*60+15,583*60+21,'mailbox','rings')
   leg('noah',583*60+21,597*60+36,'rings','rings','post')
   leg('noah',597*60+36,597*60+40,'rings','finalpost')
   leg('noah',597*60+40,600*60,'finalpost','finalpost','post')
   leg('noah',601*60,605*60,'finalpost','parcel')
   leg('noah',605*60,626*60,'parcel','parcel','post')
  }else{
   leg('noah',581*60,590*60,'parcel','quay')
   leg('noah',590*60,950*60,'quay','quay','post')
   leg('noah',950*60,959*60,'quay','finalpost')
   leg('noah',959*60,960*60,'finalpost','finalpost','post')
   leg('noah',967*60,977*60,'finalpost','stamp')
   leg('noah',977*60,980*60,'stamp','stamp','post')
  }
  if(w.knock?.outcome==='accepted'&&w.clock.early)leg('martha',618*60,626*60,'front','visitor')
 }
 if(linked(w)){
  if(w.turn===2&&w.act.delivery==='accepted'||w.turn===1&&!w.clock.early){
   // A late conversation cannot put her halfway to the stop retroactively.
   const from=w.turn===1?'front':'visitor'
   const departure=from==='front'?650*60:Math.max(650*60,Math.min(660*60,(w.watch.goodbye??39600000)/1000))
   const arrive=departure+Math.max(180,Math.min(480,658*60-departure))
   leg('martha',departure,arrive,from,'bus')
   leg('martha',arrive,660*60,'bus','bus','bus')
   const aboard=Math.max(660*60,arrive)
   leg('martha',aboard,aboard+150,'bus','factory')
  }
  if(w.turn===2&&w.act.delivery!=='refused')leg('martha',1080*60,1084*60,'factory','front','return')
  if(w.turn===6)leg('hermann',2*86400+1433*60,2*86400+1438*60,'warden','duty')
 }else{
  if(w.turn===2&&w.act.delivery==='accepted'&&w.act.pledge){
   leg('martha',650*60,658*60,'visitor','bus')
   leg('martha',658*60,660*60,'bus','bus','bus')
  }
  if(w.turn===2&&w.act.delivery!=='refused')leg('martha',1080*60,1084*60,'bus','front','return')
 }
 // The manager of the market inn and the tavern keeper have separate jobs.
 if(!w.turn||w.turn===1){
  if(now>=540*60&&now<580*60)current.grace=null
  leg('grace',580*60,583*60,'bake','cart')
  leg('grace',583*60,592*60,'cart','cart','pears')
  const relay=w.relay
  const named=linked(w)?w.clock.early&&(relay?.named||!!relay?.depart&&!relay?.spoken):w.clock.early&&(w.act.gossip||w.gossip)
  const depart=named?(relay?.depart??592*60000)/1000:592*60
  if(named){
   leg('grace',592*60,depart,'cart','cart','pears')
   leg('grace',depart,depart+365,'cart','front')
   leg('grace',depart+365,depart+420,'front','front','queue')
   leg('grace',depart+420,depart+900,'front','bake','return')
  }else leg('grace',592*60,595*60,'cart','bake','return')
  if(now>=(named?depart+900:595*60)&&(!linked(w)||now<660*60))current.grace=null
  if(w.clock.early&&relay?.start&&relay.visit){
   const when=relay.start/1000
   leg('noah',when,when+45,'rings','stall')
   leg('noah',when+45,when+60,'stall','stall','tell')
   leg('noah',when+60,when+110,'stall','rings','return')
  }
 }
 if((w.turn===2||linked(w)&&w.turn===1&&now>=653*60)&&now<660*60){
  current.grace=null
  leg('grace',653*60,660*60,'bake','grace','walk')
 }
 if(w.turn===3){
  leg('nelly',86400+698*60,86400+708*60,linked(w)?'stall':'pearhome','grace')
  leg('nelly',86400+708*60,86400+713*60,'grace','grace','soup')
  leg('nelly',86400+713*60,86400+717*60,'grace','quay')
  leg('nelly',86400+717*60,86400+725*60,'quay','quay','soup')
  leg('nelly',86400+725*60,86400+736*60,'quay',linked(w)?'stall':'pearhome','return')
 }
 return current
}
const movingKey=x=>x?x.start+'.'+x.end:'-'
function skip(w,id){
 return (!linked(w)&&w.thread?.other===id)||w.visit?.actorId===id||w.watch.postings?.[id]
}
export function streetSlots(w,ms=w.clock.nowMs){
 if(!enabled(w))return {}
 const now=ms/1000
 const entries=principal(w,now)
 for(const [id,rows] of Object.entries(rota(w.wards?.result==='signed',w.wards?.bowl,letterDay(w.wards?.letter)))){
  if(!skip(w,id))entries[id]=locateIn(rows,now)
 }
 if(linked(w)){
  for(const [id,rows] of Object.entries(streetRoster())){
   if(!skip(w,id))entries[id]=locateIn(rows,now)
  }
 }
 return entries
}
export function motionChanged(w,previous){
 if(!enabled(w)||previous===w.clock.nowMs)return false
 const then=streetSlots(w,previous),now=streetSlots(w)
 return Object.keys({...then,...now}).some(id=>movingKey(then[id])!==movingKey(now[id]))
}
export function actors(w,slots=streetSlots(w)){
 const rows=[]
 for(const [id,seg] of Object.entries(slots)){
  if(!seg||seg.indoor)continue
  const {start,end,from,to,activity}=seg
  const record=cast[id]??w.people.find(p=>p.id===id),path=lanes.path(from,to)
  rows.push({id,...(w.thread?.other===id?{priority:true}:{}),gender:jobs[id]?1-jobs[id][2]:(record.sex??(id==='noah'?1:0)),age:record.age,name:record.name||record.job,job:record.job,
   start:start*1000,end:end*1000,path,activity,pose:from!==to?'walk':activity==='eat'?'wait':'work',rank:record.tier??(jobs[id]?0:2)})
 }
 return rows
}
export function pointNow(w,id){
 const seg=streetSlots(w)[id]
 if(!seg)return null
 return interpolate(lanes.path(seg.from,seg.to),(w.clock.nowMs/1000-seg.start)/(seg.end-seg.start))
}
