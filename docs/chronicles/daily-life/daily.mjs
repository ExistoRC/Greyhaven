// 生活台的分钟格仅用来安排事项，09:41 等剧情时刻另存且不舍入触发。
export const hour=t=>String(Math.floor(t/6)).padStart(2,'0')+':'+String(t%6*10).padStart(2,'0')
const nDay=144
// D1 是周五。只有周常事项按周循环，剧情和警署十日轮值仍用累计日。
const weekday=d=>d%7
const policeRest=d=>(6+d)%10
const idle='家中机动'
const free=(a,l,n)=>l>=0&&l+n<=nDay&&a.slice(l,l+n).every(z=>z===idle)
function fit(a,start,end,len,what){
 for(let i=start;i+len<=end;i++)if(free(a,i,len)){a.fill(what,i,i+len);return i}
 return -1
}
function plan(p,d,opt){
 const a=Array(nDay).fill(idle), b=p.seed%3,night=p.plan==='夜'
 const early=p.plan==='早'||(p.s===1&&p.plan==='日')
 // 家务习惯的时差跨天大体稳定。轮休日休息时间允许前后浮动。
 const vary=(k,range)=>(Math.imul((p.seed^(p.seed>>>13)^Math.imul(k+1,0x9e3779b1)),0x45d9f3b)>>>12)%range
 const wait=vary(d+19,3)-1
 const [wake,bed]=night?[89+vary(3,7),41+vary(1,5)]:p.age<5?[39+vary(3,6),116+vary(1,7)]:p.age<14?[37+vary(3,7),120+vary(1,7)]:p.plan==='分段'?[27,133]:early?[25+vary(3,4),120+vary(1,7)]:p.plan==='迟'?[42+vary(3,8),136+vary(1,6)]:[32+vary(3,9)+wait,127+vary(1,8)]
 if(night)a.fill('睡眠',bed,wake)
 else {a.fill('睡眠',0,wake);a.fill('睡眠',bed)}
 const slots=[],locks=[],events=[]
 let work=0,school=0
 const place=p.jobPlace||'街坊'
 const strike=opt==='断货'&&d===1&&p.s===18&&(p.seed%2===0||p.id==='martha')
 const lost=d===0&&opt==='拒收'&&p.id==='martha'
 const wd=weekday(d)
 const rest=p.s===1?(p.rota===policeRest(d)):p.s===5?(wd===2||wd===6):
   [0,8,15,16,20,21,22,23,24,30,31].includes(p.s)?wd===2:wd===p.rest
 function span(i,j,label){a.fill(label,i,j)}
 function duty(i,j,what='当班·'+place,paid=true){
   slots.push([i,j]);span(i,j,what)
   if(paid){work+=(j-i)*10;locks.push([i,j])}else school+=(j-i)*10
 }
 if(p.s<35&&!rest&&!lost&&!strike){
   if(night){duty(0,36);duty(132,144)}
   else if(p.plan==='分段'){duty(34,54);duty(66,87);duty(108,129)}
   else if(p.plan==='厂车')duty(66,108,'厂车与车间')
   else if(p.plan==='早')duty(33+b,87+b)
   else if(p.s===1&&(p.plan==='迟'||p.plan==='轮休'))duty(84,132)
   else if(p.plan==='迟')duty(75+b,126+b)
   else if(p.s===1)duty(36,84)
   else if(p.s===3||p.id==='agnes')duty(48,108)
   else duty(46+b,100+b)
 }else if(p.school&&wd!==2)duty(51,wd===1?75:93,'日校',false)
 else if(p.s===37&&wd!==2)duty(53,94,'学徒或进修',false)
 else if(p.s===38){duty(50,67,'家务与照料',false);duty(86,99,'照看家人',false)}
 else if(p.s===40&&wd!==2)duty(50,58,'候工问班',false)
 else if(p.s===35)span(77,86,'午睡')
 else if(p.s===36&&!p.school&&wd!==2)duty(54,66,'家中帮忙',false)
 // 换班留路程。住店和照护在屋内，不另扣路。
 const route=p.s===27?'船上交接':p.s===38||p.s===36&&!p.school?'家中照看':p.s===28||p.s===29||p.s===25?'凭班牌往返':'往返'
 for(const [i,j] of slots){
  if(i>0)span(Math.max(0,i-2),i,route)
  if(j<144)span(j,Math.min(j+2,144),route)
 }
 if(lost||strike)span(66,73,lost?'东街误班':'停线等消息')
 if(p.id==='martha'&&work)span(66,68,'厂车与车间')
 if(d===0&&p.id==='martha'&&!lost)span(64,66,opt==='签收'?'档案馆·赶车':'去候厂车')
 // 首日柜台由本班其余伙计轮接，D23 的个人委托不能前移。
 if(d===0&&p.id==='noah'){
   span(56,59,'邮局封袋·09:41')
   if(opt==='签收'||opt==='拒收'){
    span(59,60,'往东街');span(60,61,'东街敲门');span(61,63,'归档·10:26')
   }else{
    span(94,96,'往东街');span(96,97,'东街敲门');span(97,98,'返回');span(98,108,'回执窗·16:20起')
   }
 }
 if(d===0&&p.id==='martha'){
  span(59,64,opt==='签收'?'十点收件·10:26到馆':lost?'拒收后留在东街':'东街家中')
 }
 if(d===2&&['hermann','shaw','moreau'].includes(p.id))span(136,144,'高地复核·23:58')
 if(d===3&&p.id==='howe')span(43,45,'07:20 阶段报告')
 // 直接标注用餐和卫生间歇，占用有薪班内时间，不再添加第二个重叠行程。
 const regular=t=>['睡眠','午睡','往返','船上交接','凭班牌往返','东街家中','往东街','东街敲门','返回','家中照看'].includes(a[t])||/[0-9]:/.test(a[t])||a[t]==='拒收后留在东街'||a[t].startsWith('回执')
 function pause(t,len,label,kind){
  for(let n=0;n<32;n++){
   const x=n<16?t+n:t-(n-15)
   if(x>=0&&x+len<=144&&Array.from({length:len},(_,i)=>x+i).every(j=>!regular(j)&&!a[j].includes('·歇')&&!['餐','水洗','如厕','便溺'].some(word=>a[j].includes(word))&&!(p.id==='martha'&&j>=64&&j<68)&&!(p.id==='noah'&&j>=95&&j<109))){
    const atWork=locks.some(([l,r])=>l<=x&&r>x)
    const prefix=atWork?'班中·歇':a[x]==='日校'?'校内·歇':''
    span(x,x+len,prefix+label)
    if(kind)events.push({t:x,k:kind,len,label:prefix+label})
    return
   }
  }
  throw Error('排不下 '+p.id+' '+t+' '+label)
 }
 // 起床、班中、睡前是方便如厕的窗口，不推断生理次数。
 const stool=night?[8+vary(4,15),36+vary(5,4),wake,115+vary(6,15)]:[wake,53+vary(4,24)+wait,86+vary(5,21)+wait,bed-3-vary(6,5)]
 for(const t of stool)pause(t,1,p.age<3?'便溺照料':'如厕')
 pause(wake+1,1,'水洗','wash')
 pause(night?bed-1:bed-2,1,'水洗','wash')
 const meals=night?[13+vary(7,12),38,wake+2]:[p.id==='grace'?56:wake+2+vary(8,3),67+vary(9,13)+wait,104+vary(10,12)+wait]
 for(let i=0;i<3;i++)pause(meals[i],2,night?['夜餐','下班餐','起身餐'][i]:['早餐','午餐','晚餐'][i],'meal')
 // 住船人员的粮水计船上配给，在港家庭另算。
 if(p.s===27)for(let t=0;t<144;t++)if(a[t]===idle)a[t]='船上休整'
 return {id:p.id,a,events,work,locks,school,rest,lost,strike,night,meals:0,washed:0,paid:0,spent:0,news:'未接触',mail:'无',fun:'机动',errand:[],bath:'未洗浴',heat:0,on10:locks.some(([i,j])=>i<=60&&j>60)}
}
function takeTask(rows,candidates,first,end,len,label,kind,slots=null){
 // 每户只占一个服务名额。先找谁有空，再在同一个空档内排队、办理、回家。
 for(let t=first;t+len<=end;t++){
   const finish=t+len-1
   if(slots&&slots[finish]<=0)continue
   const r=candidates.find(r=>free(r.a,t,len))
   if(!r)continue
   if(slots)slots[finish]--
   r.a.fill(label,t,t+len)
   r.events.push({t:finish,k:kind,len,label})
   r.errand.push(label+' '+hour(t))
   return true
 }
 return false
}
function optional(p,r,d,h,caps){
 if(p.s===27||p.age<5)return
 const wd=weekday(d)
 const low=h.cash<2*h.cap||p.hungry>0
 const coin=(p.seed%157+d*29)%17
 const pref=(p.seed>>>5)%18
 const night=p.plan==='夜'
 const read=p.lit.includes('口述')||p.age<10
 const add=(from,end,len,label,k,cap)=>takeTask(null,[r],from,end,len,label,k,cap)
 if(p.age>=18&&coin===0&&p.seed%5===1&&p.s!==38)
   add(49,108,3,'柜台代发短电','wire',caps.letters)
 else if(p.age>=14&&coin<3&&p.s!==38)
   add(49,108,3,'寄信与往返','post',caps.letters)
 else if(p.age>=12&&coin<7)
   add(51+2*pref,121,2,'当面捎话','talk')
 if(p.age>=11&&(coin%3!==0||p.id==='elaine')){
  const buy=!read&&!low&&coin%4===1
  add(46+((p.seed>>>8)%32),119,2,read?'听人念报':buy?'买报自读':'借看告示',read?'hear':buy?'paper':'read',read?caps.listening:buy?caps.print:null)
 }
 if(p.age>=12&&h.washDay===weekday(d+5)&&!low&&p.wash==='浴池')
  add(48,120,5,'浴池与往返','bath',caps.bath)
 else if(p.age>=5&&p.wash!=='擦洗'&&(p.seed+d)%4===0)
  add(night?100:103,132,3,'盆浴','basin')
 if(p.s===37&&(wd===3||wd===5)&&add(110,128,10,'夜校','class',caps.classroom))return
 const social=p.social??p.seed%100, cost=social>52&&!low&&p.age>=18&&coin%3===0
 if(wd===2&&p.age>=8&&add(55,74,5,'礼拜与往返','church',caps.chapel))return
 const title=cost?'酒馆坐一会':p.age<14?'街坊游戏':low?'家中缝补':p.interest
 add(night?100+pref:p.age<14?95+pref:104+pref,p.age<14?120:131,3+p.seed%3,title,cost?'inn':'free',cost?caps.inn:null)
}

