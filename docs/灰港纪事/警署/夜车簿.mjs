// 开关是作者可改变的事前条件。带班人的处分、青年警员的选择与现场分配均由后续事件产生。
export const switches=[
 ['paid','三行轮运款已付','D7 起市政按趟结账，签过约的车轮流来，不欠谁的私账。',false],
 ['workers','工友获准结伴接人','只接能步行、本人愿意的夜工。有夜牌，无权查人、封桥或替车载人。',false],
 ['winter','外港减班，车马紧缺','D7 与 D17 需要车。另两夜能步行。没有减班时三行原有的轮值能接住后续需求。',true],
 ['levy','经手人借垫车之机索费','试图把下一趟救急同私牌捆在一起。凯手里另有运力时，这笔买卖做不成。',true],
 ['review','两份独立凭据送到日班','D22 来人带了自己的收费联和另一名无牌者被拒的记录。先查是否真的发生过。',false],
 ['mentor','韦布三次陪基特复问','D7、17、21，在班末支持他留下异议。记得的做法能用在下一次当面拒绝上。',false],
 ['vow','凯家里仍靠旧祷维持一夜安睡','一名会内经手人拿这件私事相求。只有凯记得家人当年的事，旁人无从推知。',false],
 ['refusal','本人撤回意愿时凯在场','D26 一位成人在署内明确拒绝随后上车。另一人称这只是奔丧。',true],
 ['promise','守潮人同意另留口信','D22 多萝西娅自愿留一个转达范围。护送和留下姓名另问。',true],
 ['relay','递话人愿跑第二趟','D26 只送接人点。D28 首批人进门以后，才能带回经核的现场方位。',true],
 ['family','一位家属愿意让人同行','亲历者另走一趟，D28 将所见直接告诉泵站的韦布。不能替其他家属同意。',false],
 ['dispatch','署里预先签了有限改派令','收到可靠位置，桥岗可赴现场查访，须记空岗。没有预令，按本场时限等回签。',true],
 ['market','货主威胁把鱼货改卸外港','D21 经手人借丢货的压力，要求迟班承认夜班的私牌。还得有两次前例。',true],
 ['care','有人愿上门替凯家守一夜','D24 家人同意试一次，须有人把照料者送到。家人亲自报平安才解除这次要挟。',false]
]
export const defaults=Object.fromEntries(switches.map(([k,,,v])=>[k,v]))
export const presets=[
 ['夜车簿落到谁手里',{}],
 ['三家轮值，市政付钱',{paid:true}],
 ['工友能接走两班人',{workers:true}],
 ['旧日人情，谁也没收钱',{levy:false,vow:true}],
 ['临时借车，尚无交换',{levy:false}],
 ['两桩买卖缠在一起',{vow:true}],
 ['凯亲耳听见了吗',{vow:true,refusal:false}],
 ['查清旧账，缺下一辆车',{review:true,vow:true}],
 ['有带教的年轻警员',{vow:true,mentor:true}],
 ['家属多带了一个人',{vow:true,family:true}],
 ['车费结清，旧祷仍在',{paid:true,vow:true}],
 ['手里只有接人点',{relay:false,family:false}],
 ['位置到了，命令没到',{dispatch:false}],
 ['两条路都留着',{review:true,workers:true,mentor:true,family:true}],
 ['迟班没有跟进',{market:false}],
 ['家里有人替一晚',{vow:true,care:true}],
 ['借来的照料者也等车',{vow:true,care:true,review:true}],
 ['工友把人带到了',{vow:true,care:true,review:true,workers:true}]
]
export const decode=n=>Object.fromEntries(switches.map(([k],i)=>[k,Boolean(n&(1<<i))]))
const clock=t=>String(Math.floor(t/6)).padStart(2,'0')+':'+String(t%6*10).padStart(2,'0')
export function run(data,patch={}){
 const s={...defaults,...patch}
 const jobs=[],story=[],used=new Set()
 function book(day,t,end,ids,task){
   for(const id of ids)for(let j=t;j<end;j++){
     const k=[day,j,id].join('/')
     if(data.days[day-1].slots[id]?.[j]!=='1'||used.has(k))throw Error('重叠或未当班 '+k+task)
     used.add(k)
   }
   jobs.push({day,from:clock(t),to:clock(end),ids,task})
 }
 function event(day,t,title,by,note,trace){
   story.push({day,time:clock(t),title,by,note,trace})
 }
 const K='b0013',W='b0010',B='b0011'
 const fee=[],routes=[],lessons=[]
 let ring=false
 const night=(d)=>data.days[d-1].night
 book(2,133,137,night(2),'守署、引车与接人各一人')
 event(2,133,'搁浅后的一趟车','韦布代班','三家合用的夜车簿叫来榆河的车。救生所的人帮忙接人，没向家属要钱。凯休班，下一班只能看交接记录。','救助一次。没有收钱、入会或担保的证据。')
 let favor=0,displaced=0
 for(const [d,what,walk] of [[7,'冬煤码头的伤脚工人',false],[13,'赶末班的短工',true],[17,'需要坐车的病家',false],[21,'试航棚散工',true]]){
   if(d===21){
     book(21,119,121,['b0009'],'核当晚卸鱼争议')
     ring=fee.length>=2&&s.market
     event(21,119,'连卸鱼也要认这块牌吗','路易斯·肖',ring?'经手人拿出两回私牌放行的记录，货主要把整船鱼转往外港。肖亲眼看见脚夫向无牌者要钱，仍将投诉退给脚夫处置。':'夜班惯例或撤货压力缺了一样。肖自己听取摊贩的异议。',ring?'第二个班次开始替同一圈人挡申诉。索费未交，不并入车费。':'单凭有私牌，不认定迟班参加。')
   }
   const route=walk&&s.workers?'工友同行':s.paid?'市政轮运':d>7&&!s.winter?'三行轮值':'榆河垫车'
   const privateVan=route==='榆河垫车'
   const demand=privateVan&&favor>0&&s.levy
   const repeated=demand&&fee.length>0
   const other=night(d).find(id=>id!==K&&id!==B)
   book(d,133,137,[K],'守署排先后')
   book(d,133,137,[other],'守堤口')
   book(d,133,137,[B],'桥口核牌并接人')
   if(privateVan)favor++
   if(demand){
     fee.push(d)
     displaced++
   }
   const note=route==='工友同行'?'工友持本班许可，陪愿意的人步行。顺序由工友排，警员仍查桥口。':
     route==='市政轮运'?'已付车资，按求助先后派车。经手人不能把空位留给熟客。':
     route==='三行轮值'?'另两家也有车，凯照原来顺序派车。':
     !demand?'榆河垫了这一趟。人接到了，凯在账旁打个小圈，记着以后要还。':
     repeated?'凯知道上一回有人被挤下去，仍叫桥口先认私牌。经手人再收两便士，留出一枚交夜班私用。':'车行经手人要了两便士，凯第一次把私牌排在求助前，让无牌的那一户白等。'
   const trace=demand?'本趟收两便士。另一户有资格仍未得到位置。'+(repeated?'与前一夜合看，警署的人也在分这笔钱。':'有越权和一次强索，尚不据此认定长期串通。'):'本趟无强索。'
   routes.push({d,route,what,demand,repeated})
   event(d,133,what+' · '+route,'凯与桥岗',note,trace)
   if(s.mentor&&night(d).includes(W)){
     book(d,138,139,[W,B],'面对面复述一次不同意的说法')
     lessons.push(d)
     event(d,138,'韦布留下来听了一遍','韦布和基特',
       ['先让基特听清求助者和雇主说的是否同一件事。','基特念回原话。韦布当着同事说，问第二遍算我让的。','基特自己问了一遍，韦布替他在班末签下确实听见。'][lessons.length-1],'第 '+lessons.length+' 次。学会复问，不多一票调派权。')
   }
 }
 const monopoly=fee.length>=2
 const cut=s.review&&fee.length>0
 book(22,60,64,['b0014','b0017'],'日班核账与受理异议')
 event(22,60,'另一班看到了什么','里德和福特',cut?'核到收费联和另一人的拒载记录。警长暂收夜班私下派车权，今后车次另签。警员仍须守署，是否处分另审。':fee.length?'日班只有出车数，看不见被挤掉的那户。':'核不到一笔实际强索。不得倒填申诉或撤职。',cut?'暂停独家派车，不抹掉已收的钱，也没有定罪。':'查不到不能作无事证明。')
 book(22,60,64,['arthur'],'赴帆绳场听取守潮人的意愿并回署')
 event(22,62,'不问一整本名字','亚瑟',s.promise?'多萝西娅答应在知道的时候递话。只许转交接人的地方和后来亲眼认出的方位。':'她没同意递话。亚瑟不把沉默解作同意。','此时握不到新址。与护佑处的车、自愿护送和拘提分开。')
 book(22,133,135,night(22),'韦布代班，夜班接收日班决定')
 event(22,133,'凯今晚不在','韦布与替班人',cut?'韦布点交原簿，先停用车行的私牌。':'韦布核了现有车次，另记看不到的部分。','下一次出车仍要查是否有车来。')
 const gap=cut&&s.winter&&!s.paid
 book(24,133,137,night(24),'试问一辆能载病人的车')
 event(24,133,'还叫得到车吗','凯与贝克',gap?'夜班的独家安排已停，另外两车出港。工友不能让病人走回去，记一宗未接。':'有车可派。本次只核运力，不把试问另算成一笔收费。',gap?'查出滥权以后留下了一次实际缺运。':'此时有车不能证明当初分配公平。')
 const safe=s.care&&s.vow&&(!gap||s.workers)
 if(s.care&&s.vow)event(24,137,'有人肯替家中守一夜','凯家',safe?(s.workers?'工友陪照料者步行到家。':'另约一趟车把照料者送到了家。'):'愿意替班的人没等到车，没能进屋。',safe?'尚须等家人亲自回话。':'答应过，到不了。')
 if(safe)event(25,112,'在家听见的答复','凯','家中亲口报了平安，凯愿意冒一次失去旧祷的风险。','改变的是凯对这次要挟的反应。已经分过的钱不退。')
 const channel=s.promise&&s.relay
 book(26,119,121,['b0009','b0015'],'迟班核来人和口信范围')
 event(26,119,'一个接人点','肖和道尔',s.promise?'来人说起当初约定，递来接人点。道尔只交给下一班一个转信的办法。':'没有能交到夜班的有效口信。',s.promise?'只有接人点，仍然不知道最后在哪一间屋。':'同住、同教或警衔均不产生这条消息。')
 const fear=s.vow&&!safe
 const paidLink=monopoly&&!cut
 const shields=s.refusal&&fear
 const joins=shields&&paidLink
 const protest=s.refusal&&lessons.length===3
 const action=!s.refusal?'尚无知情依据':joins?'主动替接人者调岗':shields?'知情压住异议':'正式受理拒绝'
 book(26,132,135,[K,B],'听取当事人和接人者的两种说法')
 book(26,132,135,[W],'外巡')
 event(26,132,'来人是不是自己愿意','凯与基特',!s.refusal?'当值两人只听见接人的说是奔丧。他们核了通行依据，没有见到当事人撤回。':joins?'当事人当面说不去。凯既想保住家中的旧祷，又和承运人分了钱。他答应让接人的先走，另派基特去守货门。':shields?'当事人说不去。凯怕家人的旧祷被断掉，故意把这句留在自己手上。':'当事人说不去。凯把拒绝单收进当班簿，要求分别听取。',action+'。这是对凯这一次行为的判断。')
 if(joins)book(26,135,138,[B],'奉命看货门，原接人处未接防')
 if(protest){
   book(26,138,139,[B,W],'基特向另一名当值人复述拒绝')
   event(26,138,'他自己敲了第二扇门','基特','他终于敢单独复述那句话。韦布核了他当时的位置，同意下一回另听一份。','有人能复核这句拒绝。不能据此推知集会地点。')
 }
 book(28,42,45,['b0016','b0017'],'警长休班，日班副手核委任范围')
 event(28,42,'空着的警长椅','芬奇与福特',s.dispatch?'已有书面改派范围。可信方位到场，桥口可临时调一人查访，须记空岗。':'只留下原令。情况未到眼前的紧急止险程度，改变巡段还要请示。','改派只够一人查访，不能凭它查封房子。')
 // D28 会址先由在场者看到。两条传递路径互不代替。
 const held=channel&&shields
 const back=held&&protest
 const paths=[]
 if(channel&&!held)paths.push({t:135,source:'当班递件'})
 if(back)paths.push({t:137,source:'另听复述'})
 if(s.family)paths.push({t:136,source:'家属同行者'})
 paths.sort((a,b)=>a.t-b.t)
 const first=paths[0]||null
 const go=first?first.t+(s.dispatch?0:4):null
 const arrive=go===null?null:go+2
 const timely=arrive!==null&&arrive<=139
 const travel=go!==null&&go<142
 book(28,132,144,[K],'留署接报')
 book(28,132,144,[W],'依原令守泵站，核到手消息')
 book(28,132,travel?go:144,[B],'守桥口')
 if(travel)book(28,go,144,[B],'改赴现场，桥口空岗记至午夜')
 event(28,132,'头一批人进门','北堤','守潮人这时才认出真正地点。只有在场者能亲眼看到。','守署、泵站、桥口各一人。没有第四人。')
 if(channel)event(28,134,'报信人到了警署','凯',held?'凯听完地点，扣住这条消息。':'凯核对转信约定，送往外巡二人交会处。',held?'守署人知道，外巡还不知道。':'转交有路程。')
 if(!channel)event(28,134,'柜台没有收到新址','警署',s.promise?'手里只有旧的接人点。没人再跑一趟。':'当初没有转信约定。','没有送到的消息不能用来判定压报。')
 for(const p of paths)event(28,p.t,p.source,p===first?'韦布和基特':'韦布',p.source==='另听复述'?'报信人按基特先前留下的复问办法，把亲历者的话另交一遍。':p.source==='家属同行者'?'随行者回到泵站，说出自己看见的入口和同行者。':'报信人的话送到两岗交界。',p===first?'首条可信位置。':'仅作补证，不重复派人。')
 if(first){
   event(28,go,'能抽调一个人','韦布',s.dispatch?'预令适用，基特转向现场。':'四十分钟过去，带班回签才到，基特转向现场。','从此刻至午夜，桥口无人接防。')
   event(28,arrive,'到场查访','基特',timely?'赶上了最后一批家属仍在门外的时段。':'最后一批家属已经进门。还可求援。','只判断能否在门外问话，不推定救人、破案或阻止仪式。')
 }
 const record=protest||s.refusal&&!shields
 book(29,42,44,['b0014','b0017'],'听取次班报告')
 event(29,42,'次日怎样呈报','福特和里德',record?'收到拒绝记录，能另找当事人核查。':'卷里没有这句拒绝，须另找来源。',cut?'车费案仍在复核。':'旧车次照原簿点交。')
 book(29,119,121,['b0009','b0012'],'复问卸货争议')
 event(29,119,'换了搭档，谁在收申诉','肖与贝克',ring?'一个摊贩先去找脚夫，说警署上回叫他来这里。凯这时还没接班。':'摊贩先在署里问。贝克只收该交下一班的部分。',ring&&cut?'停用私牌的命令管派车，旧有的卸货申诉还没重新听过。':'谁来求助，比退单多少更能说明问题。')
 const result={favor,fee:fee.length,charged:fee.length*2,share:Math.max(fee.length-1,0),displaced,monopoly,cut,paidLink,gap,ring,safe,
   mutual:routes.filter(r=>r.route==='工友同行').length,public:routes.filter(r=>r.route==='市政轮运').length,
   lessons:lessons.length,channel,action,shields,joins,protest,record,held,back,first:first?.source||'没有消息到外巡',
   received:first?clock(first.t):null,go:go===null?null:clock(go),arrival:arrive===null?null:clock(arrive),timely,
   empty:travel?(144-go)*10:0}
 story.sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time))
 return {s,routes,result,story,jobs}
}
