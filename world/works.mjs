import {readFileSync} from 'node:fs'
import {z} from 'zod'
import {at,MINUTE,nextEvent} from './schedule.mjs'
import {formatTime} from './clock.mjs'
import {record,placeOf} from './evolution.mjs'
import {hasMarginReceipt as has} from './margin.mjs'
import {evidence,willing} from './hearing.mjs'

// Read the same surveyed points as the Godot fixtures. A player can
// inspect an original freely. Only a separate, signed action circulates it.
export function survey(file,fields){
 const src=readFileSync(new URL('../godot/field09/'+file+'_points.gd',import.meta.url),'utf8')
 const entries=Object.fromEntries([...src.matchAll(/^const (\w+)\s*(?::=|=)\s*Vector[23]\(([-\d., ]+)\)/gm)]
  .map(([,id,str])=>[id,str.split(',').map(Number)]))
 for(const [key,size] of Object.entries(fields))if(entries[key]?.length!==size||!entries[key].every(Number.isFinite))
  throw Error('测绘点缺失 '+file+'/'+key)
 return entries
}
export const HALL=survey('hall',{STOP:2,FACE:3}), INN=survey('inn',{STOP:2,FACE:3})
export const {PLATE,FACE,EAR,PIPE,OTTO}=survey('furnace',{PLATE:2,FACE:3,EAR:2,PIPE:3,OTTO:2})
const unit=z.number().min(-1).max(1)
export const worksInput=z.object({type:z.literal('works'),
 op:z.enum(['board','bill','file','plate','listen','heard','compare','guess']),
 x:z.number().min(-27).max(80),z:z.number().min(-56).max(32),
 fx:unit,fy:unit,fz:unit,low:z.boolean()
}).strict()
const documents={
 1:{area:'hall',key:'board',title:'市政厅 · 雾航换标告示',holder:'howe',worker:'ada',target:'阿黛尔',
  scene:HALL,height:1.8,reading:'雾里出航时，换标告示还没盖印。图上左横纹、右三角。',proof:'换标告示盖印晚于出航'},
 2:{area:'inn',key:'bill',title:'北堤酒馆 · 修理发票',holder:'grace',worker:'otto',target:'奥托',
  scene:INN,height:0,reading:'修理工把发票押在酒馆抵饭钱。纸角的 II 是二号炉，旁边写着「停炉试铃」。',proof:'二号炉修理发票注明停炉试铃'}
}
const opens=[0,at(8,10,1),at(10,0,2)],closes=[0,at(15,30,1),at(20,30,2)]
const current=w=>w.margin?.edition===4&&w.margin.branch===w.work.branchId&&w.clock.branchId===w.work.branchId
function shift(w){
 const i=w.margin?.index
 return current(w)&&!w.verdict&&documents[i]&&w.clock.nowMs>=opens[i]&&w.clock.nowMs<closes[i]?i:0
}
const person=(w,id)=>w.people.find(p=>p.id===id)
const near=([x,z],[a,b],r)=>Math.hypot(x-a,z-b)<=r
const fail=text=>{throw Error(text)}
function aim(w,m,zone,stop,focus,height=0,range=.87){
 const [x,z]=w.watch.pos
 const dx=focus[0]-x,dy=focus[1]-height-(m.low?1.03:1.62),dz=focus[2]-z
 if(w.where!==zone||!near([x,z],stop,range)||m.fx*dx+m.fy*dy+m.fz*dz<.935*Math.hypot(dx,dy,dz))
  fail('再靠近一点，按 Q 看向要查的地方。')
}
function note(w,title,text){
 const time=formatTime(w.clock.nowMs)
 w.margin.history.push({title,text,time})
 w.events.push({turn:w.turn,time,text:title+'。'+text})
}
function until(w,i,duration){
 const t=w.clock.nowMs+duration
 if(t>=Math.min(closes[i],nextEvent(w.clock)?.atMs??Infinity))fail('下一声钟响前来不及办完。')
 return t
}
export function worksView(w){
 if(!current(w))return
 const i=shift(w),a=w.watch.works??{},p=person(w,'otto')
 const verified=!!i&&evidence(w,has,i)
 const closed=n=>!!w.verdict||w.clock.nowMs>=closes[n]
 return {shift:i,board:closed(1)?4:a.board??0,bill:closed(2)?4:a.bill??0,stage:closed(2)?4:a.stage??0,
  sent:!!i&&!!w.margin.sent,verified,present:i===2&&placeOf(w,p)==='gate',
  reading:i&&a[documents[i].key]?documents[i].reading:'',ready:i===2&&willing(p)&&verified,
  needBill:i===2&&!!a.needBill&&!verified,
  reply:i===2&&!(a.needBill&&verified)?a.reply??'':'',committed:!!i&&!!w.margin.request,
  fromPier:i===2&&w.watch.tide?.stage===3,received:i===2&&has(w,p,'margin-sounding')}
}
export async function worksAction(w,m,settle){
 const i=shift(w)
 if(!i)fail('今天的值班簿没有打开。')
 if(!worksInput.safeParse(m).success||Math.abs(Math.hypot(m.fx,m.fy,m.fz)-1)>.001||!near([m.x,m.z],w.watch.pos,.01))
  fail('请先站稳，朝向原件。')
 const d=documents[i],s=w.margin,a=w.watch.works??={}
 if(m.op===d.key||m.op==='file'){
  aim(w,m,d.area,d.scene.STOP,d.scene.FACE,d.height)
  if(m.op===d.key){
   if(a[d.key])fail('原件已经抄在手记里。')
   a[d.key]=1
   note(w,d.title,d.reading)
   return w
  }
  if(a[d.key]!==1||s.sent)fail('须先亲眼看过原件，同一份誊件只能寄一次。')
  const clerk=person(w,d.holder)
  if(placeOf(w,clerk)!==d.area)fail('经手人不在，没人肯给这份抄件签字。')
  await settle(w,until(w,i,9*MINUTE))
  a[d.key]=2
  s.sent=true
  record(w,d.holder,'维尔具名领走了'+d.title.split(' · ')[1]+'的副本，收件人是'+d.target+'。','margin-copy-'+i,null,'在场')
  record(w,d.worker,'维尔寄来的具名抄件上写着，'+d.proof+'。','margin-proof-'+i,null,'便条送达')
  note(w,d.title+' · 具名抄送',clerk.name.split('·')[0]+'留下了维尔的签名。'+d.target+'收到抄件，原件留在原处。')
  return w
 }
 if(i!==2)fail('先核对当班的告示。')
 const stage=a.stage??0
 if(m.op==='plate'){
  if(stage)fail('炉牌已登记。')
  aim(w,m,'gate',PLATE,FACE)
  a.stage=1
  note(w,'工厂侧门 · 二号炉','一号的针还在走，二号的针落回了零。隔栅另一端有支听管。')
  return w
 }
 if(m.op==='listen'||m.op==='heard'){
  if(stage!==1)fail('先看清熄火的是哪一炉。')
  aim(w,m,'gate',EAR,PIPE)
  if(m.op==='listen'){
   until(w,i,3500)
   a.start=w.clock.nowMs
   a.feet=w.watch.pos.slice()
  }else{
   const elapsed=w.clock.nowMs-a.start
   if(!Number.isFinite(elapsed)||elapsed<3250||elapsed>10000||!near(a.feet,w.watch.pos,.2))fail('贴住听管，再听一遍完整的回声。')
   delete a.start
   delete a.feet
   a.stage=2
   note(w,'二号炉 · 隔栅听管','两声紧挨着，一声迟了半拍。压力表仍指着零。')
  }
  return w
 }
 if(!['compare','guess'].includes(m.op)||stage!==2)fail('还没有可以核对的声响，或已经核过了。')
 const otto=person(w,'otto')
 aim(w,m,'gate',OTTO,[OTTO[0],1.48,OTTO[1]],0,3.25)
 if(placeOf(w,otto)!=='gate')fail('奥托已经离开工厂侧门。')
 const correct=m.op==='compare',proof=evidence(w,has,i),ok=correct&&proof&&willing(otto)
 const q=correct?'二号归零以后，先是两下，过了一阵又响一下。你也听到了？':'一号的火还烧着。这三声准是它敲的。'
 const reply=!correct?'一号的针还在走。你贴的那根管子通向哪一炉，瞧过它的铭牌吗？':
  !willing(otto)?'你先走吧。我不想再让工头见着咱们一块儿说话。':
  !proof?'我也听见了。可要在簿子上写二号，拿什么证明停炉是为了试铃？去酒馆找那张修理发票。':
  '我听见了。最后那一声，正好够人答一声「到」。我把核听的工钱记下。'+(s.request?'停炉条照先前说的办。':'停炉条留给账房还是送爱德华，得另说。')
 await settle(w,until(w,i,(ok?5:1)*MINUTE))
 a.needBill=correct&&!proof&&willing(otto)
 a.reply=reply
 if(ok){
  a.stage=3
  record(w,'otto','我和维尔在二号炉归零后核听了两短一迟的敲声。','margin-furnace-check',null,'在场')
 }
 note(w,ok?'工厂侧门 · 两人核听':'工厂侧门 · 奥托的疑问',reply)
 w.chat.push({id:'otto',name:otto.name,q,a:reply,event:'',turn:w.turn,time:formatTime(w.clock.nowMs),source:'interview'})
 return w
}

