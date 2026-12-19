import test from 'node:test'
import assert from 'node:assert/strict'
import {action,command,openBook,settle,view} from '../world/watch.mjs'
import {EAR,FACE,HALL,INN,OTTO,PIPE,PLATE} from '../world/works.mjs'
import {at,MINUTE} from '../world/schedule.mjs'
import {memory} from '../world/evolution.mjs'

async function ask(w,id,title,answer){
 const options=view(w).people.find(p=>p.id===id).options
 const text=options.find(t=>t.includes(title))
 assert.ok(text,'未出现追问 '+title)
 await command(w,{type:'talk',id,text})
 assert.match(w.chat.at(-1).a,answer)
}
const hall=()=>openBook('test_margin_v4_hall')
const works=()=>openBook('test_margin_v4_works')
const go=(w,where)=>command(w,{type:'travel',where})
const status=w=>view(w).works
const who=(w,id)=>w.people.find(p=>p.id===id)
const receipts=(w,id,key)=>memory(w,id).filter(row=>row.object===key)
const has=(w,id,key)=>receipts(w,id,key).length>0
const bell=at(20,30,2)
const closeHall=at(15,30,1)
const gate=[77.3,-43]
const speaker=[OTTO[0],1.48,OTTO[1]]

function look(op,[x,z],[a,b,c],floor=0,low=false){
 const d=[a-x,b-floor-(low?1.03:1.62),c-z]
 const length=Math.hypot(...d)
 const [fx,fy,fz]=d.map(v=>v/length)
 return {type:'works',op,x,z,fx,fy,fz,low}
}
const board=op=>look(op,HALL.STOP,HALL.FACE,1.8)
const invoice=op=>look(op,INN.STOP,INN.FACE)
const tube=op=>look(op,EAR,PIPE)
const plate=()=>look('plate',PLATE,FACE)
const talk=op=>look(op,gate,speaker)
const reverse=m=>({...m,fx:-m.fx,fy:-m.fy,fz:-m.fz})
async function walk(w,[x,z]){
 const [a,b]=w.watch.pos
 await settle(w,w.clock.nowMs+Math.ceil(1000*Math.hypot(x-a,z-b)/3.75))
 await command(w,{type:'step',x,z})
}
async function use(w,msg,minutes=0){
 const t=w.clock.nowMs
 assert.ok(action.safeParse(msg).success,msg.op)
 await command(w,msg)
 assert.equal(w.clock.nowMs-t,minutes*MINUTE,msg.op)
}
async function startListening(w){
 await walk(w,PLATE)
 await use(w,plate())
 await walk(w,EAR)
 await use(w,tube('listen'))
 assert.equal(status(w).stage,1)
}
async function listen(w){
 await startListening(w)
 await settle(w,w.clock.nowMs+3250)
 await use(w,tube('heard'))
 assert.equal(status(w).stage,2)
 await walk(w,gate)
}
async function fileInvoice(w){
 await go(w,'inn')
 await walk(w,INN.STOP)
 await use(w,invoice('bill'))
 assert.match(status(w).reading,/二号炉/)
 assert.equal(status(w).verified,false)
 await use(w,invoice('file'),9)
 assert.equal(status(w).needBill,false)
 await ask(w,'grace','发票原件',/副本/)
 assert.equal(status(w).ready,true)
 await go(w,'gate')
}
async function send(w){
 await use(w,{type:'margin',op:'strip',stamp:view(w).margin.stamp},4)
 assert.equal(w.margin.request.who,'otto')
 assert.equal(has(w,'edward','margin-quiet-bell'),false)
}

test('市政厅的告示只供查阅，亲自具名抄送九分钟才给阿黛尔送达证据',async()=>{
 const w=await hall()
 assert.deepEqual([w.where,w.clock.nowMs,status(w).shift],['hall',at(8,11,1),1])
 await walk(w,HALL.STOP)
 await assert.rejects(command(w,board('file')))
 await use(w,board('board'))
 const a=status(w)
 assert.deepEqual([a.board,a.sent,a.verified],[1,false,false])
 assert.match(a.reading,/换标/)
 await assert.rejects(command(w,board('board')))
 const unsigned=structuredClone(w)
 await go(unsigned,'pier')
 assert.equal(view(unsigned).tide.source,'none')
 await settle(unsigned,closeHall)
 assert.equal(has(unsigned,'ada','margin-proof-1'),false)
 assert.equal(has(unsigned,'howe','margin-copy-1'),false)
 await use(w,board('file'),9)
 assert.equal(status(w).board,2)
 assert.ok(status(w).sent&&status(w).verified)
 await assert.rejects(command(w,board('file')))
 assert.equal(receipts(w,'ada','margin-proof-1').length,1)
 assert.equal(receipts(w,'howe','margin-copy-1').length,1)
 await ask(w,'howe','领过告示',/存根/)
 for(const id of ['otto','nora','edward'])assert.equal(has(w,id,'margin-proof-1'),false)
 await go(w,'pier')
 assert.equal(view(w).tide.source,'notice')
 const reset=await command(w,{type:'restart'})
 assert.equal(reset.where,'hall')
 assert.equal(status(reset).board,0)
 assert.equal(status(reset).verified,false)
})

