// 编剧试验。先排试航、值艇与递信，再接入旧的两次调度。只向护佑处回传现场状态。
import {run} from '../police/night-log.mjs'
import {solve} from './warrant.mjs'

export const roy='b0816', jane='b0809'
export const core=['b0625','b0626','b0627','b0632','b0804','b0808','b0766','b0767','b0760']
export const trial=['b0711','b0713']
export const terms=[
 ['launch','船主如约放出试航小艇',true],
 ['relief','简愿意顶班，船坞也肯放人',true],
 ['stay','只有罗伊一人可选时，他留下递信',false],
 ['kin','另有家属愿意带人同行',false],
 ['sealed','本人另许封送证词，及时获准就地听取',false],
 ['leak','另一份具名册已流出',false],
 ['watch','另一位合格守潮人愿意接班',true],
 ['proof','两份独立凭据促成查停夜车私牌',true],
 ['escort','工友获准陪能走的人回家',true],
 ['fear','凯家仍受旧祷牵制',true],
 ['teach','韦布三次支持基特留下异议',false],
 ['patrol','桥岗已有有限改派令',true],
 ['proxy','薇拉另获离开泵站安置的委任',true]
]
export const backing=['none','mutual','merchant']
export const initial=Object.fromEntries(terms.map(([key,,v])=>[key,v]))
export const situations=[
 ['第十件救生衣','普通队终于到齐。负责传信的那个人，今晚睡在船上。',{}],
 ['给他留一双鞋','罗伊先应了送信。门前有了救兵，海上却少一班人。',{stay:true}],
 ['互助会垫一班','简肯上船。温妮动用最后一笔可周转的误工款。',{fund:'mutual'}],
 ['栈门上的好消息','同一笔钱由商号出。第一张试航告示挂在它的栈门。',{fund:'merchant'}],
 ['车行停了以后','船上有人，信也到了凯手里。照料他家的人却没能进门。',{fund:'mutual',escort:false}],
 ['桥口的年轻人','留下的复问办法让消息走了另一条路。一位赶上，另一位迟了。',{fund:'mutual',escort:false,teach:true}],
 ['证人不在港','另一案的有效移送令碰上了外流的旧名。码头上的人还在等她。',{fund:'mutual',leak:true}],
 ['另一个目击者','守潮人已被移送。还有一个人在门口认得路。',{fund:'mutual',leak:true,kin:true}],
 ['两天去，两天回','证人另许封送原话，总署本案准许就地听取。',{fund:'mutual',leak:true,sealed:true}],
 ['少了一张委任','地址到了两边，薇拉只能留在泵站接人。',{fund:'mutual',proxy:false}],
 ['谁去守桥','警员等回签，薇拉可以先去。',{fund:'mutual',patrol:false}],
 ['海面上风平浪静','船在，信到了，井下的下一班还没有人肯接。',{fund:'mutual',watch:false}]
]
export function assign(x){
 const last=x.launch?(x.relief&&x.fund!=='none'?jane:x.stay?null:roy):null
 const called=x.launch?[...core,...(last?[last]:[])]:[]
 const ready=called.length===10
 const crew=ready?called:[]
 return {last,ready,called,crew,ashore:!crew.includes(roy),
  pilot:x.launch?trial:[],payer:last===jane?x.fund:'none',advance:last===jane?28:0}
}
export function join(roster,police,patch={}){
 const x={...initial,fund:'none',...patch}
 if(!backing.includes(x.fund)||terms.some(([k])=>typeof x[k]!=='boolean'))throw Error('试演条件错误')
 const deck=assign(x)
 const h={boat:deck.ready,keeper:x.watch,runner:deck.ashore,family:x.kin,contact:true,
  named:x.leak,order:true,reply:x.sealed,pressure:x.fear,mentor:x.teach,dispatch:x.patrol,proxy:x.proxy,call:true}
 // 用前篇判断 D27 是否已离港。舍弃它按旧车行默认条件给出的 D28 结果。
 const first=solve(roster,h)
 const p={promise:h.contact,relay:first.out.relay,family:h.family,vow:h.pressure,mentor:h.mentor,dispatch:h.dispatch}
 const n=Object.values(p).reduce((v,b,i)=>v+Number(b)*(1<<i),0)
 const {result:r}=run(police,{...p,review:x.proof,workers:x.escort,care:true})
 const patrol=[]
 patrol[n]={received:r.received,source:r.first,arrived:r.arrival,timely:r.timely,held:r.held,bridge:r.empty}
 const {out}=solve({...roster,patrol},h)
 if(out.removed!==first.out.removed||out.relay!==p.relay)throw Error('事后改变旧差票')
 return {x,deck,post:{cut:r.cut,patient:r.gap,care:r.safe,held:r.held,heardAgain:r.back,source:r.first,
   channel:r.channel,at:r.received,officer:r.arrival,timely:r.timely,empty:r.empty},
  office:{removed:out.removed,desk:out.desk,reach:out.reach,early:out.early,both:out.joint,
   handover:out.handover,covered:out.covered,open:out.open}}
}
