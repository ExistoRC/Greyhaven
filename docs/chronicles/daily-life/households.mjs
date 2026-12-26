import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const {sectors,named}=JSON.parse(read('../census/size.json'))
const {people,visitors}=JSON.parse(read('../roster.json'))
const roster=read('../census/occupations.md').split('\n').filter(s=>/^\| [a-z0-9]+ \| /.test(s)).map(s=>s.split('|').slice(1,-1).map(x=>x.trim()))
const num=(n,k=3)=>String(n).padStart(k,'0')
const hash=s=>Array.from(s).reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261)
const sort=(a,key)=>a.sort((x,y)=>hash(key+x.id)-hash(key+y.id))
const range=(n,f)=>Array.from({length:n},(_,i)=>f(i))
export const zones=['东街','梨市邮坡','旧市政高地','北堤旧居','河岸园圃']
export const weekdays=['五','六','日','一','二','三','四']
export const dates=['10/29','10/30','10/31','11/01','11/02','11/03','11/04']
// 稳定主收入口径。所有金额均为设计用便士，不是历史工资资料。
const rates=[30,28,34,24,27,26,20,22,33,22,19,19,19,16,23,26,34,24,18,17,22,30,19,24,23,24,21,29,27,22,30,22,20,17,15]
const workplaces=['市政厅','警署','驻港公署','邮局','镇医院','日校','教区','水务街务','研究社','粮煤街','梨市','酒馆','旅店','雇主家','杂货街','报馆印坊','商号','车站货场','罐头厂','腌熏场','包装坊','机修铺','裁衣铺','堤工与营造','磨坊','渔船与网棚','河船渡口','外埠船上','灯塔与港务','码头栈房','船坞','帆绳场','鱼市','镇界园圃','河滩']
const byJob=['市政办事','巡警','验关与护佑','邮电值务','诊疗与杂务','校务','寄养与堂务','管线街务','校图','粮煤店务','鲜食店务','食堂帮工','寄宿服务','家务雇工','街铺服务','排印发行','商事账务','车马铁路','罐头加工','腌熏储冰','桶箱制罐','铁工锯木','衣鞋制作','营造堤工','磨坊酿造','渔业','河运','外船任职','灯务领港','装卸过磅','修船','缝帆制绳','鱼货经销','园圃畜养','滩涂采集']
export const offices=sectors.map(([group,title,scale,n,duty],i)=>({group,title,scale,n,duty,rate:rates[i],place:workplaces[i]}))
export function start(){
 const persons=[],homes=[],index={}
 function add(id,name,age,job,s,tier='背景',extra={}){
  const seed=hash('居民/'+id)
  const x={id,name,age,job,s,tier,seed,lit:age<6?'未识字':age<11?'学读短句':['识数，靠口述','能读短笺','熟悉账据','能校对公文'][seed%4],...extra}
  persons.push(x);index[id]=x;return x
 }
 for(const [id,name,age,old,job,field] of roster){
  const p=people.find(v=>v.id===id)
  const s=offices.findIndex(o=>o.title===field)
  assert(p&&p.age===+age&&(s>=0||id==='stan'))
  add(id,name,+age,job,s>=0?s:39,p.tier,{old,lit:p.literacy,org:p.org,temper:p.temper,social:p.traits[0],goal:p.goal})
 }
 assert.equal(persons.length,200)
 for(const r of [['shaw','朱迪思·肖尔',41,'驻港督察',2],['dor','多萝西娅·派克',49,'救生所缝帆工',31],['abel','阿贝尔·凯德',68,'退役船医',39],['moreau','西拉斯·莫罗',52,'分部负责人',8],['bea','比阿特丽丝·邓恩',37,'图书馆管理员',8]])add(...r,'另册')
 let next=0
 function extra(s,age,job,patch={}){
  const id='b'+num(++next,4)
  return add(id,'住户 '+id,age,job,s,'背景',patch)
 }
 for(const [s,o] of offices.entries()){
  const remain=o.n-persons.filter(p=>p.s===s).length
  for(let j=0;j<remain;j++)extra(s,18+hash('生年'+s+'/'+j)%42,byJob[s])
 }
 for(let i=0;i<294;i++)extra(38,21+i%39,'家庭照护')
 for(let i=0;i<122;i++)extra(39,59+i%22,'养老或休养')
 for(let i=0;i<76;i++)extra(40,17+i%40,'待雇暂歇')
 for(let i=0;i<86;i++)extra(37,14+i%4,i%2?'未领薪学徒':'继续求学')
 for(let i=0;i<700;i++){
  const age=i<238?i%5:i<588?5+(i-238)%7:12+(i-588)%2
  extra(i<238?35:36,age,i<238?'幼儿':i<598?'日校学生':'家庭帮手',{school:i>=238&&i<598})
 }
 assert.equal(persons.length,2400)
 // 住宅容量是模拟配户。除有依据的几户，不推断血缘、婚姻或终身经济依附。
 function home(cap,zone,kind='普通户'){
  const n=homes.length+1,h={id:'H'+num(n),n,zone,cap,kind,ids:[]}
  homes.push(h);return h
 }
 const sizeList=[1,3,3,4,...[39,77,130,140,100,20].flatMap((n,i)=>Array(n).fill(2+i))]
 const zoneList=[0,1,1,4,...[184,103,55,85,79].flatMap((n,i)=>Array(n).fill(i))]
 // 打乱其余户型，避免同一个街区全为大户。
 const mix=sizeList.slice(4).map((v,i)=>[v,hash('户型'+i)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0])
 const ordinary=zoneList.map((z,i)=>home(i<4?sizeList[i]:mix[i-4],zones[z]))
 function house(h,...ps){for(const p of ps){
   assert(!p.h&&h.ids.length<h.cap,p.id)
   h.ids.push(p.id);p.h=h.id;p.zone=h.zone;p.kind=h.kind
 }}
 const free=(s,key)=>sort(persons.filter(p=>!p.h&&p.tier==='背景'&&p.s===s),key)
 house(ordinary[0],index.martha)
 const mum=free(13,'衣')[0];mum.age=48;mum.job='洗衣雇工';mum.name='诺亚的母亲'
 house(ordinary[1],index.noah,mum)
 house(ordinary[2],index.grace)
 const daughter=free(36,'女').find(p=>p.age===7);daughter.name='丹尼尔的女儿'
 house(ordinary[3],index.r035,daughter)
 const child=free(35,'托'),carers=free(38,'照')
 const beds=(k,cap,z,type,pool)=>{for(let j=0;j<k;j++)house(home(cap,zones[z],type),...pool.splice(0,cap))}
 beds(8,5,0,'厂舍伙食组',free(18,'宿'))
 beds(6,6,1,'长租合灶',sort(persons.filter(p=>!p.h&&p.tier==='背景'&&[17,20,23,29].includes(p.s)),'住'))
 for(let j=0;j<4;j++)house(home(6,zones[2],'寄养单元'),carers.pop(),...child.splice(0,5))
 beds(4,5,3,'工场驻所',sort(persons.filter(p=>!p.h&&p.tier==='背景'&&[7,21,28,30].includes(p.s)),'驻'))
 const split=sort(ordinary.slice(4),'安家')
 const earn=sort(persons.filter(p=>!p.h&&p.s<35&&p.s!==27),'首业')
 // 每户至少一个在镇主岗或日常照料者，幼儿配一名专人照护。
 for(const h of split)house(h,earn.shift())
 for(const h of split.filter(h=>h.cap>=3)){
   if(!child.length)break
   house(h,carers.pop(),child.pop())
 }
 assert(!child.length)
 const spare=sort(ordinary.slice(1).filter(h=>h.cap>h.ids.length),'余位')
 const adults=sort(persons.filter(p=>!p.h&&p.age>=14),'同户')
 for(const h of spare)if(h.ids.length<h.cap&&adults.length)house(h,adults.shift())
 const remaining=sort(persons.filter(p=>!p.h),'待安家')
 while(remaining.length)for(const h of spare)if(h.cap>h.ids.length)house(h,remaining.pop())
 // 第19卷东街五口。只在两户同区背景人口之间互换，照护人与幼儿同行，工种总数不变。
 const first=homes[66],second=homes[116]
 for(const [x,y] of [['b1195','b0309'],['b1529','b0875']]){
  const i=first.ids.indexOf(x),j=second.ids.indexOf(y)
  assert(i>=0&&j>=0&&first.zone===second.zone)
  first.ids[i]=y;second.ids[j]=x;index[x].h=second.id;index[y].h=first.id
 }
 for(const [id,age,role] of [['b0795',36,'父亲'],['b0369',34,'母亲'],['b1195',59,'外婆'],['b1529',3,'幼儿'],['b1976',9,'学童']]){
  Object.assign(index[id],{age,name:'东街五口·'+role})
 }
 for(const h of homes){
  const ps=h.ids.map(id=>index[id])
  assert.equal(h.ids.length,h.cap)
  const score=hash(h.id)
  h.toilet=h.kind!=='普通户'?'集住公厕':h.zone===zones[2]&&score%3===0?'户内水厕':score%4?'共院便所':'独户后厕'
  h.tap=h.kind!=='普通户'||(h.zone===zones[2]?score%5<4:score%5===0)
  h.washDay=h.n===117?3:score%7
  h.rent=h.kind==='寄养单元'?0:h.kind!=='普通户'?5*h.cap:10+3*h.cap+(h.zone===zones[2]?7:0)
  h.water=h.cap*5;h.grain=h.cap*(5+score%6);h.fuel=3+score%5;h.soap=1+score%2
  h.cash=6+score%25+3*h.cap
  h.limit=6+score%13;h.debt=0;h.late=h.n===1?2*h.rent:0
  if(h.n===1){h.cash=5;h.grain=5}
  if(h.ids.includes('r048'))h.fuel=2
  h.cook=(ps.find(p=>p.s===38)||ps.find(p=>p.age>=18&&p.s!==27)||ps[0]).id
 }
 // 每个行业第一日 10 时的在岗数精确贴合本轮产业基线。
 const am=['noah','agnes','arthur','lucia','finch','nelly','r127','r141','r015','r071','r093','r062','r146','elaine','howe','lin','carter','ada','dor','shaw','wren','moreau','edward','r035','r050','r066']
 const late=['martha','grace','rose','nora']
 for(const [s,o] of offices.entries()){
  const group=sort(persons.filter(p=>p.s===s),'职').sort((a,b)=>(late.includes(a.id)-am.includes(a.id))-(late.includes(b.id)-am.includes(b.id)))
  const nights=({1:3,2:1,4:3,7:3,12:2,17:3,25:5,26:1,27:5,28:4,29:4})[s]||0
  group.forEach((p,i)=>{
   p.jobPlace=o.place
   p.rota=i
   p.rate=Math.max(11,o.rate+p.seed%7-3)
   p.plan=i<o.duty?'日':i>=o.n-nights?'夜':'迟'
   if(p.plan==='日'&&[9,10,11,17,19,25,26,29,32,33,34].includes(s))p.plan='早'
   if(p.id==='grace')p.plan='分段'
   if(p.id==='martha')p.plan='厂车'
   if(p.id==='noah')p.plan='邮路'
   if(s===1&&i===6)p.plan='轮休'
   // 延续轮班，不用后台缺席者补夜班。
   p.rest=1+(p.seed%6)
   if(p.plan==='迟'&&p.s!==1&&p.seed%4===0)p.rest=0
  })
 }
 for(const p of persons){
   p.plan??=['幼儿','家中帮忙','学徒与进修','照护','休养','候工'][p.s-35]
   if(p.school)p.plan='日校'
   p.rate??=0
   p.wash=['擦洗','盆浴','浴池'][p.seed%3]
   p.interest=['修衣或削木','码头闲谈','听琴与唱诗','家中纸牌','看船模与绳结','借书或听故事','散步看球'][hash(p.id+'嗜好')%7]
   p.rate=({noah:17,martha:16,agnes:16,grace:25,lucia:44,arthur:27,lin:14,moreau:50,shaw:44})[p.id]??p.rate
 }
 return {persons,homes,offices,dates,weekdays}
}
