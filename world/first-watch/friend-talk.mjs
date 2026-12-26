import {recordOf,validTable,afterTable} from './friend-ledger.mjs'
import english from '../../localization/old-friends-en.json' with {type:'json'}

// An extra question is conversation only. No receipt, signature or ink
// action is inferred from a phrase, a generated response, or a model choice.
const questions={
 bowls:['您说那半碗汤，后来怎么样了？','我多舀的那半碗，我认。可她当着两桌人点我的名字。到第二家店找活，人家连围裙也没让我系。'],
 receipt:['退回来的收据上，哪一句不对？','每个字都对。她写“钱已补还”，别人一看，倒像是我拿了不该拿的钱，又给退回来了。我要她写清楚，究竟是谁记错了。'],
 pay:['您这回为什么肯接晚班？','她写了“是我记错”，后头跟着她的名字。还有，十二分钟算工钱。等两家店都肯听她说完，我才信她这一回。'],
 chose:['为什么还在这家酒馆干活？','码头裁了两班人，我也得吃饭呀。在柜上做一天，拿一天的钱。要我白做，还得说声谢谢？'],
 shame:['钱都补过了，怎么没去那两家店？','我走到过第一家店门前。人家递了杯热茶，问我还缺不缺个手脚干净的伙计。……我喝完那杯茶就走了。'],
 refused:['克莱尔把收据退回来了，您明白她的意思吗？','我在正面写了“还清”。我以为那两个字写给她就够了。那年坐在店里的有两桌人，谁给他们看过？'],
 letters:['您打算怎样向那两家店解释？','明早我自己去。先找当年递我茶的那个。进了门，我就说，那周的饭钱进了泵站杂费，扣错钱的是我。'],
 missed:['昨晚我没能赶回来。学生们吃上饭了吗？','我把一条面包切薄了分。您那条围裙搭在椅背上，从头到尾干干净净。'],
 helped:['那晚收完桌，克莱尔说了什么？','她来拿帽子时问了我一句，您那十二分钟，我打算怎么算。我没答上来。'],
 declined:['收据退回来以后，夜校怎么办了？','凳子全收起来了。克莱尔不要那张收据。我把它压在桌子上，倒是对着空凳子看了一晚。'],
 closed:['那晚没找到收桌的人吗？','无人应声。临关门，一个孩子问能不能把碗带回去洗。我说锅都凉了。'],
 stan:['十二份炖肉，就能算出十二个人吗？','那张纸是用来付饭钱的。有的人吃两份，有的人把汤带回家。您要找谁下了井，得看领班签过的工钱账。'],
 pail:['为什么又提了第二桶水？','她母亲罚她重洗，难道我就这么走了？那几条围裙又沉又长，我俩各拧一头，才把水挤干。']
}
export function followUps(w,id){
 const a=recordOf(w)
 if(!a||!['r139','grace','martha','stan'].includes(id)||!validTable(w))return []
 const end=afterTable(a)
 if(id==='r139'&&a.worker)return [a.signed?'pay':a.reply?'receipt':'bowls','chose']
 if(id==='grace'&&a.host){
  if(end)return [{paid:'letters',missed:'missed',helped:'helped',declined:'declined',shut:'closed'}[end]]
  if(a.correct)return ['letters']
  if(a.reply)return ['refused']
  // Grace has not been told what Claire told Vale. Never leak the two
  // employers from Claire's account until Vale has heard about them.
  if(a.worker)return ['shame']
 }
 if(id==='stan'&&a.foreman)return ['stan']
 if(id==='martha'&&a.apron)return ['pail']
 return []
}
export function answeredTopic(text){
 const pair=Object.values(questions).find(([,a])=>a===text||english[a]===text)
 return pair?.[0]??''
}
export const extraQuestions=(w,id)=>followUps(w,id).map(k=>questions[k])
export function localFollowUp(w,id,q,lang){
 if(!['zh-Hans','en'].includes(lang))return ''
 const keys=followUps(w,id)
 if(!keys.length)return ''
 const subject=/收据|回信|退回|退信|更正|晚班|炖汤|扣钱|扣款|算钱|夜校|酒馆干活|汤钱|半碗|工钱|加班|白干|收桌|围裙|桶水|两家店|那两家|\b(?:soup|wages?|receipt|shift|supper|apron|shops?|rota|pail|school|stew|tables?|still work|come back|return to work|wash(?:ing)? up)\b/iu
 const recent=w.chat.findLast(c=>c.id===id)
 const reference=recent&&['old-friends','interview','table'].includes(recent.source)&&
  /^(?:那|这|她|您|你|为什么|怎么|后来|为什么呢|为啥|所以|why\b|and then|what (?:about|happened)|how (?:come|did|so))/iu.test(q)&&
  (recent.source==='old-friends'||subject.test(recent.q))
 if(!subject.test(q)&&!reference)return ''
 if(/神|回声会|红线|小钟|点名|以利亚|十三|地址|退件|谁寄|\b(?:knot|bell|letter 413|elijah|ritual|sender)\b/i.test(q))return ''
 if(id==='martha'&&!/围裙|格蕾丝|桶|apron|pail|grace/i.test(q))return ''
 if(id==='stan'&&!/炖肉|汤|饭|stew|soup|meal|men/i.test(q))return ''
 const key=id==='r139'&&/为什么.{0,7}(还在|回来)|为啥还|白干|still work|come back|return to work/i.test(q)?'chose':keys[0]
 const text=questions[key][1]
 return lang==='en'?(english[text]||''):text
}

// Only the current speaker's own past acts and messages that reached them
// can enter a dialogue packet. The player's other interviews stay private.
export function tableKnowledge(w,id,add){
 const a=recordOf(w)
 if(!a||!['r139','grace','martha','stan'].includes(id)||!validTable(w))return
 if(id==='r139'&&a.worker){
  add('table-worker','你承认多舀过半碗汤，却被扣了一周的亏空。钱已补还，名声仍受损。你要求加班算工钱，不愿登报。')
  if(a.reply)add('table-returned','你亲手退回了只说钱已补还的收据。')
  if(a.signed)add('table-signed','你收到了署名更正，要求两家店都收到，签下有薪的十二分钟。')
 }
 if(id==='grace'&&a.host){
  add('table-host','你愿把桌子借给夜校。你承认以前扣错过一笔汤钱，后来托人退还了钱。')
  if(a.promise)add('table-promise','维尔答应在三十日晚来收桌，承诺不等于到场。')
  if(a.reply)add('table-returned','你收到了退回的收据。')
  if(a.correct)add('table-corrected','你决定亲自去两家店解释扣错钱的事，并愿付收桌工钱。')
  if(a.signed)add('table-signed','你收到克莱尔接下有薪晚班的签名回信。')
  if(a.end)add('table-supper',a.signed||a.covered?'你看见夜校学生吃上了热汤。':'那晚店里没能开饭。')
 }
 if(id==='martha'&&a.apron)add('table-apron','你十三岁送错围裙，格蕾丝替你担过错。')
 if(id==='stan'&&a.foreman)add('table-list','你交上过一张写有十二份炖肉的纸，自己没有翻看背面。份数不能证明下井人数。')
}
