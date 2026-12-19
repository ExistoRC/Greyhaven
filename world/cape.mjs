import {z} from 'zod'
import {survey} from './works.mjs'
import {at,MINUTE,nextEvent} from './schedule.mjs'
import {formatTime} from './clock.mjs'
import {placeOf,record} from './evolution.mjs'

export const PIT=survey('pit',{STOP:2,FACE:3,VALVE:2,WHEEL:3})
export const PUMP=survey('pump',{STOP:2,FACE:3,BEND:2,NORTH:2})
export const PARISH=survey('parish',{STOP:2,FACE:3,TABLE:3})
export const REFUGE=survey('refuge',{STOP:2,FACE:3,DOOR:2,HIDE:2,BOOK:3})
const direction=z.number().min(-1).max(1)
const targets={
 plate:['mine',PIT.STOP,PIT.FACE],wheel:['mine',PIT.VALVE,PIT.WHEEL],pump:['street',PUMP.STOP,PUMP.FACE],
 hook:['chapel',PARISH.STOP,PARISH.FACE],tag:['chapel',PARISH.STOP,PARISH.TABLE],
 line:['street',REFUGE.STOP,REFUGE.FACE],book:['street',REFUGE.HIDE,REFUGE.BOOK]
}
export const capeInput=z.object({type:z.literal('cape'),op:z.enum([...Object.keys(targets),'keeper','sister']),
 x:z.number().min(-27).max(80),z:z.number().min(-91).max(49.6),fx:direction,fy:direction,fz:direction,low:z.boolean()}).strict()
const start=at(8,10,1),end=at(20,30,2)
const current=w=>w.margin?.edition===4&&w.margin.branch===w.work.branchId&&w.clock.branchId===w.work.branchId
const active=w=>current(w)&&!w.verdict&&w.clock.nowMs>=start&&w.clock.nowMs<end&&[1,2].includes(w.margin.index)
const ready=a=>a.pit===2&&a.pump&&a.parish===2&&a.refuge===2
const recipient=(w,id)=>w.people.find(p=>p.id===id)
const onDuty=(w,p)=>p&&p.trust>=0&&placeOf(w,p)==='chapel'
const canWrap=w=>!w.margin.ward&&!w.margin.surrendered&&w.margin.attention<2
function fail(reason){throw Error(reason)}
function note(w,title,text){
 const time=formatTime(w.clock.nowMs)
 w.margin.history.push({title,text,time})
 w.events.push({turn:w.turn,time,text:title+'。'+text})
}
export function capeView(w){
 if(!current(w))return
 const a=w.watch.cape??{}
 return {active:active(w),closed:!!w.verdict||w.clock.nowMs>=end,pit:a.pit??0,pump:!!a.pump,
  parish:a.parish??0,refuge:a.refuge??0,choice:a.choice??'',ready:!!ready(a),canWrap:canWrap(w),
  ...(a.choice?{receipt:a.receipt}:{})}
}
function inPlace(w,m,op){
 const [district,point,face]=targets[op]
 const [x,z]=w.watch.pos
 const [u,h,v]=face
 const y=h-(district==='chapel'?2.75:0)-(m.low?1.03:1.62)
 if(op==='book'&&!m.low)fail('蹲到晾帆架后，才能看清低柜里的夹层。')
 if(w.where!==district||Math.hypot(point[0]-x,point[1]-z)>(op==='book'?.55:.8)||
    Math.abs(Math.hypot(m.fx,m.fy,m.fz)-1)>.001||
    (u-x)*m.fx+(v-z)*m.fz+y*m.fy<.94*Math.hypot(u-x,v-z,y))
  fail('靠近实物，按 Q 对准后再查看。')
}
export async function capeAction(w,m,settle){
 if(!active(w))fail('这班借绳簿还没有送来，或已经收走。')
 if(!capeInput.safeParse(m).success)fail('核查位置无效。')
 const a=w.watch.cape??={}
 const op=m.op
 if(a.choice)fail('这张借还联已交给经手人。')
 inPlace(w,m,targets[op]?op:'book')
 switch(op){
 case 'plate':
  if(a.pit)fail('已经抄下交接图。')
  a.pit=1
  note(w,'鸦嘴井 · C7','井已经封了。墙另一头的六号泵站和这里合用一本账，出入口却不在一处。图角钉着一张借绳单。')
  return w
 case 'wheel':
  if(a.pit!==1)fail('先看井口的交接图，已经核过的管线不必再验。')
  a.pit=2
  note(w,'旧井 · 管夹','手轮锈死，管夹上的 VI 却擦得发亮。我没碰阀。沿围墙往东，绕到泵站北口。')
  return w
 case 'pump':
  if(a.pump)fail('这枚铜牌已经记下。')
  a.pump=true
  note(w,'六号泵站 · 北口','铜口刻的是「传声管」。一缕蓝线卡在接缝里。有人在管子那头吸了口气，等着我先开口。')
  return w
 case 'hook':
  if(a.parish)fail('已经见过交衣廊的空钩。')
  a.parish=1
  note(w,'圣维尔堂 · 空钩','十二件外套，十三只钩。最后一只钩上还系着蓝线。往右看，核签台上压着一叠小票。')
  return w
 case 'tag':
  if(a.parish!==1)fail('先数清交衣廊的挂钩。')
  a.parish=2
  note(w,'交衣廊 · 挂签','挂签只写衣号，没写谁来领。绳结里夹着补帆的蓝线。北堤酒馆往北，有间借绳的救生所。')
  return w
 case 'line':
  if(a.refuge)fail('已经挑起了门后的布签。')
  a.refuge=1
  note(w,'救生所 · 门背','两条毛巾下也有这种结。沿补帆桌走到西墙，绕过晾架，蹲下看低柜。')
  return w
 case 'book':
  if(a.refuge!==1)fail('先看看救生所门后的绳结。')
  a.refuge=2
  note(w,'回声会 · 借还联','「借绳 VI。还衣 XIII。」两笔之间空了一行，纸背有半枚逆潮印。名字栏里一滴墨也没有。')
  return w
 }
 if(!ready(a))fail('借还联上的两处号码还没核清。')
 const keeper=op==='keeper',p=recipient(w,keeper?'hermann':'opal')
 if(!onDuty(w,p))fail('收件人不在教区当班，或不愿经手。借还联还在你手里。')
 if(!keeper&&!canWrap(w))fail('净线不能重叠，也不能挽回已经落下的代答。')
 const finish=w.clock.nowMs+(keeper?7:4)*MINUTE
 if(finish>=Math.min(end,nextEvent(w.clock)?.atMs??Infinity))fail('下一声钟响前来不及送达。')
 await settle(w,finish)
 a.choice=op
 a.refuge=3
 const words=keeper?'维尔托我在试铃时加验蜡封。借还联附两处号码，VI 与 XIII，姓名栏空白。':
  '维尔把借还联交我封存。我拆了一道净线，替他包住下一页。'
 record(w,p.id,words,keeper?'margin-cape-seal':'margin-cape-wrap',null,'便条送达')
 if(!keeper){w.margin.ward=true;w.margin.capeWard=true}
 a.receipt=keeper?'赫尔曼回条说，「我只认我亲手摸过的蜡。那两个号码，我不会当名字念。」试铃时他会留在圣维尔堂验封。':
  '奥珀尔把原联收进了交衣柜。「名字那栏空着，就让它空着。」下一笔可挡一次盐。'
 note(w,keeper?'守钟人的回条':'交衣柜里的借还联',a.receipt)
 return w
}

