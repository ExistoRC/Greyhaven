import test from 'node:test'
import assert from 'node:assert/strict'
import {create,command,view} from '../world/watch.mjs'
import {refreshCastText} from '../world/citizens.mjs'
import {dialogueInput} from '../world/conversation.mjs'
import {lines,menuText,menuKey} from '../server/voices.mjs'
import previous from '../localization/source-aliases.json' with {type:'json'}
import author from '../docs/canon/cast-master.json' with {type:'json'}
import master from '../localization/zh-Hans.json' with {type:'json'}
import subset from '../zh-Hans.json' with {type:'json'}
import lore from '../localization/lore.zh-Hans.json' with {type:'json'}
import book from '../localization/lore/lore.zh-Hans.json' with {type:'json'}

const run=(w,type,args={})=>command(w,{type,...args})
const actor=(w,id)=>w.people.find(p=>p.id===id)
const button=(w,id,key)=>{
 const option=lines(w.act,id).find(l=>l.id===key)
 const label=menuText(option.label)
 assert.equal(menuKey(label),option.label)
 assert.ok(view(w).people.find(p=>p.id===id).options.includes(label),label)
 return label
}
test('正式简中、兼容子集、设定及编剧表按稳定 ID 对照',()=>{
 assert.equal(Object.keys(master).length,1132)
 assert.equal(Object.keys(subset).length,960)
 for(const [id,text] of Object.entries(subset))assert.equal(master[id],text,id)
 assert.equal(Object.keys(lore).length,147)
 assert.deepEqual(lore,book)
 const w=create()
 assert.equal(new Set(w.people.map(p=>p.name)).size,200)
 assert.equal(actor(w,'r037').name,'詹姆斯·霍尔')
 assert.equal(actor(w,'r093').name,'乔治·霍尔')
 const inGame=author.cast.filter(p=>actor(w,p.id))
 assert.equal(inGame.length,67)
 for(const p of inGame)assert.equal(actor(w,p.id).name,p.zh,p.id)
})
test('重读旧存档只升级仍等于旧版默认值的字段，保留玩家造成的目标及历史原话',()=>{
 const w=create(),p=actor(w,'elaine'),newName=p.name
 p.name=previous[newName]
 assert.equal(p.name,'伊莱恩·维尔')
 p.goal='去找昨天的那位工人'
 w.chat.push({id:p.id,name:p.name,a:'从前的证词'})
 const before=structuredClone(w)
 refreshCastText(w)
 refreshCastText(w)
 actor(before,p.id).name=newName
 assert.deepEqual(w,before)
})
test('新版中文按钮、自由询问及旧版协议都能走到拒收与工头罚单',async()=>{
 const w=create()
 for(const part of ['wax','number','tide'])await run(w,'letter',{x:19,z:44.5,part})
 await run(w,'chime',{until:'copies'})
 await run(w,'infer',{answer:'void'})
 await run(w,'advance',{choice:0})
 await run(w,'wait',{until:'seal'})
 await run(w,'travel',{where:'east'})
 const help=button(w,'noah','help'),start=w.clock.nowMs
 const talk={id:'noah',text:help}
 const draft=structuredClone(w),legacy=structuredClone(w)
 await run(draft,'talk',{...talk,free:true,lang:'zh-Hans'})
 assert.equal(view(draft).suggestion.label,help)
 assert.equal(draft.clock.nowMs,start)
 await run(draft,'confirm',{id:'noah',token:view(draft).suggestion.token})
 await run(legacy,'talk',{...talk,text:menuKey(help)})
 await run(w,'talk',talk)
 for(const branch of [w,draft,legacy]){
  assert.equal(branch.clock.nowMs,start+180000)
  await run(branch,'wait',{until:'knock'})
  await run(branch,'wait',{until:'receipt'})
  assert.equal(branch.act.delivery,'refused')
 }
 await run(w,'respond',{eventId:w.visit.id,choice:'listen'})
 const boss=button(w,'martha','boss')
 assert.match(boss,/听见/)
 await run(w,'talk',{id:'martha',text:boss})
 assert(w.act.wageSlip)
 assert.equal(w.act.delivery,'refused')
})
test('未送达的缓存标记不能让模型看到私人证据',()=>{
 const w=create(),p=actor(w,'noah')
 p.known.push('private-door-voice')
 const input=dialogueInput(w,p,'里面有人吗？','zh-Hans','local')
 assert.doesNotMatch(input.facts.join(''),/隔着门|三下/)
})
