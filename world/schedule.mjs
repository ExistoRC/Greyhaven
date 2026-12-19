// Absolute milliseconds from 1897-10-29 00:00 in the town. There are no
// machine time zones, network latencies or player actions in this calendar.
export const MINUTE = 60_000
export const DAY = 1_440 * MINUTE

export function at(hour, minute = 0, dayOffset = 0, second = 0) {
  if (![hour, minute, dayOffset, second].every(Number.isInteger) ||
      hour < 0 || hour > 23 || minute < 0 || minute > 59 ||
      second < 0 || second > 59 || dayOffset < 0) throw RangeError('无效的日程时刻。')
  return dayOffset * DAY + (hour * 60 + minute) * MINUTE + second * 1000
}

export const START = at(9, 21)
const SEAL = at(9, 41)
const SHIFT_START = at(11)
const SHIFT_END = at(18)
const chapters = [
  ['chapter3', at(8, 10, 1)],   // 未交账目保留为待核，后续可找证人。
  ['chapter4', at(16, 40, 1)],  // 不自动复核，仍可追问旧饭票。
  ['chapter5', at(21, 0, 1)],   // 不耗墨开卷，掌柜可提供旧名线索。
  ['chapter6', at(10, 0, 2)],   // 未投稿不公开姓名，见证者保留其亲历。
  ['chapter7', at(23, 58, 2)],  // 未邀请就不替玩家送信，现场仍可听钟。
  ['chapter8', at(7, 20, 3)]    // 翌晨按已发生的事实结卷，未应答不可补写。
]

function route(early) {
  const knock = early ? at(10) : at(16)
  const receipt = early ? at(10, 26) : at(16, 20)
  // Stable sorting also gives explicit declaration order priority on ties.
  const events = [
    ['seal', SEAL], ['knock', knock], ['receipt', receipt],
    ['shiftStart', SHIFT_START], ['shiftEnd', SHIFT_END], ...chapters
  ].sort((a, b) => a[1] - b[1])
  return {
    events,
    // Cost in minutes, earliest start, exclusive deadline. Other action
    // requirements (ink, actor, documents, locality) belong to the world.
    actions: {
      rewrite: [2, START, SEAL],
      errand: [3, START, knock],
      register: [5, receipt, SHIFT_END],
      study: [5, START, null]
    }
  }
}

const ordinary = route(false)
const expedited = route(true)
const itinerary = clock => (clock.sealedEarly ?? clock.early) ? expedited : ordinary

// Only the server sees the queue. A caller showing the player a reminder
// must first check that the deadline has actually become known to them.
export function nextEvent(clock) {
  for (const [kind, atMs] of itinerary(clock).events) {
    if (atMs < clock.nowMs) continue
    const id = clock.branchId + '/' + kind
    if (clock.done.includes(id)) continue
    // The page may add one earlier obligation. Keep it in the same queue
    // for walking, chapter skips, signatures and foreground acceleration.
    const bell=clock.marginAtMs
    if (Number.isSafeInteger(bell)&&bell>=clock.nowMs&&bell<atMs) {
      return {id:clock.branchId+'/marginBell/'+bell,kind:'marginBell',atMs:bell}
    }
    return {id, kind, atMs}
  }
  return null
}

export function quoteAction(clock, action) {
  const {actions} = itinerary(clock)
  if (typeof action !== 'string' || !Object.hasOwn(actions, action)) throw RangeError('未知的计时行动。')
  const [minutes, opensMs, deadlineMs] = actions[action]
  const startMs = clock.nowMs
  const costMs = minutes * MINUTE
  const endMs = startMs + costMs
  const ok = startMs >= opensMs && (deadlineMs === null || endMs < deadlineMs)
  return {action, startMs, endMs, costMs, deadlineMs, ok}
}