test('换标抄件须在场、对准原件且经手人在班，临近交钟来不及寄送',async()=>{
 const w=await hall()
 await assert.rejects(command(w,look('board',w.watch.pos,HALL.FACE,1.8)))
 await walk(w,HALL.STOP)
 const m=board('board')
 for(const bad of [{sent:true},{verified:true},{stage:3},{op:'strip'},{fx:1.1},{low:1}])
  assert.equal(action.safeParse({...m,...bad}).success,false)
 for(const bad of [reverse(m),{...m,fx:0,fy:0,fz:0},{...m,low:true},{...m,op:'bill'},{...m,op:'plate'}])
  await assert.rejects(command(w,bad))
 assert.equal(status(w).board,0)
 await use(w,m)
 const absent=structuredClone(w)
 absent.watch.postings.howe='market'
 await assert.rejects(command(absent,board('file')))
 assert.equal(status(absent).sent,false)
 await settle(w,closeHall-9*MINUTE)
 await assert.rejects(command(w,board('file')))
 assert.equal(w.clock.nowMs,closeHall-9*MINUTE)
 await settle(w,closeHall)
 assert.deepEqual([status(w).shift,status(w).board],[0,4])
 await assert.rejects(command(w,board('file')))
 await settle(w,at(10,1,2))
 assert.equal(status(w).shift,2)
 await assert.rejects(command(w,board('board')))
 await assert.rejects(command(w,board('file')))
 assert.equal(has(w,'otto','margin-proof-2'),false)
})

test('第三日普通时刻条不能证明停炉，核听、具名抄票和另封警讯各自需要当事人行动',async()=>{
 const w=await works()
 assert.deepEqual([w.where,w.clock.nowMs,status(w).shift],['gate',at(10,1,2),2])
 assert.ok(status(w).received&&!status(w).verified&&!status(w).ready)
 assert.equal(has(w,'otto','margin-sounding-seal'),false)
 const otto=view(w).people.find(p=>p.id==='otto')
 assert.deepEqual([otto.x,otto.z],OTTO)
 await listen(w)
 await use(w,talk('guess'),1)
 assert.match(status(w).reply,/一号的针/)
 await use(w,talk('compare'),1)
 assert.match(status(w).reply,/发票/)
 assert.equal(status(w).stage,2)
 assert.equal(has(w,'otto','margin-furnace-check'),false)
 await fileInvoice(w)
 assert.equal(status(w).stage,2)
 assert.ok(has(w,'grace','margin-copy-2')&&has(w,'otto','margin-proof-2'))
 assert.equal(has(w,'edward','margin-proof-2'),false)
 await use(w,talk('compare'),5)
 assert.equal(status(w).stage,3)
 assert.equal(status(w).committed,false)
 assert.equal(has(w,'otto','margin-furnace-check'),true)
 await ask(w,'otto','最后那一下',/铜皮/)
 await assert.rejects(command(w,talk('compare')))
 await send(w)
 assert.equal(status(w).committed,true)
 await assert.rejects(command(w,{type:'margin',op:'strip',stamp:view(w).margin.stamp}))
 await go(w,'chapel')
 await settle(w,bell-1)
 assert.equal(has(w,'edward','margin-quiet-bell'),false)
 await settle(w,bell)
 const r=w.margin.rounds[2]
 assert.deepEqual([r.seen,r.local,r.initiative,r.loss,r.notice,r.request.kind],[true,false,'alarm',3,true,'strip'])
 assert.equal(w.margin.history.filter(e=>e.title.includes('核听工钱')).length,1)
 assert.equal(receipts(w,'edward','margin-quiet-bell').length,1)
 assert.equal(has(w,'edward','margin-furnace-check'),false)
 assert.deepEqual([status(w).stage,status(w).bill,status(w).shift],[4,4,0])
 await assert.rejects(command(w,look('compare',w.watch.pos,speaker)))
 const fresh=await command(w,{type:'restart'})
 assert.equal(status(fresh).stage,0)
 assert.equal(status(fresh).bill,0)
 assert.equal(has(fresh,'otto','margin-furnace-check'),false)
})

