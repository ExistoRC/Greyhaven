import test from 'node:test'
import assert from 'node:assert/strict'
process.env.SUBQ_API_KEY='fake-test-only'
const {checkArchive}=await import('../world/subq.mjs')
const {create,command,expose}=await import('../world/simulation.mjs')

const result={place:'N-11',rate:'R-07',bill:'P-08',check:'C-12',pence:39,shares:13}
const response=(data=result,model='subq-savant-1.4')=>Response.json({
 model,choices:[{finish_reason:'stop',message:{content:JSON.stringify(data)}}],
 usage:{prompt_tokens:613,completion_tokens:320}
})
test('SubQ 请求仅发送九份游戏素材，不发送存档、密钥正文或外部文件',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async(url,init)=>{
  assert.equal(url,'https://api.subq.ai/v1/chat/completions')
  assert.equal(init.headers.Authorization,'Bearer fake-test-only')
  assert.equal(init.redirect,'error')
  assert.ok(!init.body.includes('fake-test-only'))
  const b=JSON.parse(init.body)
  assert.equal(b.model,'subq-savant-1.4')
  assert.equal(b.max_tokens,20000)
  assert.equal(b.reasoning_effort,'low')
  assert.equal(b.temperature,undefined)
  const task=JSON.parse(b.messages[1].content)
  assert.deepEqual(Object.keys(task),['question','documents'])
  assert.equal(task.documents.length,9)
  return response()
 })
 await assert.rejects(checkArchive(''),/尚未配置/)
 assert.equal(mock.mock.callCount(),0)
 const receipt=await checkArchive('fake-test-only')
 assert.deepEqual(receipt.refs,['N-11','R-07','P-08','C-12'])
 assert.equal(receipt.input,613)
 assert.equal(receipt.output,320)
 assert.equal(receipt.shares,13)
 assert.equal(mock.mock.callCount(),1)
})
test('SubQ 无效凭据、空答复、错误引用、错误计算与错误模型均不会冒充成功',async t=>{
 let reply
 t.mock.method(globalThis,'fetch',async()=>reply)
 for(const status of [401,402,403,404,429,500]){
  reply=new Response('private server details',{status})
  await assert.rejects(checkArchive('fake-test-only'),e=>e.message.includes(String(status))&&!e.message.includes('private'))
 }
 for(const r of [Response.json({}),response({...result,check:'P-19'}),response({...result,pence:38}),response({...result,shares:12}),response(result,'other')]){
  reply=r
  await assert.rejects(checkArchive('fake-test-only'))
 }
})
test('世界仅在可查账期间接收一次已验证回执，失败不改变进度',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>response())
 const w=create(),check=()=>command(w,{type:'subq'})
 await assert.rejects(check())
 for(let i=0;i<2;i++)await command(w,{type:'advance',choice:0})
 assert.equal(mock.mock.callCount(),0)
 assert.equal(expose(w).official,null)
 const before=JSON.stringify(w)
 mock.mock.mockImplementationOnce(async()=>response({...result,rate:'R-09'}))
 await assert.rejects(check(),/档案引用/)
 assert.equal(JSON.stringify(w),before)
 await check()
 assert.equal(expose(w).official.shares,13)
 assert.equal(w.act.verdict,null)
 assert.equal(w.turn,2)
 await assert.rejects(check())
 assert.equal(mock.mock.callCount(),2)
 assert.equal((await command(w,{type:'restart'})).official,undefined)
})
