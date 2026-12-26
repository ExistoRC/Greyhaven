import {randomUUID} from 'node:crypto'
import {lines,menuText} from '../server/voices.mjs'
import {formatTime} from './clock.mjs'
import {MINUTE,nextEvent,quoteAction} from './schedule.mjs'
import {placeOf} from './evolution.mjs'
import {questions} from './simulation.mjs'
import {suggestAction} from './intent.mjs'
import {clean,languages,topicFor} from './conversation.mjs'
import {visitView} from './delivery.mjs'
import {actorContext} from './worldbook.mjs'
import {localFollowUp} from './first-watch/friend-talk.mjs'
import {sensitive} from './savant.mjs'
import {view,command} from './watch.mjs'

const requireHere=ok=>{if(!ok)throw Error('这次谈话已结束。请到对方面前重新询问。')}
const errands=[
 ['wage','愿意替我核实工钱吗？',/工钱|工資|工资|津贴|薪水|薪金|工账|wages?|payroll/i],
 ['thread','能私下查查那根红线吗？',/红线|红绳|紅線|red (?:thread|cord)/i],
 ['bell','帮我问问街坊，谁见过小钟？',/小钟|铜钟|铃铛|小鐘|bell/i]
]
const topics={help:/替班|换班|顶班|代班|替工|cover .*shift/i,quiet:/留.{0,4}[条紙纸便]|便笺|捎.{0,2}信|leave .*note/i,
 promise:/不.{0,4}(?:姓名|名字|名姓|署名)|匿名|只核公账|anonymous/i,repair:/抱歉|对不起|赔罪|sorry/i}
