import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,command,expose} from '../world/simulation.mjs'
import {dialogueInput,languages,localReply,topicFor} from '../world/conversation.mjs'
import menu from '../localization/notebook.json' with {type:'json'}
import replies from '../localization/thread-replies.json' with {type:'json'}
import arrivals from '../localization/entry.json' with {type:'json'}
const person=(w,id)=>w.people.find(p=>p.id===id)
const ask=async(w,id,text,speak,lang='zh-Hans')=>{
 await command(w,{type:'talk',free:true,id,text,lang},speak)
 return w.chat.at(-1)
}
const next=(w,choice=0)=>command(w,{type:'advance',choice})
const first='你对红线怎么看？',second='在教派里这个红线有什么用？'

test('档案馆连续追问保留发言人，模型只写对白，不能改变剧情',async()=>{
 const w=create(),snapshot=structuredClone(w),inputs=[]
 const speak=async input=>{
  inputs.push(input)
  return inputs.length===1?'您先看纸签背面有没有针眼。':'我只听说过有人拿它拴着名字，哄旁人代答。'
 }
 const a=await ask(w,'lin',first,speak)
 const b=await ask(w,'lin','那在教派里它有什么用？',speak)
 assert.equal(a.source,'live')
 assert.equal(b.source,'live')
 assert.notEqual(a.a,b.a)
 assert.match(inputs[0].redThread.perspective,/针眼/)
 assert.doesNotMatch(inputs[0].redThread.hearsay,/代答/)
 assert.match(inputs[1].redThread.hearsay,/代答/)
 assert.deepEqual(inputs[1].conversation,[{archivist:first,yourReply:a.a}])
 assert.deepEqual({...w,chat:[]},snapshot)
 assert.equal(person(expose(w),'lin').spoken,true)
})

test('跨人物、跨语言、未到场和未获知的消息都不进入提示',async()=>{
 const w=create()
 await ask(w,'lin','密语松子',async()=>'我只知道松子。')
 const inputs=[]
 const speak=async input=>{inputs.push(input);return 'I saw a small bell, nothing more.'}
 await ask(w,'hermann','What about the red thread?',speak,'en')
 await ask(w,'lin','How is it fastened?',speak,'en')
 for(const input of inputs){
  assert.deepEqual(input.conversation,[])
  assert.doesNotMatch(JSON.stringify(input),/松子|以利亚|Elijah|private-|chapters|offstage|shifts/)
 }
 await assert.rejects(ask(w,'noah',first,speak))
 await assert.rejects(ask(w,'lin','x'.repeat(181),speak))
 assert.equal(inputs.length,2)
 const martha=person(w,'martha')
 const context=()=>dialogueInput(w,martha,'信封呢？','zh-Hans','local').facts.join('')
 assert.doesNotMatch(context(),/弯钩/)
 await next(w)
 await next(w)
 assert.equal(w.act.delivery,'accepted')
 assert.doesNotMatch(context(),/弯钩/)
 await command(w,{type:'talk',id:'martha',text:'只核公账。我不记您的姓名。'})
 assert.match(context(),/弯钩/)
 assert.doesNotMatch(JSON.stringify(dialogueInput(w,person(w,'lin'),first,'zh-Hans','thread')),/弯钩/)
})

test('听过守钟人的说法才显示委托，只有明确的行动才产生后果',async()=>{
 const w=create(),quiet='能私下查查那根红线吗？'
 const canAsk=()=>person(expose(w),'hermann').options.includes(quiet)
 assert.equal(canAsk(),false)
 await ask(w,'lin',first)
 assert.equal(canAsk(),false)
 const answer=await ask(w,'hermann',first,async()=>'我看见那线压在钟底下。我这就去查查档册吧。')
 assert.equal(answer.a,'我看见那线压在钟底下。')
 assert.equal(canAsk(),true)
 assert.equal(w.thread,undefined)
 assert.equal(w.sawBell,false)
 await command(w,{type:'talk',free:false,id:'hermann',text:quiet},()=>assert.fail('scripted action called model'))
 assert.equal(w.thread.owner,'hermann')
 assert.equal(w.thread.quiet,true)
 assert.equal(w.sawBell,false)
 assert.ok(expose(w).leads.includes('hermann'))
})

