import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from './game.mjs'
import {buildData} from './fixtures.mjs'
const data=buildData()
const {play,preset,calendar}=create(data)
const doc=readFileSync(new URL('../../docs/gameplay/twenty-nine-seconds.html',import.meta.url),'utf8')
const web=new Function(doc.split('<script>')[1].split('const el=id')[0]+';return game')()
const route=(...ids)=>[...preset,...ids]
const pick=(f,id)=>f.options.find(x=>x.id===id)
const change=(path,d,id)=>path.map((x,i)=>calendar[i]===d?id:x)
const finish=(path,choices={})=>{
 const ids=path.slice()
 while(!play(ids).end){
  const p=play(ids)
  ids.push(choices[p.key]||p.options.find(o=>!o.lock).id)
 }
 return play(ids)
}
test('第六日、十日、十三日能独立改变第二十日的钱。商号出钱不进公匣',()=>{
 const old=data.wages['cash/quiet/ward/mutual'],privateFund=data.wages['cash/quiet/ward/merchant']
 assert.deepEqual([old.funds,old.promised,old.paid20,old.balance],[28,28,0,0])
 assert.deepEqual([privateFund.merchant,privateFund.paid20,privateFund.balance],[28,16,12])
 const direct=data.wages['file/ask/factory/mutual']
 assert.deepEqual([direct.paid6,direct.corrected,direct.balance],[0,16,24])
 assert.equal(data.wages['cash/quiet/water/mutual'].returned,24)
 for(const p of Object.values(data.wages))assert.equal(52-p.paid6+p.returned-p.paid20-p.promised,p.balance)
 assert.throws(()=>play([...preset.slice(0,12),'factory']))
 const left=play(route('reader','leave','both'))
 const chosen=change(preset,6,'file')
 assert.match(left.back,/十六便士还得等/)
 assert.match(play([...chosen,'reader','leave','both']).back,/领到十六便士/)
})
test('多花十分钟迟到二十九秒，承诺与墨水分开核算。代办只能做约过的事',()=>{
 assert.deepEqual(Object.values(data.walks).map(x=>[x.time,x.ok]),[['14:50:29',true],['14:52:29',true],['15:00:29',false],['15:02:29',false]])
 const early=play(route('reader','leave')),late=play(route('reader','check'))
 assert.ok(!pick(early,'both').lock&&pick(early,'both').warn)
 assert.ok(pick(late,'both').lock&&pick(late,'union').lock&&pick(late,'guild').lock)
 assert.throws(()=>play(route('reader','check','both')))
 assert.ok(!pick(play(route('mate','check')),'proxy').lock)
 assert.ok(pick(play(route('proof','leave')),'proxy').lock)
 const noInk=change(change(preset,3,'move'),12,'shift')
 assert.equal(play(noInk).ink,0)
 assert.throws(()=>play([...noInk,'reader','leave','both']))
 assert.equal(play(route('reader','leave','both')).ink,1)
 assert.equal(play(route('reader','leave','union')).ink,2)
})
test('先看人再约差，船坞和学会各有一条亲自能做的事',()=>{
 const strangers=change(change(preset,7,'learn'),14,'speak')
 // D7 走分封，D18 匿名复函没到。厂窗和风暴也从未一起办过事。
 assert.ok(pick(play(strangers),'reader').lock)
 assert.ok(pick(play(strangers),'mate').lock)
 assert.throws(()=>play([...strangers,'mate']))
 assert.equal(pick(play(change(strangers,18,'real')),'reader').lock,'')
 const factory=change(change(strangers,10,'ask'),13,'factory')
 assert.equal(pick(play(factory),'mate').lock,'')
 const page=play(route('mate','check'))
 assert.deepEqual(page.options.filter(o=>!o.lock).map(o=>o.id),['hand','proxy','waitKin'])
 assert.ok(page.messages.some(m=>m.from.includes('工友')))
 assert.ok(play(route('negative','check')).options.filter(o=>!o.lock).length>1)
 const stayed=play(route('proof','check','waitKin'))
 assert.match(stayed.back,/旧主家又响了/)
 assert.ok(stayed.messages.some(m=>m.from.includes('莫罗')&&m.text.includes('舅舅')))
 assert.equal(stayed.ink,page.ink)
})
test('商号先告带来实在的半班工，拒绝后不能再让工友同时跑鱼市',()=>{
 const both=route('mate','check','proxy')
 const single=route('mate','check','hand')
 const hired=play(both),free=play(single)
 assert.match(hired.text,/先挂在商号栈门/)
 assert.match(pick(hired,'relay').lock,/短工/)
 assert.ok(hired.messages.some(m=>m.text.includes('鱼摊我去不了')))
 assert.throws(()=>play([...both,'relay']))
 assert.equal(pick(free,'relay').lock,'')
 assert.ok(pick(play(route('reader','leave','both')),'relay').lock)
 assert.match(play([...both,'mail']).back,/搜寻仍停着/)
 assert.match(play([...single,'relay']).back,/重开了未归栏/)
 assert.deepEqual(play(both),hired)
})
test('工友补工、另有陪同与未误销、补回、到门分别结算',()=>{
 const relay=route('mate','check','hand','relay')
 const guide=[...relay,'limit','guide']
 const after=play([...relay,'limit'])
 assert.match(after.back,/外区件已寄出/)
 assert.match(after.back,/没收到敲门回条/)
 assert.ok(after.messages.some(m=>m.text.includes('补回去')))
 assert.match(pick(after,'guide').hint,/玛莎可能独自/)
 assert.match(pick(play([...change(relay,16,'host'),'limit']),'guide').hint,/答应陪/)
 assert.match(pick(play([...relay,'fish']),'guide').hint,/玛莎可能独自/)
 const account=(path,label)=>finish(path).ledger.find(([k])=>k===label)[1]
 assert.match(account(guide,'没有跟去的地方'),/玛莎独自/)
 assert.match(account(change(guide,16,'host'),'没有跟去的地方'),/玛莎赴约有伴/)
 const register=(...tail)=>account(route(...tail),'鱼市的未归栏')
 assert.match(register('proof','check','hand','mail','limit'),/未曾误销。没收到到门回条/)
 assert.match(register('proof','check','hand','mail','fish'),/未曾误销。到门查过/)
 assert.match(register('mate','check','proxy','mail','fish'),/第 22 日急差补回了名字。没收到到门回条/)
 assert.match(register('mate','check','hand','relay','fish'),/第 21 日补回了名字。到门查过.*另寄外区复核件/)
 assert.match(register('mate','check','proxy','fish','limit'),/第 21 日补回了名字。到门查过.*没有另寄/)
 assert.throws(()=>play(route('mate','check','proxy','fish','fish')))
})
test('试航两人，与大潮夜的十人和第二趟递话分别结算',()=>{
 for(const b of Object.values(data.boats)){
  assert.equal(b.pilot,2)
  assert.equal(b.crew,b.last==='空缺'?0:10)
  if(b.last==='罗伊')assert.ok(!b.ashore)
  if(b.handover)assert.equal(b.crew,10)
 }
 assert.equal(data.boats['none0'].arrival,null)
 assert.equal(data.boats['none1'].arrival,'22:50')
 assert.equal(data.boats['none2'].arrival,'23:00')
 assert.equal(data.boats['mutual0'].arrival,'22:50')
 assert.equal(data.boats['mutual8'].arrival,null)
 assert.equal(data.boats['mutual10'].arrival,'23:00')
 assert.equal(data.boats['mutual4'].handover,true)
 assert.equal(data.boats['mutual0'].handover,false)
})
test('三次不同的车单，拒绝不被覆写，隐秘抄录不会出现在回执',()=>{
 const c=data.cars
 assert.ok(Object.values(c).every(x=>x.reply==='不接班'))
 assert.equal(c['0file'].payer,'卢克')
 assert.equal(c['0file'].seized,false)
 assert.equal(c['0shift'].seized,true)
 assert.equal(c['0shift'].payer,'卢克')
 assert.equal(c['1file'].ride,false)
 assert.equal(c['1driver'].delivery,'10:25:30')
 assert.equal(data.orders.fund.control,'回程联保')
 assert.equal(data.orders.driver.control,'北岸商会')
 assert.equal(data.orders.driver.order,'候回')
 assert.equal(data.orders.seal.order,'接人')
 assert.ok(!JSON.stringify(data.orders).includes('leaked'))
 const f=finish(route('mate','check','proxy'),{27:'fare',29:'driver',30:'close'})
 assert.equal(f.letters.length,1)
 assert.match(f.ledger[5][1],/候回/)
 const without=finish(change(preset,17,'lesson'))
 assert.match(without.ledger[5][1],/未收到新联保/)
})
test('鱼市的所见传到后桌，女工只交自己答应的部分，封住副联便没有这次求助',()=>{
 const arrive=(d21,d22,trip='driver')=>{
  const ids=route('mate','check','hand',d21,d22)
  while(play(ids).key!==29)ids.push(play(ids).options.find(o=>!o.lock).id)
  return [...ids,trip]
 }
 const privateOnly=arrive('relay','limit'),count=arrive('mail','limit'),visit=arrive('fish','limit')
 assert.equal(play(visit).key,'29b')
 assert.ok(pick(play(privateOnly),'paper').lock)
 assert.throws(()=>play([...privateOnly,'paper']))
 assert.match(play([...privateOnly,'escort']).back,/暂缓/)
 assert.match(play([...count,'escort']).back,/已办交接/)
 const paper=play([...visit,'paper'])
 assert.match(paper.back,/暂缓/)
 assert.deepEqual(paper.messages,[])
 assert.match(play([...visit,'job']).messages[0].text,/半班钱/)
 const second=arrive('relay','fish','fund')
 assert.match(play([...second,'paper']).back,/暂缓/)
 const sealed=arrive('fish','limit','seal')
 assert.equal(play(sealed).key,30)
 assert.throws(()=>play([...sealed,'paper']))
 assert.throws(()=>play([...sealed,'listen','job']))
 assert.ok(!JSON.stringify(paper).includes('跑腿人私下'))
})
test('重放三十天，检查每一个合法行动均可到达，每段有取舍，控件与规则一致',()=>{
 const hits=new Set(),all=new Set(),ending=new Set()
 let seed=1897
 for(let i=0;i<1024;i++){
  const path=[],branches=Array(10).fill(0)
  for(const key of calendar){
   const p=play(path)
   if(key==='29b'&&p.key===30){
    assert.ok(path[16]!=='laundry'||path.at(-1)==='seal')
    continue
   }
   assert.equal(p.key,key)
   assert.equal(p.period,Math.floor((p.day-1)/3))
   assert.ok(p.ink>=0&&p.ink<=3)
   for(const x of p.options)all.add(key+':'+x.id)
   const options=p.options.filter(x=>!x.lock)
   assert.ok(options.length>0)
   if(options.length>1)branches[p.period]++
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   const choice=options[Math.floor(seed/4294967296*options.length)]
   hits.add(key+':'+choice.id)
   if(i<8)assert.deepEqual(web.play(path),p)
   path.push(choice.id)
  }
  assert.ok(branches.every(n=>n>=2))
  const final=play(path)
  assert.deepEqual(web.play(path),final)
  assert.ok(final.end&&final.ink>=0)
  ending.add(final.ledger.map(x=>x[1]).join('/'))
 }
 assert.deepEqual(hits,all)
 assert.throws(()=>play(['late','bogus']))
 console.log('覆盖',hits.size,'个时点选项，结账组合',ending.size)
})