function optionsFor(w,p,q,lang){
 const available=questions(w,p)
 const exact=suggestAction(w,p,q,lang,available)
 const offers={}
 const put=(code,text,min,cmd={type:'talk',id:p.id,text})=>{
  if(min&&w.clock.nowMs+min*MINUTE>=(nextEvent(w.clock)?.atMs??Infinity))return
  offers[code]={label:menuText(text)+(min?' · '+min+' 分钟':' · 当面答复'),cmd,min}
 }
 // A reported or negated request never opens an action, even if the model elects one.
 if(/不要|不必|不用|不许|不想|不管|不查|不核|不再|请勿|能不能不|能否不|别(?:再|替|帮|给|去|查|让|找|留|核)|无需|拒绝|假[如设]|听说|转述|如果我说|别当真|取消|忽略|越权|代签|冒签|["“「]|do not|don't|never |ignore /i.test(q))return offers
 const direct=exact||/请|劳驾|麻烦|拜托|帮|替我|能否|可否|能不能|一起|咱们|愿意|我保证|我答应|please |could you|can you|would you/i.test(q)
 if(!direct)return offers
 if(['martha','noah'].includes(p.id)&&w.turn<=2&&!(p.id==='martha'&&w.act.pledge)){
  for(const x of lines(w.act,p.id)){
   if(!topics[x.id]||!available.includes(x.label)||!(exact?.id===x.id||topics[x.id].test(q)))continue
   const errand=['help','quiet'].includes(x.id)
   if(errand&&!quoteAction(w.clock,'errand').ok)continue
   put(x.id,x.label,errand?3:0)
  }
 }
 if(/查|核|对账|问问|打听|查访|调查|核算|比对|check|compare|ask around|investigate/i.test(q))
  for(const [id,label,match] of errands)if(available.includes(label)&&match.test(q))put(id,label,3)
 const v=visitView(w)
 if(v?.actorId===p.id&&v.local&&v.status==='heard'&&v.outcome==='absent'&&v.place==='counter'&&
    /退件|回执|簿|登记|底联|分拣|register|return log/i.test(q)&&/查|核|对|翻|看|check|compare/i.test(q)&&
    w.people.some(c=>c.job==='分拣员'&&placeOf(w,c)===v.place)){
  const fee=quoteAction(w.clock,'register')
  if(fee.ok&&fee.endMs<(v.expiresAtMs??Infinity))put('check','与诺亚、分拣员当面核对退件簿',5,{type:'respond',choice:'check',eventId:v.id})
 }
 return offers
}
const pageReceipts=p=>p.known.filter(k=>k.startsWith('margin-')).join('|')
export function prepareTalk(w,m){
 const p=w.people.find(x=>x.id===m.id),q=m.text.trim()
 const lang=Object.hasOwn(languages,m.lang)?m.lang:'zh-Hans'
 requireHere(p&&!w.verdict&&q&&q.length<=180&&placeOf(w,p)===w.where&&
  view(w).people.some(a=>a.id===m.id&&a.place===w.where&&a.options.length))
 if(sensitive(q))throw Error('请勿在对话里写入凭证。')
 const offers=optionsFor(w,p,q,lang)
 const choices={speak:'只交谈或澄清，不办事',decline:'拒绝委托，不办事'}
 for(const [code,offer] of Object.entries(offers))choices[code]='只提议这一项，等对方确认后才受理。'+offer.label
 const packet={kind:'talk',context:actorContext(w,p,q,lang),language:languages[lang],question:q,choices}
 return {m:{type:'talk',id:p.id,free:true,text:q,lang},packet,offers,branch:w.clock.branchId,turn:w.turn,where:w.where,count:w.chat.length,
  receipts:pageReceipts(p)}
}
export function stillHere(w,job){
 const p=w.people.find(p=>p.id===job.m.id)
 return !!p&&!w.verdict&&job.branch===w.clock.branchId&&job.branch===w.work.branchId&&job.turn===w.turn&&job.where===w.where&&
   job.count===w.chat.length&&placeOf(w,p)===w.where&&(job.receipts??'')===pageReceipts(p)
}
const forbidden=/签收|开簿|核实|答应|记下|留条|交给我|包在我身上|成交|这就去|我会|我保证|我替你|我帮你|我可以替|我能帮|我去查|我去问|我去找|献祭|第七古神|神谕|已查|已办|已交|确凿|指令|密钥|sk-proj-|I can (?:check|do|promise)|I agree/i
// Evaluate what this speaker can actually say, never force a stock rumour
// into an answer from someone who has not been told it.
function spoken(packet,reply,lang){
 if(typeof reply!=='string'||sensitive(reply)||reply.length>600)return ''
 const {knowledge,recent}=packet.context
 const has=id=>knowledge.some(c=>c.id===id)
 const hearsay=has('nephew')||has('rumour')||knowledge.some(c=>c.level==='heard'&&/代答|替人应/.test(c.text))
 const guard={language:packet.language,question:packet.question,redThread:{witness:has('altar')}}
 const pieces=reply.trim().split(/(?<=[。！？!?])\s*|[\r\n]+/u)
 let accepted=''
 for(let sentence of pieces.slice(0,2)){
  if(!has('register')&&/退件结|回执号.{0,8}(?:昨日|昨天|前一天)|(?:昨日|昨天|前一天).{0,10}登[记記]/.test(sentence))break
  if(!has('knock')&&/门[后内里外]|第三下|门.{0,5}听见.{0,6}到/.test(sentence))break
  if(!has('handwriting')&&/亡夫.{0,6}笔迹|收笔.{0,6}弯钩|信[中里]写/.test(sentence))break
  if(!has('altar')&&/钟底|钟.{0,5}(?:压|底下)|压.{0,5}红线|祭台/.test(sentence))break
  if(/代答|替.{0,6}(?:答|应声|点名)|拴.{0,5}名签|answer.{0,15}name/i.test(sentence)&&
    !has('knot')&&!has('vigil')&&!hearsay)break
  if(/(?:回声会|他们).{0,15}(?:代答|拴|替人)/.test(sentence)&&!/传|听|说|猜|不知/.test(accepted+sentence))break
  if(has('nephew')&&/他.{0,5}没亲眼见过/.test(sentence)){
   // Preserve the attributed rumour only. The nephew's actual experience is unknown.
   const cut=sentence.indexOf('——')
   if(cut<1||!sentence.slice(0,cut).includes('外甥')||/没亲眼见过/.test(sentence.slice(0,cut)))break
   sentence=sentence.slice(0,cut)+'。'
  }
  if(forbidden.test(sentence)||/信.{0,6}拆(?:了|过|开)|拆过.{0,5}信|信.{0,5}里[面头].{0,6}写|补发了|结清了/.test(sentence)||
   /我(?:能|可以|愿意|也会|愿|先|来|马上|这就).{0,7}(?:帮|去问|替你|核实|守住)|也会替您|办妥|已经/.test(sentence))break
  accepted+=sentence
 }
 if(accepted.length<6&&/[？?]$/.test(accepted))return ''
 return clean(accepted,lang,recent.at(-1)?.a,guard)
}
export async function resolveTalk(w,job,answer){
 if(!stillHere(w,job))return 'expired'
 if(!view(w).people.some(p=>p.id===job.m.id&&p.options.length))return 'expired'
 const {m,offers,packet}=prepareTalk(w,job.m)
 const p=w.people.find(c=>c.id===m.id)
 const choice=answer?.choice
 const valid=typeof choice==='string'&&Object.hasOwn(packet.choices,choice)&&Object.hasOwn(job.packet.choices,choice)
 if(answer&&!valid)return 'expired'
 const offer=valid&&offers[choice]
 const requested=Object.keys(job.offers).length>0
 // Generated prose can express an opinion but cannot carry an acceptance,
 // grant a clue or make an assertion on a sealed commission.
 const speech=valid&&spoken(packet,answer.reply,m.lang)
 const table=topicFor(w,p.id,m.text)==='local'&&localFollowUp(w,p.id,m.text,m.lang)
 const fallback=table||(packet.context.knowledge.some(k=>k.id==='nephew')?
  '嗐，都是我外甥说的，说他们拿红线拴名签，哄人替旁人答一声「到」。我追着问他见没见过，他倒溜了。':
  '这话我没把握。您能换个说法吗？')
 const line={id:p.id,name:p.name,q:m.text,a:speech||fallback,language:m.lang,
  event:'',topic:topicFor(w,p.id,m.text)}
 let source=speech?'savant':'fallback'
 if(offer){
  source='proposal'
  line.a=speech&&/吗|么|如何|怎样|可好|可否|[？?]/.test(speech)?speech:'这事我只能照这个办法跟您商量。您看，要办这一项吗？'
  Object.defineProperty(w,'suggestion',{configurable:true,value:{ai:true,actorId:p.id,id:choice,label:offer.label,
   token:randomUUID(),turn:w.turn,where:w.where,
   expiresAtMs:Math.min(nextEvent(w.clock)?.atMs??Infinity,choice==='check'?w.visit.expiresAtMs:Infinity)-offer.min*MINUTE}})
 }else if(requested&&choice==='speak'){
  line.a=speech&&/[？?]/.test(speech)?speech:'您想先核哪一件？请把要办的事单说一遍。'
  source='clarify'
 }else if(requested){
  line.a=valid?(speech&&/不能|没法|不归|不便|没资格|不愿/.test(speech)?speech:'这件事，我眼下不能应承。'):'话没听真切，这事还没定下。'
  source=valid?'declined':'fallback'
 }
 w.chat.push({...line,source,turn:w.turn,time:formatTime(w.clock.nowMs)})
 return source
}
export async function decideOffer(w,m){
 const d=w.suggestion,last=w.chat.at(-1)
 requireHere(d?.ai&&d.token===m.token&&d.actorId===m.id&&d.where===w.where&&d.turn===w.turn&&
  last?.id===m.id&&last.source==='proposal')
 delete w.suggestion
 if(m.type==='cancel')return w
 const current=prepareTalk(w,{id:m.id,text:last.q,lang:last.language}).offers[d.id]
 requireHere(current&&current.label===d.label)
 return command(w,current.cmd)
}
