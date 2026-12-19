// Single synthetic trial. Default mode prints the plan. No player database.
import {fixture} from './fixtures.mjs'
import {derive} from '../../world/continuation/bridge.mjs'
import {start,present,step} from '../../world/continuation/engine.mjs'
import {makeRequest,liveLead} from '../../world/continuation/director.mjs'
import {pathAt} from '../../world/continuation/neighbours.mjs'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'

const args=process.argv.slice(2)
if(args.length>1||args.length===1&&!['--verify','--send'].includes(args[0]))
 throw Error('Choose exactly one mode or omit flags for an offline preview.')
const [mode]=args
const question='诺拉担心公开工号。请优先查一条能把匿名补薪条送到温妮手里的熟人路线，谁能转交？'
const {seed}=derive('test_margin_v4',await fixture('private'))
const state=start(seed),v=present(state)
const packet=makeRequest(state,v,question)
const proof={case:seed.route,day:state.day,bytes:Buffer.byteLength(packet.body),hash:packet.hash}
if(/爱德华|edward|CHAT_MUST|branchId|test_margin|[A-Za-z]:[\\/]|https?:|r013转交/i.test(packet.body))throw Error('Unapproved synthetic content')
if(mode==='--verify'){
 // Use the bundled summary alone. The transport and model response cannot be
 // authenticated from a local receipt. Replay only the recorded game choice.
 const receipt=JSON.parse(readFileSync(new URL('./receipt.json',import.meta.url),'utf8'))
 const fields='case day bytes hash model input output status http ms sent verified choice source checkedQuestion action dayAfter receivedReply'.split(' ')
 if(!receipt||Object.keys(receipt).length!==fields.length||!fields.every(k=>Object.hasOwn(receipt,k))||
    receipt.model!=='subq-savant-latest'||receipt.status!=='completed'||receipt.http!==200||
    !['input','output','ms'].every(k=>Number.isSafeInteger(receipt[k])&&receipt[k]>0)||
    !['sent','verified','checkedQuestion','receivedReply'].every(k=>receipt[k]===true))
  throw Error('Unexpected receipt format or incomplete recorded result.')
 if(!Object.entries(proof).every(([k,x])=>receipt[k]===x))
  throw Error('The built-in fixture no longer matches the recorded request.')
 const path=pathAt(state)
 const proposal=v.offers.find(p=>p.id===receipt.choice)
 if(!path||path.from!=='nora'||path.to!=='carter'||!proposal||proposal.id!=='via-'+path.index||
    proposal.action.id!==proposal.id||proposal.action.label!==receipt.action||
    typeof receipt.source!=='string'||!Object.hasOwn(packet.facts,receipt.source))
  throw Error('The recorded relay or source is unavailable.')
 const next=step(state,proposal.action.id)
 const replies=s=>s.journal.filter(t=>t.includes('隔日复信'))
 const arrived=replies(next)
 if(next.day!==state.day+1||next.day!==receipt.dayAfter||next.history.at(-1)?.id!==proposal.id||
    pathAt(next)||arrived.length!==1||!arrived[0].endsWith('隔日复信 · '+path.reply)||
    replies(state).length||replies(step(state,'wait')).length)
  throw Error('The next-day reply did not match the recorded errand.')
 Object.assign(proof,{mode:'offline',choice:proposal.id,source:receipt.source,dayAfter:next.day,receivedReply:true})
}else if(mode==='--send'){
 const {submit}=await import('../../world/subq-transport.mjs')
 const out=new URL('../../outputs/month-probe.json',import.meta.url)
 if(existsSync(out))throw Error('Trial already recorded. No further call made.')
 if(!process.env.SUBQ_API_KEY?.trim())throw Error('Missing backend environment variable')
 mkdirSync(new URL('../../outputs/',import.meta.url),{recursive:true})
 let posted=false
 const answer=await liveLead(state,v,question,async(body,options)=>{
  if(posted||body!==packet.body)throw Error('Packet changed or already sent')
  posted=true
  const result=await submit(body,options)
  const {model,input,output,status,http,ms,sent}=result
  Object.assign(proof,{model,input,output,status,http,ms,sent})
  return result
 })
 const proposal=v.offers.find(p=>p.id===answer.choice)
 proof.verified=!!proposal
 if(proposal){
  const next=step(state,proposal.action.id)
  Object.assign(proof,{choice:proposal.id,source:answer.source,checkedQuestion:!!answer.aside,
   action:proposal.action.label,dayAfter:next.day,receivedReply:next.journal.some(t=>t.includes('隔日复信'))})
 }
 writeFileSync(out,JSON.stringify(proof,null,2)+'\n',{flag:'wx'})
 if(!proposal)process.exitCode=1
}
console.log(JSON.stringify(proof))
