import {DatabaseSync} from 'node:sqlite'
import {editionId,openEdition} from './volume.mjs'
import {protectBackend} from './access.mjs'
import {probeSavant} from './subq.mjs'
import {existsSync,mkdirSync} from 'node:fs'
import express from 'express'
import {z} from 'zod'
import {refreshCastText} from './citizens.mjs'
import {create,command,expose} from './simulation.mjs'
import {localReply,languages} from './conversation.mjs'
import {sessions,slotName} from './session.mjs'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
// A separate port keeps earlier windows alive while a player tries the new build.
const test=process.argv.includes('--east-test')
const watch=process.argv.includes('--watch09')
const shared=watch&&process.argv.includes('--margin-4')
const study=watch&&(shared||process.argv.includes('--margin-lab'))
const town=watch||process.argv.includes('--town')
const port=watch?(test?47929:shared?47847:study?47844:47843):test?47836:town?47841:47840
const speak=!test||process.argv.includes('--dialogue-local-test')?localReply:undefined
if(!test&&!watch&&existsSync(root+'.env'))process.loadEnvFile(root+'.env')
const data=root+'data'
mkdirSync(data,{recursive:true})
const volume=shared&&!test?openEdition(data):null
const db=volume?.db??new DatabaseSync(test?':memory:':data+(study?'/greyhaven-margin.db':watch?'/greyhaven-watch-091.db':town?'/greyhaven-town.db':'/greyhaven-v2.db'))
db.exec('CREATE TABLE IF NOT EXISTS timeline(slot TEXT,revision INTEGER,content TEXT,PRIMARY KEY(slot,revision))')
const latest=db.prepare('SELECT revision,content FROM timeline WHERE slot=? ORDER BY revision DESC LIMIT 1')
const insert=db.prepare('INSERT INTO timeline VALUES (?,?,?)')
const query=z.discriminatedUnion('type',[
 z.object({type:z.literal('go'),where:z.enum(['desk','east','post','pier'])}),
 z.object({type:z.literal('talk'),id:z.string().max(32),text:z.string().trim().min(1).max(180),
  free:z.boolean().optional(),lang:z.enum(Object.keys(languages)).optional()}),
 z.object({type:z.literal('respond'),eventId:z.string().max(100),choice:z.enum(['listen','defer','decline','check'])}),
 ...['confirm','cancel'].map(type=>z.object({type:z.literal(type),id:z.string().max(32),token:z.string().uuid()})),
 z.object({type:z.literal('advance'),choice:z.number().int().min(0).max(1)}),
 ...['ending','restart','subq'].map(type=>z.object({type:z.literal(type)}))
])
const app=express()
const access=shared&&!test&&process.argv.includes('--managed')?
 protectBackend(app,{id:editionId(root),port,probe:key=>probeSavant(key,undefined,true)}):null
app.use(express.json({limit:'5kb'}))
app.use((err,req,res,next)=>res.sendStatus(400))
const active=new Set()
const drafts=new Map()
app.get('/ready',(_,res)=>res.set('X-Greyhaven-Install',editionId(root)).send(watch?(test?'greyhaven-watch-test':shared?'greyhaven-native-margin-4':study?'greyhaven-native-margin':'greyhaven-native-091'):test?'greyhaven-east-test':town?'greyhaven-native-08':'greyhaven-native-07'))
// Only the isolated test server can simulate a successful model-list response.
// Test /world routes still reject all remote and epilogue commands.
const gate=sessions(test?async()=>process.argv.includes('--entry-online')?'ready':'missing':undefined)
app.post('/entry',async(req,res)=>{
 if(req.headers.host!=='127.0.0.1:'+port||req.headers.origin)return res.sendStatus(403)
 if(test&&!String(req.body?.slot).startsWith('test_'))return res.sendStatus(403)
 const step=await gate.enter(req.body)
 res.set('Cache-Control','no-store').status(step.status==='invalid'?400:200).json(step)
})
if(town){
 const {attachTown}=await import('./town-service.mjs')
 const rules=watch?await import('./watch.mjs'):null
 if(watch&&!test&&!study&&!latest.get('watch_book')&&existsSync(data+'/greyhaven-watch.db')){
  const source=new DatabaseSync(data+'/greyhaven-watch.db',{readOnly:true})
  try{rules.importBook(source,insert)}finally{source.close()}
 }
 const onEmpty=volume&&process.argv.includes('--auto-stop')?()=>server.close(()=>db.close()):null
 const owns=attachTown(app,{db,latest,insert,port,gate,test,speak,query,rules,volume,onEmpty})
 access?.(owns,gate)
 if(watch&&(shared||test)){
  const {attachContinuation}=await import('./continuation/service.mjs')
  attachContinuation(app,{db,latest,port,gate,test,owns,volume})
 }
}else app.post('/world',async(req,res)=>{
 if(req.headers.host!=='127.0.0.1:'+port||req.headers.origin)return res.sendStatus(403)
 const body=z.object({slot:slotName,revision:z.number().int().optional(),cmd:query.optional(),grant:z.string().uuid().optional()}).safeParse(req.body)
 if(!body.success)return res.status(400).json({error:'命令格式有误。'})
 const {slot,revision,cmd}=body.data
 if(cmd?.type==='subq'&&!gate.permits(slot,body.data.grant))return res.sendStatus(403)
 if(test&&(!slot.startsWith('test_')||['ending','subq'].includes(cmd?.type)))return res.sendStatus(403)
 if(active.has(slot))return res.status(409).json({error:'正在结算，请稍后。'})
 active.add(slot)
 try{
  let row=latest.get(slot)
  if(!row){insert.run(slot,0,JSON.stringify(create()));row=latest.get(slot)}
  const w=JSON.parse(row.content)
  refreshCastText(w)
  w.act.live=false
  w.verifiedBy??=[]
  let game=w,rev=row.revision
  // A load, revision conflict or unrelated command invalidates a pending draft.
  const prior=drafts.get(slot)
  drafts.delete(slot)
  if(cmd&&rev===revision){
   if(prior?.revision===rev&&['confirm','cancel'].includes(cmd.type))w.suggestion=prior.draft
   game=await command(w,cmd,speak)
   insert.run(slot,++rev,JSON.stringify(game))
   if(game.suggestion)drafts.set(slot,{revision:rev,draft:game.suggestion})
  }
  res.json({...expose(game),revision:rev,conflict:Boolean(cmd&&revision!==row.revision)})
 }catch(e){
  res.status(422).json({error:cmd?.type==='ending'?'本地模型没有交回可核实的终章。方向和存档已保留，可重试。':e.message})
  console.error(e.message)
 }finally{active.delete(slot)}
})
const server=app.listen(port,'127.0.0.1',error=>{
 if(error)throw error
 console.log('Greyhaven '+(shared?'0.13.0':watch?'0.9.1':town?'0.8':'0.7')+' • http://127.0.0.1:'+port+'/ready')
})
