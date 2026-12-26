// The notebook is a projection of what Vale heard or received. A sighting
// creates a contact, never a right to read someone's memories or schedule.
import {at} from '../schedule.mjs'
import {answeredTopic} from './friend-talk.mjs'
import {stamp} from './records.mjs'
import {recordOf,afterTable,awaiting,nextShift,closeAt,supper,lastSeat} from './friend-ledger.mjs'
import {results,echoes,lines,tableNext,friendsMenu} from './old-friends.mjs'

export function contacts(w,people){
 const heard=new Map()
 for(const row of w.chat){
  if(!heard.has(row.id))heard.set(row.id,[])
  const {q,a,time,source,event}=row
  heard.get(row.id).push({q,a,time,source,event:event??'',...(source==='table'?{asked:answeredTopic(a)}:{})})
 }
 const a=recordOf(w),cards=[]
 for(const p of people){
  const history=heard.get(p.id)??[]
  if(!p.last&&!history.length)continue
  let effect=history.findLast(h=>h.event)?.event||''
  if(p.id==='martha'&&w.act.pledge)effect=w.act.breached?'我答应过只核公账。如今消息出了门，得再听听玛莎怎么说。':'我答应玛莎只查公账。她托我查清工钱，没许我公开她家的事。'
  if(w.signed.includes(p.id))effect='亲自签过工资账。要在点名时应声，还得当事人自己来。'
  const round=w.margin?.rounds?.find(r=>r?.worker===p.id)
  if(round)effect='交接回条写明，'+p.name+round.act+'。'
  if(p.id==='grace'&&a?.end)effect=results[afterTable(a)]
  if(p.id==='r139'&&a?.reply)effect=echoes.reply
  if(p.id==='r139'&&a?.signed)effect=echoes.signed
  cards.push({id:p.id,history:history.slice(-24),effect})
 }
 return cards
}

export function notebook(w,people){
 const cards=contacts(w,people),a=recordOf(w)
 if(!a)return {cards}
 const now=w.clock.nowMs
 // Build pairs exclusively from collected testimony. Blank sides are not
 // returned to the client, even in a rejected or already closed branch.
 const pairs=[]
 const pair=(year,title,l,r,note)=>{
  if(!a[l]&&!a[r])return
  const sides=[l,r].filter(key=>a[key]).map(key=>({id:lines[key][0],text:lines[key][3],time:stamp(a[key])}))
  pairs.push({year,title,sides,note})
 }
 pair('1871','半碗汤，两份差事','host','worker',
  a.back?'泵站付过汤钱。补发工钱能对上账，可那两家店听到过更正吗？':
  a.host&&a.worker?'她们都说钱补过了。一个人记得补钱，另一个人记得从此没人肯用她。':
  a.host?'我只听过掌柜的说法。该去后柜听听克莱尔要什么。':'克莱尔说排班纸上没写工钱。掌柜怎么说？')
 pair('1884','另一张写满的纸','slip','foreman',
  a.foreman?'一碗另写的汤可能被漏抄。饭菜的份数还证明不了井下有几个人。':'格蕾丝记得纸背有汤。把纸递出去的人有没有翻面？')
 pair('1856','围裙和第二桶水','apron','coin',
  a.coin?'她们几十年前就替对方担过错。围裙的旧情，和玛莎今天托我的私事，得分开。':'玛莎给酒馆送过围裙。我可以提起那桶水，不必说起她的信。')
 if(a.ferry)pairs.push({year:'1847',title:'夜渡晚点',sides:[
  {id:'r088',text:'借桌一晚。若真肯叫人坐下，烦请小掌柜把凳子都翻过来。',time:'夜校告示'},
  {id:'grace',text:lines.ferry[3],time:stamp(a.ferry)}],
  note:'伊夫琳记了五十年的倒凳子。她借的是个叫人敢坐下来的地方。'})
 const menu=friendsMenu(w)
 const until=nextShift(now)?.[0]
 const ready=awaiting(a)||(!a.host&&now<at(11)?at(11):0)||(!a.worker&&until>now?until:0)||(a.promise&&!a.covered&&now<supper?supper:0)
 const notes=['host','worker','apron','coin','ferry','slip','foreman','sent','reply','correct','signed','promise','covered','end']
 const last=notes.filter(k=>a[k]).sort((i,j)=>a[j]-a[i])[0]
 const result=afterTable(a)
 const status=result?results[result]:last==='host'&&a.worker?'格蕾丝以为这件事早已了结。克莱尔说，那两家店一直没人去解释。':last==='covered'?'碗筷都洗好了。等酒馆来信。':echoes[last]||''
 const next=tableNext(w,a)
 return {cards,table:{
  marks:Object.keys(a).filter(k=>!['version','branch'].includes(k)),menu,pairs,status,next,result,
  waiting:ready?stamp(ready):'',deadline:stamp(closeAt),closing:now>=lastSeat,
  paper:a.book?'copy':a.ink?'seal':''
 }}
}
