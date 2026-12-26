import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {desks,eligible,month,policies,samples,situations,paths,summary,attendance,offline} from './desks.mjs'

test('同一份收条、未来的见闻、同一个人分身均不能立约',()=>{
 const {people,cases}=desks[0]
 assert.ok(eligible(people,cases,11))
 assert.ok(!eligible(people,cases,10))
 assert.ok(!eligible(people,[[2,'旧事'],[9,'旧事']],11))
 assert.ok(!eligible([people[0],people[1],people[0]],cases,11))
 assert.equal(month({asks:1,missing:'iris'}).founded,0)
 assert.equal(month({asks:16,relief:false}).founded,0)
 assert.equal(month({asks:16,relief:true}).founded,1)
 assert.equal(month().ride.reply,'不接班')
 assert.deepEqual(attendance,{'19:30':{people:168,six:51},'20:30':{people:168,six:19}})
})

test('先有共同经历，再有独立交接。人手和上限分别结算',()=>{
 assert.equal(month({asks:0}).founded,0)
 const r=month({...samples[3],policy:3})
 assert.equal(r.founded,1)
 assert.match(r.groups[3].wait,/梅格/)
 // D24 仍在等梅格；D25 才改走合办，不能追改 D24 已经办过的一笔。
 assert.equal(r.log.find(x=>x.id==='door'&&x.type==='合办').day,25)
 assert.equal(r.decisions.find(x=>x.id==='door'&&x.day===24).review,false)
 assert.equal(r.groups[3].appeal,30)
 assert.equal(r.groups[3].held,0)
 const full=month(samples[4])
 assert.equal(full.groups[3].born,25)
 assert.ok(full.groups[4].wait.includes('整月'))
 assert.equal(full.founded,3)
 assert.equal(full.peak,2)
 assert.equal(full.live,1)
 assert.equal(full.groups[4].appeal,29)
 assert.equal(full.decisions.filter(x=>x.review&&x.id==='fare').length,1)
 const refused=month({...samples[4],cooperate:false})
 assert.ok(!refused.decisions.some(x=>x.review))
 assert.deepEqual(full.history,refused.history)
 assert.equal(full.moved,refused.moved)
})

test('一个后桌时段只有一件提案。失去独立席位不撤旧令，签认与排次序分开',()=>{
 const full=month(samples[4]),turn=month({...samples[4],rotation:true}),none=month({...samples[4],accept:false})
 assert.equal(full.hearing.id,'work')
 assert.equal(turn.hearing.id,'hull')
 assert.equal(none.hearing.id,'work')
 assert.notEqual(full.hearing.followup,none.hearing.followup)
 assert.equal(month({...samples[4],missing:'grace'}).hearing.id,null)
 assert.deepEqual(full.history[23].active,['work','hull'])
 assert.deepEqual(full.history[23].legacy,[])
 assert.ok(!full.history[24].active.includes('work'))
 assert.deepEqual(full.history[24].legacy,['work'])
 assert.deepEqual(full.history[29].legacy,['work'])
 assert.deepEqual(none.history[29].legacy,[])
 for(const id of [...full.hearing.present,'grace']){
  assert.equal(paths[id].ready,true)
  assert.ok(paths[id].arrival<'16:05:00'&&paths[id].back<'16:50:00')
 }
 assert.equal(paths.r025.ready,false)
 assert.equal(month({...samples[2],renew:2,rotation:true}).hearing.id,'press')
})

test('容量对照分母与晚到者。五家满压共三十二组，每一次都能争取一次附议',()=>{
 const a=summary()
 assert.deepEqual(a.map(x=>x.all.n),[243,243,243,243])
 assert.deepEqual(a.map(x=>x.demand[2].total),[62,76,76,76])
 assert.deepEqual(a[1].demand[2].distribution,[0,4,36,0,0,0])
 assert.deepEqual(a[1].demand[5].distribution,[0,0,0,32,0,0])
 assert.equal(a[1].demand[5].fare,0)
 assert.equal([...situations()].filter(x=>x.count===5&&month(x).groups[4].appeal===29).length,32)
})

test('全量核四套策略和四个开关。离线页与脚本一致，所有借调、交接和排次序有归属',()=>{
 const html=readFileSync(new URL('../../docs/gameplay/tenth-table.html',import.meta.url),'utf8')
 const script=offline()
 assert.ok(html.includes(script))
 const replay=new Function(script+'\nreturn month')()
 let n=0
 for(const s of situations())for(let policy=0;policy<4;policy++)for(let bits=0;bits<16;bits++){
  const params={...s,policy,rotation:Boolean(bits&1),accept:Boolean(bits&2),cooperate:Boolean(bits&4),relief:Boolean(bits&8)}
  const r=month(params)
  assert.deepEqual(replay(params),r)
  const limit=policies[policy]
  assert.ok(r.founded<=limit.ever&&r.peak<=limit.live&&r.live<=r.peak)
  assert.equal(r.decisions.length,10)
  const booked=new Set()
  for(const w of r.work){
   const key=[w.id,w.day,w.slot].join('/')
   assert.ok(!booked.has(key))
   booked.add(key)
  }
  for(const h of r.history){
   const members=h.active.flatMap(id=>desks.find(x=>x.id===id).people)
   assert.equal(new Set(members).size,members.length)
   assert.ok(h.legacy.length<=1)
   if(h.day<25||!params.accept)assert.deepEqual(h.legacy,[])
   assert.equal(h.founded,r.groups.filter(x=>x.born&&x.born<=h.day).length)
  }
  for(const d of r.decisions){
   const spec=desks.find(x=>x.id===d.id)
   assert.equal(d.sign,spec.sign)
   assert.ok(!d.moved||r.history[d.day-1].active.includes(d.id))
   assert.equal(d.by,d.moved?spec.name:spec.old)
   assert.equal(d.priority,d.moved?spec.priority:spec.regular)
   if(d.review)assert.ok(params.cooperate&&!d.moved)
  }
  if(!params.relief)assert.equal(r.groups[4].born,0)
  assert.ok(r.work.filter(w=>w.job==='后桌').length<=3)
  n++
 }
 assert.equal(n,15552)
})

