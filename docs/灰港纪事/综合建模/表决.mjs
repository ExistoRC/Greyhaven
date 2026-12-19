// 第 12 卷「逐户询问」四人试题。票权和两张独立选票是对照条件，并非教团既定章程。
const leader = '多萝西娅'
const roster = [leader,'甲','乙','丙']
const requires = {甲:[leader], 乙:['甲'], 丙:['甲','乙']}
const voters = [leader,'乙']
const names = list => list.join('、') || '无人'

// 单一议题，不准代理或改票。重复投递同一张票只计一次。
function countVotes(present, ballots) {
  const valid = new Map()
  for (const [who,choice] of ballots) {
    if (!voters.includes(who) || !present.includes(who) || valid.has(who)) continue
    if (['赞成','反对','弃权'].includes(choice)) valid.set(who,choice)
  }
  const count = choice => [...valid.values()].filter(v=>v===choice).length
  return {yes:count('赞成'), no:count('反对'), abstain:count('弃权'),
    missing:voters.length-valid.size, passed:count('赞成')===voters.length}
}

// 只核一名值守者能否离岗。即使能完成个别交接，十三人的旧约也不会因此消失。
function checkRelief(relief) {
  const conditions = {crew:'合格替手',ship:'可用船只',pay:'经费',weather:'适航',
    permit:'交接许可',consent:'替手自愿',continuity:'旧约有人续守',handover:'当面交班'}
  const missing = Object.keys(conditions).filter(k=>relief[k]!==true).map(k=>conditions[k])
  return {missing, canLeave:missing.length===0}
}

export function runVote({
  attendance=roster, support=roster, blocked=[], copies=0,
  ballots=[[leader,'赞成'],['乙','赞成']], relief={}
}={}) {
  const present = roster.filter(i=>attendance.includes(i))
  const willing = roster.filter(i=>support.includes(i))
  const spoken = new Set()
  const heard = Object.fromEntries(roster.map(i=>[i,new Set()]))
  const rounds = []
  // 同轮先锁定全部决定，再把每位发言者的话送给实际听众。不靠名单顺序抢跑。
  for (let n=0;n<roster.length;n++) {
    const speakers = present.filter(i=>willing.includes(i) && !spoken.has(i) &&
      (n===0 ? i===leader : i!==leader && requires[i].every(j=>heard[i].has(j))))
    const deliveries = []
    for (const who of speakers) {
      spoken.add(who)
      const listeners = present.filter(i=>i!==who && !blocked.some(([a,b])=>a===who && b===i))
      for (const i of listeners) heard[i].add(who)
      deliveries.push({who,listeners})
    }
    // 缺席或没有开口时不能凭空制造原话。复印件仍以同一位担保人署名。
    if (n===0 && spoken.has(leader) && copies>0) {
      for (const i of present) if (i!==leader) {
        for (let k=0;k<copies;k++) heard[i].add(leader)
      }
    }
    rounds.push({speakers,deliveries,total:spoken.size,
      heard:Object.fromEntries(roster.map(i=>[i,[...heard[i]]]))})
    if (n>0 && !speakers.length || spoken.size===roster.length) break
  }
  return {present,willing,rounds,spoken:[...spoken],silent:present.filter(i=>!spoken.has(i)),
    tally:countVotes(present,ballots), relief:checkRelief(relief)}
}

const cases = [
  {name:'全员听清'},
  {name:'甲被调班',attendance:[leader,'乙','丙']},
  {name:'再送三份',attendance:[leader,'乙','丙'],copies:3},
  {name:'乙没听清',blocked:[['甲','乙']]}
]

export function voteTrials() {
  return cases.map(input=>{
    const {present,willing,rounds,spoken,silent,tally,relief} = runVote(input)
    const rows = [['第十七天会前','核对班表','多萝西娅与三位学徒',
      'E04 私下赞成逐户询问的有'+willing.length+'人',
      'B01 到场者为'+names(present), '私下赞成不能计作发言或投票。']]
    for (const [n,r] of rounds.entries()) {
      const who = r.speakers[0]
      const basis = !n ? '多萝西娅愿意首先出面'
        : who ? '上一轮结束前已听到'+names(requires[who])+'承诺'
        : !present.includes('甲') ? '甲缺席，乙和丙都等不到甲的承诺'
        : '乙没听清甲的承诺，丙还缺乙的支持'
      const duplicate = !n && input.copies
      rows.push(['第'+(n+1)+'轮',who?'当众要求逐户询问':'无人接续',who||names(silent),
        basis, who ? 'I06 累计'+r.total+'人发言，F01 听清本轮的有'+names(r.deliveries[0].listeners)
          : 'I06 仍为'+r.total+'人，'+names(silent)+'在场沉默',
        duplicate ? '多送三份原话，仍只有多萝西娅一人担保。'
          : !who ? '沉默不计反对。'
          : r.total===4 ? '四人都发言也未计票。' : 'I02 只更新听者，下一轮才能响应。'])
    }
    rows.push(['另行投票','试拟逐户询问动议','多萝西娅、乙',
      'A06 试设仅二人有票，须两票同意',
      '两人另交选票，赞成'+tally.yes+'票，'+(tally.passed?'动议通过':'未通过'),
      '票由本人另投。不能代替任何一家答应接班。'])
    rows.push(['会后核查','核对能否离岗','守潮人',
      'W02 要有船、人和经费，J04 旧约须另有安排',
      relief.canLeave ? '交接完成，本人可离岗' : '接班条件未齐，仍须值守',
      '第二十一天搭起试航棚也不能直接解除旧约。'])
    const trace=rounds.map(r=>r.total).join(' → ')
    return {name:input.name,rows,
      summary:'累计发言 '+trace+'。'+spoken.length+' 人出面，另投的赞成票有 '+tally.yes+' 张。'}
  })
}
