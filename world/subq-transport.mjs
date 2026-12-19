// Fixed host and no redirects. A handshake can be reattempted, a dispatched POST cannot.
import {Agent,request} from 'node:https'
import {lookup} from 'node:dns/promises'
import {connect} from 'node:tls'
import {createHash} from 'node:crypto'
import {activeKey} from './access.mjs'
const host='api.subq.ai'
export const model='subq-savant-latest'
export const fingerprint=data=>createHash('sha256').update(data).digest('hex')
async function socketFor(signal){
 const addresses=await lookup(host,{all:true})
 for(let i=0;i<4;i++){
  signal.throwIfAborted()
  let winner
  const opened=[]
  try{
   winner=await Promise.any(addresses.map(({address})=>new Promise((resolve,reject)=>{
    const s=connect({host:address,port:443,servername:host,rejectUnauthorized:true,ALPNProtocols:['http/1.1'],signal})
    opened.push(s)
    s.once('error',reject)
    s.setTimeout(9500,()=>s.destroy(new Error('TLS timeout')))
    s.once('secureConnect',()=>{s.setTimeout(0);resolve(s)})
   })))
   return winner
  }catch(e){
   if(i===3)throw e
  }finally{for(const s of opened)if(s!==winner)s.destroy()}
 }
}
export async function submit(body,{chat=false,stop,timeoutMs=180000}={}){
 const key=activeKey()
 if(!key||body.includes(key)||/sk-proj-|authorization:\s*bearer/i.test(body))throw Error('Project credentials missing or invalid request')
 const signal=AbortSignal.any([AbortSignal.timeout(timeoutMs),...(stop?[stop]:[])]),start=performance.now(),elapsed=()=>Math.round(performance.now()-start)
 const meta={startUTC:new Date().toISOString(),hash:fingerprint(body),sent:false,model:null,http:null,status:'error',raw:''}
 let socket,agent
 try{
  socket=await socketFor(signal)
  meta.tlsMs=elapsed()
  agent=new Agent({keepAlive:false,maxSockets:1})
  agent.createConnection=()=>socket
  const obj=await new Promise((resolve,reject)=>{
   const req=request('https://api.subq.ai/v1/'+(chat?'chat/completions':'responses'),{agent,method:'POST',signal,
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}
   },res=>{
    meta.headersMs=elapsed()
    meta.http=res.statusCode
    const chunks=[]
    let size=0
    res.on('data',c=>{if((size+=c.length)>4194304)return res.destroy(new Error('Oversized response'));meta.bodyMs??=elapsed();chunks.push(c)})
    res.on('error',reject)
    res.on('end',()=>{
     try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))}
     catch{reject(new Error('Invalid endpoint response'))}
    })
   })
   req.once('finish',()=>{meta.sent=true})
   req.once('error',reject)
   req.end(body)
  })
  const clean=s=>typeof s==='string'?s.replaceAll(key,'[redacted]').replace(/sk-[a-zA-Z0-9_-]+/g,'[redacted]'):''
  const usage=obj.usage
  meta.model=clean(obj.model).slice(0,80)
  if(chat){
   const choice=obj.choices?.[0]
   meta.status=meta.http===200&&choice?.finish_reason==='stop'?'completed':'error'
   meta.code=clean(obj.error?.code??choice?.finish_reason).slice(0,72)
   meta.input=usage?.prompt_tokens
   meta.output=usage?.completion_tokens
   meta.reasoning=usage?.completion_tokens_details?.reasoning_tokens??null
   meta.raw=clean(choice?.message?.content)
   return meta
  }
  meta.status=meta.http===200&&['completed','incomplete','refused'].includes(obj.status)?obj.status:'error'
  meta.code=clean(obj.error?.code??obj.incomplete_details?.reason).slice(0,72)
  if(usage){
   meta.input=usage.input_tokens
   meta.output=usage.output_tokens
   meta.cached=usage.input_tokens_details?.cached_tokens??null
   meta.reasoning=usage.output_tokens_details?.reasoning_tokens??null
  }
  const parts=(obj.output??[]).filter(o=>o.type==='message').flatMap(o=>o.content??[])
  if(parts.some(p=>p.type==='refusal'))meta.status='refused'
  meta.raw=clean(parts.filter(p=>p.type==='output_text').map(p=>p.text).join('')||obj.output_text)
 }catch(e){
  meta.status=signal.aborted?'timeout':'error'
  meta.code=signal.aborted?'deadline':e.code||e.errors?.[0]?.code||e.name
 }finally{
  agent?.destroy()
  socket?.destroy()
  meta.ms=elapsed()
 }
 return meta
}
