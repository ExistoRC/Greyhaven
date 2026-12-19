import {at,formatTime} from './clock.mjs'
import {memory,placeOf,record} from './evolution.mjs'

const person=(w,id)=>w.people.find(p=>p.id===id)
const source=(w,id,key)=>memory(w,id).find(r=>r.object===key)
const note=(w,text)=>w.events.push({turn:w.turn,time:formatTime(w.clock.nowMs),text})
const otherSide='private-door-voice'
const tip='private-reporter-tip'
const returned='private-letter-query'

// A receipt, a reported voice and a personal observation are three different
// sources. Only the tested player-facing text goes into the journal. The
// resident's private record is never attached to a remote receipt.
export function hearNoah(w){
 if(!w.clock||w.visit?.status!=='heard'||w.visit.actorId!=='noah'||w.visit.place!==w.where)return
 const voice=source(w,'noah',otherSide)
 if(!voice||w.caseFile?.account)return
 const file=w.caseFile??={}
 file.account={atMs:w.clock.nowMs,sourceId:voice.id}
 note(w,'诺亚压低声音。「第三下敲完，里头有个女人说了声『到』。像里德太太。我隔着门，没看见人。」')
}

function promised(w){
 return w.act.delivery==='accepted'&&w.act.pledge&&
  w.act.talk.some(t=>t.id==='martha'&&t.intent==='promise')&&
  source(w,'martha','private-ink')
}

export function caseOptions(w){
 if(!w.clock||w.verdict)return []
 const file=w.caseFile,actions=[]
 const {nowMs}=w.clock
 if(w.where==='counter'&&w.turn>=3&&w.turn<=4&&!file?.stub&&
    w.act.delivery==='absent'&&w.visit?.outcome==='absent'&&
    ['expired','declined'].includes(w.visit.status))
  actions.push({choice:'stub',label:'申请东街三号的纸质存根',minutes:5})
 if(w.where==='gate'&&!file?.checkIn&&w.turn<=4&&nowMs>=at(16)&&
    (w.knock?.outcome==='absent'||w.act.delivery==='refused'))
  actions.push({choice:'checkIn',label:'在厂门核对工人出勤簿',minutes:3})
 if(w.turn===2&&!w.act.breached&&nowMs<at(18)&&placeOf(w,person(w,'elaine'))===w.where&&promised(w))
  actions.push({choice:'disclose',label:'违背承诺，向伊莱恩说出玛莎的姓名，换阅报社旧索引',minutes:3})
 return actions
}

export function caseAction(w,choice){
 if(!caseOptions(w).some(o=>o.choice===choice))throw Error('眼下没有这项调查机会。')
 const file=w.caseFile??={}
 const atMs=w.clock.nowMs
 if(choice==='stub'){
  file.stub={atMs,number:'E-317',registered:'1897-10-28'}
  note(w,'纸质存根只剩两栏。东街三号的回执号 E-317，登记于十月二十八日。比投递早一天。')
 }else if(choice==='checkIn'){
  const attended=w.knock?.outcome==='absent'
  file.checkIn={atMs,attended}
  note(w,attended
   ?'侧门出勤簿上，里德太太名下有一枚下午班的蓝印。纸上只记了班次，没记谁替谁开口。'
   :'工厂把里德太太这一班划作缺勤。互助会可以核对班次，罚单还得问她本人。')
 }else if(choice==='disclose'){
  // Preserve the original promise, even after it has been broken. The reporter
  // has the name, not permission to inspect the family letter.
  record(w,'elaine','档案员向我说出了来核账的人的姓名，玛莎·里德',tip,null,'当面转述')
  file.disclosure={atMs,sourceId:source(w,'elaine',tip).id}
  w.act.breached=true
  note(w,'你向伊莱恩说出玛莎的名字。她翻开报社的旧索引，指给你看「鸦嘴井」旁一行铅笔小字。「见北堤六号，另查工头的签字。」')
 }
 return w
}

function expireVisit(w){
 const v=w.visit
 if(!v||!(w.clock.nowMs>=v.expiresAtMs)||!['pending','deferred','heard','declined'].includes(v.status))return
 const declined=v.status==='declined'
 const done=v.outcome==='accepted'?w.act.pledge:v.outcome==='refused'&&w.act.wageSlip
 if(!declined)v.status=done?'closed':'expired'
 if(done||v.notified)return
 v.notified=true
 note(w,{
  accepted:'去工厂的车开了。档案馆还留着公账，信封得等玛莎本人点头才能看。',
  refused:'钟过六点，互助会的窗口关了。侧门还挂着出勤簿，能查到工厂给玛莎记了哪一班。',
  absent:'分拣窗落了帘。次日上午八点十分以后，可以去分拣窗申请纸质存根。'
 }[v.outcome])
}

export function caseEvent(w,kind){
 if(!w.clock)return
 const now=w.clock.nowMs
 if(kind==='knock'&&w.knock?.outcome==='absent'&&w.knock.atMs===now){
  // A voice is an impression, never a signature or a second Martha.
  record(w,'noah','敲门第三下之后我听到一声「到」，隔门看不到人',otherSide,'east')
  if(w.knock.where==='gate'&&placeOf(w,person(w,'martha'))==='factory'&&!w.caseFile?.rollCall){
   const file=w.caseFile??={}
   file.rollCall={atMs:now,where:'gate'}
   note(w,'厂门里的钟刚敲四下。你亲眼看见玛莎抬起沾着锡屑的手。「里德？」「到。」')
  }
 }
 if(kind==='shiftStart'||kind==='shiftEnd'){
  const martha=person(w,'martha')
  martha.place=placeOf(w,martha)
  expireVisit(w)
 }
 if(kind==='receipt'&&w.visit&&!w.visit.announced){
  w.visit.announced=true
  if(w.visit.outcome==='absent')note(w,'诺亚留条。「六点关窗。趁分拣员还在，来邮局的分拣窗一趟吧。」')
  if(w.visit.outcome==='accepted')note(w,'玛莎等在档案馆，十一点得赶厂车。晨星报的伊莱恩正在北堤码头找一位愿意具名的家属。')
 }
 if(kind==='chapter3'&&w.act.breached&&w.caseFile?.disclosure&&!w.caseFile.disclosure.result){
  const incident=w.caseFile.disclosure
  if(source(w,'elaine',tip)?.id!==incident.sourceId)return
  if(w.act.held){
   incident.result='held'
   note(w,'伊莱恩捎来一张便条。「我还没找到父亲。那位太太的事，先留在我的采访簿里。」')
  }else{
   incident.result='inquiry'
   record(w,'martha','晨星报捎来具名问询，提到档案员转告了我的姓名',returned,null,'便条送达')
   person(w,'martha').trust-=2
   note(w,'玛莎在《晨星报》的问询笺背面写道，「我只去找过您。往后查账就查账，别再来借我家的信。」')
  }
 }
}