// 每天滚动。家庭先有资源才能使用，同一天晚间到手的工资不能用于早市。
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const sum=(xs,field)=>xs.reduce((n,x)=>n+x[field],0)
const counts=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const stock=()=>Array(144).fill(0)
function service(persons,rows,day,opt){
 const capacity={pump:stock(),shop:stock(),nightShop:stock(),bath:stock(),letters:stock(),print:stock(),listening:stock(),inn:stock(),chapel:stock(),classroom:stock()}
 const staffing=counts(35,stock)
 for(const p of persons)if(p.s<35)for(const [a,b] of rows[p.id].locks)
   for(let t=a;t<b;t++)staffing[p.s][t]++
 for(let t=0;t<144;t++){
   const staff=(s)=>staffing[s][t]
   const waterFail=opt==='停水'&&day===1
   capacity.pump[t]=t>=30&&t<130?(waterFail?(t<95?0:9):14):0
   capacity.shop[t]=t>=42&&t<114?Math.min(staff(9),15):0
   if(opt==='晚购'&&t>=114&&t<126)capacity.nightShop[t]=Math.min(4,Math.floor(staff(9)/2))
   capacity.bath[t]=t>=48&&t<120&&staff(12)>0?1:0
   capacity.letters[t]=t>=48&&t<108?Math.min(3,staff(3)):0
   capacity.print[t]=t>=43&&t<117&&staff(15)>0?4:0
   capacity.listening[t]=t>=51&&t<120?Math.min(7,staff(11)):0
   capacity.inn[t]=t>=104&&t<130?Math.min(6,staff(11)):0
   capacity.chapel[t]=t>=57&&t<=71&&staff(6)>0?12:0
   capacity.classroom[t]=t===119?48:0
 }
 return capacity
}
function stockTasks(h,lookup,R,day,caps){
 const crew=h.ids.map(id=>lookup[id]).filter(p=>p.s!==27&&p.age>=14)
 const workers=crew.sort((a,b)=>Number(b.id===h.cook)-Number(a.id===h.cook)||a.fatigue-b.fatigue).map(p=>R[p.id])
 const inland=h.ids.filter(id=>lookup[id].s!==27).length
 const base=31+h.n%9
 function task(start,end,n,label,k,cap){
   const ok=takeTask(null,workers,start,end,n,label,k,cap)
   if(!ok)h.pending.push(label+'没排上')
   return ok
 }
 if(h.water<inland*7){
  const length=h.tap?1:2+Math.ceil(inland/3)
  task(base,130,length,h.tap?'蓄水':'提水与排队','pump',h.tap?null:caps.pump)
 }
 if(h.grain<=inland*6||h.fuel<=3||h.soap<1){
  task(42+h.n%8,115,4,'买粮煤与皂','shop',caps.shop)
 }
 if(h.washDay===weekday(day)||h.overdue||crew.some(p=>p.clean<=1)){
   const ok=task(46,118,6,'浸洗、搓衣与晾晒','laundry')
   h.overdue=!ok
 }
 // 菜饭可在用餐前另做，家中无人有空则携干粮。照护者可带孩子同行。
 task(31,63,2,'备饭或打包','prep')
}
function settle(h,P,R,d,opt,caps){
 const ps=h.ids.map(id=>P[id]), n=ps.filter(p=>p.s!==27).length
 const wd=weekday(d)
 // r124 承诺缓收 r125 家两周房钱，宽限期满后连同本期一并到期。
 let rentDue=0
 if(wd===1){
  if(d<14&&h.ids.includes('r125'))h.deferredRent=(h.deferredRent||0)+h.rent
  else {rentDue=h.rent+(h.deferredRent||0);h.deferredRent=0}
 }
 const bill={id:h.id,opening:h.cash,income:0,bought:0,personal:0,rent:0,repay:0,debtIn:h.debt,borrow:0,arrearsIn:h.late,
   rentDue,lines:[],start:[h.grain,h.water,h.fuel,h.soap],supply:[0,0,0,0],used:[0,0,0,0]}
 const goods=['grain','water','fuel','soap']
 const bump=(i,x)=>{h[goods[i]]+=x;(x<0?bill.used:bill.supply)[i]+=Math.abs(x)}
 const roster=[]
 for(const p of ps){
   const r=R[p.id]
   for(const event of r.events)roster.push({...event,id:p.id})
   const t=r.work?Math.min(143,r.locks.at(-1)[1]):112
   if(r.work)roster.push({id:p.id,t,k:'pay'})
   if(p.s===39&&wd===0)roster.push({id:p.id,t:58,k:'pension'})
   if(p.s===38&&h.kind==='寄养单元')roster.push({id:p.id,t:33,k:'grant'})
 }
 roster.sort((a,b)=>a.t-b.t||a.id.localeCompare(b.id,'en'))
 let heating=false,cooked=false
 const log=(t,id,msg)=>bill.lines.push([t,id,msg])
 if(d===0&&h.n===1)log(0,'martha','此前半月欠租 '+h.late+' 便士，旧铜币另存')
 // 先按原计划结完白天的事，再检查19点至21点可用的晚市窗口。
 let tried=false
 function lateShop(){
  if(tried||opt!=='晚购')return
  tried=true
  if(h.grain>=n*3||h.cash<2||n===0)return
  const candidates=ps.filter(p=>p.age>=14&&p.s!==27).map(p=>R[p.id])
  for(let j=114;j<=122;j++){
   const r=candidates.find(r=>free(r.a,j,4))
   if(!r||!caps.nightShop[j+3])continue
   // 下单即付款。粮食到家才入柜，不能回补早已错过的一餐。
   const q=Math.min(3*n-h.grain,Math.floor(h.cash/2))
   h.cash-=2*q;bill.bought+=2*q;caps.nightShop[j+3]--
   r.a.fill('夜市取粮·'+q+' 份',j,j+4);r.errand.push('夜市取粮 '+hour(j))
   r.events.push({k:'night',t:j+3,len:4,label:'夜市取粮'})
   log(114,r.id,'晚市预订 −'+2*q);bill.lateDelivery={t:j+4,q,id:r.id};return
  }
 }
 function deliver(t){const v=bill.lateDelivery;if(v&&!v.delivered&&v.t<=t){bump(0,v.q);log(v.t,v.id,'晚市到家 粮+'+v.q);v.delivered=true}}
 for(const e of roster){
  if(e.t>=114){lateShop();deliver(e.t)}
  const {id,t,k}=e,p=P[id],r=R[id]
  const annotate=txt=>{const start=['meal','wash'].includes(k)?t:t-e.len+1;r.a.fill(e.label+'·'+txt,start,start+e.len)}
  const optionalCost=price=>{
    if(h.cash<price+Math.min(h.late,3)+n)return false
    h.cash-=price;r.spent+=price;bill.personal+=price;log(t,id,e.label+' −'+price);return true
  }
  if(k==='pay'||k==='pension'||k==='grant'){
   // 计日可用收入。受雇者、自营者和外海预拨统一按家庭可取份额入账。
   const pay=k==='pay'?p.rate:k==='pension'?12:6*h.cap
   h.cash+=pay;r.paid+=pay;bill.income+=pay
   log(t,id,(k==='pay'?p.s===27?'船东预拨':'当日所得':k==='grant'?'寄养伙食拨给':'本周生活补给')+' +'+pay)
  }else if(k==='pump'){
   const plus=Math.max(0,(h.tap?8:6)*n-h.water)
   bump(1,plus);log(t,id,'水 +'+plus)
  }else if(k==='shop'){
   const ceiling=opt==='限赊'?0:h.limit
   let spent=0,items=[]
   for(const [idx,want,price,title] of [[0,Math.max(0,8*n-h.grain),opt==='涨价'&&d>=1?3:2,'粮'],[2,Math.max(0,6-h.fuel),2,'煤'],[3,Math.max(0,2-h.soap),1,'皂']]){
    const q=Math.min(want,Math.floor(Math.max(0,h.cash+ceiling-h.debt-spent)/price))
    if(q){bump(idx,q);spent+=q*price;items.push(title+'+'+q)}
   }
   const cash=Math.min(h.cash,spent),credit=spent-cash
   h.cash-=cash;h.debt+=credit;bill.bought+=cash;bill.borrow+=credit
   annotate(items.join(' ')||'未能买到');log(t,id,(items.join(' ')||'空手')+'，付 '+cash+'、赊 '+credit)
  }else if(k==='prep'){
   if(h.fuel&&h.water){bump(2,-1);bump(1,-1);heating=true;cooked=true;annotate('生火')}
   else annotate('只备冷食')
  }else if(k==='wash'){
    if(p.s===27||h.water>0){if(p.s!==27)bump(1,-1);r.washed++}
    else annotate('缺水改干擦')
  }else if(k==='meal'){
    if(p.s===27){r.meals++;r.heat++;annotate('船供')}
    else if(h.grain>0){
      bump(0,-1);r.meals++;r.heat+=Number(cooked)
      annotate(cooked?'灶饭或饭包':'干粮')
    }else if(h.cash>=3&&t>=36&&t<128&&!r.locks.some(([l,u])=>l<=t&&t<u)&&p.age>=14){
      h.cash-=3;bill.personal+=3;r.spent+=3;r.meals++;r.heat++
      annotate('买热汤');log(t,id,'临时补餐 −3')
    }else annotate('缺餐')
  }else if(k==='laundry'){
   if(h.water>=n&&h.soap>0&&h.fuel>0){
    bump(1,-n);bump(3,-1);bump(2,-1);h.drying=d+1
    h.overdue=false;annotate('次晨收衣');log(t,id,'洗衣用水 '+n+'、皂 1、煤 1')
   }else {h.overdue=true;annotate('改天再洗');h.pending.push('洗衣缺料')}
  }else if(k==='paper'){if(optionalCost(1))r.news='购早版或薄报';else{r.news='看店外告示';annotate('改看告示')}}
  else if(k==='read')r.news='借阅或看告示'
  else if(k==='hear')r.news='听读公开消息'
  else if(k==='talk')r.mail='捎话待确认'
  else if(k==='wire'){r.mail=optionalCost(4)?'交电待验收':'电费不足';annotate(r.mail)}
  else if(k==='post'){
   r.mail=optionalCost(1)?'交邮待送':'未寄出';annotate(r.mail)
  }else if(k==='bath'){
   r.bath=optionalCost(2)?'浴池':'未买票';annotate(r.bath)
  }else if(k==='basin'){
   if(h.water>=2&&h.fuel>=1){bump(1,-2);bump(2,-1);r.bath='温水盆浴'}
   else{r.bath='推迟盆浴';annotate('水煤不足')}
  }else if(k==='inn'){
   r.fun=optionalCost(1)?'酒馆坐一会':'门外闲聊';annotate(r.fun)
  }else if(['church','free','class'].includes(k))r.fun=e.label
 }
 // 23:59 记房租与店账，保留少量明早饭钱。每周六催租，延期另记。
 lateShop();deliver(143)
 h.late+=bill.rentDue
 const protectedCash=3*n
 if(wd===1){
  bill.rent=Math.min(h.late,Math.max(0,h.cash-protectedCash));h.cash-=bill.rent;h.late-=bill.rent
  if(bill.rentDue||bill.rent)log(143,'全户','本周应租 '+bill.rentDue+'，实付 '+bill.rent)
 }
 bill.repay=Math.min(h.debt,Math.max(0,h.cash-protectedCash-h.late))
 h.cash-=bill.repay;h.debt-=bill.repay
 if(bill.repay)log(143,'全户','归还店账 −'+bill.repay)
 Object.assign(bill,{end:h.cash,debt:h.debt,late:h.late,stock:goods.map(g=>h[g]),pending:h.pending.slice(),heating})
 for(const p of ps){
  const r=R[p.id]
  r.sleep=10*r.a.filter(x=>x==='睡眠'||x==='午睡').length
  r.lack=3-r.meals
  p.hungry=clamp(p.hungry+r.lack-(r.meals===3?1:0),0,9)
  p.clean=p.s===27&&d%4===2?4:Math.max(0,p.clean-1)
  const short=Math.max(0,(p.age<14?560:450)-r.sleep)
  p.fatigue=clamp(Math.round(p.fatigue*.65+r.work/55+short/8+r.lack*9+(r.washed===0?3:0)+(p.clean===0?3:0)+(r.night?3:0)-(r.fun==='机动'?0:3)),0,100)
  r.fatigue=p.fatigue;r.clean=p.clean;r.hungry=p.hungry
  r.priority=r.lost?'保留罚单，申诉未返款':r.strike?'停线少一班钱':r.lack?'找下一顿饭':h.late?'房租未清':r.washed===0?'补水':!p.clean?'借净衣或洗衣':p.fatigue>=50?'请求替班':h.debt?'还赊账':p.goal||'照常过日子'
 }
 return bill
}

