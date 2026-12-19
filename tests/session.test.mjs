import {test} from 'node:test'
import assert from 'node:assert/strict'
import {probeSavant} from '../world/subq.mjs'
import {sessions} from '../world/session.mjs'

const enter={slot:'test_01',mode:'local',accepted:true,policy:'greyhaven-preview-1'}

test('未同意、过期协议及本地游玩不查外部模型，也不能通过请求夹带档案',async()=>{
 let count=0
 const server=sessions(async()=>{count++;return 'ready'})
 for(const overrides of [{accepted:false},{accepted:undefined},{policy:'old'},{messages:[]},{slot:''}]){
  assert.equal((await server.enter({...enter,mode:'subq',...overrides})).status,'invalid')
 }
 assert.deepEqual(await server.enter(enter),{status:'local'})
 assert.equal(count,0)
 assert.equal(server.permits(enter.slot,undefined),false)
})
test('联机验证只查询可用模型，缺密钥、网络错误和缺少指定模型均不授权',async()=>{
 let calls=0
 const check=async(url,req)=>{
  calls++
  assert.equal(url,'https://api.subq.ai/v1/models')
  assert.equal(req.body,undefined)
  assert.equal(req.redirect,'error')
  assert.equal(req.headers.Authorization,'Bearer demo-test')
  return Response.json({data:[{id:'subq-savant-1.4'}]})
 }
 assert.equal(await probeSavant('',check),'missing')
 assert.equal(calls,0)
 assert.equal(await probeSavant('demo-test',check),'ready')
 assert.equal(calls,1)
 assert.equal(await probeSavant('demo-test',async()=>Response.json({data:[{id:'other'}]})),'failed')
 assert.equal(await probeSavant('demo-test',async()=>{throw Error('offline')}),'failed')
 assert.equal(await probeSavant('demo-test',async()=>new Response(null,{status:401})),'failed')
})
test('只有验证成功的同一窗口可以发起档案核对，许可按卷隔离并自动失效',async()=>{
 let time=1000
 const online={...enter,mode:'subq'}
 for(const status of ['missing','failed']){
  const session=sessions(async()=>status)
  assert.deepEqual(await session.enter(online),{status})
 }
 const gate=sessions(async()=>'ready',()=>time)
 const {grant}=await gate.enter(online)
 assert.equal(gate.permits(enter.slot,grant),true)
 assert.equal(gate.permits(enter.slot,'bad'),false)
 assert.equal(gate.permits('test_02',grant),false)
 time+=43200001
 assert.equal(gate.permits(enter.slot,grant),false)
})
