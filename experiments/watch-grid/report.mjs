// Verify both event logs before publishing the numerical appendix.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {audit} from './audit.mjs'
import {replay,buildPlan,requests,settleBatch} from './protocol.mjs'
import {summarize} from './measure.mjs'
import {compare} from './view.mjs'

const root=new URL('./',import.meta.url)
const load=name=>JSON.parse(readFileSync(new URL(name,root),'utf8'))
const get=path=>readFileSync(new URL(path,root),'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line))
const initial=load('results.json'),supplement=load('supplement.json')
const old=load('../watch-week-current.json')
const ledger=get('calls.ndjson')
const extra=get('supplement.ndjson')
assert(ledger.length+extra.length<=152)
assert.deepEqual(initial.calls,Object.fromEntries(ledger.map(r=>[r.hash,r.result])))
assert.equal(ledger.length,Object.keys(initial.calls).length)
assert.equal(extra.length,new Set(extra.map(r=>r.hash)).size)
for(const {hash,result} of extra){
 assert(!initial.calls[hash]?.choice)
 assert.deepEqual(supplement.calls[hash],result)
}
for(const [hash,record] of Object.entries(supplement.calls)){
 if(!record.supplement)assert.deepEqual(record,initial.calls[hash])
 else assert(extra.some(x=>x.hash===hash))
}
const summary=[]
// Mechanical sensitivity only. Never write replacements into the evidence
// or count a hypothetical choice as another model response.
function bounds(data){
 const holes=Object.keys(data.calls).filter(h=>!data.calls[h].choice)
 if(holes.length!==1)return []
 const hash=holes[0],sample=data.rows.find(r=>r.hash===hash)
 return sample.options.map(code=>{
  const calls={...data.calls,[hash]:{...data.calls[hash],choice:code,status:'hypothetical'}}
  const plan=buildPlan(),rows=[]
  for(let day=1;day<=7;day++){
   const batch=requests(plan,day)
   if(batch.some(t=>!calls[t.hash]))return {code,unobserved:true}
   rows.push(...settleBatch(batch,calls))
  }
  const paired=rows.filter(r=>r.day>1&&r.arm==='assist'&&r.kind==='handoff')
  const changed=paired.filter(r=>rows.some(t=>t.arm==='abstain'&&t.a===r.a&&t.b===r.b&&t.day===r.day&&t.kind==='handoff'&&t.code!==r.code))
  return {code,diff:changed.length,n:paired.length,pairs:rows.filter(r=>r.action==='pair').length,
   laterChanges:rows.filter((r,i)=>r.day>sample.day&&(r.hash!==data.rows[i].hash||r.action!==data.rows[i].action)).length}
 })
}
const info=[]
const axes=['个人画像','世界书','经手追责','搁置代价']
const lines=['# 灰港七日消融 · 数值附录','',
 '此表由两份逐日记录重建。首测与补测共用成功输入，每份新调用只计一次。补测列展示重算后的同一批世界。','']
const total=k=>cells=>cells.reduce((n,c)=>n+c[k],0)
const cmp=(n,d)=>d?n+'/'+d:'缺测'
for(const data of [initial,supplement]){
 replay(data)
 const check=audit(data)
 const {cells,direct,switches,...usage}=summarize(data)
 const title=data===initial?'首测':'补测复算'
 for(const c of cells){
  const alt=compare(data.rows,c.a,c.b)
  assert.deepEqual([c.n,c.diff,c.raw,c.menu,c.both],[alt.count,alt.score,alt.raw,alt.menus,alt.shared])
 }
 const sums=Object.fromEntries(['diff','n','raw','menu','both','sameMenuDiff','hold','returned','issued','pairs'].map(k=>[k,total(k)(cells)]))
 const active=Object.entries(data.calls).filter(([,c])=>c.choice!==null)
 const same=active.filter(([h])=>old.calls[h]?.choice)
 const match=same.filter(([h,c])=>old.calls[h].choice===c.choice)
 const distribution=Object.fromEntries(['initiative','handoff'].map(kind=>{
  const counts={}
  for(const [,c] of active)if(c.kind===kind)counts[c.choice]=(counts[c.choice]??0)+1
  return [kind,counts]
 }))
 const desks=[...new Map(data.rows.filter(r=>r.kind==='handoff'&&r.day>1&&r.via==='model').map(r=>[r.hash,r])).values()]
 const opportunities=Object.fromEntries(['hold','return','trace','issue','review'].map(code=>[code,{
  eligible:desks.filter(r=>r.options.includes(code)).length,chosen:desks.filter(r=>r.code===code).length
 }]))
 info.push({title,check,usage,sums,distribution,opportunities,matched:match.length,common:same.length})
 lines.push('## '+title,'',
  '独立输入 '+usage.calls+' 份，有效回答 '+usage.valid+' 份。'+usage.fallbacks+' 个决策位置使用了本地回退。累计送达 '+check.delivered+' 联，轮值官实际办理 '+check.actions+' 次。','',
  '| 配置 | 有效配对日 | 选择不同 | 双方都能选 | 菜单完全相同却改选 | 菜单不同 | 接手线留存 | 接手线发凭据 | 旁观线补核 | 实际加签¹ | 原始差异² |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |')
 for(const c of cells)lines.push('| '+[c.id,c.n,...[c.diff,c.both,c.sameMenuDiff,c.menu,c.hold,c.issued,c.returned].map(x=>c.n?x:'—'),c.pairs,c.raw].join(' | ')+' |')
 lines.push('','¹ 只计有效配对日且当日请托也成功的加签。发凭据含回条与复查号。² 原始差异纳入本地回退。其余列剔除当天或此前交班、此前请托含回退的配对。首日没有上班来件，另列在交互页。','',
 '### 开关怎样改变两臂的差异','',
 '每次只改一项，其余三个开关保持相同。每项八组配对，只累加双方都有效的相同日期。分子为两条玩家路线交班不同的天数。分母是配置对与日期的组合数，不能当成独立模型回答数。','',
 '| 材料 | 关闭 | 打开 | 差值（天） |','| --- | ---: | ---: | ---: |')
 switches.forEach((s,i)=>lines.push('| '+[axes[i],cmp(s.before,s.n),cmp(s.after,s.n),s.after-s.before].join(' | ')+' |'))
 lines.push('','### 相同现场下改选','',
 '把新增字段拿掉后请求体完全相同，才算同一现场。只对照两个开关状态都有有效回答的不同请求对。人物看核号，组织看留存。组织不计开局空白窗口。这里比较当下直接选择，允许使用早前有过回退但来件已经相同的现场。','',
 '| 改动 | 改选 / 可比较请求对 | 关闭时的核号或留存 | 打开时的核号或留存 |',
 '| --- | ---: | ---: | ---: |')
 direct.forEach((s,i)=>lines.push('| '+[axes[i],cmp(s.changed,s.n),s.first,s.second].join(' | ')+' |'))
 lines.push('','与上一轮正式版有 '+same.length+' 个相同请求体都有有效回答，其中 '+match.length+' 个选择相同。该对照只使用实际重复请求，不含本轮内的复用。','')
 lines.push('### 有资格办时真的办了吗','',
 '只数第二至第七日有有效模型回答的不同交班请求。同一份交班可以同时有多种选择。一个选项是否可用由服务端权限决定，分母不能相加。','',
 '| 手续 | 选中 / 有资格选择 |','| --- | ---: |')
 for(const [key,name] of Object.entries({hold:'留存',return:'补核',trace:'编索引',issue:'发回条',review:'立复查号'})){
  const o=opportunities[key]
  lines.push('| '+name+' | '+(o.eligible?cmp(o.chosen,o.eligible):'未出现该权限')+' |')
 }
 lines.push('')
 summary.push({title,usage,check,sums,distribution,opportunities,matched:match.length,common:same.length,switches,direct,cells:cells.map(({days,...rest})=>rest)})
}
const sensitivity=bounds(supplement)
if(sensitivity.length&&sensitivity.every(r=>!r.unobserved)){
 lines.push('## 未决请求的两个合法分支','',
  '仅用于检查缺失回答能否改变结论。依次代入未决输入的全部合法动作，重跑其后的世界。其余回答保持不变，后续请求必须能匹配已有输入摘要。这部分不计入首测、补测分数或模型调用。','',
  '| 假设动作 | 全部位置中两线不同 | 后续输入或办理变化 | 实际加签 |',
  '| --- | ---: | ---: | ---: |',
  ...sensitivity.map(r=>'| '+[r.code,cmp(r.diff,r.n),r.laterChanges,r.pairs].join(' | ')+' |'),'')
}
const all=[...ledger,...extra].map(l=>l.result)
const ok=all.filter(r=>r.choice)
const tokens=name=>ok.reduce((sum,r)=>sum+(r[name]??0),0)
const ms=ok.map(c=>c.ms).sort((a,b)=>a-b)
const overall={primary:ledger.length,additional:extra.length,total:all.length,success:ok.length,fail:all.length-ok.length,
 input:tokens('input'),output:tokens('output'),p50:ms[Math.ceil(.5*ms.length)-1],p95:ms[Math.ceil(.95*ms.length)-1]}
lines.push('## 全部实际请求','',
 '首测 '+overall.primary+' 次，另发 '+overall.additional+' 次，共 '+overall.total+' 次。其中 '+overall.success+' 次有效，'+overall.fail+' 次失败。成功调用耗时中位数 '+(overall.p50/1000).toFixed(2)+' 秒，第 95 百分位 '+(overall.p95/1000).toFixed(2)+' 秒。已知输入 '+overall.input+' token、输出 '+overall.output+' token。失败请求的费用和用量未知。','')
writeFileSync(new URL('summary.json',root),JSON.stringify({overall,summary,sensitivity},null,2)+'\n')
writeFileSync(new URL('../../docs/ai-simulation/seven-day-metrics.md',root),lines.join('\n'))
console.log(JSON.stringify({overall,info},null,2))
