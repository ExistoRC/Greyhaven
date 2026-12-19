import {randomUUID} from 'node:crypto'
import {z} from 'zod'
import {configured} from '../savant.mjs'
import {derive} from './bridge.mjs'
import {shelf} from './store.mjs'
import {liveLead,localLead,relevant} from './director.mjs'
import {readCopy} from './copy.mjs'
import {start,present,step} from './engine.mjs'

const num=z.number().int().safe().nonnegative()
const request=z.object({
 slot:z.string().regex(/^(?:test_)?margin_v4(?:_council[ABC])?$/),
 window:z.string().regex(/^[a-zA-Z0-9_-]{8,80}$/),parent:num,
 rev:num.optional(),sample:z.enum(['','public','private','echo']).default(''),
 op:z.enum(['open','save','load','undo','ask','live','act']),
 lang:z.enum(['zh-Hans','en']).default('zh-Hans'),
 value:z.string().max(120).default(''),grant:z.string().uuid().optional()
}).strict()
const check=(x,s)=>{if(!x)throw Error(s)}
const exemplars=new Map()
async function base(latest,m){
 const row=latest.get(m.slot)
 check(row&&row.revision===m.parent,'首卷有更新，请从卷首重新进入。')
 if(!m.sample)return derive(m.slot,JSON.parse(row.content))
 if(!exemplars.has(m.sample)){
  const {fixture}=await import('../../experiments/continuation/fixtures.mjs')
  const sample=await fixture(m.sample,'test_margin_v4')
  exemplars.set(m.sample,derive('test_margin_v4',sample).seed)
 }
 return {key:'sample:v1:'+m.slot+':'+m.sample,seed:structuredClone(exemplars.get(m.sample))}
}
// Offers are short-lived capabilities. A menu ID cannot be guessed to bypass
// a required introduction. Never save the prompt, the grant or the raw reply.
const offerFor=(v,pick,token,lang)=>{
 const o=v.offers.find(o=>o.id===pick.choice)
 check(o,'来件不符合当日的办事条件。')
 return {id:o.id,title:o.title,text:pick.aside?(lang==='en'?'In the margin  ':'页边一问  ')+pick.aside+'\n'+o.text:o.text,action:{...o.action,id:token}}
}
export function attachContinuation(app,{db,port,latest,test,owns,gate,volume,remote=liveLead,enabled=configured}){
 const books=shelf(db),copy=readCopy()
 const pending=new Map(),busy=new Set(),opened=new Map()
 app.post('/month',async(req,res)=>{
  const valid=request.safeParse(req.body)
  if(req.headers.host!=='127.0.0.1:'+port||req.headers.origin)return res.sendStatus(403)
  if(!valid.success)return res.status(400).json({error:'续卷请求格式有误。'})
  const m=valid.data,paid=m.op==='live'
  if(test!==m.slot.startsWith('test_')||!owns(m.slot,m.window))return res.sendStatus(403)
  if(paid&&(test||!enabled()||!gate.permits(m.slot,m.grant,'continuation')))return res.sendStatus(403)
  res.set('Cache-Control','no-store')
  if(busy.has(m.slot))return res.status(409).json({error:'本卷正在结算，请稍后重读。'})
  busy.add(m.slot)
  try{
   const {key,seed}=await base(latest,m)
   const stillHere=()=>check(owns(m.slot,m.window)&&latest.get(m.slot)?.revision===m.parent,'原卷已切换。请从卷首重新进入。')
   stillHere()
   const locked=opened.get(m.slot)
   if(m.op!=='open')check(locked?.key===key&&locked.window===m.window&&locked.parent===m.parent,'书页已切换，请重新打开续卷。')
   let row=m.op==='open'?books.open(key,start(seed,copy)):books.read(key)
   const available=!test&&enabled()
   const respond=(notice='',proposal=null,code=200)=>{
    const v=present(row.state,copy)
    const {day,date,time,title,scene,question,actions,stats,journal,ending,route}=v
    const receipt=row.state.feedback
    const report=receipt&&!ending?receipt+'\n'+scene:scene
    const out={day,date,time,title,scene:report,question,actions,stats,journal:[...journal],ending,route,notice,
     sample:m.sample,available,model:proposal?.pick?.model??'',rev:row.rev,canLoad:row.canLoad,canUndo:row.canUndo,saveDay:row.saveDay}
    if(proposal)out.offer=offerFor(v,proposal.pick,proposal.token,m.lang)
    for(const a of row.state.acceptedLeads??[])out.journal.push('第'+a.day+'日 · '+a.title+'（'+a.via+'）')
    return res.status(code).json({month:out})
   }
   if(m.op==='open'){
    opened.set(m.slot,{key,window:m.window,parent:m.parent})
    pending.delete(m.slot)
    return respond(m.sample?'这是独立样卷。选择会保存在这份样卷中。':'')
   }
   if(m.rev!==row.rev)return respond('进度已更新。已重读最新一页，上一笔没有再执行。',null,409)
   if(m.op==='save'||m.op==='load'||m.op==='undo'){
    row=books[m.op](key,row.rev)
    pending.delete(m.slot)
    let notice={save:'已手动保存。',load:'已读取手动存档。',undo:'已回到上一步。'}[m.op]
    if(m.op==='save'&&volume&&!volume.checkpoint())notice+='本机独立备份未更新。'
    return respond(notice)
   }
   check(!row.state.ending,'这份续卷已结案。如需改选，请回到上一步。')
   const v=present(row.state,copy)
   if(m.op==='ask'||paid){
    pending.delete(m.slot)
    const text=m.value.trim()
    if(!v.offers.length||!relevant(text,v))return respond('没有找到合适的来件。请只写与案情有关的内容，勿附个人资料。')
    const pick=paid?await remote(row.state,v,text,undefined,m.lang):localLead(v,text)
    stillHere()
    if(!pick.choice)return respond(pick.notice)
    const proposal={key,window:m.window,rev:row.rev,pick,paid,token:randomUUID()}
    offerFor(v,pick,proposal.token,m.lang)
    pending.set(m.slot,proposal)
    return respond(pick.notice,proposal)
   }
   let action=m.value,via=null
   if(!v.actions.some(a=>a.id===action)){
    const p=pending.get(m.slot)
    check(p&&p.key===key&&p.rev===row.rev&&p.window===m.window&&p.token===action,'此提议已失效，请重新查看当日来件。')
    const o=v.offers.find(x=>x.id===p.pick.choice)
    check(o,'时辰已过，来件无法再办理。')
    action=o.action.id
    via={day:v.day,title:o.title,via:p.paid?'Savant 核读'+(p.pick.source?' · '+p.pick.source:''):'本地比对'}
   }
   const next=step(row.state,action,copy)
   const letters=next.journal.slice(0,next.journal.length-row.state.journal.length)
   // Keep the result and the most recent reply in view. The full delivery
   // sequence, including missed windows, remains in the journal.
   const plain=line=>line.replace(/^11月\d+日 \d\d:\d\d[　 ]/,'')
   const outcomes=letters.filter(x=>!x.includes('轮值簿 · '))
   const same=outcomes.find(x=>x.startsWith(v.date+' '))
   const other=outcomes.find(x=>x!==same&&!x.startsWith(v.date+' '))
   const letter=other?plain(other):''
   next.feedback=[same?'回执　'+plain(same):'',letter.startsWith('隔日复信 · ')?letter:(letter?'来信　'+letter:'')].filter(Boolean).join('\n')
   if(via)next.acceptedLeads=[...(row.state.acceptedLeads??[]),via]
   row=books.commit(key,row.rev,next)
   pending.delete(m.slot)
   return respond()
  }catch(e){
   const info=typeof e?.message==='string'&&/^[\p{Script=Han}，。、；：！「」 ·0-9]{2,90}$/u.test(e.message)
   return res.status(422).json({error:(info?e.message:'续卷暂时无法办理，请重新读卷。')+(paid?' 请求可能已计费，未自动重试。':'')})
  }finally{busy.delete(m.slot)}
 })
}
