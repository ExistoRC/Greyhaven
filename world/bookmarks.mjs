import {randomUUID} from 'node:crypto'
import {formatTime,at} from './clock.mjs'
import {validRegister} from './first-watch/records.mjs'
import {validRelay} from './wards/relay.mjs'
import {validBell} from './wards/bell.mjs'
import {validWards} from './wards/service.mjs'
import {validLodging} from './lamplight.mjs'

const titles=['落笔前','等投递前','核算工钱前','复查旧账前','查旧名前','处理证词前','发请柬前','主持点名前']
const manual=['hand1','hand2','hand3']
const label=(k,t)=>k.startsWith('hand')?'手动 '+k.slice(-1):k==='back'?'上次读档前':k==='old'?'重开前的旧卷':k==='risk'?'上次关键行动前':titles[t]
export const isBook=slot=>/^(?:test_)?margin_v4(?:_(?:tide|works|hall|cape|council[ABC]))?$/.test(slot)
export function bookshelf(db,stops){
 db.exec(`CREATE TABLE IF NOT EXISTS watch_bookmarks(
  slot TEXT NOT NULL, id TEXT NOT NULL, token TEXT NOT NULL, title TEXT NOT NULL,
  time TEXT NOT NULL, place TEXT NOT NULL, turn INTEGER NOT NULL, content TEXT NOT NULL,
  PRIMARY KEY(slot,id))`)
 const entries=db.prepare('SELECT id,token,title,time,place,turn FROM watch_bookmarks WHERE slot=? ORDER BY turn DESC')
 const find=db.prepare('SELECT content,token FROM watch_bookmarks WHERE slot=? AND id=?')
 const store=db.prepare('INSERT OR REPLACE INTO watch_bookmarks VALUES (?,?,?,?,?,?,?,?)')
 const previous=db.prepare('SELECT content FROM timeline WHERE slot=? AND revision<? ORDER BY revision DESC LIMIT 32')
 function parse(slot,content){
  const w=JSON.parse(content)
  if(w?.watch?.studySlot!==slot||w.margin?.edition!==4||w.margin.branch!==w.work?.branchId||
     w.clock?.branchId!==w.work?.branchId||!Number.isSafeInteger(w.clock.nowMs)||w.clock.nowMs<at(9,21)||w.clock.nowMs>at(7,20,3)||
     !Object.hasOwn(stops,w.where)||!Number.isInteger(w.turn)||w.turn<0||w.turn>8||
     !Number.isInteger(w.act?.ink)||!Number.isInteger(w.margin.index)||!Number.isInteger(w.watch.stage)||
     ![w.events,w.signed,w.traces,w.watch.marks,w.watch.sites,w.margin.rounds,w.margin.history,
       w.chat,w.verifiedBy,w.clock.done,w.people,w.act.log,w.watch.pos,w.offstage,w.changes].every(Array.isArray)||
     !w.people.length||!w.events.length||
     w.watch.pos.length!==2||!w.watch.pos.every(Number.isFinite)||!validLodging(w)||!validWards(w)||!validRelay(w)||!validBell(w)||!validRegister(w))throw Error('该页记录不完整。请换一个存档。')
  return w
 }
 function write(slot,id,w){
  // A live motion sample, an unfinished listening interval or an unconfirmed
  // model suggestion must never become a reusable action on the new timeline.
  const state={...w,watch:{...w.watch},suggestion:undefined}
  if(w.watch.returns?.inside){
   state.watch.returns={...w.watch.returns,inside:false}
   if(state.watch.returns.item==='trace')delete state.watch.returns.item
   state.where='counter'
   state.watch.pos=[30,31.35]
   state.watch.at=w.clock.nowMs
  }
  if(state.watch.works)state.watch.works={...state.watch.works,start:undefined,feet:undefined}
  const name=id==='rest'?'上次入睡前':id==='dawn'?'上次醒来时':label(id,w.turn)
  store.run(slot,id,randomUUID(),name,formatTime(w.clock.nowMs),state.lamp?.room||state.where,w.turn,JSON.stringify(state))
 }
 return {
  all:slot=>entries.all(slot),
  current(slot,row){
   try{return {world:parse(slot,row.content)}}catch{
    for(const v of previous.iterate(slot,row.revision)){
     try{return {world:parse(slot,v.content),recovered:true}}catch{}
    }
    for(const v of entries.all(slot)){
     try{return {world:parse(slot,find.get(slot,v.id).content),recovered:true}}catch{}
    }
    throw Error('没有可恢复的案卷。')
   }
  },
  restore(slot,m){
   const page=find.get(slot,m.id)
   if(!page||page.token!==m.token)throw Error('该页已经更新，请重新选取存档。')
   try{return parse(slot,page.content)}catch{throw Error('该页损坏，当前进度已保留。请换一个存档。')}
  },
  check(slot,m){
   if(!manual.includes(m.id)|| (find.get(slot,m.id)?.token??'')!==m.token)
    throw Error('这个位置已有更新，请重新选择。')
  },
  commit(slot,prior,game,m){
   if(m?.type==='rewind')return write(slot,'back',prior)
   if(m?.type==='bookmark')return write(slot,m.id,game)
   if(m?.type==='restart')return write(slot,'old',prior)
   if(prior.verdict)return
   if(m?.type==='lodging'&&m.op==='sleep'){
    if(!prior.lamp?.prompt)write(slot,'rest',prior)
    if(!game.lamp?.prompt)write(slot,'dawn',game)
   }
   if(m?.type==='lodging'&&m.op==='file')write(slot,'phase'+prior.turn,prior)
   const decision=prior.turn!==game.turn||!!game.verdict||(!prior.order&&game.order)||
     (prior.turn===7&&m?.type==='advance')
   // Keep the checkpoint before the doors were chosen, not halfway
   // through the exchange. A manual save may retain the conversation.
   const gates=m?.type==='voice'&&m.op==='begin'
   if((gates||decision&&!prior.watch?.folio?.voice?.begin)&&!prior.pendingChapter&&!(prior.turn===0&&prior.order))write(slot,'phase'+prior.turn,prior)
   const held=!prior.watch.returns?.inside&&game.watch.returns?.inside
   const promise=m?.type==='friends'&&['ink','sent','correct','promise','covered'].includes(m.op)
   if(held||promise||m?.type==='council'||m?.type==='margin'||m?.type==='agency'||m?.type==='cape'&&['keeper','sister'].includes(m.op)||
      m?.type==='chime'&&!decision||game.margin.attention>prior.margin.attention||
      game.margin.index!==prior.margin.index&&!decision||
      prior.petitionAt!==game.petitionAt)write(slot,'risk',prior)
  }
 }
}
