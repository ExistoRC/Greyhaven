import {calendar, endings, opening} from './calendar.mjs'
import {post, arrivals, guests} from './mail.mjs'
import {business} from './business.mjs'
import {rounds, round, morning, tasks} from './rounds.mjs'

const dawn = '07:20'
const date = day => '11月'+(day-3)+'日'
const note = (s, text, time=s.time) => s.journal.unshift(date(s.day)+' '+time+'　'+text)
const source = (s, copy) => copy.opening?.[s.seed.route] || opening[s.seed.route]
const status = {
  public:'公开应到，契约已解', private:'闭门应到，契约已解', echo:'应答未成，余响未止'
}
const delivery = {
  accepted:'信已签收，收条只管那一封信。', refused:'信被拒收，不能拿去认作家属的答复。',
  absent:'投递时无人应门。', unknown:'投递簿没有留下可靠的结果。'
}
function disruption(s) {
  if (s.ward) return ''
  if (s.salt === 1) return '字迹被替换'
  if (s.salt > 1 || (s.seed.route === 'echo' && s.day % 3 === 0)) return '水声遮蔽'
  return ''
}
const warning = '再循水声追下去，维尔会死。可以去教区求援，也可以停手。'
const timeCost = a => (a.until ? '至'+a.until : a.early ? '午前出发 · 占一日' : '至晚间') +
  (a.ticket?' · 1饭票':'') + (a.ink?' · 1墨':'')
const action = a => ({id:a.id,label:a.label,hint:a.hint,cost:a.cost || timeCost(a)})

function morningMail(s) {
  const receive = text => note(s,text)
  arrivals(s,receive)
  morning(s,receive)
}

function districtMail(s){
  const n=s.seed.neighbourhood
  if(!n)return
  if(n.letter)note(s,n.letter==='read'?'网房的回条还在。桑德斯太太愿替水手留床，点名时却得由他自己开口。':'寄到网房的便条有了回音。我没取回条，还不知道桑德斯太太怎么说。')
  if(n.bowl)note(s,n.bowl==='held'?'盖尔把夜班的蓝碗送回来。梅格说那晚她多走了一趟，才买到面包。':'梅格还碗时，木屑沾在碗沿。护工盖尔下夜班只赶得上鱼盐铺的面包。')
  if(n.bell)note(s,({sealed:'档案馆还压着一封没拆的小钟便条。信里的话，我一句也不能替人说。',missed:'上次托人打听小钟，没碰上愿意停步的人。',declined:'问过小钟的事，对方不愿作证。',private:'红线是在私下查的。那段话留在自己的手记里。',found:'街坊回了小钟的口信。口述可以指路，不能替点名的人开口。'})[n.bell.result])
  if(n.water)note(s,n.water==='signed'?'洗衣院四号的外婆来还水牌。如今早饭能按点做了，头三天她能替我捎一次求助条到教区。':'换水牌没办成。四号的外婆还要等女儿回来才能出门，捎信得另找人。')
}
export function start(seed, copy={}) {
  if (!Object.hasOwn(status,seed?.route) || !Number.isInteger(seed.ink) || seed.ink<0 || seed.ink>3)
    throw Error('请先核对第三日的点名和余墨。')
  const s = {seed:structuredClone(seed),day:4,time:dawn,ending:'',history:[],journal:[],
    ink:seed.ink,salt:0,tickets:1,help:0,checks:0,seen:0,ward:false,
    papers:{},post:{},arrivals:[],done:{},accepted:false,examined:false,meeting:false,site:false,saved:false}
  if (seed.study) {
    s.stay={wave:!!seed.study.wave,load:seed.study.load??0,nights:0}
    if(s.stay.wave)note(s,'旅行箱里留着逆潮拓图。若有人调换纸背的字，回客房闩门比对。被水声盖住的字仍然看不到。')
  }
  const lost = Object.entries({lin:'林',nora:'诺拉',otto:'奥托'}).filter(([id])=>seed.lost?.[id]>0)
  if (lost.length) note(s,'旧账未销。'+lost.map(([id,name])=>name+'少了'+seed.lost[id]+'便士').join('，')+'。')
  note(s,(delivery[seed.delivery] || delivery.unknown)+(seed.secret?'维尔知道那个旧名，也答应过保密。':'旧名一栏空着。')+
    (seed.aid?'教区认得上一笔接济单，可按原约安排陪护。':'教区可以安排陪护，先得备一顿饭。'))
  morningMail(s)
  districtMail(s)
  if(seed.table)note(s,({
    paid:'北堤寄来两家店的签收条。掌柜亲自说清了当年那笔汤钱。晚班的工钱如今写在排班纸上。',
    helped:'夜校寄来一块洗净的围裙。那晚我收了桌，酒馆的旧事却还没人肯开口。',
    missed:'说好去收桌的人失了约。夜校这次借桌，把第二个帮手的名字也写下了。',
    declined:'酒馆退来的收据上多了一行小字。补回的是钱，丢掉的两份差事怎么算？',
    shut:'夜校换了地方。这回的借桌告示上，收碗的人和工钱各占一行。'
  })[seed.table])
  const heard=seed.voice
  if(heard){
    if(heard.notice==='open')note(s,'印房回了公函。那一盒铅字已经入柜，往后要查得凭编号领副本。')
    if(heard.conduit)note(s,'我堵过六号泵站的管口。再有人隔着墙替谁报平安，我得绕过去找本人。')
    if(heard.warned)note(s,'我指给水手看过那条绳子。没去救生棚，孩子的下落还得另问。')
    if(heard.shelter)note(s,'救生棚递来一张皱巴巴的纸。「昨天您说今天再来。今天我想先去吃早饭。」')
    if(heard.statement)note(s,'凯德承认准许拿住户试声。借条可以追，谁把旧信塞回邮袋仍待查。')
    if(heard.corrected)note(s,'我记得他怎样纠正我。看守传的是「他说」，孩子原来讲的是「我说」。')
    if(heard.line==='return')note(s,'我把点名页交还给了本人。今晨案头空着，见证簿上没有他的名字。')
    if(heard.line==='omit')note(s,'昨夜那一格还是空白。谁也不能替本人应声。')
    if(heard.line)note(s,heard.review?'旧案可以申请重查。公开工钱账就够了，个人的答复另放一页。':'旧案仍缺足够的公账凭据。即使有人走进档案馆，也不能补齐缺页。')
  }
  note(s,source(s,copy))
  return s
}