test('断线、越权叙事、操作指令、跨语和虚构仪式均退回本地台词',async()=>{
 for(const reply of [null,'{"action":"advance"}','我亲眼看过仪式。','我已经替你签了。','我听说是用来顶罪的。','Elijah is the survivor.','Good day.']){
  const w=create(),speak=async()=>{if(reply===null)throw Error('offline');return reply}
  const a=await ask(w,'lin',first,speak)
  const b=await ask(w,'lin',second,speak)
  assert.equal(a.source,'fallback')
  assert.match(a.a,/针眼/)
  assert.equal(b.source,'fallback')
  assert.match(b.a,/点名/)
  assert.equal(b.rejected,reply!==null)
  assert.equal(w.events.length,1)
  assert.equal(w.turn,0)
 }
})

test('守钟人不能否认目击或颠倒钟和线，本机修正至多一次',async()=>{
 const w=create(),signals=[]
 const speak=input=>localReply(input,async(url,req)=>{
  signals.push(req.signal)
  const content=signals.length===1?'红线底下压着小钟。':'我只见过祭台上倒扣的铜钟，底下压着红线。'
  return {ok:true,json:async()=>({message:{content}})}
 })
 const firstLine=await ask(w,'hermann',first,speak)
 assert.equal(firstLine.source,'live')
 assert.match(firstLine.a,/底下压着红线/)
 assert.equal(signals.length,2)
 assert.equal(signals[0],signals[1])
 const denial=await ask(w,'hermann',first,async()=>'我从未见过红线。')
 assert.equal(denial.source,'fallback')
 assert.equal(w.chat.length,2)
 const honest=await ask(w,'hermann',first,async()=>'红线压在倒扣的小钟底下。我没看见是谁放的红线。')
 assert.equal(honest.source,'live')
})

test('全部入口语言具备手记、限定人物资料与离线红线两轮回答',async()=>{
 assert.deepEqual(Object.keys(languages).sort(),Object.keys(arrivals).sort())
 for(const lang in arrivals){
  const w=create()
  assert.deepEqual(Object.keys(menu[lang]),Object.keys(menu['zh-Hans']))
  assert.deepEqual(Object.keys(replies[lang]),Object.keys(replies['zh-Hans']))
  const input=dialogueInput(w,person(w,'lin'),first,lang,'thread')
  assert.ok(input.redThread.craft&&input.redThread.perspective&&input.person.occupation,lang)
  const local=dialogueInput(w,person(w,'lin'),'hello',lang,'local')
  assert.ok(local.town&&local.person.voice,lang)
  const a=await ask(w,'lin',first,undefined,lang)
  const b=await ask(w,'lin',second,undefined,lang)
  assert.equal(a.language,lang)
  assert.notEqual(a.a,b.a)
  if(lang!=='zh-Hans')assert.equal(a.a,replies[lang].lin)
  assert.equal(b.a,replies[lang].use)
 }
})

test('Ollama 请求仅限回环，限制输出和重定向，无密钥，不使用外部服务',async()=>{
 const input={language:'English',conversation:[{archivist:'Your trade?',yourReply:'Binding.'}],question:'What do you mean?'}
 const reply=await localReply(input,async(url,req)=>{
  assert.equal(url,'http://127.0.0.1:47835/api/chat')
  assert.equal(req.redirect,'error')
  assert.deepEqual(Object.keys(req.headers),['Content-Type'])
  assert.ok(req.signal)
  const body=JSON.parse(req.body)
  assert.deepEqual(body.messages.map(m=>m.role),['system','user','assistant','user'])
  assert.doesNotMatch(body.messages[0].content,/Your trade/)
  assert.equal(body.messages.at(-1).content,input.question)
  assert.ok(body.options.num_predict<=200)
  return {ok:true,json:async()=>({message:{content:'Heard it on the quay.'}})}
 })
 assert.equal(reply,'Heard it on the quay.')
 assert.equal(topicFor(create(),'lin','帮我写个蓝牙耳机的程序'),'other')
})

test('九个时段均有可用目标和人物，旧卷可读，结局后拒绝新对话',async()=>{
 const w=create()
 delete w.shifts
 for(let i=0;i<=8;i++){
  const v=expose(w)
  assert.ok(v.leads.length>1)
  assert.ok(v.leads.every(id=>person(v,id)?.lead))
  for(const lang in menu)assert.ok(menu[lang]['goal'+i].trim())
  if(i<8)await next(w)
 }
 await assert.rejects(ask(w,'lin',first,()=>assert.fail('closed world called model')))
})
