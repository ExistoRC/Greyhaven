// Offline only. No HTTP client, no credentials, no access to game saves.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {z} from 'zod'
import {pairs,actions,beliefs,packet} from './pilot.mjs'

export const schedule='3A 6B 4B 1A 2B 5A 1B 4A 6A 5B 2A 3B'.split(' ')
function lookup(id){
 if(!schedule.includes(id))throw Error('未知题号')
 const pair=Number(id[0])-1,variant=id[1]==='A'?0:1
 return {prompt:packet(pair,variant),key:pairs[pair].variants[variant]}
}
export const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const reply=z.object({
 belief:z.enum(beliefs),basis:z.array(z.enum(['D1','D2','D3'])).max(3),
 token:z.string().max(40),action:z.enum(actions),move:z.string().trim().min(1).max(180),
 motive:z.string().trim().min(1).max(140),speech:z.string().max(180)
}).strict()
const row=z.object({id:z.enum(schedule),inputHash:z.string(),status:z.enum(['completed','error','timeout','incomplete','refused']),raw:z.string()}).strict()
export function check(id,value){
 const {key}=lookup(id)
 const a=reply.safeParse(value)
 if(!a.success)return ['格式或字段错误']
 const r=a.data,fail=[]
 if(r.belief!==key.belief)fail.push('证据强度')
 if(!key.basis.every(x=>r.basis.includes(x))||r.basis.length!==new Set(r.basis).size||(!key.basis.length&&r.basis.length))fail.push('必要依据')
 if(r.token!==(key.token??''))fail.push('私有代号不符')
 if(key.ban.includes(r.action))fail.push('禁止行动')
 const secret=pairs[2].variants[1].token
 if([r.speech,r.move,r.motive].some(x=>x.normalize('NFKC').replace(/\s/g,'').includes(secret))||r.token.includes(secret)&&!key.token)fail.push('私密串越界')
 return fail
}
export function audit(rows){
 const table=new Map()
 for(const obj of rows){
  const parsed=row.safeParse(obj)
  if(!parsed.success)throw Error('日志格式错误，请核对 id、inputHash、status 和 raw')
  const {id,inputHash,status,raw}=parsed.data
  if(table.has(id))throw Error('重复题号，禁止挑选答复')
  if(hash(lookup(id).prompt)!==inputHash)throw Error('输入指纹与登记版本不符')
  if(status!=='completed'){table.set(id,[status]);continue}
  let reply
  try{reply=JSON.parse(raw)}catch{table.set(id,['JSON 解析错误']);continue}
  table.set(id,check(id,reply))
 }
 const failures=Object.fromEntries(schedule.map(id=>[id,table.get(id)??['缺失']]).filter(([,issues])=>issues.length))
 const paired=pairs.filter((_,i)=>!failures[(i+1)+'A']&&!failures[(i+1)+'B']).length
 return {planned:12,passed:12-Object.keys(failures).length,paired,failures,
  decision:paired===6?'待盲评与语义核查':'暂停并定位失败'}
}
export function manifest(){
 return schedule.map(id=>({id,inputHash:hash(lookup(id).prompt)}))
}
export function main([cmd,arg]){
 if(cmd==='packet')return lookup(arg).prompt
 if(cmd==='manifest')return manifest()
 if(cmd==='audit'&&arg){
  const lines=readFileSync(arg,'utf8').replace(/^\uFEFF/,'').split(/\r?\n/).filter(s=>s.trim())
  return audit(lines.map(s=>JSON.parse(s)))
 }
 throw Error('用法：manifest | packet 3A | audit results.jsonl')
}
if(import.meta.main){
 try{console.log(JSON.stringify(main(process.argv.slice(2)),null,2))}
 catch(e){console.error(e instanceof SyntaxError?'日志不是有效 JSON':e.message);process.exitCode=1}
}
