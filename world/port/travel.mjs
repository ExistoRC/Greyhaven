import {places,roads,restricted,links} from './atlas.mjs'

// 和 schedule.mjs 共用 1897-10-29 00:00 起算的毫秒。按路口结算，既不取系统时间，也不改写时钟。
const MIN=60000, DAY=1440*MIN
export const modes={walk:'沿街走',blend:'混在人群里',sneak:'贴墙潜行'}
export const surfaces={main:'灯下大路',market:'市街',lane:'窄巷',stair:'石阶',plank:'木栈道',tide:'潮阶',ticket:'旧渡'}
export const clockAt=(d,h,m)=>(d-1)*DAY+(h*60+m)*MIN
export const dayOf=t=>Math.floor(t/DAY)+1
export const local=t=>t%DAY/MIN
const two=n=>String(Math.floor(n)).padStart(2,'0')
export const when=(t,seconds=false)=>two(local(t)/60)+':'+two(local(t)%60)+(seconds?':'+two(t/1000%60):'')
export const restrictedAt=t=>local(t)>=1320||local(t)<300
// 单个试演潮窗，按 12 小时 25 分反复。游戏内潮表，非现实港口预报。
const cycle=745*MIN
export const ebbLeft=t=>{
 const phase=((t-1280*MIN)%cycle+cycle)%cycle
 return Math.max(0,130*MIN-phase)
}
export const nextEbb=t=>t+((1280*MIN-t)%cycle+cycle)%cycle
export const isDark=t=>local(t)>=1080||local(t)<360
export function openAt(place,time){
 const s=places[place]
 return !s.service?null:local(time)>=s.open&&local(time)<s.close
}
export function traveler(start,now,kit={}){
 if(!Object.hasOwn(places,start)||!Number.isSafeInteger(now)||now<0)throw Error('无效的起点或钟点')
 return {pos:start,now,echo:false,chart:false,permitUntil:0,ticket:false,spent:false,lostUntil:0,...kit}
}
export function taskAt(s){
 const time=local(s.now)
 if(s.pos==='learn'&&!s.echo&&time>=510&&time+8<=1080)return {text:'读守潮人的听声笔记',mins:8,add:{echo:true},effect:'学会辨回声。在巷口、栈道上放慢一拍，避免让脚步带出第二道回声。'}
 if(s.pos==='tide'&&!s.chart&&time>=540&&time+5<=1020)return {text:'随抄表人认盐线',mins:5,add:{chart:true},effect:'已认清浅阶。只能在完整退潮窗内通过。'}
 if(s.pos==='slip'&&!s.ticket&&!s.spent&&time>=1200&&time+4<=1320)return {text:'给引水人签借票收据',mins:4,add:{ticket:true},effect:'引水人留下维尔签名。退潮可用一次，抵岸后到次日认不出自家门。'}
 if(s.pos==='office'&&s.permitUntil<=s.now&&time>=460&&time+10<=1000)return {text:'接下送还验货簿的夜差',mins:10,add:{permitUntil:(dayOf(s.now)*1440+300)*MIN},effect:'护佑处登记维尔承差。今夜可走钟门与验货通道，查牌会留名。'}
 return null
}
export function undertake(s){
 const job=taskAt(s)
 if(!job) throw Error('这件事现在办不了')
 return {...s,...job.add,now:s.now+job.mins*MIN}
}
const onShift=t=>[[330,480],[650,740],[990,1125]].some(([a,b])=>local(t)>=a&&local(t)<b)
function crowd(r,t){
 return r.type==='market'&&(local(t)>=360&&local(t)<1080)||r.type==='main'&&onShift(t)
}
const steep={main:1,market:1.05,lane:1.13,stair:1.35,plank:1.13,tide:1.32,ticket:1}
const speed={walk:78,blend:69,sneak:52}
const permitGates=new Set(['watch','fish','shed','works'])
// 限行线和灯光是公开资料。巡警的实际位置只在迈步后读取。
export function assess(s,r,mode){
 if(!Object.hasOwn(modes,mode))throw Error('不认识的走法')
 if(r.a!==s.pos&&r.b!==s.pos)return null
 const to=r.a===s.pos?r.b:r.a
 const t=s.now,water=r.type==='ticket',tide=r.type==='tide'
 if(water&&(!s.ticket||s.spent)||tide&&!s.chart)return null
 const group=mode==='blend'&&crowd(r,t)
 const quiet=mode==='sneak', lamps=['main','market'].includes(r.type)
 const ringing=['lane','plank','stair'].includes(r.type)&&(restricted.has(s.pos)||restricted.has(to)||['cord','ropes','yard','sails','slip','pool','mine'].includes(to))
 const listen=quiet&&s.echo&&ringing&&isDark(t)
 const ascent=Math.max(0,places[to].y-places[s.pos].y)/r.m
 const secs=water?85:Math.ceil(r.m*60/speed[mode]*steep[r.type]*(1+.09*ascent))+(listen?12:0)
 if((water||tide)&&ebbLeft(t)<secs*1000)return null
 let end=t+secs*1000
 const entering=!restricted.has(s.pos)&&restricted.has(to)
 const boundary=restricted.has(to)&&restrictedAt(end)
 const inside=restricted.has(s.pos)&&restricted.has(to)
 const whileInside=inside&&(restrictedAt(t)||local(t)<1320&&t+secs*1000>=t-t%DAY+1320*MIN)
 // 作业区最深的三条支路允许原路退出。其他岗点都直接临外街。
 const returning=(s.pos==='pier'&&to==='watch')||(s.pos==='lamp'&&to==='pump')||(s.pos==='rescue'&&to==='ways')
 const controlled=(boundary||whileInside)&&!returning
 const exit=restricted.has(s.pos)&&!restricted.has(to)
 const release=t-t%DAY+(local(t)<300?300:1740)*MIN
 const valid=s.permitUntil>end||(s.permitUntil>=release&&end>=release)
 const paper=controlled&&((entering&&permitGates.has(to))||inside)&&valid
 const illegal=controlled&&!paper
 if(illegal&&!quiet&&!water&&!tide)return null
 if(paper&&entering)end+=90*1000
 const darkness=isDark(end)
 const hidden=group&&crowd(r,end)
 const hush=quiet&&!lamps&&darkness
 const echoes=ringing&&!listen&&!water&&darkness
 // 评分只供找路，不能当成被捕几率。声音和认脸分别记录。
 const face=water?'无':paper&&entering?'登记':hidden?'人群':hush?'隐蔽':quiet&&darkness?'轮廓':'显眼'
 const seen={无:0,登记:4,人群:1,隐蔽:0,轮廓:2,显眼:3}[face]
 const noise=echoes?2:0
 const duration=(end-t)/1000
 const cost=duration+(mode==='walk'?0:mode==='blend'?seen*26+(hidden?0:duration*.32):
  (seen+noise)*31+(lamps&&darkness?48:0)+(illegal&&entering?95:0)+(ringing&&!listen?20:0))
 const next={...s,now:end,pos:to}
 if(water)Object.assign(next,{ticket:false,spent:true,lostUntil:dayOf(end)*DAY})
 const note=[water?'耗尽退潮票，次日才认得家门':tide?'只走外露浅阶':'',entering&&paper?'出示夜牌 · 登记 90 秒':illegal?'无证越界':'',listen?'辨回声 · 停 12 秒':echoes?'脚步会回响':'',hidden?'有人流掩护':mode==='blend'?'人群已散':'',hush?'背灯':lamps&&!hidden?(darkness?'灯下可见':'开阔处'):'',exit?'离开作业区':''].filter(Boolean)
 return {road:r.id,from:s.pos,to,mode,depart:t,end,duration,m:r.m,cost,face,illegal,entering,hidden,echoes,listen,water,note,next}
}
// 逐路口的非负代价搜索。禁止靠原地打转刷掉门禁；可在界面显式等候或设经停点。
function search(s,goal,mode,ticketPolicy){
 const todo=[{state:s,cost:0,steps:[],used:false}], best=new Map()
 while(todo.length){
  todo.sort((a,b)=>b.cost-a.cost)
  const u=todo.pop(),key=u.state.pos+'|'+u.used
  if(best.has(key))continue
  best.set(key,u.cost)
  if(u.state.pos===goal&&(ticketPolicy!=='use'||u.used))return u
  for(const edge of links[u.state.pos]){
   if(edge.type==='ticket'&&ticketPolicy!=='use')continue
   const leg=assess(u.state,edge,mode)
   if(!leg||u.steps.some(l=>l.from===leg.to))continue
   const used=u.used||leg.water
   if(!best.has(leg.to+'|'+used))todo.push({state:leg.next,cost:u.cost+leg.cost,steps:[...u.steps,leg],used})
  }
 }
 return null
}
export function plan(s,to,mode='walk',options={}){
 if(!Object.hasOwn(places,to)||!Object.hasOwn(modes,mode))throw Error('路线设置无效')
 if(options.useTicket&&(!s.ticket||s.spent))return null
 const via=options.via
 if(via&&(!Object.hasOwn(places,via)||via===s.pos||via===to))throw Error('经停点无效')
 const routes=[]
 for(const which of via&&options.useTicket?[1,2]:[1]){
  let state=s,total=0,steps=[]
  for(const [i,target] of (via?[via,to]:[to]).entries()){
   const path=search(state,target,mode,options.useTicket&&i+1===which?'use':'none')
   if(!path){steps=null;break}
   total+=path.cost;state=path.state;steps.push(...path.steps)
  }
  if(steps&&(!options.useTicket||steps.some(l=>l.water)))routes.push({steps,cost:total,arrival:state.now,distance:steps.reduce((a,b)=>a+b.m,0),end:state})
 }
 return routes.sort((a,b)=>a.cost-b.cost)[0]??null
}
// 两名外巡结伴，从钟门出发，实际走完连接三个岗口的街道。巡逻时刻不供规划器调用。
const beat=[],stops={arch:15,bridge:10,station:10}
let roundMs=0
for(const [a,b] of [['arch','bridge'],['bridge','station'],['station','arch']]){
 const trip=plan(traveler(a,clockAt(1,12,0)),b)
 roundMs+=stops[a]*MIN
 beat.push({at:a,until:roundMs})
 for(const l of trip.steps){
  roundMs+=l.duration*1000
  beat.push({at:null,road:l.road,until:roundMs})
 }
}
export function nightWatch(t){
 if(!restrictedAt(t))return null
 const phase=((t+120*MIN)%DAY)%roundMs
 return beat.find(q=>phase<q.until)
}
export function patrolPost(t){
 return nightWatch(t)?.at??null
}
// 只观望当前路口与相邻一段。没有看见巡逻不保证下一刻安全。
export function listenHere(s){
 const now=s.now+45000,watch=nightWatch(now)
 const localRoads=links[s.pos].filter(r=>!['ticket','tide'].includes(r.type))
 const near=watch&&localRoads.find(r=>r.id===watch.road||
   (r.m<=125&&['main','market'].includes(r.type)&&(r.a===watch.at||r.b===watch.at)))
 const sound=watch?.at===s.pos?'两个巡警就在街口，提灯还搁在地上。':
  near?'「'+near.name+'」那头，两双钉靴一前一后。':
  s.echo&&localRoads.some(r=>r.type==='plank')?'脚下的木板答了你一声。辨过回声，近处没有第二个人在走。':
  '近处没有听清脚步。拐过街角就说不准了。'
 return {state:{...s,now},sound}
}
export function restHere(s){
 if(!isDark(s.now)||!['guest','shelter'].includes(s.pos))return null
 if(s.pos==='guest'&&s.now<s.lostUntil)return null
 return {...s,now:clockAt(dayOf(s.now)+(local(s.now)>=1080?1:0),6,0)}
}
export function step(s,request,post=patrolPost){
 const r=roads[request.road]
 if(!r||request.from!==s.pos||request.depart!==s.now)throw Error('行程已变，须重新看路')
 const a=assess(s,r,request.mode)
 if(!a||a.to!==request.to)throw Error('此刻不能从此处通过')
 const patrol=post(a.end)
 const atPost=(patrol&&(a.from===patrol||a.to===patrol))||(post===patrolPost&&nightWatch(a.end)?.road===r.id)
 const intercepted=!!(atPost&&a.illegal&&a.entering)
 const paper=a.face==='登记'
 const onlooker=paper?'验关值守':atPost?'外巡警员':a.hidden?'收工人群':
  !isDark(a.end)&&places[a.to].kind===5?'街坊':a.echoes?'附近值夜人':null
 const named=!!(paper||atPost&&(intercepted||a.face==='显眼'))
 const report=intercepted?'警署扣查簿':paper?'值夜簿':null
 const result=intercepted?{...s,now:a.end+120*1000}:a.next
 return {state:result,record:{time:result.now,from:s.pos,where:intercepted?s.pos:a.to,intended:a.to,
  road:r.id,mode:a.mode,crossed:!intercepted,violation:a.illegal&&!intercepted,
  witness:onlooker,named,report,heard:!intercepted&&a.echoes,spent:!intercepted&&a.water,held:intercepted}}
}

// 供人物与组织读取的单条见闻。保留原记录给编剧复盘，任何一方都不拿到路径和目的地。
export function account(record){
 if(!record.witness)return null
 const kind=record.held?'拦回一位无牌行人':record.report==='值夜簿'?'有人持牌通过':
  record.witness==='附近值夜人'?'传来脚步声':'看见有人经过'
 return {time:record.time,spot:record.where,source:record.witness,kind,
  who:record.named?'维尔':null,register:record.report}
}
