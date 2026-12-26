// 只重算 6.1 第 28 日的三个交接点。试航已成，缺员原因由外部事件给定。
import {assign, backing, roy} from '../../docs/chronicles/protection/joint-shift.mjs'

// 能否到场、上艇、跑岸线分别检查。缺勤只说明这一班没到。
const abilities={
  ready:     {here:true,  board:true,  carry:true},
  shoreOnly: {here:true,  board:false, carry:true},
  noRelay:   {here:true,  board:true,  carry:false},
  incapable: {here:true,  board:false, carry:false},
  absent:    {here:false, board:false, carry:false},
  dead:      {here:false, board:false, carry:false}
}
const defaults={
  fund:'mutual', jane:'ready', roy:'ready', stay:false, watch:true,
  ninePresent:true, removed:false, permission:true, saw:true, relayAt22:true,
  royAccepts:true, kin:false, kinSaw:true, kinAvailable:true
}

export function berth(patch={}){
  const x={...defaults,...patch}
  for(const [key,value] of Object.entries(x)){
    const ok=key==='fund'?backing.includes(value):
      key==='jane'||key==='roy'?typeof value==='string'&&Object.hasOwn(abilities,value):
      Object.hasOwn(defaults,key)&&typeof value==='boolean'
    if(!ok)throw Error('夜船条件有误 '+key)
  }
  // D20 已问过简和船坞。商号的承诺不动用互助会周转金。
  const reserved=x.fund==='mutual'?28:0
  const j=abilities[x.jane], r=abilities[x.roy]
  // 21:30 按到班结算。罗伊缺勤时留空第十席，不能从试航班借人。
  // 原九岗有空缺，两个第十岗候选人不能顶别的岗位。此时不调用满员分配。
  const deck=x.ninePresent
    ?assign({launch:true,fund:x.fund,relief:j.board,stay:x.stay||!r.board})
    :{payer:'none',advance:0,ready:false,crew:[],last:null}
  const released=reserved-(deck.payer==='mutual'?deck.advance:0)
  // 22:00 再核传话。此时的变化不能倒改救生衣和工钱。
  const ashore=r.here&&!deck.crew.includes(roy)
  const relay=ashore&&r.carry&&x.relayAt22&&x.royAccepts&&!x.removed&&x.permission&&x.saw
  const family=x.kin&&x.kinSaw&&x.kinAvailable
  return {reserved,released,paid:deck.advance,payer:deck.payer,crew:deck.crew,last:deck.last,
    ready:deck.ready,ashore,relay,family,handover:deck.ready&&x.watch}
}
