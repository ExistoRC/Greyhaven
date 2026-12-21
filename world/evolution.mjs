import {chooseBehindCandidate} from './release-memory.mjs'
import {attendedChapter} from './release-memory.mjs'
import {prepareStoryRecords,storyIndex,storyStateView} from './release-memory.mjs'
import {hash,ranks,places} from './citizens.mjs'

import {actualSite,publicSite} from './wards/presence.mjs'
const rumour='public-shift-rumour'
const shift='public-shift'

// 一次世界结算对应一段已发生的正文。传闻只确认“听见”，不确认传闻本身。
export function record(w,who,msg,key,zone,channel='在场'){
 const p=w.people.find(x=>x.id===who)
 if(!p||p.known.includes(key))return
 const participants=zone?w.people.filter(x=>placeOf(w,x)===zone).map(x=>x.id):[who]
 if(channel==='在场'&&!attendedChapter(w.work,{characterIds:participants},who))return
 const id='beat-'+w.turn+'-'+(w.work.chapters.length+1)
 const verb=channel==='在场'?'在现场听见':channel==='当面转述'?'听到转述':channel==='查档'?'查阅了档案':'收到便条'
 const sourceQuote=p.name+verb+'：'+msg
 const c={id,order:w.work.chapters.length+1,branchId:w.work.branchId,content:sourceQuote,characterIds:[who],povOverride:who}
 const {records}=prepareStoryRecords([{kind:'knowledge',characterId:who,subject:p.name,sourceQuote,value:msg,object:key,action:channel,timeScope:'current'}],w.work,c,[p])
 if(records.length!==1||records[0].ambiguousSource||records[0].ambiguousSubject||records[0].warnings.length)throw Error('世界记录未能定位：'+(records[0]?.warnings||[]).join('、'))
 const r=records[0]
 r.status='confirmed'
 w.work.chapters.push(c)
 const basis=storyIndex(w.work).get(id)
 c.storyMemory={...basis,branchId:w.work.branchId,sourceOrder:c.order,coverage:{complete:true},records}
 p.known.push(key)
 p.memory.push({turn:w.turn,id:r.id,chapterId:id,key,channel})
 p.score+=2
}
export function memory(w,id){
 const next={id:'next',order:w.work.chapters.length+1,povOverride:id,branchId:w.work.branchId}
 return storyStateView(w.work,next,{forWriting:true}).knowledge.filter(x=>x.characterId===id)
}
// 旧卷的班表和闲话共用了一个键，只有本人实际收到的旧原句能证明听过闲话。
export function heardShift(w,p){
 if(!p||!p.known.some(key=>key===rumour||key===shift))return false
 return memory(w,p.id).some(r=>
  (r.object===rumour||(r.object===shift&&r.value==='梨摊正替里德家找人换班'))&&
  p.memory.some(m=>m.id===r.id&&m.chapterId===r.chapterId&&m.key===r.object))
}
export function rankChanges(w,active){
 for(const p of w.people){
  const involved=active.has(p.id)
  if(!involved)p.score=Math.max(0,p.score-1)
  const previous=p.tier
  if(w.turn-p.changed<2)continue
  const odds=hash([w.seed,p.id,w.turn,p.score,'role'].join('/'))%100
  const floor=p.initial===2?1:0
  if(involved&&previous<2&&p.score>=(previous===0?4:9)&&(p.score>=12||odds<72)){
   p.tier++
  }else if(!involved&&previous>floor&&w.turn>=3&&p.score<=(previous===2?4:1)&&odds<32){
   p.tier--
  }
  if(p.tier!==previous){
   p.changed=w.turn
   const reason=involved?p.last:'线索移交完毕，回到日常工作'
   w.changes.push({turn:w.turn,id:p.id,name:p.name,from:ranks[previous],to:ranks[p.tier],reason})
  }
 }
}
// 在上一批真实送达的消息上选人。主角层级只影响资源、优先级和后续行动，不创造知识。
function offstage(w){
 const now=w.work.chapters.length+1
 const accepted=storyStateView(w.work,{order:now}).knowledge
 const fresh=new Set(w.people.flatMap(p=>p.memory.filter(m=>m.turn===w.turn-1).map(m=>m.id)))
 const events=accepted.filter(e=>fresh.has(e.id)&&e.object.startsWith('public-'))
 const people=new Map(w.people.map(p=>[p.id,p]))
 // 街景在同一时刻只能让一人参加一次当面交谈。先为小钟调查留出委托人。
 const busy=new Set()
 if(w.thread&&!w.thread.done&&!w.thread.other&&w.thread.askedAt<w.turn)busy.add(w.thread.owner)
 function candidate(e){
  const p=people.get(e.characterId)
  const will=p.nature[0]+p.trust*12+p.nature[2]/3
  if(will<32&&p.tier===0)return
  const peer=p.relations.map(id=>people.get(id)).find(x=>x&&x!==p&&!x.known.includes(e.object)&&
   (x.place!==p.place||(!busy.has(x.id)&&!busy.has(p.id))))
  if(!peer)return
  const channel=peer.place===p.place&&publicSite(peer.place)?'当面转述':'便条送达'
  return {characterId:p.id,chapterId:e.chapterId,branchId:w.work.branchId,
   eventId:e.id,confirmed:e.status==='confirmed',visible:p.known.includes(e.object),target:peer.id,
   duty:p.goal,channel,action:'转告'+peer.name,cost:'占用一次休息',effect:e.value,change:e.object,
   urgent:p.trust>0,linked:p.tier>0,supports:p.known.length}
 }
 // 每次占用后重新选择仍有空的熟人。没有合法收件人就不传，新消息下一时段才能继续传播。
 for(let i=0;i<3&&events.length;i++){
  const candidates=events.map(candidate).filter(Boolean)
  const selected=chooseBehindCandidate(w.work,{members:w.work.chapters},candidates)
  if(!selected)break
  const c=candidates.find(x=>x.eventId===selected.eventId),p=people.get(c.characterId),dest=people.get(c.target)
  events.splice(events.findIndex(e=>e.id===c.eventId),1)
  if(c.channel==='当面转述'){busy.add(p.id);busy.add(dest.id)}
  record(w,dest.id,c.effect,c.change,null,c.channel)
  dest.last='收到'+p.name+'的消息'
  p.last='把消息转告'+dest.name
  p.score+=2
  w.offstage.push({turn:w.turn,from:p.id,to:dest.id,channel:c.channel,key:c.change,basis:selected.basis,
   sourceId:c.eventId,...(w.clock?{atMs:w.clock.nowMs}:{})})
 }
}
// 旧卷曾把上工中的玛莎也放在东街。读取旧卷和结算新时段使用同一条班表规则。
export function placeOf(w,p){
 if(w.watch){
  const position=actualSite(w,p.id,w.clock?.nowMs??0)
  if(position!==undefined)return position
  if(p.id==='noah'&&!w.turn&&[1,2,3].includes(w.watch.stage))return 'route'
  if(p.id==='hermann')return w.turn===7?'desk':'chapel'
  if(p.id==='grace')return 'inn'
  if(w.watch.postings[p.id])return w.watch.postings[p.id]
 }
 const ms=w.clock?.nowMs
 if(Number.isFinite(ms)){
  if(w.turn===1&&w.knock&&p.id==='noah')return 'east'
  if(w.turn===2&&w.act.delivery==='absent'&&(p.id==='noah'||p.job==='分拣员'))return ms<18*3600000?'counter':p.home
  if(p.id==='martha'){
   // 首日拒收线的罚单意味着误工。签收后到馆谈铜币，仍要赶十一点的车。
   const minute=ms/60000
   if(minute>=11*60&&minute<18*60&&w.act.delivery!=='refused')return 'factory'
   if(w.act.delivery==='accepted'&&minute>=10*60+26&&minute<11*60)return 'desk'
   return 'east'
  }
 }
 if(p.id!=='martha')return p.place
 if(w.turn===2&&w.act.delivery==='accepted')return 'desk'
 if(w.turn===2&&w.act.delivery==='absent')return 'factory'
 return 'east'
}
export function tick(w){
 const t=w.turn
 for(const p of w.people){
  p.place=t===5||t===8?p.home:p.site
  if(p.id==='noah')p.place=t===1?(w.act.early?'east':'pier'):'post'
  if(p.id==='elaine'&&t===2)p.place='pier'
  if(p.id==='edward'&&t>=6&&w.invited)p.place='desk'
  p.place=placeOf(w,p)
  p.last=t===5||t===8?'回家歇息':p.activity
 }
 offstage(w)
 const topic=w.topic
 if(topic){
  // 投递时在场的人不因消息内容改变。拒收源于玛莎本人听见了替班闲话。
  const key=topic.key===rumour?shift:topic.key
  const locals=w.people.filter(p=>p.place===topic.where&&!p.known.includes(topic.key)&&
   !(key===shift&&p.id==='lucia')) // 医生在诊室，听不见街上的议论。
  const ordered=locals.sort((a,b)=>hash(a.id+key)-hash(b.id+key))
  if(topic.key===rumour){
   record(w,'nelly','诺亚托梨摊替里德家找人换班','private-shift-request',null,'便条送达')
   const at=ordered.findIndex(p=>p.id==='martha')
   if(at>0)ordered.unshift(...ordered.splice(at,1))
  }
  for(const p of ordered.slice(0,7)){
   record(w,p.id,topic.text,topic.key,topic.where)
   p.last='听见了'+places[topic.where]+'的消息'
   if(p.tier===0&&p.nature[4]>60){p.score+=2;p.last='留下来核对消息'}
  }
  w.topic=null
 }
 const active=new Set(w.people.filter(p=>p.memory.some(m=>m.turn===t)).map(p=>p.id))
 for(const x of w.offstage.filter(x=>x.turn===t))active.add(x.from)
 for(const id of w.touched){
  active.add(id)
  const p=w.people.find(p=>p.id===id)
  p.last=p.asked.at(-1)||'与档案员谈过'
 }
 rankChanges(w,active)
 w.touched=[]
}