function menu(s) {
  const options = business(s)
  const last = s.day === 30
  const add = (id,label,hint,props={})=> options.push({id,label,hint,...props})
  if (s.time === dawn) {
    if(s.seed.neighbourhood?.water==='signed'&&s.day<=6&&!s.done.pumpMail&&!s.ward)
      add('pumpMail','把求助条托给洗衣院四号的外婆','她记得换水牌的事。这三天只能托一次。明早才有陪护，今天仍赶得上午邮。',{until:'08:10'})
    if (s.stay?.wave && s.stay.load<4 && disruption(s)==='字迹被替换' && !last &&
        (!s.done.compareTide || s.done.compareTide < 4+round(s)*3))
      add('compareTide','回客房闩门，用逆潮拓图辨字','本轮只可核对一次。负荷增加一层，仅得线索，正午前仍可赴约。',{until:'10:20'})
    add('observe','贴近纸背，辨认压痕',disruption(s)?disruption(s)+'。只能试读，不宜当作证据。':'只得线索，不能拿去当证物。还赶得上正午封袋。',{until:'10:20'})
    if (!last) {
      add('serve','去救济桌做半天工','得一张饭票，错过午前一切约见和邮袋。',{until:'13:20',gain:1})
      if (s.ink && s.salt < 2)
        add('ink','落笔，把救济车提早一班',s.salt?'会招来第二道呼吸。'+(s.ward?'护工可以拉住你。':'继续追听可致死。')+'维尔将拒绝再写。得一张饭票。':'会惊动纸下的东西，干扰下次观测。赶在正午前领一张饭票。',{until:'10:20',ink:true,gain:1})
    }
  }
  if(!last && s.stay?.load>0)
    add('sealRubbing','回黛尔旅店，封存拓图后就寝','放弃今天余下的约见。负荷减轻一层，已经招来的水声仍在。',{result:'维尔闩好客房，把拓图压进铅匣。负荷减轻一层。'+calendar[s.day].lapse})
  if (!last && !s.ward && s.done.pumpMail!==s.day) {
    const pay = !(s.seed.aid || s.help || s.done.bench)
    if (!pay || s.tickets) add('shelter','送求助条，等教区派陪护','明早收到答复才有人保护。耽误今天的差事。',{ticket:pay,result:'求助条已经送到教区。奥珀尔还要亲自找到愿意来的人。'})
  }
  if (s.salt >= 2) {
    if (s.ward && !last) add('drain','让陪护扶住肩，退离水声','平安脱身，陪护回教区。已经花去的墨不会回来。',{result:'护工等维尔点头才把他拉回来。盐壳落了一地，护工告辞回去换班。'})
    if (!s.ward) add('death','独自循水声潜下去','维尔会死，此卷立刻终止。可以停手或去教区。',{cost:'不可挽回'})
  }
  if (s.salt >= 2 || last) add('burn','由维尔把书送进炉膛','维尔拒绝再做媒介，此卷立刻终止。',{cost:'焚书 · 终卷'})
  add('wait',last?'照常办完交接':'照常值班，等下一封信',calendar[s.day].lapse,{result:calendar[s.day].lapse})
  return options
}

function adjudicate(s) {
  if (!s.site) return 'cult'
  if (s.meeting) return 'morrow'
  if (s.done.muster) return 'official'
  if (s.done.witness) return 'society'
  return 'ordinary'
}

