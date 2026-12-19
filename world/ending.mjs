import {z} from 'zod'
import {heardShift,memory} from './evolution.mjs'
import {marginConfidence} from './margin.mjs'

export const routes={
 public:['公开点名','爱德华自愿在镇民面前应到。两口钟的契约已解除。旧案重查，赔偿尚未裁定。'],
 private:['闭门点名','爱德华只在见证者面前应到。两口钟的契约已解除。镇民不知道幸存者的姓名。'],
 echo:['余响未止','点名没有完成。两口钟的契约仍在，余响延续。']
}
export function resolve(w){
 const witnesses=w.signed.filter(id=>memory(w,id).some(x=>x.object==='testimony'))
 const record=w.act.verdict==='thirteen'&&(w.official?.shares===13||w.act.copy||w.act.trace||w.signed.length>=2||w.verifiedBy.some(id=>memory(w,id).some(x=>x.object==='double-check')))
 const proof=record&&w.hasName&&w.sawBell
 const edward=w.people.find(p=>p.id==='edward')
 const press=memory(w,'edward').some(r=>r.object==='private-press-pressure')
 const confidence=Number(w.act.pledge&&!w.act.breached)+Number(w.invited)+Number(w.act.survey)+
  Number(w.signed.length>0)+Number(w.privateHearing)-Number(heardShift(w,edward))-Number(press)+marginConfidence(w)
 const responds=proof&&w.invited&&confidence>=2&&witnesses.length>0
 return {route:responds?(w.privateHearing?'private':'public'):'echo',proof,responds,confidence}
}
const schema=z.object({
 title:z.string().min(2).max(24),
 afterword:z.string().min(45).max(680),
 witness:z.string().min(1).max(24),
 consequence:z.string().min(10).max(200),
 evidence:z.array(z.string()).min(1).max(5)
}).strict()
const format={type:'object',properties:{title:{type:'string'},afterword:{type:'string'},witness:{type:'string'},consequence:{type:'string'},evidence:{type:'array',items:{type:'string'}}},required:['title','afterword','witness','consequence','evidence'],additionalProperties:false}
export function endingInput(w){
 const route=w.verdict.route
 const id=w.verifiedBy[0]||w.signed[0]||w.changes.find(c=>c.from==='居民')?.id||'noah'
 const p=w.people.find(x=>x.id===id)
 const hero={name:p.name,job:p.job,goal:p.goal,temper:p.temper,memory:memory(w,id).map(x=>x.value),last:p.last}
 const refs=w.events.map((x,i)=>({id:'E'+i,text:x.text})).filter((x,i)=>i===w.events.length-1||x.text.includes(p.name)||i===0&&p.id==='noah')
 const payload={year:'1897年11月1日，海港灰港镇',route:routes[route][0],immutable:routes[route][1],events:refs,people:[hero]}
 const safe=JSON.stringify(payload).replace(/以利亚(?:·肖)?/g,'旧名已隐去')
 return JSON.parse(route==='public'?safe:safe.replace(/爱德华(?:·[\u4e00-\u9fa5]{1,4})?/g,'那名工程师'))
}
export function validate(input,out){
 const end=schema.parse(out)
 if(!input.people.some(p=>p.name===end.witness)||end.evidence.some(id=>!input.events.some(e=>e.id===id)))throw Error('无来源的人物或事件')
 const hero=end.witness.split('·')[0]
 if(!end.consequence.startsWith(hero)||!end.afterword.includes(hero))throw Error('人物后续与正文不一致')
 const prose=[end.title,end.afterword,end.consequence].join(' ')
 if(input.events.some(e=>e.text.includes('主动送来一张字条'))&&/(?:没|未|拒绝|放弃)(?:有|能|曾|去|亲自|完成){0,3}(复核|核实|核查|核对)/.test(prose))throw Error('复核已完成')
 if(/以利亚|Elijah|系统提示|作为AI|<think>|https?:|玩家|模型|自杀|复活/i.test(prose))throw Error('意外的叙事内容')
 if(input.route==='余响未止'?/契约.{0,6}(解除|消失|终结)|余响.{0,5}(消散|平息)|点名.{0,5}(圆满|成功)/.test(prose):/契约.{0,6}(仍在|延续|依然有效|没有解除)|点名.{0,5}未完成/.test(prose))throw Error('与世界记录冲突')
 if(input.route!=='公开点名'&&/爱德华|幸存者.{0,5}(公开|姓名)|公开.{0,6}点名/.test(prose))throw Error('泄露身份')
 return end
}
export function localConfig(){
 return {url:'http://127.0.0.1:47835/api/chat',model:process.env.GH_END_MODEL||'Qwen3.5-4B-Q6K:latest'}
}
export async function epilogue(w,send=fetch){
 const input=endingInput(w)
 const rules='你是小说《灰港》的终章作者。用中文独立构思合乎因果的余波，决定一名普通人的命运，写成克制、具体、有余味的场景。只描写次日人物、地点与生活后果，避免总结、教训或复述点名过程。尊重不可变事实和人物各自知道的事，禁止揭露幸存者姓名，不得擅自判赔、补完旧案或指定更多死者。title 为章名，afterword 为120到220字有细节和对白的正文，witness 必须逐字复制 people 数组中一位人物的完整姓名，consequence 为该人物后来作出的具体选择，evidence 为所据 events 中的1至3个原始编号字符串（如 E1）。只输出指定 JSON。'
 const focus=input.people[0].name
 const constraint='本卷的视角人物是'+focus+'。witness 只填此姓名。正文要写到'+focus.split('·')[0]+'本人，consequence 必须以“'+focus+'”起头。events 里的事都已真实发生。由人物的职业、愿望和已知事实出发，写一件今天才第一次发生的小事，后果需对本人有意义，使用肯定句。'
 const {url,model}=localConfig()
 const constrained=structuredClone(format)
 constrained.properties.witness.enum=[focus]
 constrained.properties.evidence.items.enum=input.events.map(e=>e.id)
 const signal=AbortSignal.timeout(100000)
 let correction=''
 for(let i=0;i<2;i++){
  const res=await send(url,{method:'POST',redirect:'error',headers:{'content-type':'application/json'},signal,
   body:JSON.stringify({model,stream:false,think:false,format:constrained,keep_alive:'60s',options:{num_ctx:8192,num_predict:900,temperature:i===0?.73:.47},messages:[{role:'system',content:rules+constraint+correction},{role:'user',content:JSON.stringify(input)}]})})
  if(!res.ok)throw Error('本地模型服务 HTTP '+res.status)
  const result=await res.json()
  try{
   if(result.done_reason==='length')throw Error('文字未完成')
   return {...validate(input,JSON.parse(result.message.content)),model,route:w.verdict.route}
  }catch(e){
   if(i===1)throw e
   correction='重新构思。场景限定在家中饭桌旁。只写'+focus+'亲手做的一件新事情，100至150字，不要回顾前情，姓名与编号必须精确。'
  }
 }
}
