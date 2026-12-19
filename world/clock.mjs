import {DAY, MINUTE, START, nextEvent} from './schedule.mjs'
export {at, nextEvent, quoteAction} from './schedule.mjs'

const pad = value => String(value).padStart(2, '0')
export const hhmm = ms => pad(Math.floor(ms / (60 * MINUTE)) % 24) + ':' + pad(Math.floor(ms / MINUTE) % 60)

export function formatTime(ms) {
  const day = 29 + Math.floor(ms / DAY)
  return (day <= 31 ? day : '11 月 ' + (day - 31)) + ' 日  ' + hhmm(ms)
}

// This object, including the event IDs, is saved together with the world.
// A legacy checkpoint skips past events without calling their handlers or
// granting the player any memories. Current saves restore the object directly.
export function createClock(branchId, {nowMs = START, early = false} = {}) {
  if (typeof branchId !== 'string' || !branchId || !Number.isSafeInteger(nowMs) ||
      nowMs < START || typeof early !== 'boolean') throw RangeError('无效的时钟起点。')
  const clock = {branchId, nowMs: START, early, done: []}
  for (let event = nextEvent(clock); event && event.atMs <= nowMs; event = nextEvent(clock)) {
    if (event.kind === 'seal') clock.sealedEarly = early
    clock.done.push(event.id)
  }
  move(clock, nowMs)
  return clock
}

function move(clock, ms) {
  clock.nowMs = ms
  // A calendar rollover changes the day, never the story turn. No heartbeat
  // should create a new opportunity to sign, relay news or earn a promotion.
  clock.day = Math.floor(ms / DAY)
}

// The service serializes commands per slot. Reject accidental concurrent or
// re-entrant use of the same object while an asynchronous handler is running.
const advancing = new WeakSet()

export async function advanceTo(clock, targetMs, onEvent) {
  if (!Number.isSafeInteger(targetMs) || targetMs < clock.nowMs) throw RangeError('不能倒拨怀表。')
  if (advancing.has(clock)) throw Error('正在结算时间。')
  advancing.add(clock)
  const events = []
  try {
    for (;;) {
      const event = nextEvent(clock)
      if (!event || event.atMs > targetMs) break
      const previous = clock.nowMs
      move(clock, event.atMs)
      clock.done.push(event.id)
      let result
      try {
        result = await onEvent(event)
      } catch (error) {
        // World writes are in the caller's transaction. Do not mark a failed
        // handler as delivered if it is retried on the in-memory clock.
        clock.done.pop()
        move(clock, previous)
        throw error
      }
      if (event.kind === 'seal') clock.sealedEarly = clock.early
      events.push(event)
      if (result?.stop) return events
    }
    move(clock, targetMs)
    return events
  } finally {
    advancing.delete(clock)
  }
}

// One sampler per running slot, never persisted. Each transition closes the
// previous interval, so sample(false) still counts the time before focus loss.
// The first sample after starting a session never charges offline time.
export function createTicker(now = () => performance.now()) {
  let running = false
  let last = 0
  let fraction = 0
  function reset(active = false) {
    last = now()
    running = active
    fraction = 0
  }
  function sample(active = true) {
    const current = now()
    if (!Number.isFinite(current)) throw RangeError('时钟读数无效。')
    const elapsed = (running ? Math.max(0, current - last) : 0) + fraction
    const ms = Math.floor(elapsed)
    fraction = elapsed - ms
    last = current
    running = active
    return ms
  }
  return {sample, reset}
}
