import test from 'node:test'
import assert from 'node:assert/strict'
import {at} from '../world/schedule.mjs'
import {create,view,settle,command,marginPulse} from '../world/watch.mjs'
import {prepareTalk,resolveTalk,stillHere} from '../world/deliberation.mjs'
import {agencyView} from '../world/agency.mjs'
import {actorContext} from '../world/worldbook.mjs'
import {playMarginStory} from '../experiments/margin/story.mjs'

const move=(w,op)=>command(w,{type:'margin',op,stamp:marginPulse(w).stamp})
const go=(w,where)=>command(w,{type:'travel',where})
const question=(w,id)=>view(w).people.find(p=>p.id===id).options.find(q=>/后来怎么算的钱|您摸过试铃|退回来的改址联/.test(q))
const ask=(w,id)=>command(w,{type:'talk',id,text:question(w,id)})
const cards=(w,id)=>actorContext(w,w.people.find(p=>p.id===id)).knowledge.filter(c=>c.id==='margin').map(c=>c.text).join('')

test('第三晚维尔可以在守钟人当面见证下只改一次收件地。保住奥托工钱的代价是放弃还笔',async()=>{
 const trial=op=>playMarginStory('B',3,{days:{1:['peek','divert'],3:['chapel',op]},waitAt:op==='pledge'?'gate':'chapel'})
 const a=await trial('yield'),b=await trial('pledge')
 for(const {world:w} of [a,b]){
  assert.equal(w.margin.rounds[2].seen,true)
  assert(w.act.survey&&w.sawBell&&w.invited&&w.verdict.proof)
  assert.equal(w.signed.length,1)
 }
 assert.deepEqual(a.world.chat,b.world.chat)
 assert.deepEqual([a.world.verdict.route,a.world.margin.rounds[2].loss,a.world.act.ink],['public',2,1])
 assert.deepEqual([b.world.verdict.route,b.world.margin.rounds[2].loss,b.world.act.ink],['echo',0,0])
 assert.match(cards(b.world,'hermann'),/亲自在场/)
 const spent=b.log.find(row=>row.op==='pledge')
 assert.equal(spent.end-spent.start,240000)
})
test('保留最后一笔须等第三日、先取得赫尔曼同意并亲到教堂，不能重领或再还笔',async()=>{
 const w=create('margin_v3')
 await move(w,'peek')
 await move(w,'divert')
 await settle(w,at(16,40,1))
 await go(w,'chapel')
 const early=structuredClone(w)
 await command(early,{type:'talk',id:'hermann',text:'为什么每年都要点名？'})
 await assert.rejects(move(early,'pledge'))
 await settle(w,at(10,0,2))
 await assert.rejects(move(w,'pledge'))
 await command(w,{type:'talk',id:'hermann',text:'为什么每年都要点名？'})
 await go(w,'desk')
 await assert.rejects(move(w,'pledge'))
 await go(w,'chapel')
 const closed=structuredClone(w)
 await move(closed,'yield')
 await assert.rejects(move(closed,'pledge'))
 await move(w,'pledge')
 for(const op of ['divert','yield','pledge','peek','ward'])await assert.rejects(move(w,op))
})

test('独立卷在重新开局时保留各自的版本，主档自选一次后另起卷可重选',async()=>{
 const originals=[1,2,3].map(n=>create('margin_v'+n))
 await move(originals[0],'divert')
 assert.deepEqual(originals.map(w=>w.act.ink),[2,3,3])
 for(const [i,w] of originals.entries()){
  const fresh=await command(w,{type:'restart'})
  assert.equal(fresh.margin.edition,i+1)
  assert.equal(fresh.margin.rounds.length,0)
  assert.equal(fresh.act.ink,3)
  assert.notEqual(fresh.work.branchId,w.work.branchId)
 }
 const w=create('watch_book')
 assert(!w.margin)
 await move(w,'v3')
 assert.equal(marginPulse(await command(w,{type:'restart'})).edition,0)
})

test('寄件联上看不见的内容，当面追问才由本人告知，受件人和寄件人各有记忆',async()=>{
 const w=create('test_margin_v3')
 await settle(w,at(17,30))
 assert(!JSON.stringify(view(w)).includes('反排'))
 assert.match(cards(w,'ada'),/反排/)
 assert.match(cards(w,'nora'),/反排/)
 assert.doesNotMatch(cards(w,'lin'),/反排/)
 await assert.rejects(command(w,{type:'talk',id:'nora',text:'那张铅字印样，后来怎么算的钱？'}))
 await go(w,'market')
 await ask(w,'nora')
 assert.match(w.chat.at(-1).a,/反排.*3便士/)
 await settle(w,at(15,30,1))
 await go(w,'pier')
 await ask(w,'ada')
 assert.match(w.chat.at(-1).a,/争回了3便士.*少了2便士/)
 assert.equal(agencyView(w).items.length,0)
 assert.equal(w.signed.length,0)
 assert.equal(w.hasName,false)
})

test('交接新消息使旧回答失效，不会让不在场的无关人物凭空获知',async()=>{
 const w=create('test_margin_v2')
 await settle(w,at(17,25))
 await go(w,'pier')
 const talk=id=>prepareTalk(w,{type:'talk',id,free:true,text:'你知道刚才发生什么事吗？',lang:'zh-Hans'})
 const ada=talk('ada')
 const miles=talk('miles')
 await settle(w,at(17,30))
 assert(!stillHere(w,ada))
 assert(stillHere(w,miles))
 assert.equal(await resolveTalk(w,ada,{choice:'speak',reply:'今天一切平安。'}),'expired')
 assert.equal(w.chat.length,0)
 assert(!cards(w,'miles'))
 assert.match(cards(w,'ada'),/反排/)
})
test('钟点前问不到试铃保管，钟点后爱德华亲口区分完好封蜡与代答',async()=>{
 for(const alarm of [false,true]){
  const w=create('test_margin_v3')
  if(alarm){await move(w,'peek');await move(w,'divert')}
  await settle(w,at(10,0,2))
  await go(w,'pier')
  assert(!question(w,'edward'))
  await go(w,'chapel')
  await settle(w,at(20,30,2))
  await go(w,'pier')
  await ask(w,'edward')
  assert.match(w.chat.at(-1).a,alarm?/比我先开口/:/一直守着/)
  assert.equal(w.signed.length,0)
  assert(!w.sawBell)
  await settle(w,at(7,20,3))
  assert.match(marginPulse(w).body,/错过了主持/)
  assert.equal(w.verdict.route,'echo')
 }
})
