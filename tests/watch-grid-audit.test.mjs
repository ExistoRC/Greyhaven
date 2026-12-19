import test from 'node:test'
import assert from 'node:assert/strict'
import {audit} from '../experiments/watch-grid/audit.mjs'
import {buildPlan,requests,settleBatch} from '../experiments/watch-grid/protocol.mjs'

// Local responses only. A timeout and a completed but unusable answer both
// trigger the game's fallback and each affects eight decision positions.
function simulate(dry=false){
 const branches=buildPlan(),calls={},rows=[]
 for(let day=1;day<=7;day++){
  const tasks=requests(branches,day)
  for(const {hash,move,a,b} of tasks){
   if(calls[hash])continue
   const {actorId:actor,kind}=move
   const call={kind,actor,status:dry?'dry':'completed',choice:move.fallback}
   if(!dry){
    if(day===1&&kind==='initiative')call.choice=['seal','mask','check','check'][a]
    if(day===1&&kind==='handoff'&&b===1)call.choice=null
    if(day===7&&kind==='initiative'&&a===2){
     call.status='timeout'
     call.choice=null
    }
   }
   calls[hash]=call
  }
  rows.push(...settleBatch(tasks,calls))
 }
 return {live:!dry,calls,rows:rows.reverse()}
}

const sample=simulate()
const find=(data,day=1,kind='initiative',arm='assist',b=0)=>
 data.rows.find(r=>r.a===0&&r.b===b&&r.day===day&&r.kind===kind&&r.arm===arm)
function reject(change,reason){
 const data=structuredClone(sample)
 change(data,find(data))
 assert.throws(()=>audit(data),reason)
}

test('乱序复核全表，按请求与位置分别统计回退，演练单独标记',()=>{
 const result=audit(sample)
 assert.equal(result.fallbackRequests,2)
 assert.equal(result.fallbackPositions,16)
 assert.equal(result.delivered,192)
 assert.equal(result.actions,224)
 assert.deepEqual(audit(simulate(true)),{worlds:32,positions:448,requests:80,
  fallbackRequests:0,fallbackPositions:0,delivered:192,actions:224,pairs:32})
})

test('拒绝缺位、重复、错位及无主请求',()=>{
 reject(data=>data.rows.pop(),/位置总数/)
 reject((data,row)=>{data.rows[0]=row},/重复决策位置/)
 reject((data,row)=>{row.a='0'},/缺少决策/)
 reject((data,row)=>{delete data.calls[row.hash]},/缺少请求记录/)
 reject((data,row)=>{data.calls['f'.repeat(64)]=data.calls[row.hash]},/未引用/)
})

test('核对请求角色、来源、合法选择与真正的回退码',()=>{
 reject((data,row)=>{data.calls[row.hash].actor='howe'},/请求人/)
 reject((data,row)=>{data.calls[row.hash].kind='handoff'},/请求类型/)
 reject((data,row)=>{data.calls[row.hash].status='error'},/失败请求/)
 reject((data,row)=>{data.calls[row.hash].status='dry'},/实测中混入演练/)
 reject((data,row)=>{row.via='fallback'},/选择来源/)
 reject((data,row)=>{row.code=data.calls[row.hash].choice='pair'},/越权选择/)
 reject(data=>{find(data,1,'handoff','assist',1).code='hold'},/回退码/)
})

test('送达和菜单取决于昨日实际签注，加签要求昨日确实领到回条',()=>{
 reject((data,row)=>{row.delivered=1},/累计送达数/)
 reject(data=>{find(data,2,'handoff').options.push('issue')},/菜单/)
 reject(data=>{find(data,2).action='check'},/实际办理动作/)
 reject(data=>{find(data,1,'initiative','abstain').action='seal'},/实际办理动作/)
})

test('相同输入共享一次调用，封存与旁观即使菜单和选择都相同也应区分',()=>{
 reject((data,row)=>{row.hash='x'.repeat(64)},/摘要格式/)
 reject((data,row)=>{
  const copy='0'.repeat(64)
  data.calls[copy]=data.calls[row.hash]
  row.hash=copy
 },/相同输入重复请求/)
 reject(data=>{
  const unsigned=find(data,2,'handoff','abstain'),sealed=find(data,2,'handoff')
  assert.deepEqual(unsigned.options,sealed.options)
  assert.equal(unsigned.code,sealed.code)
  unsigned.hash=sealed.hash
 },/不同输入共用摘要/)
})
