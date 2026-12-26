// 本章的数字是灰港的试演条件。拒绝乘车、撤回口信、拒绝续班分别判断。
export const flags=[
 ['ride','本人愿意乘车','D22 亚瑟当面询问。她可以拒绝，护送票不能改当拘提票。',true],
 ['bed','安置人当面确认有空房','约定当天可自由离开。没确认时先借用公署会客间，不能保证过夜。',true],
 ['contact','守潮人答应传递地点','D22 单独询问。只准传接人点和日后确认的入口。',true],
 ['named','整张具名册已在外流传','名册在署外另有来路。公署保密也收不回别人的副本。',false],
 ['order','另有独立依据和正式移送令','D25 核到案由、当年的执业名与有效签发。还须确认旧名与当事人相符。单有名单不能移送。',true],
 ['reply','封存的证词及时递到洛恩城','D22 获本人许可，当天交邮。署里在本案接受就地听取，D26 收到书面答复。',false],
 ['boat','普通艇试航并备好当班人','能承接普通海上救援。旧约中的呼救另走交接。',true],
 ['keeper','另一名合格守潮人自愿到岗','有真实媒介、训练与承受能力，限这一班隔护，不能替十三人同意。',true],
 ['call','薇拉同意额外值一班','D28 她原本休班。临时到泵站要把次日开窗推迟两小时半。',true],
 ['proxy','署里有具名临时代理状','仅许离开泵站，为现场愿意离开的人提供临时安置。没有续准、拘提权。',true],
 ['runner','守潮人的递话人肯跑第二趟','地点更改后再送一次。守潮人若已离港，不能靠这条路认出新址。',true],
 ['family','一名家属愿有人陪同','同行者看到入口后直接回报泵站。独立于守潮人。',false],
 ['pressure','凯仍受旧祷要挟','沿用警署试演中他听见拒绝的那一支。是否真的扣住消息另查。',false],
 ['mentor','韦布曾支持基特三次复问','先前有人听见拒绝，后来才可能留下再次递话的办法。',false],
 ['dispatch','巡警已有有限改派令','只影响警署。合法告知方位和两机构分别出发各有时刻。',true]
]
export const base=Object.fromEntries(flags.map(([k,,,v])=>[k,v]))
export const presets=[
 ['一张护送票',{}],
 ['拒绝上车，仍然报信',{ride:false}],
 ['空房没有兑现',{bed:false}],
 ['名字传出去，尚无移送令',{named:true,order:false}],
 ['安顿过她，又把她带走',{named:true}],
 ['两天去，两天回',{named:true,reply:true}],
 ['她不在，还有家属同行',{named:true,family:true}],
 ['试航成功，旧班无人接',{named:true,keeper:false}],
 ['有守潮人，没有艇',{boat:false}],
 ['若只有验关人在值夜',{call:false}],
 ['到岗了，无权离开泵站',{proxy:false}],
 ['同样的地址，警署慢一步',{dispatch:false}],
 ['护佑处早已准备，凯扣了信',{pressure:true}],
 ['年轻警员肯再听一次',{pressure:true,mentor:true}],
 ['她只答应坐车',{contact:false}],
 ['接人点没有下一封信',{runner:false}]
]
export const decode=n=>Object.fromEntries(flags.map(([k],i)=>[k,!!(n&1<<i)]))
export const clock=t=>String(Math.floor(t/6)).padStart(2,'0')+':'+String(t%6*10).padStart(2,'0')
const ticks=str=>Number(str.slice(0,2))*6+Number(str.slice(-2))/10
export function solve(data,patch={}){
 const s={...base,...patch}
 const log=[],jobs=[],used=new Set()
 const sh='shaw',p='b0021',v='b0025'
 const enter=(d,t,who,what,limit)=>log.push({d,at:clock(t),who,what,limit})
 function take(d,t,u,id,why,special=false){
   const row=data.days[d-1].roster.find(x=>x.id===id)
   if(!row||t<0||t>=u||u>144)throw Error('班次不明 '+why)
   for(let j=t;j<u;j++){
     const key=d+'/'+id+'/'+j
     if(special?!(id===v&&d===28&&s.call&&j>=129&&!row.shift.length):row.available[j]!=='1'||(id===v&&d===29&&s.call&&j<92))throw Error('不在岗 '+key+why)
     if(used.has(key))throw Error('重复占用 '+key)
     used.add(key)
   }
   jobs.push({d,start:clock(t),end:clock(u),id,why,special})
 }
 take(21,58,60,p,'接收普通艇试航回报')
 enter(21,60,'佩奇',s.boat?'有人把湿透的出航簿交回来，下一班的名字也齐了。':'有人答应给一条船，未交来能出航的班表。','普通艇只算船上的事。副手没有签发新特许。')
 take(22,49,52,sh,'核来函、派公务车')
 take(22,52,54,p,'核对安置房，留下答复')
 enter(22,51,'肖尔','上级要名单。先派一辆公务车，撕下护送票，拘提票留白。只回报需要安置的人数。',s.named?'另一路具名副本已经外流。':'本案尚无外流的具名副本。')
 enter(22,54,'佩奇',s.bed?'房主当面确认有空房，钥匙由住客拿着。':'房东只说尽量。佩奇先留出会客间，提醒她晚上得另找床。','安置地点只告诉本人和送她的人。')
 // 同第26卷所记的一次 D22 10:00–10:40 查访共用亚瑟，不重复派人。
 const lodged=s.ride&&s.bed
 enter(22,62,'亚瑟',!s.ride?'她不肯上车。亚瑟把再来求助的回条交到她手里。':lodged?'她愿意去看看那间房。公署车只跑这一趟。':'她上了车，先到会客间休息。没人替房主说今晚有床。',s.contact?'她另许转达地点。没有许下续班。':'她没授权传话。')
 take(22,64,66,sh,'分开确认封存证词的用途')
 enter(22,66,'肖尔',s.reply?'本人另准封送已录证词，申请就地听取。带收讫副联的密件当日发往洛恩城。':'只有本地记录，没有送出可供异地复核的封件。','这份许可不包括公布地址，也不取决于她是否愿上车。')
 take(22,84,86,v,'核本人意愿，办当日交割')
 enter(22,86,'薇拉',lodged?'她把房钥匙带走了。晚一点想走，开门不必请示。':s.ride?'会客间用到散班，另给一张可自行选择的借宿名单。':'车夫交回空车联。若本人再来，仍可申请。','按实际车次付费，不能把空车报成安置成功。')
 if(s.reply)enter(24,57,'洛恩城','封件抵达，承办人另开就地听取批复。','寄出后还要走两日，驻港人员此刻不知。')
 const served=s.named&&s.order, removed=served&&!s.reply
 take(25,57,60,sh,'核验来线、对象与移送依据')
 enter(25,60,'肖尔',served?'另一案的移送令到了。署里凭外流名册核实旧执业名，暂排二十七日移送。':s.order?'来令另有案由，现有索引尚不能确认旧执业名对应谁，要求补正。':s.named?'名册上有她。尚无有效移送令，不能带走。':'收到的仍是一项索名要求。','不把早先的匿名求助登记拿来补认涉案身份。')
 take(26,84,86,v,'接收往返公函并分别交件')
 take(26,86,88,sh,'核就地听取与旧泵站部署')
 enter(26,87,'肖尔',s.reply?'署里批复到手，许可在灰港就地听取。'+(served?'原移送暂缓。':'另封入听证卷。'):served?'没有收到变更命令。肖尔把书面反对意见附入移交单。':'照原有权限办。','这时按旧计划部署到泵站。署名代理状须另验，不从这封信取得。')
 enter(26,120,'警署迟班',s.contact?'收到的是接人点。实际入口仍待亲眼辨认。':'未获传话许可，无接人点送达。','护佑处未因此知道入口。')
 take(27,52,55,sh,'核定次日勤务和现场权限')
 take(27,82,84,v,'接收次日任务或维持原休')
 enter(27,54,'肖尔',removed?'独立移送令生效。常规押送由上级另派，守潮人已经不在港内。':'守潮人仍在港内。是否愿意传话要看先前怎么答的。','移送不等于有罪。D22 的车没有挪作囚车。')
 enter(27,84,'薇拉',s.call?'同意另值泵站一班。明日 21:30 到岗，后天迟开窗。':'没人同意临时顶班。原有泵站守备照旧。',s.proxy?'署名代理状只给薇拉，限现场安置。':'没有离岗安置的署名权限。')
 take(28,56,59,p,'核验本次隔护值守')
 const covered=s.keeper||!removed
 enter(28,59,'佩奇',s.keeper?'另一名合资格者到岗，答应隔护这一班。':removed?'原守潮人已走，另一人没有来。登记呼救无人承接的风险。':'原守潮人仍接着这一班。没有人可以轮换她。','灯油单能证明谁来过。没有人因此替井下人续约。')
 const relay=s.runner&&!removed
 const ix=[s.contact,relay,s.family,s.pressure,s.mentor,s.dispatch].reduce((n,x,i)=>n+Number(x)*(1<<i),0)
 const police=data.patrol[ix]
 // 泵站值勤人只接收获准用于现场救助的方位和时间。警署的动机限编剧复盘。
 const arrival=police.received?ticks(police.received):null
 const desk=s.call&&arrival!==null?arrival+1:null
 const leave=desk!==null&&s.proxy?desk:null
 const reach=leave!==null?leave+2:null
 const early=reach!==null&&reach<=139
 enter(28,129,'泵站',s.call?'薇拉到岗。常备队留在原处。':'没有增加安置员。原有驻守仍在。','公署夜守负责验关，不能代行护佑。')
 if(s.call){
   take(28,129,leave??144,v,'泵站安置值勤',true)
   if(leave!==null)take(28,leave,144,v,'按授权到新址接应，自愿离开者另问',true)
 }
 enter(28,132,'在场人',removed?'守潮人已被移送。只有另一路亲随者有机会看到入口。':'首批家属进去，守潮人这才认出入口。','人在场也不能代替传信。')
 if(arrival!==null)enter(28,arrival,'警署外巡',police.source+'送到可信方位。','护佑处须另有人收。')
 else enter(28,139,'警署外巡','到最后一批人进门时仍没有可信方位。','没有把编剧知道的内幕发给警员。')
 if(desk!==null)enter(28,desk,'薇拉',leave!==null?'从泵站出发。只带接应所需的方位。':'收到入口，权限只到泵站安置。留下急件请示。','没有收到全体姓名。')
 if(reach!==null)enter(28,reach,'薇拉',early?'赶上最后一批家属还在门外。她先问谁愿意离开。':'赶到时门已关上，留下接应办法。','没有计算谁愿意跟她走。')
 if(police.arrived)enter(28,ticks(police.arrived),'基特','警署另派一人到场。','桥口空岗 '+police.bridge+' 分钟。')
 take(29,50,53,sh,'点交实际到岗与拒绝记录')
 const handover=s.boat&&s.keeper
 enter(29,53,'肖尔',handover?'普通海难有艇，旧约隔护另有人。可以提出分项接管。':'缺少完整接手条件。先保护拒绝的人，另催补班。','任何一支都没有整批续准、解除旧约或确认结局。')
 const out={lodged,served,removed,covered,handover,relay,police,
   desk:desk===null?null:clock(desk),reach:reach===null?null:clock(reach),early,
   open:s.call?'15:20':'13:20',joint:early&&police.timely}
 return {s,out,jobs,log:log.sort((a,b)=>a.d-b.d||a.at.localeCompare(b.at))}
}
