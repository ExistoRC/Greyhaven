import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {backing,jane,roy,join} from '../../docs/chronicles/protection/joint-shift.mjs'
import {berth} from './berth.mjs'

test('两人能到班时，与旧版 48 组艇班、移送和分项接管一致',()=>{
  const read=p=>JSON.parse(readFileSync(new URL('../../docs/chronicles/'+p,import.meta.url),'utf8'))
  const roster=read('protection/harbour-duty.json'),police=read('police/thirty-day-duty.json')
  for(const fund of backing)for(let i=0;i<16;i++){
    const x={fund,stay:!!(i&1),kin:!!(i&2),watch:!!(i&4)},removed=!!(i&8)
    const {deck,office}=join(roster,police,{...x,leak:removed})
    const b=berth({...x,removed})
    assert.deepEqual(b.crew,deck.crew)
    assert.equal(b.paid,deck.advance)
    assert.equal(b.payer,deck.payer)
    assert.equal(b.handover,office.handover)
    assert.equal(b.relay,deck.ashore&&!office.removed)
  }
})

test('简没能入班，释放预留。罗伊上艇就失去岸线，若也不能上艇则撤班',()=>{
  for(const state of ['absent','dead','shoreOnly','incapable']){
    const b=berth({jane:state})
    assert.equal(b.last,roy)
    assert.equal(b.relay,false)
    assert.deepEqual([b.reserved,b.released,b.paid,b.payer],[28,28,0,'none'])
    const gap=berth({jane:state,roy:'shoreOnly'})
    assert.deepEqual([gap.crew.length,gap.handover,gap.relay],[0,false,true])
  }
  const external=berth({jane:'dead',fund:'merchant'})
  assert.deepEqual([external.reserved,external.released,external.paid],[0,0,0])
})

test('在岸、能递信和已获入口消息分别成立，22 点失去递信能力不倒扣简的工钱',()=>{
  for(const patch of [{roy:'absent'},{roy:'dead'},{roy:'incapable'},{roy:'noRelay'},
      {relayAt22:false},{removed:true},{permission:false},{saw:false},{royAccepts:false}]){
    const b=berth({...patch,kin:true})
    assert.equal(b.ashore,!['absent','dead'].includes(patch.roy))
    assert.deepEqual([b.last,b.reserved,b.released,b.paid],[jane,28,0,28])
    assert.equal(b.relay,false)
    assert.equal(b.family,true)
    assert.equal(berth({...patch,kin:true,kinSaw:false}).family,false)
    assert.equal(berth({...patch,kin:true,kinAvailable:false}).family,false)
    assert.equal(berth(patch).family,false)
  }
  assert.equal(berth({fund:'none',roy:'noRelay'}).last,roy)
  assert.throws(()=>berth({roy:'unknown'}))
  assert.throws(()=>berth({saw:'false'}))
})

test('原九岗有空缺，两个替手都在也不能顶另一职种，不付未开的班',()=>{
  const b=berth({ninePresent:false})
  assert.deepEqual([b.ready,b.crew.length,b.last,b.paid,b.released],[false,0,null,0,28])
  assert.deepEqual([b.ashore,b.relay,b.handover],[true,true,false])
})
