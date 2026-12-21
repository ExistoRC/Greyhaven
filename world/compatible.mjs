// Opt-in Chat Completions for short, role-scoped turns only. A compatible
// endpoint is never given the Savant key, archives, database or save paths.
const local=new Set(['localhost','127.0.0.1','[::1]'])
const bounded=s=>typeof s==='string'&&s.trim()===s&&!/[\x00-\x20\x7f]/.test(s)
const secret=s=>/sk-[\w-]{8,}|bearer\s|api[_-]?key=/i.test(s)
export function endpoint(raw){
 const {base,model,value=''}=raw
 if(!bounded(base)||base.length>512||/[?#@\\]/.test(base)||secret(base)||
   !bounded(model)||!model||model.length>120||secret(model)||!/^[-\w.:/+@]+$/.test(model)||
   !/^[!-~]{0,512}$/.test(value))throw Error('invalid')
 const url=new URL(base)
 if(url.username||url.password||!url.hostname||url.protocol!=='https:'&&!(url.protocol==='http:'&&local.has(url.hostname)))throw Error('invalid')
 if(!local.has(url.hostname)&&!value)throw Error('invalid')
 const prefix=url.pathname.replace(/\/+$/,'')
 url.pathname=prefix.endsWith('/chat/completions')?prefix:prefix+'/chat/completions'
 return {url:url.href,model,value,host:url.host}
}
async function complete(conf,messages,probe,stop,send){
 const headers={'Content-Type':'application/json','Accept':'application/json'}
 if(conf.value)headers.Authorization='Bearer '+conf.value
 const timeout=AbortSignal.timeout(probe?18000:57000)
 const response=await send(conf.url,{method:'POST',headers,redirect:'error',
  signal:stop?AbortSignal.any([timeout,stop]):timeout,
  body:JSON.stringify({model:conf.model,stream:false,messages,max_tokens:probe?96:1536})})
 if(!response.ok||!response.body||Number(response.headers.get('content-length'))>524288){await response.body?.cancel();throw Error('failed')}
 let size=0
 const chunks=[]
 for await(const part of response.body){
  size+=part.length
  if(size>524288)throw Error('failed')
  chunks.push(part)
 }
 const text=JSON.parse(Buffer.concat(chunks).toString('utf8'))?.choices?.[0]?.message?.content
 if(typeof text!=='string'||!text.trim()||(conf.value&&text.includes(conf.value)))throw Error('failed')
 return text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1')
}
export function compatibleProvider(conf,send=fetch){
 const probe=async()=>{
  const text=await complete(conf,[{role:'user',content:'Return only this JSON object, without explanation: {"choice":"ok"}'}],true,null,send)
  const json=JSON.parse(text)
  return json?.choice==='ok'
 }
 const call=async(packet,stop)=>{
  try{
   const {requestBody,sensitive}=await import('./savant.mjs')
   const {messages,response_format}=JSON.parse(requestBody(packet))
   messages[0].content+='\nOutput only one JSON object matching this schema. No markdown, thinking or other text. '+JSON.stringify(response_format.json_schema.schema)
   const answer=JSON.parse(await complete(conf,messages,false,stop,send))
   const talk=packet.kind==='talk'
   if(typeof answer?.choice==='string'&&Object.hasOwn(packet.choices,answer.choice)&&
     (!talk||typeof answer.reply==='string'&&answer.reply.trim()&&!sensitive(answer.reply)))
    return {answer:{choice:answer.choice,...(talk?{reply:answer.reply}:{})}}
  }catch{}
  return {answer:null}
 }
 call.profile={host:conf.host,model:conf.model}
 return {probe,call}
}
export function compatibleManager({send=fetch}={}){
 let active=null,busy=false
 const status=code=>({code,profile:active?.profile??null})
 return {status,reset(){active=null},async run(raw,owns,changed){
  if(!raw||typeof raw!=='object'||Object.keys(raw).some(k=>!['slot','window','op','value','base','model'].includes(k))||
   typeof raw.slot!=='string'||typeof raw.window!=='string'||!['status','default','use','test'].includes(raw.op))return status('invalid')
  const {slot,window,op}=raw
  if(!owns(slot,window))return status('closed')
  if(busy)return status('busy')
  if(op==='status')return status('status')
  if(op==='default'){active=null;changed(null);return status('default')}
  let config
  try{config=endpoint(raw)}catch{return status('invalid')}
  busy=true
  try{
   const adapter=compatibleProvider(config,send)
   if(!await adapter.probe())return status('failed')
   if(!owns(slot,window))return status('closed')
   if(op==='test')return status('tested')
   active=adapter.call
   changed(active)
   return status('using')
  }catch{return status('failed')}finally{busy=false}
 }}
}
