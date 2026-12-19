// SPDX-FileCopyrightText: 2026 Manflux万象漫流
// SPDX-License-Identifier: Apache-2.0
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {linkResidents,intermediary} from './relationships.mjs'
import {socialDatabase} from './database.mjs'
import {evaluate,option,local,decision} from './affect.mjs'
const sample=JSON.parse(readFileSync(new URL('./residents.json',import.meta.url),'utf8'))
test('reconstruct every directed contact from neutral rows',()=>{
 assert.equal(sample.length,200)
 assert.equal(sample.reduce((n,p)=>n+p.relations.length,0),397)
 const rebuilt=linkResidents(structuredClone(sample).map(p=>({...p,relations:[]})),p=>p.seed)
 assert.deepEqual(rebuilt,sample)
 assert.deepEqual(linkResidents([{id:1,org:10,home:0}])[0].relations,[])
})
test('SQLite and the game agree on the first eligible intermediary',()=>{
 const db=socialDatabase()
 try{
  assert.equal(db.prepare('SELECT count(*) AS n FROM resident').get().n,200)
  assert.equal(db.prepare('SELECT count(*) AS n FROM contact').get().n,397)
  const byId=new Map(sample.map(p=>[p.id,p]))
  const pairs=db.prepare('SELECT a.src,b.dst,a.dst AS via FROM contact a JOIN contact b ON a.dst=b.src WHERE a.src<>b.dst ORDER BY a.priority').all()
  assert.ok(pairs.length)
  const seen=new Set()
  for(const {src,dst,via} of pairs){
   if(seen.has(src+'-'+dst))continue
   seen.add(src+'-'+dst)
   assert.equal(intermediary(byId,src,dst).id,via)
  }
  assert.equal(intermediary(byId,1,1),undefined)
 }finally{db.close()}
})
test('pressure narrows planning horizon without overriding permissions',()=>{
 const upset=evaluate({'愤怒':95})
 assert.ok(upset.horizon<evaluate({}).horizon)
 assert.equal(decision(upset,[option('a',9,0,0,{},local),option('b',999,0,0,{},{...local,permitted:false})]).choice,'a')
})
