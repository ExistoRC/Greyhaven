// 这是编剧的反事实试验。遇险是外部场景给定的事实，绝不由举报选项抽取。
export function hearing(book, input={}) {
 const x={trip:'driver', aid:'escort', will:'reserve', scene:'before', identified:true,
  ready:true, custodian:true, ...input}
 const choices={
  trip:['driver','seal','fund'], aid:['escort','paper','job','none'],
  will:['private','reserve','confirm','count','withdraw','decline'],
  scene:['quiet','silent','dependent','missing','before','after','saved']
 }
 for(const [k,v] of Object.entries(x)){
  if(Object.hasOwn(choices,k)?!choices[k].includes(v):
      !['identified','ready','custodian'].includes(k)||typeof v!=='boolean')throw Error('未知试演选项 '+k)
 }
 const row=book[x.trip]
 // 17:35 前分封成功，根本没有这份越权转交。本例不制造第二宗告发。
 if(!row.incident)return {trip:x.trip,incident:false,order:row.order,next:row.unproved,proof:false,reply:'本趟已办交接。'}
 // 新增的独立当班人只接一个请求，实际办妥才算。工头辨认源自另一位在场人。
 const aid=x.ready?x.aid:'none'
 const covered=aid==='escort'
 const underSeal=aid==='paper'&&['reserve','confirm','withdraw'].includes(x.will)
 const lostShift=x.identified
 const paid=lostShift&&aid==='job'
 const authorized=['reserve','private','confirm'].includes(x.will)
 // 16:50 收到的撤回阻断当晚递交。拒绝、撤回和匿名报数都不是遇险原因。
 const revoked=x.will==='withdraw'
 const held=underSeal&&!revoked
 const danger=['before','after','saved'].includes(x.scene)&&x.identified&&!covered
 const early=danger&&x.scene==='before'
 const late=danger&&x.scene==='after'
 // 另三项独立插入的状态供核验，陪行只挡这条路上的接触。
 const atDesk=early?'dead':danger?'fit':({silent:'writing',dependent:'unable',missing:'unknown'})[x.scene]||'fit'
 const present=['fit','writing'].includes(atDesk)
 // 限当面复认的封件不靠推定放行。保管人失约时，纸也不能自动回到原主手里。
 const release=held&&x.custodian&&(x.will==='reserve'||present)
 const delivery=held?(release?'custodian':'none'):!authorized||!present?'none':atDesk==='writing'?'note':'inPerson'
 const proof=delivery!=='none'
 const next=proof?row.proved:row.unproved
 const end=late?'dead':danger&&x.scene==='saved'?'recovering':atDesk
 // 报数不递交抄件。纸张的副本、转告、保管人都不增加第二个目击者。
 const count=x.will==='count'
 return {trip:x.trip,incident:true,order:row.order,aid,covered,lostShift,paid,underSeal,revoked,held,
  count,atDesk,end,danger,delivery,proof,next,
  newAnswer:authorized&&['fit','writing'].includes(end)?'须另问本人':'不可追问',
  // 试演给维尔的唯一事后消息是受托查询的车务状态，实际身份和危险留在编剧席。
  reply:next.control==='暂缓'?'接班暂缓。':'本趟已办交接。'}
}

