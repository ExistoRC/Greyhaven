import {errands,replyToNote} from './neighbours.mjs'
import { arrived } from './mail.mjs'
import { danger, evidence, rescue, review } from './business.mjs'

export const rounds = [
  ['白崖港的邮袋','救护席十一月三日正午截邮。夜巡记录配获准的画，垫款申请配津贴摘录。'],
  ['拿什么过冬','洛恩城八日正午截邮。针眼拓样配废校样，听证申请配证人自己的许可。'],
  ['钱和证词','旅店九日起收件。凭两处独立材料，黛尔才肯替第三位客人订票。'],
  ['上岸的人','阁楼十三日正午截邮。遮去姓名的口述也要经当事人点头。'],
  ['一班换一班','普通船试航得等到十八日。工钱和愿意拉缆的人，缺一样也开不了船。'],
  ['谁保管原物','护佑处十九日收案情。留好一件能查验的凭据，受理回条另算，不能当护身符。'],
  ['把人带回来','原物二十一日正午最后发车。学会要比对两处来路，抄件不能代替原物。'],
  ['改道的车','二十四日最后一次共同勘验。要防止私会，车开走以前得有人到场。'],
  ['交接前后','二十六日敲定接班，二十七日交接。护佑处要案情和替班船，学会要独立复核。两处都得有人指路。']
]
export const round = s => Math.floor((s.day-4)/3)

// A letter is an alternative to the day's main appointment, including the
// opportunity cost. Neither asking for one nor looking at it does the work.
const work = [
  ['替家访车卸下折床','核清停拆告示的印期'], ['送出院的行李上车','去拍卖处验收据号'], ['替误工的人跑腿领餐','清点未付的零头'],
  ['替梨市搬一筐冬煤','查当铺的赎回期限'], ['给抄写员换一盏灯','去电报房比两处发报时刻'], ['替教区洗一捆外衣','核对寄物的包签'],
  ['给厂门口的工友送饭','核对两种打卡钟'], ['替拍卖行的临工顶班','查家信估价的日期'], ['替黛尔搬一张床','核对值灯的钟点'],
  ['替短工送最后一餐','比对两张结工告示'], ['替搬床的家庭扶梯','量一量堤边的水痕'], ['在诊室外烧一锅水','核洗衣房的交班时刻'],
  ['给等船的人分床铺','核旅店的退房时刻'], ['替守潮班送热茶','去查旧规程的印次'], ['替分拣人送饭','比两岸的船期'],
  ['给印刷工送一顿热饭','核报馆头版的开印时刻'], ['帮脚夫搬空箱','比对装车单的箱数'], ['替岸上的家属补缆绳','核对试航棚的工价'],
  ['给夜宿的人铺毯子','查两处收件桌的开门时刻'], ['替修表铺跑腿送件','找钟楼核准怀表'], ['替邮局把包裹送上车','核对公示的末袋时刻'],
  ['帮船客把行李送上岸','抄下删改前的船期'], ['替等车的人领热水','核泵站的派车单'], ['替勘验人搬椅子','查最后一班车的回程'],
  ['给等候处的人找鞋子','核对原先张贴的路牌'], ['替留班的人煮一顿饭','查常船实际离岸的时辰'], ['给值班的人送干袜子','核对归还的许可证号']
]
export function tasks(s) {
  const [job, check] = work[s.day-4]
  const last = s.day === 30
  const lead = s.seen === s.day
  const relief = s.help >= 2 ? '互助会说，上回接过手的人又来了。' : '奥珀尔在便条上画了只空饭碗。'
  return [
    ...errands(s),
    {id:'care-'+s.day, title:'救济桌的临工', text:relief+'「'+job+'，能抽开身吗？」',
      label:job, hint:last?'把最后一份救济交到本人手里。':'换一张饭票，积下人情。今天原约的差事就得放下。',
      result:last?'干袜子捂在炉边，领到的人摸了一把，先把它塞进冻硬的靴子里。':'临工收条换了一张饭票。救济桌也记下有个轮值官肯替人跑腿。',
      gain:last?0:1, help:1},
    {id:'check-'+s.day, title:'市政厅的更正栏', text:(lead?'维尔在页边看见过一点眉目，仍须当面核实。':'市政厅请人再走一趟。')+'「劳驾，'+check+'。」',
      label:check, hint:last?'把交接凭据留给下一班。':s.day < 23?'放弃原约。两次实地核对可以合成一份公开差错表供报案。':'放弃原约。三次核对能给外巡凑一条送信的路，不能倒填受理单。',
      result:'维尔跑到现场，核清来路，把可以公开的一行填进更正栏。'+(lead?'纸背只供自己看，他把看见的和查实的分开了。':''), check:1}
  ]
}

