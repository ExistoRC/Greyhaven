import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,act,view,presence} from '../server/game.mjs'
import {lines,matchLocal} from '../server/voices.mjs'

const talk=(s,id,text)=>act(s,{type:'talk',id,text,place:presence(s)[id]})
const begin=(s,early=true)=>act(s,{type:'advance',early})
const next=s=>act(s,{type:'advance'})
const archive=s=>act(s,{type:'lookup'})
const end=s=>act(s,{type:'verdict',answer:'thirteen'})
test('两种投递，不能重复改时 / 结局保留',async()=>{
 let s=newGame()
 await begin(s,false);await next(s)
 assert.equal(s.delivery,'absent')
 assert.equal(s.ink,3)
 await assert.rejects(begin(s))
 await archive(s);await end(s)
 s=await act(s,{type:'rewind'})
 assert.equal(s.previous.delivery,'absent')
 assert(!s.archive)
 await begin(s);await next(s)
 assert.equal(s.ink,2);assert.equal(s.delivery,'accepted')
 await talk(s,'martha','我保证不写名字')
 assert(s.pledge)
 await archive(s);await end(s)
 assert.equal(s.time,'14:05')
})
test('诺亚帮倒忙，工头留下自相矛盾的证据，互助会追回工资',async()=>{
 const s=newGame()
 await begin(s);await talk(s,'noah','帮她找人替班行吗');await next(s)
 assert.equal(s.delivery,'refused')
 assert(!lines(s,'martha').some(l=>l.id==='read'))
 await talk(s,'martha','工头也听说了？')
 assert(view(s).records.some(r=>r[0]==='罚单'))
 await archive(s);await end(s)
 assert.match(s.log.at(-1),/补回/)
})
test('否定和撤回不会被当作同意换班',async()=>{
 const s=newGame()
 await talk(s,'noah','替班')
 for(const q of ['不用帮忙','不用替她找人了','别帮她请假','不要帮她换班','别去找人']){
  assert.equal(matchLocal(lines(s,'noah'),q).id,'quiet')
 }
 await talk(s,'noah','别找人替班了');await begin(s);await next(s)
 assert.equal(s.delivery,'accepted');assert(!s.gossip)
})
test('谈话顺序影响理事是否拿出原件，记者遇到家人会徇私',async()=>{
 const a=newGame(),b=newGame()
 await talk(a,'austin','工人需要赔偿')
 await Promise.all([a,b].map(s=>talk(s,'austin','这是前任的责任吧')))
 assert(!a.copy);assert(b.copy)
 assert(!lines(a,'elaine').some(l=>l.id==='show'))
 await talk(b,'elaine','签字联上有谁的笔迹？')
 assert(b.held)
 await begin(b);await next(b);await archive(b);await end(b)
 assert(b.log.some(l=>l.includes('房租广告')))
})
test('不能越级引用账本或跟未遇见的玛莎说话',async()=>{
 const s=newGame()
 await assert.rejects(end(s))
 await assert.rejects(act(s,{type:'talk',id:'martha',text:'信',place:'desk'}))
 assert.equal(view(s).records.length,3)
 await assert.rejects(archive(s))
})
test('枚举每个选项，显示的文本选择同一意图',async()=>{
 const s=newGame()
 for(const id of Object.keys(presence(s))){
  const opts=lines(s,id)
  for(const line of opts)assert.equal(matchLocal(opts,line.label).id,line.id)
 }
})
test('模拟 API：人物只能看到自己的词库。错误、空响应、越权意图回退',async(t)=>{
 const s=newGame()
 await talk(s,'noah','邮袋里的铜扣')
 s.live=true
 process.env.SUBQ_API_KEY='test-credential'
 delete process.env.ACTOR_API_KEY
 delete process.env.GREYHAVEN_ARCHIVE
 t.after(()=>delete process.env.SUBQ_API_KEY)
 let body,answer='{"id":"ethics"}'
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  body=JSON.parse(init.body)
  return Response.json({choices:[{finish_reason:'stop',message:{content:answer}}]})
 })
 await talk(s,'lucia','借阅医院内部的原件行不行')
 assert.equal(s.talk.at(-1).intent,'ethics')
 assert(!JSON.stringify(body).includes('铜扣'))
 assert(!('temperature' in body))
 for(answer of ['','abc','{"id":"blame"}']){
  await talk(s,'lucia','病历借我看看')
  assert.match(s.talk.at(-1).source,/本地/)
  assert(!s.copy)
 }
 await begin(s);await next(s)
 answer='{"place":"N-11","rate":"R-09","bill":"P-08","check":"C-12"}'
 await archive(s);assert(!s.archive.ok);await assert.rejects(end(s))
 answer=answer.replace('R-09','R-07')
 await archive(s);assert(s.archive.ok)
})
