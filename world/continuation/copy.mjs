// Optional narrative patches are plain text, never actions or model instructions.
import {readFileSync,existsSync} from 'node:fs'
import {z} from 'zod'

const text=(min,max)=>z.string().refine(t=>{
 const n=Array.from(t).length
 return n>=min&&n<=max&&t===t.trim()&&!/[\p{Cc}\p{Cf}<>{}$#*\x60]|https?:|sk-[\w-]{8,}|[A-Z]:[\\/]/iu.test(t)
},'字数不符或含换行、占位符、链接等非正文')
const entry=z.object({day:z.number().int().min(4).max(30),title:text(2,16),scene:text(45,180),question:text(8,60)}).strict()
const keyed=(keys,n,m)=>z.object(Object.fromEntries(keys.split(' ').map(k=>[k,text(n,m)]))).strict()
const opening=keyed('public private echo',60,180).superRefine(({private:p,echo:e},ctx)=>{
 if(/爱德华|格雷|Edward|Grey\b/i.test(p+e))ctx.addIssue({code:'custom',message:'闭门或未应卷不可泄露姓名'})
})
const endings=keyed('official society cult morrow ordinary refusal death',80,220)
const ranges={'days04-09.json':[4,9],'days10-18.json':[10,18],'days19-27.json':[19,27],'days28-30.json':[28,30]}
export const filenames=['opening.json',...Object.keys(ranges),'endings.json']
function valid(schema,o,label){
 const r=schema.safeParse(o)
 if(!r.success)throw Error(label+' '+r.error.issues.map(i=>i.path.join('.')+' '+i.message).join(' / '))
 return r.data
}
export function assemble(files){
 const out={days:{}}
 const titles=new Set()
 for(const [name,value] of Object.entries(files)){
  if(!filenames.includes(name))throw Error('未知稿件 '+name)
  if(name==='opening.json'||name==='endings.json'){
   const key=name.split('.')[0]
   out[key]=valid(key==='opening'?opening:endings,value,name)
   continue
  }
  const [first,last]=ranges[name]
  const lines=valid(z.array(entry).length(last-first+1),value,name)
  for(const row of lines){
   if(row.day<first||row.day>last||out.days[row.day]||titles.has(row.title))throw Error('日号或标题冲突 '+name+' '+row.day)
   if(/爱德华|格雷|Edward|Grey\b/i.test(row.title+row.scene+row.question))throw Error('共用日历不可泄名 '+row.day)
   titles.add(row.title)
   out.days[row.day]=row
  }
 }
 return out
}
export function readCopy(){
 const path=new URL('./approved.json',import.meta.url)
 if(!existsSync(path))return {}
 try{return assemble(JSON.parse(readFileSync(path,'utf8')))}
 catch{console.warn('续篇修稿未通过检查，已使用原稿。');return {}}
}