export function sequence(a){
 const out=[]
 for(let i=0;i<a.length;){
   let j=i+1
   while(j<a.length&&a[j]===a[i])j++
   out.push([i,j,a[i]]);i=j
 }
 return out
}
export function simulate(source,opt='原路',days=7){
 const persons=source.persons.map(x=>({...x,fatigue:13+x.seed%19,clean:x.h==='H117'?5:2+x.seed%6,hungry:0}))
 const homes=source.homes.map(x=>({...x}))
 const P=Object.fromEntries(persons.map(p=>[p.id,p]))
 const result=[]
 for(let d=0;d<days;d++){
  const rows={},bills={}
  for(const h of homes)if(h.drying===d)for(const id of h.ids)if(P[id].s!==27)P[id].clean=7
  // 警署依次替轮休者补原班；全日按同一份名册，日界两侧独立交接。
  const police=persons.filter(p=>p.s===1)
  const absent=police.find(p=>p.rota===policeRest(d))
  for(const p of persons){
    const relief=p.s===1&&p.plan==='轮休'&&p!==absent
    rows[p.id]=plan(relief?{...p,plan:absent.plan}:p,d,opt)
  }
  const caps=service(persons,rows,d,opt)
  // 每日错开起排者，避免同一户总在队首。
  for(let j=0;j<homes.length;j++){
    const h=homes[(j+71*d)%homes.length]
    h.pending=[]
    stockTasks(h,P,rows,d,caps)
  }
  for(let i=0;i<persons.length;i++){
   const p=persons[(i+d*173)%persons.length]
   optional(p,rows[p.id],d,homes[Number(p.h.slice(1))-1],caps)
  }
  for(let j=0;j<homes.length;j++){const h=homes[(j+71*d)%homes.length];bills[h.id]=settle(h,P,rows,d,opt,caps)}
  const all=Object.values(rows),accounts=Object.values(bills)
  const totals={work:all.filter(x=>x.work>0).length,duty:all.filter(x=>x.on10).length,
   sleep:Math.round(sum(all,'sleep')/all.length),income:sum(all,'paid'),spending:sum(all,'spent'),
   missed:sum(all,'lack'),hungry:all.filter(r=>r.lack).length,
   clothing:all.filter(r=>!r.clean).length,water:all.filter(r=>r.washed<2).length,
   news:all.filter(r=>r.news!=='未接触').length,post:all.filter(r=>r.mail==='交邮待送').length,
   bought:sum(accounts,'bought'),cash:sum(accounts,'end'),debt:sum(accounts,'debt'),rent:sum(accounts,'late'),arrears:accounts.filter(b=>b.late>0).length,
   waiting:accounts.filter(b=>b.pending.length>0).length}
  result.push({rows,bills,totals})
 }
 return result
}
