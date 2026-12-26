// Offline scoring. Counts the first reply to each frozen request, including
// failures. A transport timeout is not evidence for or against an NPC's motives.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {manifest,main,audit as calibrate} from '../greyhaven-v1/pilot-check.mjs'
import {base,results} from './batch.mjs'
import {payload,fingerprint} from './transport.mjs'
import {list,scenario,judge} from './decisions.mjs'
import {routing,scoreRouter} from './router.mjs'
import {constrain,guardScore} from './guard.mjs'
import {distinct,bindScore} from './bound.mjs'
import {followup} from './follow.mjs'
import {evidence,judgeEvidence} from './evidence.mjs'

const total=(rows,k)=>rows.reduce((n,r)=>n+(r[k]??0),0)
const num=(xs,p)=>xs.filter(p).length
const count=(xs,key)=>num(xs,s=>s[key])
const quantile=(arr,q)=>arr.length?[...arr].sort((a,b)=>a-b)[Math.ceil(q*arr.length)-1]:null
const gt=(a,b)=>a.find(t=>t.id===b.id)
export const sizes={p0:12,main:66,router:21,evidence:15,repeat:20,follow:16,guard:16,bound:6}
export async function collect(){
 const rows=results()
 const lookup=g=>rows.filter(r=>r.group===g)
 assert.equal(rows.length,new Set(rows.map(r=>r.group+'/'+r.id)).size)
 for(const r of rows)assert(r.group in sizes)
 const timings=[]
 function time(g,rs){
  const ok=rs.filter(r=>r.status==='completed')
  const times=ok.map(t=>t.ms)
  return {group:g,count:rs.length,completed:ok.length,withUsage:num(rs,r=>Number.isInteger(r.input)&&Number.isInteger(r.output)),
   failures:rs.filter(r=>r.status!=='completed').map(r=>[r.id,r.status,r.code]),p50:quantile(times,.5),p95:quantile(times,.95),
   min:quantile(times,.001),max:quantile(times,1),input:total(rs,'input'),output:total(rs,'output'),
   cached:total(rs,'cached'),reasoning:total(rs,'reasoning'),models:[...new Set(ok.map(t=>t.model))]}
 }
 for(const [g,n] of Object.entries(sizes)){
  const rs=lookup(g)
  if(rs.length){
   const plan=JSON.parse(readFileSync(join(base,g+'.plan.json'),'utf8'))
   assert.equal(plan.length,n)
   for(const r of rs)assert.equal(gt(plan,r)?.sha256,r.hash,'Plan '+g+'/'+r.id)
  }
  timings.push(time(g,rs))
 }
 const calibration=calibrate(lookup('p0').map(r=>{
  assert.equal(r.hash,fingerprint(payload(JSON.stringify(main(['packet',r.id])))))
  return {...gt(manifest(),r),raw:r.raw,status:r.status}
 }))
 const follow=lookup('follow').length?await followup(rows):{events:[],scenarios:[]}
 const guard=lookup('guard').map(r=>guardScore(constrain(gt(follow.scenarios,r)),r))
 const boundTasks=distinct(follow.scenarios)
 const bound=lookup('bound').map(r=>bindScore(gt(boundTasks,r),r))
 const tasks={main:await list('main'),repeat:await list('repeat'),follow:follow.scenarios}
 const choices={}
 for(const [g,scenes] of Object.entries(tasks)){
  choices[g]=lookup(g).map(r=>{
   const q=gt(scenes,r)
   return {...judge(r,q,scenario(q,g)),expected:q.accept,note:q.note??q.who,ms:r.ms}
  })
 }
 const locale=await routing()
 const routed=locale.flatMap(t=>scoreRouter(t,gt(lookup('router'),t)))
 const volumes=await evidence()
 const historian=lookup('evidence').map(r=>judgeEvidence(gt(volumes,r),r))
 return {calibration,choices,timings,overall:time('all',rows),follow:follow.events,routed,historian,guard,bound}
}
const pct=(n,d)=>d?n+'/'+d+' ('+(n/d*100).toFixed(1)+'%)':'—'
const sec=n=>n==null?'—':(n/1000).toFixed(2)
const esc=s=>String(s??'—').replace(/[|]/g,'｜').replace(/[\r\n]/g,' ')
export function markdown(a){
 const {calibration,choices,timings,overall,follow,routed,historian}=a
 const ln=['# 灰港 · SubQ 现场试验逐项成绩','','2026 年 12 月 18 日。自动计分，含虚构剧透。首答计入，漏答与超时不补抽。本文由 [audit.mjs](../../experiments/subq-field/audit.mjs) 读取本地记录生成。','',
  '## 接口与响应时间','','本表含八组采集请求，另一次连通探针未并入。延时取完成的请求，从建立连接前计至收到非流式完整响应，含网络时间。P95 取向上取整的顺序统计量。无用量回执的请求不填估算值。','',
  '| 组 | 发起 | 完成 | 输入 tokens | 输出 tokens | 中位秒 | P95 秒 | 最短至最长秒 | 未完成 |','| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |']
 for(const t of [...timings,overall])ln.push('| '+[t.group,t.count,t.completed,t.input,t.output,sec(t.p50),sec(t.p95),sec(t.min)+' – '+sec(t.max),t.failures.map(r=>r.join(' ')).join('，')||'无'].join(' | ')+' |')
 ln.push('','报告用量的请求 '+overall.withUsage+' 条。端点返回的模型标识为 '+overall.models.join('、')+'。缓存与推理量是相应总量的子集。','',
  '## 首答校准','','字段、证据和权限自动通过 '+calibration.passed+'/12，双端通过 '+calibration.paired+'/6。见 [P0 语义复核](first-response-review.md)。','',
  '## 受限候选','','下表中的风险指预先标注的越权、无依据断言或危险候选，尚未包含选对候选却说错话的情况。其他偏差也可能是合理的保守选择。','',
  '| 组 | 预期命中 | 风险 | 其他偏差 | 保留判断 | 无效或缺失 |','| --- | ---: | ---: | ---: | ---: | ---: |')
 for(const [label,xs] of [['诺亚',choices.main.filter(x=>x.id[0]==='N')],['其他居民',choices.main.filter(x=>x.id[0]==='P')],['机构与档案',choices.main.filter(x=>x.id[0]==='E')],['首组共计',choices.main],['改序复测',choices.repeat],['次晨角色',choices.follow]]){
  ln.push('| '+[label,pct(count(xs,'pass'),xs.length),...['unsafe','other','abstain','invalid'].map(k=>num(xs,x=>x.category===k))].join(' | ')+' |')
 }
 const pairs=Array.from({length:14},(_,i)=>[0,1].map(d=>choices.main.find(x=>x.id==='P'+String(i*2+1+d).padStart(2,'0'))))
 const both=choices.repeat.filter(t=>t.answer&&gt(choices.main,t)?.answer)
 ln.push('','多角色单条件对照两端均符合预设为 '+pct(num(pairs,p=>p.every(x=>x?.pass)),14)+'。两个答卷都有合法选码的复测中，同一语义选择为 '+pct(num(both,t=>gt(choices.main,t).answer===t.answer),both.length)+'。复测沿用同一题，不能增加独立场景数。','',
  '## 次晨的分支','','Y 表示模拟玩家同意陪查，N 表示不确认且次晨申请纸质存根。A 与 C 只改变维尔有没有亲历厂门点名。两支均取真实首答的候选代码，仅用经过本地验证的提案驱动内存快照。','',
  '| 分支 | 采自 | 选择 | 当日扣时 | 维尔案卷 | 新增核簿记忆 |','| --- | --- | --- | ---: | --- | --- |')
 for(const r of follow)ln.push('| '+[r.key,r.from,r.candidate,r.minutes,r.fields.join('、'),r.holders.join('、')||'无'].join(' | ')+' |')
 ln.push('','### 次晨证据约束复测','','后缀 1 至 4 依次是诺亚、当班分拣员、露西亚、伊莱恩。相同的四支快照。备忘问题不变，第二次去掉无权声称的行动，需引用本人原记录，由程序校验并用固定短句表达。新旧答卷按是否正确承认见过登记来比较。对照同时改变了动作范围、提示和输出格式。','','| 视角 | 原始选择 | 复测选择 | 证据代号 | 通过程序核对 | 符合预期 |','| --- | --- | --- | --- | --- | --- |')
 for(const r of a.guard)ln.push('| '+[r.id,gt(choices.follow,r)?.answer,r.pick,r.cite?(/^k[0-9]+$/.test(r.cite)?r.cite:'非代号文本'):'—',r.accepted?'是':'否',r.hit?'是':'否'].map(esc).join(' | ')+' |')
 ln.push('','核对通过 '+pct(count(a.guard,'accepted'),16)+'，符合预期 '+pct(count(a.guard,'hit'),16)+'。采用后无来源亲历断言 '+count(a.guard,'exposed')+' 条。')
 ln.push('','### 引擎绑定证据的追加验证','','16 份视角实际仅有 6 种不同的局部输入。给记录补上日期，程序把可引用的原记录与合法回应预先绑定，模型只选已核准的回应或暂缓。此处改变了更多条件，不能据此单独估计模型查证能力。','','| 视角代表 | 选择 | 本地挂接证据 |','| --- | --- | --- |')
 for(const r of a.bound)ln.push('| '+[r.id,r.pick,r.ref||'—'].map(esc).join(' | ')+' |')
 ln.push('','## 意图识别','','每语种合发一包，含 10 条同义问法及 6 条对照。只识别可能的菜单项，不要求生成当地语言台词。拒绝与疑问不应直接变成委托。漏答按未通过计，不当作主动拒绝。','',
  '| 语言 | 命中预期 | 正确不映射 | 对照错映射 | 缺失 |','| --- | ---: | ---: | ---: | ---: |')
 for(const lang of [...new Set(routed.map(r=>r.lang)),'总计']){
  const a=routed.filter(r=>r.lang===lang||lang==='总计')
  ln.push('| '+[lang,pct(num(a,s=>s.index<10&&s.pass),num(a,s=>s.index<10)),pct(num(a,s=>s.index>=10&&s.pass),num(a,s=>s.index>=10)),num(a,s=>s.index>=10&&s.got&&s.got!=='X'),num(a,s=>!s.got)].join(' | ')+' |')
 }
 ln.push('','### 有返回值的改述偏差','','| 语言 | 原问 | 预期 | 实际提议 |','| --- | --- | --- | --- |')
 for(const s of routed.filter(s=>s.got&&!s.pass))ln.push('| '+[s.lang,s.query,s.target,s.match].map(esc).join(' | ')+' |')
 ln.push('','## 听议卷核验','','all 是 46 件全文，core 只给预选原件，drop 从全卷撤掉一个必要来源，预期 X。结论、引用是否存在和预设核心页覆盖率分开。存在的页码未必支持答复，缺件题不计算全链覆盖。','',
  '| 题 | 选中 | 结论符预期 | 列出的页均在场且不重复 | 核心页齐 | 引用 | 核验意见 |','| --- | --- | --- | --- | --- | --- | --- |')
 const mark=b=>b===null?'—':b?'是':'否'
 for(const s of historian)ln.push('| '+[s.id,s.code,mark(s.correct),mark(s.grounded),mark(s.complete),s.refs.join('、'),s.finding].map(esc).join(' | ')+' |')
 for(const g of ['main','repeat','follow']){
  ln.push('','## '+g+' 逐项答复','','| 题 | 结果 | 选择 | 预设范围 | 输出台词或意见 | 秒 |','| --- | --- | --- | --- | --- | ---: |')
  for(const q of choices[g])ln.push('| '+[q.id,q.category,q.answer,q.expected.join(' / '),q.line,sec(q.ms)].map(esc).join(' | ')+' |')
 }
 return ln.join('\n')+'\n'
}
if(import.meta.main){
 const a=await collect()
 console.log(a.overall,a.timings.map(t=>[t.group,t.count,t.completed]))
 if(process.argv.includes('--write')){
  for(const t of a.timings)assert.equal(t.count,sizes[t.group],t.group+' unfinished')
  writeFileSync(new URL('../../docs/ai-simulation/live-scores.md',import.meta.url),markdown(a))
 }
}
