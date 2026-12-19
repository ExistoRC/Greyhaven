import {parseEnv} from 'node:util'
import {readFileSync} from 'node:fs'
import {z} from 'zod'
import {archive,request} from '../server/model.mjs'

// The running service must notice a key added after launch. Never put it in a snapshot.
const inherited=process.env.SUBQ_API_KEY?.trim()
function key(){
 if(inherited)return inherited
 try{return parseEnv(readFileSync(new URL('../.env',import.meta.url),'utf8')).SUBQ_API_KEY?.trim()}
 catch{return ''}
}
// Authenticate without sending a prompt or consuming a generation.
export async function probeSavant(apiKey=key(),send=fetch,council=false){
 if(!apiKey)return 'missing'
 try{
  const response=await send('https://api.subq.ai/v1/models',{
   headers:{Authorization:'Bearer '+apiKey},redirect:'error',signal:AbortSignal.timeout(20000)
  })
  if(!response.ok)return 'failed'
  const {data}=await response.json()
  return Array.isArray(data)&&data.some(m=>council?
   /^subq-savant-(latest|1\.4(?:-\d{4}-\d\d-\d\d)?)$/.test(m?.id):m?.id==='subq-savant-1.4')?'ready':'failed'
 }catch{return 'failed'}
}
const errors={
 400:'请求参数未被接受，请核对官方接口版本。',
 401:'密钥无效或已撤销。请检查 .env 中的 SUBQ_API_KEY。',
 402:'请在控制台查看账户额度和计费状态。',
 403:'当前账号无访问权限，请核对 Savant 预览权限。',
 404:'接口或模型不可用，请核对模型权限。',
 429:'请求受限，请稍后重试并核对账户额度。'
}
const answer=z.object({
 place:z.string(),rate:z.string(),bill:z.string(),check:z.string(),
 pence:z.number().int(),shares:z.number().int()
}).strict()

export async function checkArchive(apiKey=key()){
 if(!apiKey)throw Error('尚未配置 SubQ 密钥。请在灰港目录的 .env 中填写 SUBQ_API_KEY。')
 const start=performance.now()
 const task={
  question:'核对1897年港口扩建用地在1884年10月31日凌晨的井下津贴。一先令等于十二便士。给出原始档案编号：place 为地名合并的报纸，rate 为当年适用的计价规定，bill 为该地块支出原件，check 为后续复核。以整数给出核准总便士 pence 和津贴份数 shares。每个编号只填原件 ID。',
  documents:archive.map(([id,text])=>({id,text}))
 }
 let res
 try{
  res=await request('greyhaven_archive',task,{
   place:{type:'string'},rate:{type:'string'},bill:{type:'string'},check:{type:'string'},
   pence:{type:'integer'},shares:{type:'integer'}
  },apiKey)
 }catch(e){
  if(e.status)throw Error('SubQ HTTP '+e.status+' · '+(errors[e.status]||'服务出错，未采用结果。'))
  if(e.name==='TimeoutError'||e.cause?.code==='UND_ERR_CONNECT_TIMEOUT')throw Error('SubQ 连接或生成超时。请检查网络后再试。')
  if(e instanceof TypeError)throw Error('无法连接 api.subq.ai，请检查网络。')
  throw Error('SubQ 没有返回完整的 JSON，未通过核对。')
 }
 if(res.servedBy!==res.model)throw Error('返回模型与指定的 Savant 版本不符，未采纳。')
 const parsed=answer.safeParse(res.data)
 if(!parsed.success)throw Error('模型输出字段不完整，未采纳。')
 const {place,rate,bill,check,pence,shares}=parsed.data
 const refs=[place,rate,bill,check]
 if(refs.join('|')!=='N-11|R-07|P-08|C-12'||pence!==39||shares!==13)
  throw Error('SubQ 已响应，档案引用或津贴计算未通过核对，未采纳。')
 const tokens=x=>Number.isSafeInteger(x)&&x>0?x:null
 return {model:res.servedBy,refs,pence,shares,documents:archive.length,
  input:tokens(res.usage),output:tokens(res.completion),elapsed:Math.round(performance.now()-start),
  at:new Date().toISOString()}
}
