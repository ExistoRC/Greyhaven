import test from 'node:test'
import assert from 'node:assert/strict'
import {advanceTo, at, createClock, createTicker, formatTime, hhmm, nextEvent, quoteAction} from '../world/clock.mjs'

// Isolate the scheduler from Godot, HTTP and simulation. Tests concerning
// memories, business permissions and spending ink live at the integration layer.
function scene(early = false) {
  const clock = createClock('test', {early})
  const log = []
  const onEvent = async event => {
    assert.equal(clock.nowMs, event.atMs)
    assert.ok(clock.done.includes(event.id))
    log.push([event.kind, formatTime(event.atMs)])
  }
  return {clock, log, to:ms => advanceTo(clock, ms, onEvent)}
}

test('T01 同一段阅读分成任意长短的同步，毫秒和事件顺序一致', async () => {
  async function run(step) {
    const {clock, log, to} = scene()
    await to(at(9, 40))
    for (let t = 0; t < 90_000; t += step) await to(clock.nowMs + step)
    assert.equal(clock.nowMs, at(9, 41, 0, 30))
    assert.deepEqual(log, [['seal', '29 日  09:41']])
    return {clock, log}
  }
  const expected = await run(90_000)
  assert.deepEqual(await run(1000), expected)
  assert.deepEqual(await run(100), expected)
})

test('T02 读书时越过敲门瞬间，回执独立送达，重新载入不会补发', async () => {
  const {clock, to} = scene(true)
  await to(at(10) - 100)
  assert.deepEqual((await to(clock.nowMs + 200)).map(e => e.kind), ['knock'])
  assert.equal(clock.nowMs, at(10) + 100)
  const saved = JSON.parse(JSON.stringify(clock))
  assert.equal(nextEvent(saved).atMs, at(10, 26))
  assert.deepEqual(await advanceTo(saved, at(10, 26) - 1, assert.fail), [])
  assert.deepEqual(await advanceTo(saved, at(10, 26), () => {}), [nextEvent(clock)])
  assert.deepEqual(await advanceTo(saved, at(10, 26), assert.fail), [])
})

test('T03 封袋前一秒完成落笔有效，与封袋同刻完成无效', async () => {
  for (const [start, valid] of [[at(9, 38, 0, 59), true], [at(9, 39), false]]) {
    const {clock, to} = scene()
    await to(start)
    const quote = quoteAction(clock, 'rewrite')
    assert.equal(quote.costMs, 120_000)
    assert.equal(quote.deadlineMs, at(9, 41))
    assert.equal(quote.ok, valid)
    assert.equal(clock.nowMs, start)
    if (valid) {
      await to(quote.endMs)
      clock.early = true
    }
    await to(at(9, 41))
    assert.equal(clock.sealedEarly, valid)
    assert.equal(quoteAction(clock, 'errand').deadlineMs, at(valid ? 10 : 16))
    assert.ok(!quoteAction(clock, 'rewrite').ok)
  }
})

test('T04 五分钟查档中间先到敲门时刻，再到行动结束', async () => {
  const {clock, to} = scene(true)
  await to(at(9, 58))
  const quote = quoteAction(clock, 'study')
  assert.ok(quote.ok)
  assert.deepEqual(await to(quote.endMs), [{id:'test/knock', kind:'knock', atMs:at(10)}])
  assert.equal(clock.nowMs, at(10, 3))
})

test('T05 等确认耗费真实时间，预检必须按当前时刻重新报价', async () => {
  const {clock, to} = scene(true)
  assert.ok(quoteAction(clock, 'errand').ok)
  await to(at(9, 56))
  assert.ok(quoteAction(clock, 'errand').ok)
  await to(at(9, 57))
  for (let i = 0; i < 3; i++) assert.ok(!quoteAction(clock, 'errand').ok)
  assert.equal(clock.nowMs, at(9, 57))
  assert.ok(!quoteAction(clock, 'register').ok)
  await to(at(10, 26))
  assert.ok(quoteAction(clock, 'register').ok)
  await to(at(17, 55) - 1)
  assert.ok(quoteAction(clock, 'register').ok)
  await to(at(17, 55))
  assert.ok(!quoteAction(clock, 'register').ok)
  assert.throws(() => quoteAction(clock, 'constructor'))
})

