// One outgoing petition per civil day. Only the heading can travel.
// Cost and severity are tunable scenario assumptions, not historical wages.
const duties=[
 {from:'lin',to:'howe',paper:'旧卷借阅单',clue:'借阅单上有一页没编进卷目。',mark:'卷号',risk:'借阅人',
  loss:'林得自费补抄卷目',category:'补抄费',fee:2,severity:1},
 {from:'otto',to:'carter',paper:'锅炉报修单',clue:'锅炉该停下来修了。我怕单子递上去，先挨罚的倒是这班人。',mark:'炉号',risk:'当班工人',
  loss:'奥托只好留下来盯炉，误了另一班活',category:'误工',fee:5,severity:3},
 {from:'nora',to:'frost',paper:'旧版校样',clue:'要是再有人说是排字工的错，我想有张查得着的底样。',mark:'版次',risk:'排字工',
  loss:'诺拉被扣了重排的工钱',category:'扣薪',fee:4,severity:2},
 {from:'opal',to:'samuel',paper:'救济桌领用簿',clue:'领用票要交账了，谁来讨过面包可不能贴到门外。',mark:'票号',risk:'领用人',
  loss:'奥珀尔得为救济桌垫面包钱',category:'垫款',fee:3,severity:3},
 {from:'ada',to:'ida',paper:'旧潮位读数表',clue:'那回潮差大得蹊跷，我得先弄清手里是哪座标尺的记录。',mark:'测站号',risk:'观测员',
  loss:'阿黛尔得自己付复测的船钱',category:'船费',fee:4,severity:3},
 {from:'rose',to:'joel',paper:'总机转接单',clue:'下班前得跟电报房对号，接线的内容可一句也不能抄。',mark:'线路号',risk:'来电人',
  loss:'罗丝被扣了重抄的工钱',category:'扣薪',fee:2,severity:1},
 {from:'iris',to:'carter',paper:'入仓底联',clue:'验过货的底联得留一份，免得又有人拿空白单子扣钱。',mark:'货号',risk:'签收人',
  loss:'艾瑞丝得垫上缺货的差价',category:'垫款',fee:5,severity:2}
].map(Object.freeze)
export const duty=day=>duties[day%duties.length]