test('试铃须先查炉牌，再贴管听完，过短、过期、偏身、重听与背向均不能冒充完成',async()=>{
 const w=await works()
 await assert.rejects(command(w,talk('compare')))
 await walk(w,EAR)
 await assert.rejects(command(w,tube('listen')))
 await walk(w,PLATE)
 await assert.rejects(command(w,reverse(plate())))
 await assert.rejects(command(w,{...plate(),low:true}))
 await use(w,plate())
 await assert.rejects(command(w,plate()))
 await assert.rejects(command(w,look('listen',PLATE,PIPE)))
 await walk(w,EAR)
 await assert.rejects(command(w,tube('heard')))
 await assert.rejects(command(w,reverse(tube('listen'))))
 await use(w,tube('listen'))
 const start=w.clock.nowMs
 await settle(w,start+3249)
 await assert.rejects(command(w,tube('heard')))
 await settle(w,start+3250)
 await assert.rejects(command(w,reverse(tube('heard'))))
 const moved=structuredClone(w),other=[EAR[0],EAR[1]+.3]
 await walk(moved,other)
 await assert.rejects(command(moved,look('heard',other,PIPE)))
 const late=structuredClone(w)
 await settle(late,start+10001)
 await assert.rejects(command(late,tube('heard')))
 assert.equal(status(late).stage,1)
 await use(w,tube('heard'))
 for(const op of ['listen','heard'])await assert.rejects(command(w,tube(op)))
 await walk(w,gate)
 await assert.rejects(command(w,reverse(talk('compare'))))
 w.watch.postings.otto='pier'
 await assert.rejects(command(w,talk('compare')))
 assert.equal(status(w).stage,2)
})

test('中途离开听管再赶回原位，必须重新听完整一轮',async()=>{
 const w=await works()
 await startListening(w)
 const start=w.clock.nowMs
 await walk(w,gate)
 await walk(w,EAR)
 await settle(w,start+3250)
 await assert.rejects(command(w,tube('heard')))
 assert.equal(status(w).stage,1)
 assert.equal(has(w,'otto','margin-furnace-check'),false)
 await use(w,tube('listen'))
 await settle(w,w.clock.nowMs+3250)
 await use(w,tube('heard'))
 assert.equal(status(w).stage,2)
})

test('缺失、错卷、过期证据和拒绝作证的工人都不能核听，错误不抹掉已听到的三声',async()=>{
 const w=await works()
 await listen(w)
 await fileInvoice(w)
 for(const kind of ['missing','future','channel','chapter','unwilling']){
  const copy=structuredClone(w)
  const p=who(copy,'otto'),proof=p.memory.find(m=>m.key==='margin-proof-2')
  if(kind==='missing')p.memory=p.memory.filter(m=>m!==proof)
  if(kind==='future')proof.turn=copy.turn+1
  if(kind==='channel')proof.channel='在场'
  if(kind==='chapter')copy.work.chapters.find(c=>c.id===proof.chapterId).content+='改写'
  if(kind==='unwilling')p.trust=-1
  assert.equal(status(copy).ready,false,kind)
  await use(copy,talk('compare'),1)
  assert.equal(status(copy).stage,2)
  assert.equal(has(copy,'otto','margin-furnace-check'),false)
  assert.match(status(copy).reply,kind==='unwilling'?/工头/:/发票/)
 }
 await use(w,talk('compare'),5)
 assert.equal(status(w).stage,3)
})

test('没有核听、缺核听签字或缺发票都不能多领一便士，玩家在场也不能重复冲抵',async()=>{
 const w=await works()
 await listen(w)
 await fileInvoice(w)
 for(const kind of ['no-check','margin-furnace-check','margin-proof-2','local']){
  const copy=structuredClone(w)
  if(kind!=='no-check')await use(copy,talk('compare'),5)
  await send(copy)
  if(kind.startsWith('margin-')){
   const p=who(copy,'otto')
   p.memory=p.memory.filter(m=>m.key!==kind)
  }
  if(kind!=='local')await go(copy,'chapel')
  await settle(copy,bell)
  assert.equal(copy.margin.rounds[2].loss,kind==='local'?0:4,kind)
  assert.equal(copy.margin.history.some(e=>e.title.includes('核听工钱')),false)
 }
})

test('酒馆原票须读过才寄一次，不能靠跨卷、旧版、抢在钟响前或收班后追认',async()=>{
 const w=await works()
 await go(w,'inn')
 await walk(w,INN.STOP)
 await assert.rejects(command(w,invoice('file')))
 await assert.rejects(command(w,reverse(invoice('bill'))))
 await use(w,invoice('bill'))
 await assert.rejects(command(w,invoice('bill')))
 await use(w,invoice('file'),9)
 await assert.rejects(command(w,invoice('file')))
 await go(w,'gate')
 await listen(w)
 for(const kind of ['branch','clock','edition']){
  const copy=structuredClone(w)
  if(kind==='branch')copy.margin.branch='different'
  if(kind==='clock')copy.clock.branchId='different'
  if(kind==='edition')copy.margin.edition=3
  assert.equal(status(copy),undefined)
  await assert.rejects(command(copy,talk('compare')))
 }
 const old=await openBook('test_margin_v3')
 await settle(old,at(10,1,2))
 await go(old,'gate')
 await walk(old,PLATE)
 await assert.rejects(command(old,plate()))
 await settle(w,bell-5*MINUTE)
 await assert.rejects(command(w,talk('compare')))
 assert.equal(status(w).stage,2)
 await settle(w,bell)
 assert.equal(status(w).stage,4)
 await assert.rejects(command(w,talk('compare')))
 assert.equal(has(w,'otto','margin-furnace-check'),false)
})