test('T06 无人干涉时只有原投递路线，后续时段按日期各触发一次', async () => {
  const {clock, log, to} = scene()
  await to(at(7, 20, 3))
  assert.deepEqual(log, [
    ['seal','29 日  09:41'], ['shiftStart','29 日  11:00'],
    ['knock','29 日  16:00'], ['receipt','29 日  16:20'], ['shiftEnd','29 日  18:00'],
    ['chapter3','30 日  08:10'], ['chapter4','30 日  16:40'], ['chapter5','30 日  21:00'],
    ['chapter6','31 日  10:00'], ['chapter7','31 日  23:58'], ['chapter8','11 月 1 日  07:20']
  ])
  assert.equal(nextEvent(clock), null)
})

test('T07 跳时和逐秒推进同结果，强制打断后可继续', async () => {
  for (const early of [true, false]) {
    const a = scene(early), b = scene(early)
    const target = early ? at(10, 26) : at(16, 20)
    await a.to(target)
    while (b.clock.nowMs < target) await b.to(b.clock.nowMs + 1000)
    assert.deepEqual(a.clock, b.clock)
    assert.deepEqual(a.log, b.log)
    const clock = createClock('test')
    await advanceTo(clock, target, async e => {
      if (e.kind === 'seal') clock.early = early
      if (e.kind === 'knock') return {stop:true}
    })
    assert.equal(clock.nowMs, at(early ? 10 : 16))
    await advanceTo(clock, target, e => assert.equal(e.kind, 'receipt'))
    assert.deepEqual(clock, a.clock)
  }
})

test('T08 月末午夜只换一次日历日期，不推进额外章节', async () => {
  const clock = createClock('october', {nowMs:at(23, 58, 2)})
  assert.equal(clock.day, 2)
  await advanceTo(clock, at(0, 0, 3), assert.fail)
  assert.equal(clock.day, 3)
  assert.equal(hhmm(clock.nowMs), '00:00')
  await advanceTo(clock, at(0, 1, 3), assert.fail)
  assert.equal(formatTime(clock.nowMs), '11 月 1 日  00:01')
  assert.equal(clock.day, 3)
})

test('T09 游戏切换前后台和阻塞等待时不补收时间，保留亚毫秒余量', () => {
  let real = 0
  const sampler = createTicker(() => real)
  real += 80_000 // 序章
  assert.equal(sampler.sample(true), 0)
  real += 30_000
  assert.equal(sampler.sample(false), 30_000)
  for (const ms of [60_000, 20_000, 10_000]) {
    real += ms
    assert.equal(sampler.sample(false), 0)
  }
  sampler.sample(true)
  real += 5000
  assert.equal(sampler.sample(), 5000)
  real += 0.75
  assert.equal(sampler.sample(), 0)
  real += 0.25
  assert.equal(sampler.sample(), 1)
  sampler.reset()
  real += 400_000
  assert.equal(sampler.sample(true), 0)
})

test('T10 与敲门同刻的到达命令排在事件之后', async () => {
  for (const offset of [-1, 0, 1]) {
    const clock = createClock('east', {early:true})
    let where = 'street', witnessed
    const onEvent = e => {
      if (e.kind === 'knock') witnessed = where === 'east'
    }
    await advanceTo(clock, at(10) + offset, onEvent)
    where = 'east'
    await advanceTo(clock, at(10) + 2, onEvent)
    assert.equal(witnessed, offset < 0)
  }
})

test('日程拒绝倒拨、并发重入和非法时刻，失败事件可重试', async () => {
  const clock = createClock('save')
  const target = at(9, 41)
  for (const invalid of [NaN, Infinity, 0, target + .1]) {
    await assert.rejects(advanceTo(clock, invalid, assert.fail))
  }
  await assert.rejects(advanceTo(clock, target, async () => {
    await assert.rejects(advanceTo(clock, target + 1, assert.fail), /正在结算/)
    throw Error('模拟写入失败')
  }), /模拟写入失败/)
  assert.deepEqual(clock, createClock('save'))
  await advanceTo(clock, target, e => assert.equal(e.kind, 'seal'))
  assert.deepEqual(clock, createClock('save', {nowMs:target}))
})
