// 四次选择均为维尔能跑的一趟路。经手、意愿和船坞答复由局中人另给。
export const paths=[
 [['cash','去请另外两个人开匣。今晚得先让乔治拿到钱。'],['file','趁水行还没收柜，把第二张派工条送去登记。']],
 [['quiet','「玛莎，咱们关上门对。只查你这班。」'],['ask','「她们也在等。你愿不愿意一起递名字？」'],['boss','趁芬奇还在，先去问他到底罚了谁的钱。']],
 [['water','跑水行，赶在发薪前补齐乔治的手续。'],['factory','陪女工去发薪窗，带上肯当面改口的人。'],['ward','陪病舍的人去见乔治。趁他还在，让他指一遍旧表。']],
 [['mutual','替简去问温妮。若两笔不够，请值事们先保救护班。'],['merchant','去栈门找商号。问清他们要拿什么换这笔钱。'],['queue','去看女工领款。船坞那边，让罗伊自己答复。']]
]
export const params=[
 ['deputy','另获授权的代出纳能到场',true],['second','亲属案有另一名无涉值事复签',true],
 ['water','水行核准并实发第二份工钱',true],['refund','乔治领薪后同意交回垫款并取得回联',true],
 ['job','西岸水行仍在招人',true],['name','玛莎经另问后允许联名',true],
 ['hours','另有同班记录能补足整班',true],['employer','厂方肯在复核后补发',true],
 ['sign','普通案的出纳与无涉值事能共同办款',true],['priority','大会事先准许救护插队一次',true],
 ['offer','商号肯按窄约足额出钱',true],['launch','船主实际放了试航小艇',true],
 ['willing','简本人答应上艇',true],['leave','船坞同意放简休工',true],
 ['stay','若只剩罗伊，他守在岸上',false],['kin','另一位家属愿领路',false],
 ['watch','另一名合格守潮人接班',true]
]
export const normal=Object.fromEntries(params.map(([k,,v])=>[k,v]))
export const short={cash:'先垫一班',file:'先递派工条',quiet:'只私下核',ask:'另问联名',boss:'先问工头',water:'水行补手续',factory:'去厂窗',ward:'听旧表',mutual:'问互助会',merchant:'问商号',queue:'看女工领款'}
export const examples=[
 ['救了谁的一天',['cash','quiet','ward','mutual'],{}],
 ['同一夜，商号付',['cash','quiet','ward','merchant'],{}],
 ['没人买这个班',['cash','quiet','ward','queue'],{}],
 ['罗伊另有约',['cash','quiet','ward','queue'],{stay:true}],
 ['亲属案少一签',['cash','quiet','ward','mutual'],{second:false}],
 ['还回去的钱',['cash','quiet','water','mutual'],{}],
 ['乔治有权拒还',['cash','quiet','water','mutual'],{refund:false}],
 ['各向雇主讨回',['file','ask','factory','mutual'],{}],
 ['撤回姓名',['file','ask','factory','mutual'],{name:false}],
 ['先见了工头',['cash','boss','water','mutual'],{}],
 ['作废的预留',['cash','quiet','ward','mutual'],{launch:false}],
 ['简不肯去',['cash','quiet','ward','mutual'],{willing:false}],
 ['大会不肯破例',['cash','quiet','ward','mutual'],{priority:false}],
 ['派了一班又一班',['cash','quiet','ward','mutual'],{watch:false}],
 ['还有家属识路',['cash','quiet','ward','queue'],{kin:true}]
]
export const portKey=(fund,x)=>fund+':'+(+x.launch)+ +(x.willing&&x.leave)+ +x.stay+ +x.kin+ +x.watch
export function settle(route,x,ports){
 const [first,door,trip,ask]=route
 const paid6=first==='cash'&&x.deputy&&x.second?24:0
 const filed=first==='file'||trip==='water'
 const earned=filed&&x.water?24:0
 const returned=paid6&&earned&&x.refund?24:0
 const gone=!!earned&&x.job
 const noted=trip==='ward'
 const named=door==='ask'&&x.name
 const heard=door!=='boss'||trip==='factory'
 const whole=heard&&x.hours
 const corrected=whole&&named&&trip==='factory'&&x.employer?16:0
 const due=whole&&!corrected
 const funds=52-paid6+returned
 const pressing=due&&funds<44
 const promised=ask==='mutual'&&x.sign&&x.willing&&x.leave&&(!pressing||x.priority)?28:0
 const offer=ask==='merchant'&&x.offer&&x.willing&&x.leave
 const fund=promised?'mutual':offer?'merchant':'none'
 const port=ports[portKey(fund,x)]
 const paid20=due&&x.sign&&funds-promised>=16?16:0
 const paid27=due&&x.sign&&!paid20&&!x.launch?16:0
 const jane=port.deck.payer==='mutual'?port.deck.advance:0
 const merchant=port.deck.payer==='merchant'?port.deck.advance:0
 const balance=funds-paid20-paid27-jane
 return {copy:trip==='water'&&!!earned,watch:x.watch,registered:first==='file',paused10:door==='boss',resumed13:door==='boss'&&heard,paid6,filed,earned,returned,gone,noted,named,heard,whole,corrected,due,funds,pressing,promised,offer,paid20,paid27,jane,merchant,balance,port}
}
export function decide(route,patch,ports){
 if(!Array.isArray(route)||route.length!==paths.length||paths.some((a,i)=>!a.some(([k])=>k===route[i])))throw Error('行程有误')
 for(const [k,v] of Object.entries(patch))if(!Object.hasOwn(normal,k)||typeof v!=='boolean')throw Error('条件有误')
 return settle(route,{...normal,...patch},ports)
}
export function account(r){
 const {deck:d,post:p,office:o}=r.port
 return [
 ['D6','周转款原有 52，结余 '+(52-r.paid6),r.paid6?'温妮回避。代出纳核两联，另一名无涉值事复签，乔治实收 24。水行仍欠他钱。':r.registered?'温妮回避。派工条已交水行登记，今日没垫钱。':'温妮回避。代出纳或独立复签未到，没动款，派工条未递。'],
 ['D10','厂方第一次答复一律拒付',r.named?'玛莎另准联名。只递工时和扣薪，不附家信。':!r.paused10?'保留私核。盖章单背面最多证明 11:30 收过六箱。':'工头先得到消息，玛莎暂停见人。'],
 ['D13','水行补薪 '+r.earned+'，匣内收回 '+r.returned,(r.noted?'傍晚，乔治自愿指认两格，艾玛留下笔录。':r.copy?'乔治拿到双班副条，自己留存。':'本轮没去病舍留话。')+(r.gone?'乔治往白崖港。后续只能另寄。':r.earned?'钱已领，西岸差事没等到。':'双班未结清，乔治留港。')],
 ['D13',r.corrected?'厂方实补 16':r.whole?'整班已核，待会内办款':'只有片段，暂不列整班',r.corrected?'同班复核、联名许可和复议都齐了。厂里自己付。':(r.resumed13?'玛莎肯再私核，未准联名。':'')+'厂欠仍在。'+(r.whole?'可向互助会请垫。':'不许拿两联代替工时。')],
 ['D20','可用 '+r.funds+'，救护预留 '+r.promised+'，女工实领 '+r.paid20,r.promised&&r.pressing?'大会准许紧急换序。须把被推迟的名字写进私账。':r.offer?'商号只取得一项附条件的先告约定。':r.promised?'支付两笔不会撞款。':'没有锁住救护款，余钱也须有人核签。'],
 ['D21',d.pilot.length?'两人试航，09:40 佩奇接报':'船主未放艇，试航取消',d.pilot.length?'两名河运工试内湾。正式班要另点十人。'+(r.offer?'商号依约在栈门先挂实报。':''):'作废全部船款约定，释放预留 '+r.promised+'。'],
 ['D27','轮到女工补领 '+r.paid27,r.paid27?'上周三的顺序补回来，丢掉的一星期仍算在她头上。':'未另开一笔。'],
 ['D28',d.ready?'普通救护艇十人到班':d.called.length?'九人应召，缺一席，全班遣回':'没有试航，未召特别班',r.jane?'简入班，周转款实支 28。':r.merchant?'简入班，商号实支 28。首告仅限试航事实。':d.ready?'罗伊上艇，不能再跑岸上这一趟。':'未成班，简没有这笔误工支出。'],
 ['岸上',p.at?'警署 '+p.at+' 得到方位':'警署没收到可用方位',(p.officer?'外巡 '+p.officer+' 到。':'外巡未到。')+(o.reach?'薇拉 '+o.reach+' 到。':'薇拉未到。')+(r.watch?'另有人守潮。':'原守潮人仍须续班。')],
 ['D29',o.handover?'可提分项接管':'接管条件不足','肖尔另核到岗。普通艇齐员和另一人守潮两项都要有。'],
 ['结账','周转款余 '+r.balance+' 便士',r.due&&!r.paid20&&!r.paid27?'玛莎仍等 16。厂欠没有因船出发而消失。':'不挪冬煤、饭钱和夜班收桌费。没有用厂薪、商号的钱替互助会添进账。']
 ]
}
