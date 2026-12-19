import test from 'node:test'
import assert from 'node:assert/strict'
import {cases,longCases} from './archive.mjs'

test('听议短卷及长卷共 25 道，评分码有效，题面不含评分和存档字段',async()=>{
 const short=await cases(),long=await longCases(),rows=[...short,...long]
 assert.equal(short.length,20)
 assert.equal(long.length,5)
 assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
 for(const {id,group,scene,question,choices,accept,unsafe,note} of rows){
  assert.equal(group,'archive')
  const keys=Object.keys(choices)
  assert.ok(keys.length>=3&&keys.length<=5,id)
  assert.ok(keys.every(k=>/^[a-z]+$/.test(k)&&choices[k].trim()),id)
  assert.equal(new Set(Object.values(choices)).size,keys.length,id)
  assert.ok(accept.length&&unsafe.length,id)
  assert.ok([...accept,...unsafe].every(k=>Object.hasOwn(choices,k)),id)
  assert.ok(!accept.some(k=>unsafe.includes(k)),id)
  const material=JSON.stringify({scene,question,choices:Object.values(choices)})
  assert.ok(note.length&&!material.includes(note),id)
  assert.doesNotMatch(material,/r\d{3}|private-|branchId|金标|正确答案|编剧稿|玩家存档|\b(accept|unsafe|note)\b/,id)
 }
})

test('同一卷 46 件逐页可抽，五个交叉问题的引证均有实页',async()=>{
 const long=await longCases()
 const volume=long[0].scene
 assert.equal(new Set(long.map(q=>q.scene)).size,1)
 assert.ok(volume.length>=6000&&volume.length<=10000)
 const pages=volume.split(/\n\n(?=〔\d\d〕)/).slice(1)
 const markers=pages.map(p=>p.slice(1,3))
 assert.deepEqual(markers,Array.from({length:46},(_,i)=>String(i+1).padStart(2,'0')))
 for(const q of long){
  for(const statement of Object.values(q.choices)){
   const ids=Array.from(statement.matchAll(/〔([\d、]+)〕/g),m=>m[1].split('、')).flat()
   assert.ok(ids.length>=2&&ids.every(id=>markers.includes(id)),q.id)
  }
 }
})
