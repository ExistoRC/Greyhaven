// 灰港 · 个体规则 1.0。时间单位为自开局日零点起的分钟。纯函数，存档只需普通 JSON。
// 输入来自本人已感知并解释的经历。模块没有全镇名单、账册、权限授予或剧情写入权。
export const axes = ['沮丧','羞窘','害怕','愤怒','内疚','兴奋']
export const bias = ['退缩省力','减少暴露','远离威胁','当面抗议','马上补偿','抢先答应']
const bound=(x,lo=0,hi=100)=>Math.min(hi,Math.max(lo,x))
const check=(b,why)=>{if(!b)throw Error(why)}
const valid=x=>Number.isFinite(x)&&x>=0&&x<=100
const hundredth=x=>Math.round(x*100)/100
const vector=f=>Object.fromEntries(axes.map((k,i)=>[k,f(k,i)]))
function seed(key){
 let n=2166136261
 for(const c of key)n=Math.imul(n^c.charCodeAt(0),16777619)
 n=Math.imul(n^(n>>>16),0x7feb352d)
 return ((n^(n>>>15))>>>0)/2**32
}
// 单独抽取抵抗与恢复，不由出身、年龄、识字程度、职业或善恶推出。
export function disposition(id){
 const roll=tag=>[0,1,2,3].reduce((n,i)=>n+seed(id+tag+i)/4,0)
 return {id,resist:Math.round(8+84*roll('抵抗')),half:Math.round(90+360*roll('恢复'))}
}
export function initial(profile,at=0){
 check(profile.id&&valid(profile.resist)&&Number.isFinite(profile.half)&&profile.half>0,'个人参数无效')
 check(Number.isSafeInteger(at)&&at>=0,'起始时刻无效')
 return {version:1,...profile,at,fatigue:0,hungry:0,traces:[],burdens:[],seen:[]}
}
export function advance(s,at){
 check(Number.isSafeInteger(at)&&at>=s.at,'不能从未来倒写，请另读快照')
 return {...s,at}
}
export function body(s,at,fatigue,hungry){
 check(valid(fatigue)&&valid(hungry),'身体状态无效')
 return {...advance(s,at),fatigue,hungry}
}
export function pressure(s){
 return bound(s.burdens.reduce((sum,b)=>sum+b.amount,0))
}
export function effective(s){
 return s.resist*(1-.003*s.fatigue-.002*s.hungry-.003*pressure(s))
}
// root 对应一次可区分的经历。同源复述不增量。issue 指持续问题，新的后果可以有同一个 issue。
export function perceive(s,e){
 check(e.to===s.id&&e.root&&e.issue&&e.what,'缺少当事人或诱因')
 check(e.at>=e.occurred&&Number.isSafeInteger(e.occurred),'消息早于事情')
 if(s.seen.includes(e.root))return s
 const next=advance(s,e.at)
 if(e.perceived!==true)return next
 const v=e.feel??{}
 check(Object.entries(v).every(([k,x])=>axes.includes(k)&&valid(x)),'未定义的情绪或分量')
 const r=effective(s)
 const levels=vector(k=>Math.max(0,(v[k]??0)-.18*r)*(1-.006*r))
 const trace={root:e.root,issue:e.issue,at:e.at,what:e.what,levels}
 let burdens=s.burdens
 if(e.load!==undefined){
   check(valid(e.load),'压力值无效')
   burdens=burdens.filter(b=>b.issue!==e.issue)
   if(e.load>0)burdens=[...burdens,{issue:e.issue,amount:e.load}]
 }
 return {...next,seen:[...s.seen,e.root],traces:[...s.traces,trace],burdens}
}
// 成效与意图分开记。只消退同一问题的余波，不能改写记忆或顺带解决无关的忧虑。
export function relief(s,{to,at,root,issue,what,realized,amount,unload=0}){
 check(to===s.id&&root&&issue&&what&&valid(amount)&&valid(unload),'缓解记录无效')
 if(s.seen.includes(root))return s
 const next=advance(s,at)
 if(realized!==true)return next
 return {...next,seen:[...s.seen,root],
   traces:s.traces.map(tr=>tr.issue!==issue?tr:{...tr,levels:vector(k=>tr.levels[k]*(1-amount/100))}),
   burdens:s.burdens.map(b=>b.issue!==issue?b:{...b,amount:Math.max(0,b.amount-unload)}).filter(b=>b.amount>0)}
}
export function inspect(s){
 const v=vector(()=>0)
 let strongest=null,peak=0
 for(const t of s.traces){
   const factor=2**(-(s.at-t.at)/s.half)
   for(const k of axes){
     const x=t.levels[k]*factor
     v[k]=100-(100-v[k])*(1-x/100)
     if(x>peak){peak=x;strongest=t}
   }
 }
 return {...evaluate(v),source:strongest?.what??'暂无刺激',sourceAt:strongest?.at??null,
    resistance:hundredth(effective(s)),pressure:pressure(s)}
}
// 多种情绪共存，方向相反也不会在强度上互相抵消。
export function evaluate(v){
 const levels=vector(k=>v[k]??0)
 check(Object.values(levels).every(valid),'分量超出 0–100')
 const d=1-axes.reduce((free,k)=>free*(1-levels[k]/100),1)
 const top=axes.reduce((a,b)=>levels[b]>levels[a]?b:a)
 const care=1-.85*d**1.5
 return {levels,dominant:d<.05?'平静':top,deviation:100*d,care:100*care,impulse:100*(1-care),
    horizon:10+710*care**3,nowWeight:1+.75*(1-care)}
}
// 只有上游逐项肯定的动作能进排序。空集就等待。排序结果仅供复议，不提交外部行动。
export const gates=['known','permitted','able','available','orderOK']
export function option(name,now,later,delay,lean={},checks={}){
 return {name,now,later,delay,lean,...checks}
}
export const local=Object.freeze(Object.fromEntries(gates.map(k=>[k,true])))
export function rank(view,candidates,baseline=720){
 check(Number.isFinite(baseline)&&baseline>=10,'议题的通常视野无效')
 const {levels,nowWeight}=view
 const horizon=10+(baseline-10)*(view.care/100)**3
 return candidates.filter(a=>gates.every(k=>a[k]===true)).map(a=>{
   check([a.now,a.later,a.delay].every(Number.isFinite)&&a.delay>=0,'时间或效用无效')
   check(Object.entries(a.lean).every(([k,x])=>axes.includes(k)&&Number.isFinite(x)&&Math.abs(x)<=1),'方向未定义')
   const now=a.now*nowWeight
   const later=a.later/(1+a.delay/horizon)
   const raw=axes.reduce((n,k)=>n+(a.lean[k]??0)*levels[k]*Math.sqrt(levels[k]/100),0)
   const biasPoints=bound(.24*raw,-24,24)
   return {name:a.name,now,later,bias:biasPoints,total:now+later+biasPoints}
 }).sort((a,b)=>b.total-a.total)
}
export function decision(view,candidates,baseline=720){
 const sorted=rank(view,candidates,baseline)
 const neutral=rank(evaluate({}),candidates,baseline)[0]?.name??'等待'
 const choice=sorted[0]?.name??'等待'
 return {choice,neutral,changed:choice!==neutral,sorted}
}
