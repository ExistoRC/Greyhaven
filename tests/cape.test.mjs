import test from 'node:test'
import assert from 'node:assert/strict'
import {action,command,openBook,settle,view} from '../world/watch.mjs'
import {PIT,PUMP,PARISH,REFUGE} from '../world/cape.mjs'
import {at,MINUTE} from '../world/schedule.mjs'
import {memory} from '../world/evolution.mjs'
import {marginConfidence} from '../world/margin.mjs'

const start=at(8,10,1),bell=at(20,30,2)
const fresh=()=>openBook('test_margin_v4_cape')
const status=w=>view(w).cape
const go=(w,where)=>command(w,{type:'travel',where})
const margin=(w,op)=>command(w,{type:'margin',op,stamp:view(w).margin.stamp})
const person=(w,id)=>w.people.find(p=>p.id===id)
const owns=(w,id,key)=>memory(w,id).some(r=>r.object===key)
const seal='margin-cape-seal',wrap='margin-cape-wrap',checked='margin-cape-checked'
const book=[REFUGE.HIDE,REFUGE.BOOK,0,true]
const points={
 plate:[PIT.STOP,PIT.FACE],wheel:[PIT.VALVE,PIT.WHEEL],pump:[PUMP.STOP,PUMP.FACE],
 hook:[PARISH.STOP,PARISH.FACE,2.75],tag:[PARISH.STOP,PARISH.TABLE,2.75],
 line:[REFUGE.STOP,REFUGE.FACE],book,keeper:book,sister:book
}
function look(op,[x,z]=points[op][0],[u,h,v]=points[op][1],ground=points[op][2]??0,low=points[op][3]??false){
 const dir=[u-x,h-ground-(low?1.03:1.62),v-z]
 const length=Math.hypot(...dir)
 const [fx,fy,fz]=dir.map(n=>n/length)
 return {type:'cape',op,x,z,fx,fy,fz,low}
}
const reverse=({fx,fy,fz,...m})=>({...m,fx:-fx,fy:-fy,fz:-fz})
async function walk(w,...path){
 for(const [x,z] of path){
  const [a,b]=w.watch.pos
  await settle(w,w.clock.nowMs+Math.ceil(1000*Math.hypot(x-a,z-b)/3.75))
  await command(w,{type:'step',x,z})
 }
}
async function use(w,op,minutes=0){
 const t=w.clock.nowMs,m=look(op)
 assert.deepEqual(w.watch.pos,[m.x,m.z],op)
 assert.ok(action.safeParse(m).success,op)
 await command(w,m)
 assert.equal(w.clock.nowMs-t,minutes*MINUTE,op)
}
async function reject(w,...messages){
 const t=w.clock.nowMs,prior=status(w),notes=w.margin?.history.length
 for(const m of messages){
  await assert.rejects(command(w,m),m.op)
  assert.equal(w.clock.nowMs,t,m.op)
  assert.equal(w.margin?.history.length,notes,m.op)
  assert.deepEqual(status(w),prior,m.op)
 }
}
async function pit(w){
 await go(w,'mine')
 await use(w,'plate')
 await walk(w,PIT.VALVE)
 await use(w,'wheel')
}
async function pump(w){
 await walk(w,[56,-74],[65,-74],PUMP.BEND,PUMP.NORTH,PUMP.STOP)
 await use(w,'pump')
}
async function chapel(w){
 await go(w,'chapel')
 await walk(w,[-19,46.8],PARISH.STOP)
}
async function parish(w){
 await chapel(w)
 await use(w,'hook')
 await use(w,'tag')
}
async function shore(w){
 await go(w,'pier')
 await walk(w,[0,-71],[-3,-63],[-2,-52],REFUGE.STOP)
}
const locker=w=>walk(w,REFUGE.DOOR,[-8.45,-52],[-8.45,-48.3],REFUGE.HIDE)
async function refuge(w){
 await shore(w)
 await use(w,'line')
 await locker(w)
 await use(w,'book')
}
async function ready(){
 const w=await fresh()
 await pit(w)
 await pump(w)
 await parish(w)
 await refuge(w)
 assert.equal(status(w).ready,true)
 return w
}

