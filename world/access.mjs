// One local backend per installation. No API key in command lines, save files,
// game snapshots or HTTP responses. Saved secrets use Windows CurrentUser DPAPI.
import {randomBytes,createHash} from 'node:crypto'
import {readFileSync,mkdirSync,writeFileSync,renameSync,unlinkSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {compatibleManager} from './compatible.mjs'

const hash=s=>createHash('sha256').update(s).digest('hex')
const valid=s=>typeof s==='string'&&/^[!-~]{12,512}$/.test(s)
const directory=()=>join(process.env.LOCALAPPDATA||homedir(),'Manflux','Greyhaven')
const ticket=id=>join(directory(),id+'.session')
export function readTicket(id){
 try{
  const value=readFileSync(ticket(id),'utf8')
  return /^[a-f0-9]{64}$/.test(value)?value:''
 }catch{return ''}
}
export function issueTicket(id){
 const secret=randomBytes(32).toString('hex')
 mkdirSync(directory(),{recursive:true})
 const name=ticket(id)
 const tmp=name+'.'+process.pid+'.tmp'
 writeFileSync(tmp,secret,{mode:0o600,flag:'wx'})
 renameSync(tmp,name)
 process.once('exit',()=>{try{if(readTicket(id)===secret)unlinkSync(name)}catch{}})
 return secret
}
function dpapi(data,protect){
 if(process.platform!=='win32'||!process.env.SystemRoot)throw Error('Windows required')
 const method=protect?'Protect':'Unprotect'
 const code="$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;"+
  '$b=[Convert]::FromBase64String([Console]::In.ReadToEnd());'+
  '$r=[System.Security.Cryptography.ProtectedData]::'+method+'($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser);'+
  '[Console]::Out.Write([Convert]::ToBase64String($r))'
 const env={SystemRoot:process.env.SystemRoot,WINDIR:process.env.SystemRoot,TEMP:process.env.TEMP,TMP:process.env.TMP,USERPROFILE:process.env.USERPROFILE,LOCALAPPDATA:process.env.LOCALAPPDATA,APPDATA:process.env.APPDATA}
 const p=spawnSync(join(env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),
  ['-NoProfile','-NoLogo','-NonInteractive','-Command',code],
  {env,input:data.toString('base64'),windowsHide:true,timeout:6500,maxBuffer:16384})
 if(p.status!==0||!p.stdout?.length)throw Error('DPAPI unavailable')
 return Buffer.from(p.stdout.toString().trim(),'base64')
}
export function vault(id,dir=directory()){
 const path=join(dir,id+'.dpapi')
 return {
  read(){
   let bytes
   try{bytes=readFileSync(path)}catch(e){if(e.code==='ENOENT')return '';throw e}
   if(bytes.length>8192)throw Error('Invalid local entry')
   const value=dpapi(bytes,false).toString()
   if(!valid(value))throw Error('Invalid local entry')
   return value
  },
  save(value){
   const bytes=dpapi(Buffer.from(value),true)
   if(!bytes.length||bytes.length>8192)throw Error('Storage error')
   mkdirSync(dir,{recursive:true})
   const tmp=path+'.'+randomBytes(8).toString('hex')
   writeFileSync(tmp,bytes,{mode:0o600,flag:'wx'})
   try{renameSync(tmp,path)}catch(e){try{unlinkSync(tmp)}catch{}throw e}
  },
  clear(){try{unlinkSync(path)}catch(e){if(e.code!=='ENOENT')throw e}}
 }
}

// Managed releases don't silently switch to a legacy .env after clearing.
let current
export function activeKey(fallback){
 return current?current():process.env.SUBQ_API_KEY?.trim()||fallback?.()||''
}
function validRequest(raw){
 return raw&&typeof raw==='object'&&Object.keys(raw).every(k=>['slot','window','op','value'].includes(k))&&
  typeof raw.slot==='string'&&/^[\w-]{1,64}$/.test(raw.slot)&&typeof raw.window==='string'&&/^[\w-]{8,80}$/.test(raw.window)&&
  ['status','test','use','save','clear'].includes(raw.op)&&
  (raw.value===undefined||(['test','use','save'].includes(raw.op)&&valid(raw.value)))
}
export function accessManager({store,probe,env=process.env.SUBQ_API_KEY?.trim()||''}){
 let saved='',session='',damaged=false,busy=false,disabled=false
 try{saved=store.read()}catch{damaged=true}
 const key=()=>disabled?'':session||saved||env
 const status=code=>({code,available:!!key(),saved:!!saved||damaged,
  source:disabled?'none':session?'session':saved?'saved':env?'env':'none',external:!!env,damaged})
 return {key,status,async run(raw,owns,changed){
  if(!validRequest(raw))return status('invalid')
  const {slot,window,op,value}=raw
  if(!owns(slot,window))return status('closed')
  if(busy)return status('busy')
  if(op==='status')return status('status')
  if(op==='clear'){
   try{store.clear()}catch{return status('storage')}
   session=saved=''
   damaged=false
   disabled=true
   changed()
   return status('cleared')
  }
  const candidate=value||key()
  if(!valid(candidate)||(!value&&op!=='test'))return status('invalid')
  busy=true
  try{
   if(await probe(candidate)!=='ready')return status('failed')
   if(!owns(slot,window))return status('closed')
   if(op==='test')return status('tested')
   if(op==='save'){
    try{store.save(candidate)}catch{return status('storage')}
    saved=candidate
    damaged=false
    session=''
   }else session=candidate
   disabled=false
   changed()
   return status(op==='save'?'saved':'using')
  }catch{return status('failed')}finally{busy=false}
 }}
}
export function protectBackend(app,{id,port,probe}){
 const secret=issueTicket(id)
 const client=hash('client:'+secret),proof=hash('server:'+secret)
 const manager=accessManager({store:vault(id),probe})
 current=manager.key
 app.use((req,res,next)=>{
  if(req.method==='GET'&&req.path==='/ready')return next()
  if(req.method!=='POST'||req.headers.host!=='127.0.0.1:'+port||req.headers.origin||
   req.headers['x-greyhaven-client']!==client||!req.is('application/json'))return res.sendStatus(403)
  next()
 })
 return (owns,gate)=>{
  const alternative=compatibleManager()
  let changing=false
  for(const path of ['/access','/compatible'])app.post(path,async(req,res)=>{
   const reply=data=>res.set('Cache-Control','no-store').json({...data,proof})
   if(changing)return reply({code:'busy'})
   changing=true
   try{
    const isAlt=path==='/compatible'
    const result=await (isAlt?alternative:manager).run(req.body,owns,remote=>{
     if(!isAlt)alternative.reset()
     gate.reset()
     owns.refreshAccess(remote)
    })
    reply({...result,profile:alternative.status().profile,subq:!!manager.key()})
   }finally{changing=false}
  })
 }
}

