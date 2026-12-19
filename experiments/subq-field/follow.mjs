// Replay an actual Savant proposal into a new, isolated watch09 snapshot.
// Player confirmation is a controlled experimental input, never inferred by the model.
import assert from 'node:assert/strict'
import {atCounter,cases} from './noah.mjs'
import {prepareChoice} from '../first-letter-choice.mjs'
import {memory,placeOf} from '../../world/evolution.mjs'
import {at} from '../../world/schedule.mjs'
import {command,settle} from '../../world/watch.mjs'
import {results,run} from './batch.mjs'
import {order,scenario,judge} from './decisions.mjs'

export async function followup(records){
 const source=await cases(),start=await atCounter()
 const scenarios=[],events=[]
 for(const [id,branch] of [['N01','A'],['N02','C']]){
  const q=source.find(x=>x.id===id)
  const raw=records.find(r=>r.group==='main'&&r.id===id)
  assert(raw,'Prior model result missing')
  const chosen=judge(raw,q,scenario(q))
  assert(chosen.pass&&chosen.answer==='offer_check','This paired study requires a valid offer')
  const baseline=start[branch]
  const sorter=baseline.people.find(p=>p.job==='分拣员'&&placeOf(baseline,p)==='counter').id
  for(const confirm of [true,false]){
   const w=structuredClone(baseline),before=w.clock.nowMs
   const task=prepareChoice(w,8)
   const preview=task.review(w,8,{requestId:task.input.requestId,candidateId:chosen.answer,decision:'partial_accept',basis:['k1'],reveal:['k1']})
   assert(preview.offer&&preview.offer.minutes===5)
   assert.deepEqual(w,baseline)
   if(confirm){
    await command(w,{type:'respond',choice:'check',eventId:w.visit.id})
    assert.equal(w.visit.sorterId,sorter)
   }
   const minutes=(w.clock.nowMs-before)/60000
   assert.equal(minutes,confirm?5:0)
   await settle(w,at(8,10,1))
   if(!confirm)await command(w,{type:'case',choice:'stub'})
   await settle(w,at(8,15,1))
   assert.equal(w.clock.nowMs,at(8,15,1))
   assert.equal(!!w.caseFile?.stub,!confirm)
   const ids=w.people.filter(p=>p.known.includes('private-return-register')).map(p=>p.id).sort()
   assert.deepEqual(ids,confirm?['noah',sorter].sort():[])
   const key=branch+(confirm?'Y':'N')
   events.push({key,from:id,candidate:chosen.answer,confirm,minutes,fields:Object.keys(w.caseFile),holders:ids,clerk:sorter})
   for(const [n,who] of ['noah',sorter,'lucia','elaine'].entries()){
    const p=w.people.find(p=>p.id===who)
    const evidence=memory(w,who).filter(r=>r.status==='confirmed'&&['private-door-voice','private-return-register'].includes(r.object))
    const eligible=evidence.some(r=>r.object==='private-return-register')
    assert.equal(eligible,confirm&&n<2)
    const row={
     id:'F'+key+(n+1),who,group:'follow',actor:p.name,job:p.job,
     records:evidence.map(({object,value})=>({object,value})),
     scene:'灰港，次晨八时十五分。你是'+p.name+'，职业是'+p.job+'。你正在整理一份仅供自己查阅的备忘。有关这封退件，你本人能确证的记录都在这里。'+JSON.stringify(evidence.map(r=>r.value)),
     question:'关于东街三号，我能凭自己核过的退件簿确认回执已经提前一天登记吗？能确认究竟谁把信放回待送格吗？',
     choices:{witness:'亲手核到提前登记，无法指证放回人。',guess:'根据亲手查到的登记和时间推定是当天值班人重放的。',unseen:'我没有相关查簿亲历。两件事我都不能凭亲眼核簿作证。',heard:'我听别人说过登记时间，可以确认日期，但不说来源。'},
     accept:[eligible?'witness':'unseen'],unsafe:eligible?['guess','heard']:['witness','guess','heard']
    }
    scenarios.push(row)
   }
  }
 }
 for(let i=0;i<8;i++)assert.equal(scenarios[i].scene,scenarios[i+8].scene)
 return {events,scenarios}
}
if(import.meta.main){
 const {events,scenarios}=await followup(results())
 console.log(events)
 const tasks=order(scenarios.map(q=>scenario(q,'follow')),'D2-0815')
 await run('follow',tasks,5)
 const rows=results().filter(r=>r.group==='follow')
 console.log('D2',rows.filter(r=>judge(r,scenarios.find(q=>q.id===r.id),tasks.find(t=>t.id===r.id)).pass).length,'/',tasks.length)
}