test('旧井交接图、手轮与六号泵站北口分开查，伪报进度、隔墙、背向、重复均无效',async()=>{
 const w=await fresh()
 assert.deepEqual([w.where,w.clock.nowMs,w.margin.rounds[0].request.kind],['mine',start+MINUTE,'joint'])
 const m=look('plate')
 for(const bad of [{ready:true},{pit:2},{choice:'keeper'},{op:'alarm'},{fy:1.01},{low:1},{z:-121}])
  assert.equal(action.safeParse({...m,...bad}).success,false)
 await reject(w,reverse(m),{...m,fx:0,fy:0,fz:0},{...m,fz:.5},look('pump'))
 await walk(w,PIT.VALVE)
 await reject(w,look('wheel'),look('plate',PIT.VALVE))
 await walk(w,PIT.STOP)
 await use(w,'plate')
 assert.equal(status(w).pit,1)
 await reject(w,m,look('wheel',PIT.STOP))
 await walk(w,PIT.VALVE)
 await use(w,'wheel')
 await reject(w,look('wheel'))
 assert.equal(status(w).pit,2)
 assert.equal(status(w).pump,false)
 await walk(w,PUMP.BEND,PUMP.NORTH)
 await reject(w,look('pump',PUMP.NORTH))
 await walk(w,PUMP.STOP)
 await reject(w,reverse(look('pump')))
 await use(w,'pump')
 await reject(w,look('pump'))
 assert.equal(status(w).pump,true)
 assert.equal(status(w).parish,0)
})

test('圣维尔堂同一站位要转身核挂签，空钩和小票都不代人签名或寄出试铃回条',async()=>{
 const w=await fresh()
 await go(w,'chapel')
 await reject(w,look('hook',w.watch.pos))
 await walk(w,[-19,46.8],PARISH.STOP)
 await reject(w,look('tag'),look('hook',PARISH.STOP,PARISH.TABLE),look('hook',PARISH.STOP,PARISH.FACE,0))
 await use(w,'hook')
 assert.equal(status(w).parish,1)
 await reject(w,look('hook'),look('tag',PARISH.STOP,PARISH.FACE))
 await use(w,'tag')
 await reject(w,look('tag'))
 assert.equal(status(w).parish,2)
 assert.match(w.margin.history.at(-1).text,/没写谁|没有姓名/)
 assert.equal(status(w).pit,0)
 for(const id of ['hermann','opal','edward','otto'])
  for(const key of [seal,wrap,checked,'margin-proof-2'])assert.equal(owns(w,id,key),false)
})

test('先去救生所也能查无名借还联，低柜须在帆后蹲读，缺任一组实物不能交联',async()=>{
 const w=await fresh()
 await shore(w)
 await locker(w)
 await reject(w,look('book'))
 await shore(w)
 await use(w,'line')
 await reject(w,look('line'),look('book',REFUGE.STOP))
 await locker(w)
 await reject(w,reverse(look('book')),look('book',REFUGE.HIDE,REFUGE.BOOK,0,false))
 await use(w,'book')
 assert.equal(status(w).refuge,2)
 await reject(w,look('book'),look('keeper'),look('sister'))
 const noWheel=structuredClone(w)
 await go(noWheel,'mine')
 await use(noWheel,'plate')
 await pump(noWheel)
 await parish(noWheel)
 await pit(w)
 const noPump=structuredClone(w)
 await pump(w)
 const noTag=structuredClone(w)
 await chapel(noTag)
 await use(noTag,'hook')
 await parish(noPump)
 for(const copy of [noWheel,noPump,noTag]){
  await shore(copy)
  await locker(copy)
  assert.equal(status(copy).ready,false)
  await reject(copy,look('keeper'),look('sister'))
 }
 await parish(w)
 assert.equal(status(w).ready,true)
 await reject(w,look('sister',PARISH.STOP))
 await shore(w)
 await locker(w)
 await reject(w,look('keeper',REFUGE.HIDE,REFUGE.BOOK,0,false),reverse(look('sister')))
 assert.equal(status(w).choice,'')
})

test('守钟人七分钟收托，试铃前工程师没有回条，验封不冒充玩家亲见或锅炉房警讯',async()=>{
 const w=await ready()
 await use(w,'keeper',7)
 const result=status(w)
 assert.deepEqual([result.choice,result.refuge,result.ready],['keeper',3,false])
 assert.ok(owns(w,'hermann',seal))
 assert.ok(!owns(w,'opal',wrap)&&!w.margin.ward)
 await reject(w,look('sister'),look('keeper'),look('book'))
 await settle(w,bell-1)
 assert.ok(!owns(w,'edward',checked)&&!owns(w,'edward','margin-quiet-bell'))
 assert.equal(marginConfidence(w),0)
 await settle(w,bell)
 const r=w.margin.rounds[2]
 assert.deepEqual([r.seen,r.local,r.checked,!!r.notice,r.assurance],[false,false,true,false,1])
 assert.equal(marginConfidence(w),1)
 assert.ok(owns(w,'edward',checked)&&!owns(w,'edward',seal))
 assert.equal(owns(w,'otto','margin-proof-2'),false)
 assert.ok(status(w).closed&&!status(w).active)
 for(const [id,key] of [['edward',checked],['hermann',seal],['edward','margin-bell']]){
  const copy=structuredClone(w),p=person(copy,id)
  p.memory=p.memory.filter(t=>t.key!==key)
  assert.equal(marginConfidence(copy),0,key)
 }
 const reset=await command(w,{type:'restart'})
 assert.equal(reset.where,'mine')
 assert.equal(status(reset).choice,'')
 assert.equal(status(reset).pit,0)
 assert.equal(owns(reset,'hermann',seal),false)
})