export function morning(s, note) {
  replyToNote(s,note)
  const d = s.done
  const at = id => arrived(s,id)
  if ((s.day-4)%3 === 0) {
    const [title, call] = rounds[round(s)]
    note('轮值簿 · '+title+'。'+call)
  }
  if (d.shelter === s.day-1 || d.pumpMail === s.day-1) {
    s.ward = true
    note('奥珀尔已读过求助条，亲自领来一个肯陪夜的护工。他答应守到下一次纸上来潮。')
  }
  switch (s.day) {
    case 5:
      if (d.notice) note('琼来信。房东挂了转租牌，明天得另给那家人找床。')
      if (d.sealed) note('亚瑟把听证室钥匙送来让维尔看过。证人还没授权，封套原样带了回去。')
      if (d.relieve) note('守钟人递回洗净的饭盒。「谢谢。歇了半个钟头，换回来还是我听。」')
      break
    case 6:
      if (d.return) note('救济桌转来一张下车条。「我到家了。昨夜，包袱里有人翻了个身。」')
      break
    case 7:
      if (d.supper || d.wages) note('温妮留条。梨市的伙计肯让互助会赊一晚，炉钩的主人不用先交钱。')
      break
    case 8:
      if (d.coal) note('屋主捎来一块炭，请维尔摸摸有多干。「要给人寻住处，尽管来。」')
      if (d.repay) note('诺拉从排字台捎来一枚纸夹。核对旧校样那一餐，她说已经有人付过。')
      break
    case 10:
      if (d.privacy) note('妇人带了两张凳子来还。她没托维尔转述一个字，只让他留下一把凳子给下一家。')
      if (d.single) note('莫罗把一张急款的回单往门下塞。「编号放我这里，省得你们两头跑。」')
      break
    case 11:
      if (d.foreman) note('温妮请人把话带到。她们往后有事自己跑，工头那边请维尔少费心。')
      if (d.union) note('工友们把同行的约定写成日历，拿两把小剪子剪成每人一份。')
      break
    case 12:
      if (s.papers.ticket && s.papers.parcel) note('黛尔来信。两份退包凭据都在手里，正午若还等不到灯影与日志就先请巴克。')
      break
    case 13:
      if (d.abstract) note('洛恩城电告邓恩，匿名摘要已收。要分清牵连，十一月二十一日正午前须补寄一件原物。')
      break
    case 16:
      if (d.workers) note('短工从外地寄回一张工钱领讫单。末行写着「我可以替你问，不能回来」。')
      if (d.quiet) note('琼来拿复诊牌。「放心，她自己肯再来。」')
      break
    case 18:
      if (d.pike) note('派克送来一圈帆线。她的同伴也认得这个结，真遇上变故可代传口信。')
      if (d.rules) note('年轻守潮人问到一条不用等祷告就能出海的船，只缺一班肯拉缆的工人。')
      break
    case 19:
      if (d.badge) {
        note('分拣人退回查件。牌号核准，地址按约撕下，附着一张待领饭票。')
        s.tickets++
      }
      if (at('buck')) note('露丝转来巴克的便条。暂缓退件的存根挡下一次冒领，另有一家人还在等船。')
      break
    case 21:
      if (danger(s)) note('车行托维尔核账。有一张莫罗私订的车单，去见领会者。可在二十一日重查目录，最迟二十四日去拦车。')
      if (review(s)) note('邓恩收到外地目录存根。独立查证已经有了着落，仍得补寄一件原物。')
      break
    case 22:
      if (d.crew) note('试航棚递来回条。要替班就往码头捎信，记得写清门牌。')
      if (evidence(s)) note('外巡确认有可查的公开记录。报案时写明案情，不用把守潮班全数报上去。')
      break
    case 23:
      s.accepted = !!(d.case && evidence(s))
      if (d.expose) note(d.pike?'空床上留着派克的帆线。她的同伴把另一截送到外巡。':'外巡退回给派克的便条。她已被带走。若没人跟车改道，官车只会在泵站等。')
      if (d.bench) note('教区把侧门钥匙还了回来。护佑处没有经手借宿人的名字。')
      break
    case 25:
      if (d.original) note('挂号车回条。借出的原物已越过城界，档案馆的借条仍在。')
      if (danger(s)) note('车夫拿来一张加钱的回程票。莫罗临时又添了一个座位，留给亡妻海伦。')
      break
    case 26:
      if (d.original) note('洛恩城签收原物。勘验人约在明天对卷。')
      if (s.accepted) note('肖尔问哪里能找到替班的船。'+(rescue(s)?'码头送来的班次已交给她。':'没有试过水的普通船，她不肯把上一班全撤下来。'))
      break
    case 27:
      if (d.trail) note('约好的车夫来还一只手套，顺便提醒维尔，明天上车前先别声张。')
      if (d.dispatch) note('外巡试过电话。'+(s.accepted?'肖尔拿着受理单，已派人去查车行的私约。':'没有已受理的案情，接线员不能派人去拦车。'))
      break
    case 28:
      s.examined = !!(d.inspect && d.original && review(s))
      s.meeting = danger(s) && !d.intercept && !(d.dispatch && s.accepted)
      if (s.meeting) note('车行送来一张双人回程票。莫罗和领会者见过面了。隔壁有人用维尔的声音叫海伦起来吃饭。')
      if (s.examined) note('邓恩送到双份验讫条。两处都核准了，还缺真正的门牌和一位愿意上椅子的见证人。')
      break
    case 29: {
      const early = d.trail || d.follow || d.pilot
      const backup = !d.expose || d.pike
      s.site = !!(early || backup)
      s.saved = !!(d.watch || d.companion || d.guard || d.trail)
      if (early) note('外巡转来复电。旧盐仓的门牌已经交到护佑处和勘验桌。')
      else if (backup) note((d.expose?'派克的同伴':'派克')+'托人把新址带到外巡。两队改道去旧盐仓，只能赶上后半场。')
      else note('电话那头仍在问门牌。派克没回来，两队都在泵站。再无人送信，后面几班也拦不住了。')
      note(s.saved?'玛莎让人敲了三下窗，照约报平安。':'医院送来第一批遇难者的确认单。维尔看见了玛莎·里德的名字。')
      break
    }
    case 30:
      if (d.relay) s.site = true
      if (!s.site) note('泵站外一辆车也没走。窗口底下，那些喊着认亲的声音忽然齐了。')
      else if (s.meeting) note('莫罗的私函送到。信封里夹着他们夫妇从前用过的一张早餐单。')
      else if (d.muster || d.witness) note('盐仓递来交接条。新址、值守和接班人已经核准。')
      else note('外巡报平安。认人的队伍被拦下，井里的事还没人能收拾干净。')
  }
}