function seal(s) {
  post(s, text=>note(s,text,'12:00'))
}
function shortShift(s, a) {
  if (a.until > '12:00') seal(s)
  s.time = a.until
  if (a.id === 'pumpMail') {
    note(s,'外婆把求助条夹进围裙，提着空桶往教区走。「您放心，我只把它交给奥珀尔。」今天不必再跑一趟。')
  } else if (a.id === 'observe') {
    if (disruption(s) === '水声遮蔽') {
      note(s,'水声盖住了笔尖。维尔把灯挪近，整页纸白得刺眼，什么也读不出来。')
    } else if (disruption(s)) {
      const echo = s.seed.marks?.includes('number')?'「退件四一三」反复挤进每一个空格。':'每行字都换成了自己的名字。'
      note(s,'纸背沾盐。'+echo+'维尔把这次看到的全划掉了。')
    } else {
      s.seen = s.day
      note(s,'纸背所见，尚待实查。'+calendar[s.day].trace)
    }
  } else if(a.id==='compareTide'){
    s.stay.load++
    s.seen=s.day
    note(s,'把旧拓压在纸下，挤进来的字浮上了墨面。这条线索还要亲自核实。'+calendar[s.day].trace)
  } else if (a.ink) {
    s.ink--
    s.salt++
    note(s,'救济车提前到了，维尔搬完米袋领了一张饭票。'+(s.salt===2?'纸下的呼吸贴住了耳朵。维尔扣住笔。「不能再写。」'+(s.ward?'等陪护扶住肩再退开。':warning):'书口生出一层盐。有人在底下模仿他翻页。'))
  } else note(s,'干完半天活，领到一张饭票。午邮已经走了。')
}

export function step(state,actionId,copy={}) {
  if (state.ending) throw Error('这一卷已经合上了。')
  const a = [...menu(state), ...tasks(state)].find(x=>x.id === actionId)
  if (!a) throw Error('这件事眼下办不到，请重新看看时刻和来信。')
  const s = structuredClone(state)
  s.history.push({day:s.day,time:s.time,id:a.id,label:a.label})
  s.done[a.id] = s.day
  s.tickets += (a.gain || 0) - Number(!!a.ticket)
  s.help += a.help || 0
  s.checks += a.check || 0
  if (a.until) {
    shortShift(s,a)
    return s
  }
  if (a.id === 'death' || a.id === 'burn') {
    s.ending = a.id === 'death' ? 'death' : 'refusal'
    return s
  }
  if (a.id === 'drain') {
    s.ward = false
    s.salt = 0
  }
  for (const paper of a.papers || []) s.papers[paper] ??= s.day
  if (a.early) note(s,a.result,'11:50')
  if (s.time < '12:00') seal(s)
  s.time = '18:40'
  if (!a.early) note(s,a.result)
  if (s.day === 30) {
    s.ending = adjudicate(s)
  } else {
    if(s.stay){
      if(a.id==='sealRubbing')s.stay.load--
      s.stay.nights++
      s.stay.early=a.id==='sealRubbing'
    }
    s.day++
    s.time = dawn
    morningMail(s)
  }
  return s
}

export function present(s,copy={}) {
  const {day, time, ending} = s
  const base = calendar[day]
  const page = copy.days?.[day] || base
  const [title, story] = endings[ending] || []
  const risk = s.salt === 2 ? (s.ward?'陪护在场，请停笔。':'维尔已经扣住笔。'+warning) : ''
  const scene = ending ? (copy.endings?.[ending] || story) :
    [day===4 && time===dawn && source(s,copy),page.scene || base.scene,risk].filter(Boolean).join('\n')
  const stats = [
    {label:'轮值',value:(round(s)+1)+'/9 · '+rounds[round(s)][0]},
    {label:'点名',value:status[s.seed.route]},
    {label:'余墨',value:s.ink+'滴'},
    {label:'饭票',value:s.tickets+'张'},
    {label:'纸背',value:s.ward?'陪护在场':disruption(s)||'可辨'},
    {label:'已抵港',value:s.arrivals.map(id=>guests[id][0]).join('、') || '尚无人抵港'}
  ]
  if(s.stay){
    stats.push({label:'黛尔旅店',value:s.stay.nights?(s.stay.early?'20:30–07:20':'22:00–07:20'):'今晚歇在二楼客房'})
    if(s.stay.wave||s.stay.load)stats.push({label:'神性负荷',value:s.stay.load+'/4'+(s.stay.wave?' · 逆潮拓图':'')})
  }
  return {day,date:date(day),time,title:title || page.title || base.title,scene,question:ending?'':page.question || base.question,
    actions:ending?[]:menu(s).map(action),stats,journal:[...s.journal],ending,route:s.seed.route,
    offers:ending?[]:tasks(s).map(a=>({id:a.id,title:a.title,text:a.text,action:action(a)}))}
}
