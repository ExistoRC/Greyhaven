import assert from 'node:assert/strict'
import test from 'node:test'
import {command, create, settle, view} from '../world/watch.mjs'

// Start like 04. Exercise the player commands offered by the current street,
// book, conversation and watch views. No prepared receipts or world edits.
async function play({early=true, witness=true, invite=true, decision=0, miss=false}={}) {
  const w=create('test_margin_v4')
  const send=(type,fields={})=>command(w,{type,...fields})
  const travel=where=>send('travel',{where})
  const choose=choice=>send('advance',{choice})
  const ask=async(id,text)=>{
    const state=view(w)
    const person=state.people.find(p=>p.id===id)
    assert.equal(person?.place,state.where)
    assert.ok(person.options.includes(text),id+' 缺少当面选项 '+text)
    await send('talk',{id,text})
  }

  const start=view(w)
  assert.equal(start.margin.edition,4)
  assert.equal(start.where,'desk')
  for(const part of ['wax','tide','number'])await send('letter',{...start.body,part})
  const copies=view(w).boundary
  assert.equal(copies.kind,'copies')
  await settle(w,copies.atMs)
  assert.equal(view(w).dossier.length,4)
  assert.ok(view(w).dossier.every(r=>r.source!=='sight'))
  await send('infer',{answer:'void'})
  await choose(early?0:1)
  await send('wait',{until:'seal'})
  await travel('east')
  await send('wait',{until:'knock'})
  assert.equal(view(w).knock,early?'accepted':'absent')
  await send('wait',{until:'receipt'})
  assert.equal(view(w).delivery.witnessed,true)

  await travel('desk')
  if(witness)await ask('lin','愿意替我核实工钱吗？')
  assert.equal(view(w).contacts,Number(witness))
  await send('ledger',{shares:13})
  assert.equal(view(w).turn,3)
  await travel('chapel')
  await ask('hermann','为什么每年都要点名？')
  assert.equal(view(w).hasBell,true)
  await choose(0) // Check the duplicate ledger.
  if(early){
    await choose(0) // Unseal the register.
  }else{
    await travel('inn')
    await ask('grace','汤是给谁的？')
    await choose(1)
    assert.equal(view(w).ink,start.ink)
  }
  await choose(1) // Keep the file with the witnesses.
  await choose(invite?0:1)
  assert.equal(view(w).turn,7)
  await travel('desk')
  if(miss){
    const next=view(w).boundary
    assert.equal(next.kind,'chapter8')
    await send('chime',{until:next.kind})
  }else{
    await choose(decision)
  }
  assert.equal(view(w).turn,8)
  assert.ok(view(w).route.length)
  return w.verdict
}

test('第四版三日主线 · 提前签收后，公开和闭门均能等到本人回答', async()=>{
  for(const [decision,route] of [[0,'private'],[1,'public']]){
    const end=await play({decision})
    assert.equal(end.route,route)
    assert.ok(end.proof && end.responds)
  }
})

test('第四版三日主线 · 下午未遇也能在酒馆查旧名，无需耗墨即可闭门结卷', async()=>{
  const end=await play({early:false})
  assert.equal(end.route,'private')
  assert.ok(end.responds)
})

test('第四版三日主线 · 无工资证人、未邀请或错过点名都能正常结卷，不能代答', async()=>{
  for(const branch of [{witness:false},{invite:false},{miss:true}]){
    const end=await play(branch)
    assert.ok(end.proof,JSON.stringify(branch))
    assert.equal(end.route,'echo',JSON.stringify(branch))
    assert.equal(end.responds,false)
  }
})

