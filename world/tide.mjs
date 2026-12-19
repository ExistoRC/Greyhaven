import {readFileSync} from 'node:fs'
import {z} from 'zod'
import {at,MINUTE,nextEvent} from './schedule.mjs'
import {formatTime} from './clock.mjs'
import {placeOf,record} from './evolution.mjs'
import {hasMarginReceipt as has} from './margin.mjs'

// One survey for the 3D models, the instrument reticle and the world rules.
const layout=readFileSync(new URL('../godot/field09/tide_points.gd',import.meta.url),'utf8')
const points=Object.fromEntries([...layout.matchAll(/^const (\w+)=Vector[23]\(([-\d., ]+)\)/gm)]
 .map(([,name,values])=>[name,values.split(',').map(Number)]))
export const {FRONT,FACE,BOW,NEAR_MARK,FAR_MARK,ADA}=points
if([FRONT,BOW,ADA].some(p=>p?.length!==2)||[FACE,NEAR_MARK,FAR_MARK].some(p=>p?.length!==3))
 throw Error('北堤测绘点缺失。')

const start=at(8,10,1),end=at(15,30,1)
const unit=z.number().min(-1).max(1)
export const tideInput=z.object({
 type:z.literal('tide'),op:z.enum(['front','bow','compare','mistake']),
 x:z.number().min(-5).max(5),z:z.number().min(-100).max(-75),
 fx:unit,fy:unit,fz:unit,low:z.boolean()
}).strict()
const current=w=>w.margin?.edition===4&&w.margin.branch===w.work.branchId&&w.clock.branchId===w.work.branchId
const active=w=>current(w)&&!w.verdict&&w.margin.index===1&&w.clock.nowMs>=start&&w.clock.nowMs<end
const pilot=w=>w.people.find(p=>p.id==='ada')
const verifiedSources=['bearing','sealed','notice']
const close=([x,z],[u,v],r)=>Math.hypot(x-u,z-v)<=r
function source(w,ada){
 if(has(w,ada,'margin-yard-bearing'))return 'bearing'
 if(has(w,ada,'margin-type-slip')&&has(w,ada,'margin-type-slip-seal'))return 'sealed'
 if(w.margin.sent&&has(w,ada,'margin-proof-1'))return 'notice'
 return has(w,ada,'margin-type-slip')?'note':'none'
}
export function tideView(w){
 if(!current(w))return
 const y=w.watch.tide??{},live=active(w)
 const origin=live?source(w,pilot(w)):'none'
 return {active:live,stage:y.stage??0,closed:w.clock.nowMs>=end||!!w.verdict,
  source:origin,ready:verifiedSources.includes(origin)&&pilot(w).trust>=0&&pilot(w).nature[2]+pilot(w).trust*8>=40,reply:y.reply??'',
  asked:!!y.asked,commit:live?w.margin.request?.kind??'':'',present:live&&placeOf(w,pilot(w))==='pier'}
}
function note(w,title,text){
 const time=formatTime(w.clock.nowMs)
 w.margin.history.push({title,text,time})
 w.events.push({turn:w.turn,time,text:title+'。'+text})
}
function looksAt(m,[x,y,z],min){
 const u=x-m.x,v=y-(m.low?1.03:1.62),s=z-m.z
 return (m.fx*u+m.fy*v+m.fz*s)>min*Math.hypot(u,v,s)
}
function fail(message){throw Error(message)}
export async function tideAction(w,m,settle){
 if(!active(w))fail('这班的测标图已经收起，或还没挂出来。')
 if(w.where!=='pier'||!tideInput.safeParse(m).success||Math.abs(Math.hypot(m.fx,m.fy,m.fz)-1)>.001)
  fail('先在北堤站稳，朝向要核对的东西。')
 const p=w.watch.pos,stage=w.watch.tide?.stage??0
 if(m.op==='front'){
  if(stage!==0)fail('这两道水痕已经记下了。')
  if(!close(p,FRONT,1.06)||p[0]>=FACE[0]-.42||!looksAt(m,FACE,.92))fail('到尺前的木板上，面朝测标图。')
  w.watch.tide={stage:1,reply:'两道水痕相差一英尺。图上朝北，左边画着横纹，右边画着三角。去堤头看一眼。'}
  note(w,'北堤 · 尺上的两道水痕',w.watch.tide.reply)
  return w
 }
 const y=w.watch.tide
 if(m.op==='bow'){
  if(stage!==1)fail('先记下尺上的水痕和图上的方位。')
  // Aiming the camera alone cannot cancel parallax between the two posts.
  const slope=mark=>(mark[0]-p[0])/(p[1]-mark[2])
  if(m.low||!close(p,BOW,1.22)||Math.abs(slope(NEAR_MARK)-slope(FAR_MARK))>.068||!looksAt(m,NEAR_MARK,.985))
   fail('站直，左右挪步，让远处的黑菱落在黄铜环中央。')
  y.stage=2
  y.reply='北向对准。海上左手是三角，右手是横纹。我把方位抄了下来。'
  note(w,'北堤 · 铜环里的海面',y.reply)
  return w
 }
 if(stage!==2)fail(stage===3?'阿黛尔已经复测过这一次。':'先去对准测标台和堤头的铜环。')
 const ada=pilot(w)
 if(!close(p,ADA,3.25)||!looksAt(m,[ADA[0],1.48,ADA[1]],.94)||placeOf(w,ada)!=='pier')
  fail('得让阿黛尔本人听到，靠近她再说。')
 const origin=source(w,ada),cannot=ada.trust<0||ada.nature[2]+ada.trust*8<40
 const correct=m.op==='compare'
 const ok=correct&&!cannot&&verifiedSources.includes(origin)
 const finish=w.clock.nowMs+(ok?6:1)*MINUTE
 if(finish>=Math.min(end,nextEvent(w.clock)?.atMs??Infinity))fail('收班前来不及核这一趟了。')
 const question=correct?'图把左右印反了。可木头上的水，照样涨过一英尺。愿意再量一趟吗？':'图反了。那一英尺也是看反的吧？'
 const answer=!correct?'你把纸翻过来，木头也能翻过来？你看那颗钉子，水印还在它上头。':
  cannot?'我已经下过一次水了。今天谁爱去谁去。':
  origin==='note'?'这张便条连蜡都没有。你肯拿它赌一船人的命？找张有印的告示来。':
  origin==='none'?'你能从岸上看，我得带人出去。把市政厅的换标告示找来，或者让印工替你认一认。':
  ({bearing:'那印工给我描过笔画的方向。',sealed:'封口是好的。我从背面看过那行反字。',notice:'换标告示盖印那会儿，我的船已经出去了。'})[origin]+
  '我把尺洗过了，又量了一回。整整一英尺。你听，岸上没起风，水底下倒有人在敲。'
 await settle(w,finish)
 y.asked=true
 y.reply=answer
 if(ok){
  y.stage=3
  record(w,'ada','我与维尔核过航标左右，复测水痕比旧线高一英尺。木板下面响了两下，又隔了一会儿响了第三下。','margin-tide-check',null,'在场')
 }
 note(w,ok?'北堤 · 阿黛尔的复测联':'北堤 · 阿黛尔收起了尺',answer)
 w.chat.push({id:'ada',name:ada.name,q:question,a:answer,event:'',turn:w.turn,time:formatTime(finish),source:'interview'})
 return w
}

