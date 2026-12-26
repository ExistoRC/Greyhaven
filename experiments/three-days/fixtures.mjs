import {readFileSync} from 'node:fs'
import {join,backing,jane,roy} from '../../docs/chronicles/protection/joint-shift.mjs'
import {decide,normal,portKey} from '../../docs/chronicles/mutual-aid/paydays.mjs'
import {clockAt,plan,traveler,when} from '../../world/port/travel.mjs'
import {run as coach} from '../coalition/story.mjs'
import {month} from '../associations/desks.mjs'
import {handover} from '../associations/handover.mjs'
import {hearing} from '../absence/hearing.mjs'

const json=p=>JSON.parse(readFileSync(new URL('../../docs/chronicles/'+p,import.meta.url),'utf8'))
const roster=json('protection/harbour-duty.json'),police=json('police/thirty-day-duty.json')
export function buildData(){
 // 清点旧模型真实给付，试航艇与特别班不共用名额。先将四种上岸条件分开。
 const ports={},boats={},wages={}
 for(const fund of backing)for(let i=0;i<16;i++){
  const stay=!!(i&1),kin=!!(i&2),watch=!!(i&4),leak=!!(i&8)
  const {deck,post,office}=join(roster,police,{fund,stay,kin,watch,leak})
  if(!leak)ports[portKey(fund,{...normal,stay,kin,watch})]={deck,post,office}
  boats[fund+i]={pilot:deck.pilot.length,crew:deck.crew.length,last:deck.last===jane?'简':deck.last===roy?'罗伊':'空缺',
   ashore:deck.ashore,removed:office.removed,arrival:post.officer,source:post.source,handover:office.handover}
 }
 for(const first of ['cash','file'])for(const door of ['quiet','ask'])
 for(const trip of ['water','factory','ward'])for(const ask of ['mutual','merchant','queue']){
  const route=[first,door,trip,ask]
  const r=decide(route,{},ports)
  const {paid6,returned,earned,gone,noted,corrected,funds,promised,paid20,merchant,balance}=r
  wages[route.join('/')]={
   paid6,returned,earned,gone,noted,corrected,funds,promised,paid20,merchant,balance,
   fund:r.port.deck.payer,held:funds-paid20-promised
  }
 }
 const walks={}
 for(const spent of [0,2,10,12]){
  const trip=plan(traveler('learn',clockAt(20,14,40+spent)),'yard')
  walks[spent]={time:when(trip.arrival,true),ok:trip.arrival<clockAt(20,15,0),m:trip.distance}
 }
 const cars={}
 for(const relief of [false,true])for(const dispatch of ['file','driver','shift']){
  const r=coach({relief,dispatch,inquiry:'silent'})
  cars[Number(relief)+dispatch]={yes:r.past.yes,reply:r.past.reply,paid:r.paid,ride:r.ride,payer:r.payer,
   reportAt:r.reportAt,delivery:r.delivery,automatic:r.automatic,seized:r.seized}
 }
 const base=month({asks:17,renew:1,relief:true}),orders={},witness={}
 for(const action of ['seal','fund','driver','away']){
  const r=handover(base,{action})
  // 只带回有回执的事实，抄手私下递出的东西不进玩家手帐。
  orders[action]={time:r.trip?.arrival??null,order:r.today.order,control:r.next.control,sealed:r.sealed}
  if(!r.leaked||action==='away')continue
  // 本条路线里女工明确表示无人同行就不赴约。本人不能来时，另封也须经事先授权。
  const proved=handover(base,{action,proof:true}).next
  const book={[action]:{incident:r.leaked,order:r.today.order,unproved:r.next,proved}}
  for(const will of ['count','private','reserve'])for(const aid of ['escort','paper','job','none']){
   const h=hearing(book,{trip:action,will,aid,scene:aid==='escort'?'quiet':'missing'})
   witness[[action,will,aid].join('/')]={
    control:h.next.control,reply:h.reply,paid:h.paid,covered:h.covered
   }
  }
 }
 return {boats,wages,walks,cars,orders,witness}
}

