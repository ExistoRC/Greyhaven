import test from 'node:test'
import assert from 'node:assert/strict'
import {create,settle} from '../../world/watch.mjs'
import {at} from '../../world/schedule.mjs'
import {buildVolume} from './volume.mjs'

const fresh=()=>create('test_margin_v4')
const slice=(w,...actors)=>buildVolume(w,{actors})
function evidence(volume){
 const records=new Map()
 for(const line of volume.text.split('\n')){
  const m=/^\[([\w:-]+)\] (.+)$/.exec(line)
  if(!m)continue
  assert(!records.has(m[1]),m[1])
  records.set(m[1],m[2])
 }
 assert.equal(records.size,volume.stats.records)
 return records
}

test('完整分卷涵盖当班、知识和已登记的关系，重建不带分卷随机数',()=>{
 const w=fresh(),before=structuredClone(w),volume=buildVolume(w)
 const records=evidence(volume)
 assert.deepEqual(w,before)
 assert.deepEqual(volume,buildVolume(fresh()))
 assert.equal(volume.stats.residents,200)
 assert.equal(volume.stats.organizations,6)
 assert.equal(volume.stats.actions,200)
 assert.equal(volume.stats.relations,w.people.reduce((n,p)=>n+p.relations.length,0))
 assert.equal(volume.stats.bytes,Buffer.byteLength(volume.text))
 for(const p of w.people){
  assert(records.has('P:'+p.id))
  assert(records.has('O:'+p.org))
  assert(records.has('A:0:'+p.id))
  for(const peer of p.relations)assert(records.get('P:'+p.id).includes(peer+'('))
 }
 assert(!volume.text.includes(w.work.branchId))
 assert(!volume.text.includes(w.agency.entries[0].id))
 assert.match(records.get('K:nelly:nephew'),/异闻.*听闻/)
 assert.match(records.get('K:hermann:altar'),/异闻.*亲历/)
 assert.match(records.get('K:lin:old-mine'),/1884/)
 assert.match(records.get('W:police:0:1'),/警署/)
 assert.match(records.get('W:office:0:1'),/驻港公署/)
 assert(!records.has('W:office:0:2'))
 assert(!records.has('W:police:0:2'))
 assert(!records.has('M:0'))
 assert(!records.has('K:howe:duty-in'))
 assert.doesNotMatch(volume.text,/以利亚·肖|VI 与 XIII|寄养簿提前开放|三十日值勤/)
})

test('单人投影与社会裁判所见的同编号原文一致；熟人不能转授记忆',async()=>{
 const w=fresh()
 await settle(w,at(10,0,2))
 const volume=buildVolume(w),all=evidence(volume)
 for(const actor of ['lin','howe','otto','nora','ada','carter','hermann','nelly','lucia','martha','r104']){
  const v=slice(w,actor),local=evidence(v)
  assert.equal(v.stats.residents,1)
  assert.equal(v.refs.global.length,0)
  assert.deepEqual([...local.keys()].sort(),[...volume.refs.byActor[actor]].sort())
  assert.deepEqual(v.refs.private[actor],volume.refs.private[actor])
  for(const [id,line] of local)assert.equal(line,all.get(id),id)
  for(const id of volume.refs.global)assert(!local.has(id))
 }
 const group=slice(w,'lin','howe')
 assert.deepEqual(group.refs.byActor.lin,volume.refs.byActor.lin)
 assert(!group.refs.byActor.howe.includes('K:lin:duty'))
 assert(!group.refs.byActor.lin.includes('K:howe:duty-in'))
 assert.doesNotMatch(slice(w,'lucia').text,/K:noah:|K:martha:|东街三号那一趟|未附人名和正文/)
 assert(!all.has('M:2'))
 assert(all.has('M:0')&&all.has('M:1'))
 assert(!all.has('W:police:0:4'))
})

test('回执与集中推演各有边界，次日只传匿名标题，伪造的过去或未来来稿不生效',async()=>{
 const w=fresh()
 assert.match(slice(w,'lin').text,/K:lin:duty/)
 assert.doesNotMatch(slice(w,'howe').text,/旧卷借阅单/)
 await settle(w,at(8,10,1))
 const before=structuredClone(w)
 const howe=slice(w,'howe')
 assert.match(howe.text,/K:howe:duty-in.*未附人名和正文/)
 assert.doesNotMatch(howe.text,/请轮值官当面对照卷号/)
 const lin=w.people.find(p=>p.id==='lin')
 const got=lin.memory.find(x=>x.key.startsWith('agency-'))
 assert(got)
 got.turn=w.turn+1
 assert.doesNotMatch(slice(w,'lin').text,/K:lin:duty\]/)
 const stale=before.work.chapters.find(c=>c.id===got.chapterId)
 stale.content+='改动'
 assert.doesNotMatch(slice(before,'lin').text,/K:lin:duty\]/)
})

test('提交只用固定实验事实，排除会话、存档、未来排班、无关私密信息',()=>{
 const w=fresh(),clean=buildVolume(w)
 const marker='不应交给裁判的试验标记'
 w.chat.push({id:'lin',q:marker,a:marker})
 w.act.talk.push({id:'lin',text:marker})
 w.previous={text:marker}
 w.ending={title:marker}
 w.suggestion={detail:marker}
 w.events.push({turn:0,time:'29 日  09:21',source:'user',text:marker})
 w.events.push({turn:1,time:'29 日  09:21',text:marker})
 w.events.push({turn:0,time:'29 日  10:21',text:marker})
 w.margin.history.push({time:'31 日  12:00',title:marker,text:marker})
 const p=w.people.find(x=>x.id==='lin')
 p.voice=p.temper=p.name=p.goal=p.type=p.literacy=marker
 assert.deepEqual(buildVolume(w),clean)
 assert.throws(()=>slice(w,'unknown'))
 assert.throws(()=>slice(w))
 w.clock.branchId='old'
 assert.throws(()=>buildVolume(w),/分卷/)
})

test('跨三日复算同一时间面，输入无随机编号与分支残留',async()=>{
 const a=fresh(),b=fresh()
 for(const t of [at(8,10,1),at(10,0,2),at(7,20,3)]){
  await settle(a,t)
  await settle(b,t)
  const x=buildVolume(a),y=buildVolume(b)
  assert.deepEqual(x,y)
  assert(!x.text.includes(a.clock.branchId))
  assert(x.stats.actions>200&&x.stats.delivered>1)
  assert(x.refs.actions.every(r=>r.turn<=a.turn))
 }
 const end=buildVolume(a)
 assert.match(end.text,/\[M:2\]/)
 assert.match(end.text,/\[F:3:/)
 assert.match(end.text,/\[W:office:0:4\]/)
})

