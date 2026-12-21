import {z} from 'zod'
import {refreshCastText} from './citizens.mjs'
import {slotName} from './session.mjs'
import {onExchange} from './first-watch/records.mjs'
import {LiveSession} from './live-session.mjs'
import {bookshelf,isBook} from './bookmarks.mjs'
import {callSavant,configured} from './savant.mjs'
import {syncAgency,agencyView} from './agency.mjs'
import {DAY,at,nextEvent} from './schedule.mjs'
import {townWorld,townView,townCommand,settleTime,stops} from './town.mjs'

// The client sends a cumulative count of *active* foreground milliseconds, never
// an absolute world date. Only the current window may drive this slot. Repeated
// samples are harmless. Only story events/commands get full SQLite snapshots.
export function attachTown(app,{db,latest,insert,port,gate,test,speak,query,rules,volume=null,onEmpty=null,now=()=>performance.now(),remote=configured()?callSavant:null}){
 const action=z.union([
  ...(rules?[rules.action,
   z.object({type:z.literal('ai'),enabled:z.boolean()}).strict(),
   z.object({type:z.literal('agency'),id:z.string().max(80),action:z.string().max(24)}).strict()
  ]:[]),
  z.object({type:z.literal('go'),where:z.enum(Object.keys(stops)),x:z.number(),z:z.number()}),
  z.object({type:z.literal('travel'),where:z.enum(Object.keys(stops))}),
  z.object({type:z.literal('wait'),until:z.enum(['seal','knock','receipt','next'])}),
  z.object({type:z.literal('case'),choice:z.enum(['stub','disclose','checkIn'])}),
  query
 ])
 const input=z.object({
  slot:slotName,window:z.string().regex(/^[\w-]{8,80}$/),elapsed:z.number().int().nonnegative().safe(),
  revision:z.number().int().nonnegative().optional(),cmd:action.optional(),
  ...(rules?.rates?{rate:z.number().refine(r=>rules.rates.includes(r)).optional()}:{}),
  ...(rules?.patrolInput?{motion:rules.patrolInput.optional()}:{}),
  pulse:z.boolean().optional(),release:z.boolean().optional(),grant:z.string().uuid().optional()
 }).strict()
 db.exec('CREATE TABLE IF NOT EXISTS town_clock(slot TEXT PRIMARY KEY, revision INTEGER, ms INTEGER)')
 const read=db.prepare('SELECT revision,ms FROM town_clock WHERE slot=?')
 const save=db.prepare('INSERT OR REPLACE INTO town_clock VALUES (?,?,?)')
 const state=new Map(),busy=new Set()
 let closing
 const shelf=rules?.openBook?bookshelf(db,rules.stops):null
 const owns=(slot,id)=>state.get(slot)?.id===id
 owns.refreshAccess=(custom=null)=>{
  remote=custom??(configured()?callSavant:null)
  for(const owner of state.values())if(owner.live){
   owner.live.reset()
   owner.live.remote=remote
   if(owner.draft?.value?.ai)owner.draft=null
  }
 }
 app.post('/world',async(req,res)=>{
  if(req.headers.host!=='127.0.0.1:'+port||req.headers.origin)return res.sendStatus(403)
  const parsed=input.safeParse(req.body)
  if(!parsed.success)return res.status(400).json({error:'命令格式有误。'})
  const {slot,window,elapsed,revision,cmd,pulse,grant,release}=parsed.data
  const paidTrial=cmd?.type==='council'&&cmd.mode==='live'
  if(paidTrial&&(test||!configured()||!/^margin_v4_council[ABC]$/.test(slot)||!gate.permits(slot,grant,'council')))return res.sendStatus(403)
  if((test&&(!slot.startsWith('test_')||['subq','ending'].includes(cmd?.type)))||
    (cmd?.type==='subq'&&!gate.permits(slot,grant)))return res.sendStatus(403)
  if((cmd&&pulse)||(release&&cmd))return res.sendStatus(400)
  if(busy.has(slot))return res.status(409).json({error:'正在结算，请稍后。'})
  busy.add(slot)
  if(closing){clearTimeout(closing);closing=null}
  res.set('Cache-Control','no-store')
  const stamp=now()
  try{
   let owner=state.get(slot)
   if(owner?.id!==window){
    if(cmd||pulse||release||owner&&stamp-owner.last<5000)return res.status(409).json({error:'另一扇窗口正在翻阅这卷档案。请关闭它，再重新连接。'})
    owner?.live?.reset()
    owner={id:window,elapsed,first:stamp,base:elapsed,live:rules?new LiveSession(test?null:remote):null}
   }
   const live=owner.live
   const value=Math.min(elapsed,owner.base+Math.floor(stamp-owner.first)+250)
   let delta=Math.max(0,value-owner.elapsed)
   let row=latest.get(slot)
   if(!row){
    const initial=rules?.openBook?await rules.openBook(slot):rules?rules.create(slot):townWorld()
    insert.run(slot,0,JSON.stringify(initial))
    row=latest.get(slot)
   }
   const library=shelf&&isBook(slot)?shelf:null
   const {world:w,recovered}=library?library.current(slot,row):{world:JSON.parse(row.content)}
   refreshCastText(w)
   w.act.live=false
   let rev=row.revision
   const checkpoint=read.get(slot)
   let badClock=false
   if(!recovered&&checkpoint?.revision===rev){
    const ms=checkpoint.ms
    if(library&&(!Number.isSafeInteger(ms)||ms<w.clock.nowMs||ms>at(7,20,3)||
       ms>w.clock.nowMs&&ms>=(nextEvent(w.clock)?.atMs??Infinity)))badClock=true
    else w.clock.nowMs=ms
   }
   const migrated=rules?.upgradeSurvey?.(w)??false
   // Private planning pauses real time. Only quoted room actions advance
   // the town so an idle window cannot decide an unanswered chapter.
   if(w.lamp?.room)delta=0
   // The client reports cumulative real time. Only this session may scale
   // a fresh interval, and only up to its next server-owned stopping point.
   const rate=revision===rev&&owner.id===window&&!release&&!w.watch?.returns?.inside?(parsed.data.rate??1):1
   const stop=rate>1?rules.boundary(w):null
   const before=w.clock.nowMs
   const delivered=w.agency?.entries.filter(r=>r.deliveredAtMs).length
   const requested=before+delta*rate
   const stopped=!!stop&&requested>=stop.atMs
   const due=await (rules?.settle??settleTime)(w,stopped?stop.atMs:requested)
   const expired=!!owner.draft?.value.ai&&w.clock.nowMs>=owner.draft.value.expiresAtMs
   const close=at(18,0,Math.floor(before/DAY))
   const closed=live&&w.agency&&before<close&&w.clock.nowMs>=close
   const open=at(8,10,Math.floor(w.clock.nowMs/DAY))
   const reopened=live&&before<open&&w.clock.nowMs>=open&&w.agency?.ledger?.cases.some(c=>!c.closed)
   if(live&&w.agency)syncAgency(w)
   // Motion samples stay in this window. Only crossing, discovery or detention
   // writes a new world revision, atomically with the updated clock.
   const patrol=rules?.yardStep&&w.margin?.edition===4&&!w.lamp?.room?
    rules.yardStep(w,owner.patrol,revision===rev?parsed.data.motion:null):null
   const touched=due.length>0||!!closed||!!reopened||!!patrol?.changed||delivered!==w.agency?.entries.filter(r=>r.deliveredAtMs).length
   // A stale click must not postpone a real deadline. Persist the elapsed
   // timeline even when the accompanying action is rejected.
   const conflict=!!cmd&&(recovered||revision!==rev||stopped||patrol?.eject||due.some(e=>!['postalLeg','streetContact'].includes(e.kind))||
    touched&&cmd.type==='observe')
   const chatBefore=w.chat.length
   let issue,game=w,result
   if(cmd&&!conflict){
    const working=structuredClone(w)
    if(!expired&&owner.draft?.revision===rev&&['confirm','cancel'].includes(cmd.type)){
     Object.defineProperty(working,'suggestion',{value:owner.draft.value,configurable:true})
    }
    try{
     if(w.lamp?.room&&!['lodging','bookmark','rewind','restart','ai'].includes(cmd.type))
      throw Error('先离开住处，再去街上办事。')
     if(w.watch?.returns?.inside&&!['restart','step','rewind'].includes(cmd.type))
      throw Error('先退到街上，再翻书或拨表。')
     const normal=(world,m)=>(rules?.command??townCommand)(world,m,speak)
     if(cmd.type==='council'){
      const {councilAction}=await import('./council.mjs')
      result={game:await councilAction(working,cmd,rules.settle)}
     }else if(cmd.type==='rewind'||cmd.type==='bookmark'){
      if(!library)throw Error('此卷不支持手动存档。')
      if(cmd.type==='rewind'){
       const restored=library.restore(slot,cmd)
       refreshCastText(restored)
       restored.act.live=false
       rules.upgradeSurvey(restored)
       rules.view(restored)
       result={game:restored,after:()=>live.reset()}
      }else{
       library.check(slot,cmd)
       if(!working.lamp?.room)await normal(working,{type:'step',x:cmd.x,z:cmd.z})
       result={game:working}
      }
     }else result=live?await live.operate(working,cmd,normal):{game:await normal(working,cmd)}
     game=result.game
     if(live&&game.agency)syncAgency(game)
    }
    catch(e){game=w;result=undefined;issue=cmd.type==='ending'?'尾声未通过核验。已保留原有裁决。':e.message}
   }else if(pulse&&!release&&live){
    result=await live.collect(game,touched||!!owner.draft)
   }
   if(!issue&&!conflict&&(cmd?.type==='agency'||!cmd&&game.chat.length>chatBefore))onExchange(game,chatBefore,cmd)
   const changed=recovered||migrated||touched||result?.changed||cmd&&!conflict&&!issue&&!result?.temporary
   db.exec('BEGIN IMMEDIATE')
   try{
    if(changed&&library&&!recovered){
     const prior=JSON.parse(row.content)
     prior.clock.nowMs=before
     library.commit(slot,prior,game,conflict||issue?null:cmd)
    }
    if(changed)insert.run(slot,++rev,JSON.stringify(game))
    if(changed||delta>0||badClock)save.run(slot,rev,game.clock.nowMs)
    db.exec('COMMIT')
   }catch(e){db.exec('ROLLBACK');throw e}
   let backup
   if(volume&&library&&changed&&cmd?.type==='bookmark'&&!issue&&!conflict)backup=volume.checkpoint()
   const draft=pulse&&!changed&&!expired?owner.draft:game.suggestion?{revision:rev,value:game.suggestion}:null
   const cursor=cmd&&!issue&&!conflict&&['restart','travel','rewind','lodging'].includes(cmd.type)?null:patrol?.cursor
   if(release){
    live?.reset()
    state.delete(slot)
    if(onEmpty&&!state.size)closing=setTimeout(()=>{if(!state.size&&!busy.size)onEmpty()},2500)
   }
   else state.set(slot,{...owner,elapsed:Math.max(owner.elapsed,value),last:now(),draft,patrol:cursor})
   if(live&&!release){
    result?.after?.()
    if(expired&&!cmd)live.notice='来不及办完了，先前的提议已撤下。'
    live.tick(game,rev>0||value>owner.base,cmd&&!issue&&!conflict?cmd:null,draft)
   }
   const common={revision:rev,nowMs:game.clock.nowMs,conflict,...(stopped?{stopped:stop.kind}:{})}
   if(rules?.yardView&&game.margin?.edition===4){
    common.yard=rules.yardView(game,cursor)
    if(patrol?.eject)common.ejected=true
    if(patrol?.invalid&&!cmd&&owner.patrol)common.correctFooting=patrol.back
   }
   if(live)common.ai=live.status()
   if(pulse&&!changed&&!expired&&!stopped&&revision===rev&&!rules?.wardMotion?.(game,before)||release){
    if(rules?.lampVitals&&!release)common.fatigue=rules.lampVitals(game)
    if(rules?.boundary&&!release)common.boundary=rules.boundary(game)
    if(rules?.marginPulse&&!release&&game.margin)common.margin=rules.marginPulse(game)
    return res.json({...common,pulse:true})
   }
   if(draft&&!game.suggestion)Object.defineProperty(game,'suggestion',{value:draft.value,configurable:true})
   const council=game.council?.manual?(await import('./council.mjs')).councilView(game,!test&&configured()):null
   res.status(issue?422:200).json({...(rules?.view??townView)(game),...common,...(council?{council}:{}),...(live?{agency:agencyView(game)}:{}),
    ...(library?{saves:library.all(slot),localEnd:!!process.env.GH_END_MODEL,backup,recoveredVolume:!!volume?.recovered,recovered:!!recovered||badClock}:{}),...(issue?{error:issue}:{})})
  }catch(e){
   console.error('Town transaction failed',e.name)
   res.status(500).json({error:'档案写入失败，请重新打开案卷。'})
  }finally{busy.delete(slot)}
 })
 // Keep the window identity private to this running service.
 return owns
}