test('验封依赖守钟人当班和原始收件凭据，封套改送厂门与代答仍按原规则结算',async()=>{
 const w=await ready()
 await use(w,'keeper',7)
 for(const kind of ['refuse','missing','future','channel','chapter','divert','salt']){
  const copy=structuredClone(w),p=person(copy,'hermann')
  if(kind==='salt')await margin(copy,'peek')
  await settle(copy,at(10,1,2))
  const receipt=p.memory.find(t=>t.key===seal)
  if(kind==='refuse')p.trust=-1
  if(kind==='missing')p.memory=p.memory.filter(t=>t!==receipt)
  if(kind==='future')receipt.turn=9999
  if(kind==='channel')receipt.channel='在场'
  if(kind==='chapter')copy.work.chapters.find(c=>c.id===receipt.chapterId).content+='改写'
  if(kind==='divert')await margin(copy,'divert')
  if(kind==='salt')await margin(copy,'peek')
  await settle(copy,bell)
  const r=copy.margin.rounds[2]
  assert.equal(r.assurance,kind==='salt'?-1:0,kind)
  if(kind!=='salt')assert.equal(owns(copy,'edward',checked),false,kind)
 }
})

test('修女用四分钟包好净线，只能抵一次盐，不能叠加或兼取守钟人验封',async()=>{
 const w=await ready()
 for(const condition of [{ward:true},{attention:2},{surrendered:true}]){
  const copy=structuredClone(w)
  Object.assign(copy.margin,condition)
  assert.equal(status(copy).canWrap,false)
  await reject(copy,look('sister'))
 }
 await use(w,'sister',4)
 assert.ok(owns(w,'opal',wrap)&&w.margin.ward)
 assert.equal(status(w).choice,'sister')
 assert.ok(!owns(w,'hermann',seal)&&!status(w).canWrap)
 await reject(w,look('keeper'),look('sister'))
 const untouched=structuredClone(w)
 await settle(untouched,bell)
 assert.equal(untouched.margin.rounds[2].assurance,0)
 await go(w,'chapel')
 assert.equal(view(w).margin.actions.some(a=>a.id==='ward'),false)
 await margin(w,'peek')
 assert.equal(w.margin.ward,false)
 assert.equal(w.margin.attention,0)
 await margin(w,'divert')
 assert.equal(w.margin.attention,1)
})

test('收件人离岗、拒绝或送达正好撞钟都不耗时，收班后不能补交',async()=>{
 const w=await ready()
 for(const [id,op,cost] of [['hermann','keeper',7],['opal','sister',4]]){
  const copy=structuredClone(w)
  // The bell keeper's rota is fixed by chapter. Only Opal's post can
  // change during these shifts.
  if(id==='opal'){
   copy.watch.postings[id]='market'
   await reject(copy,look(op))
   copy.watch.postings[id]='chapel'
  }
  person(copy,id).trust=-1
  await reject(copy,look(op))
  for(const end of [at(15,30,1),bell]){
   const late=structuredClone(w)
   await settle(late,end-cost*MINUTE)
   await reject(late,look(op))
  }
 }
 await settle(w,bell)
 assert.ok(status(w).closed&&!status(w).active)
 await reject(w,look('keeper'),look('sister'))
})

test('第二日开卷前、旧版本和不同分支均不能登记借还联',async()=>{
 const w=await openBook('test_margin_v4')
 await go(w,'mine')
 await settle(w,start-1)
 assert.equal(status(w).active,false)
 await reject(w,look('plate'))
 await settle(w,start)
 assert.equal(status(w).active,true)
 for(const kind of ['branch','clock','edition']){
  const copy=structuredClone(w)
  if(kind==='branch')copy.margin.branch='elsewhere'
  if(kind==='clock')copy.clock.branchId='elsewhere'
  if(kind==='edition')copy.margin.edition=3
  assert.equal(status(copy),undefined)
  await reject(copy,look('plate'))
 }
 await use(w,'plate')
})
