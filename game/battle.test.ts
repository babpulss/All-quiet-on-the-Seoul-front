import { test, expect } from 'bun:test'
import * as Effect from 'effect/Effect'
import * as Diagnostics from 'effect/FiberDiagnostics'
import { signal } from './world'
import { Reports } from './reports'
import { Battle } from './battle'
import { Sound } from './sound'

test('the first deployment starts play, a lost sector pauses once, and queued relief can be undone', () => {
  const b = new Battle(new Sound({}))
  b.reset(true)
  expect(b.messages.snapshot().notice).toContain('B를 눌러')
  b.deploy(1)
  expect(b.hud.snapshot().phase).toBe('run')
  b.tick(32000, performance.now() + 32000)
  const pause = b.hud.snapshot()
  expect(pause.phase).toBe('pause')
  expect(pause.state).toBe('자동 정지')
  expect(pause.sites[1].held).toBe(true)
  expect(pause.sites[0].held).toBe(false)
  b.pick(1)
  b.deploy(0)
  expect(b.hud.snapshot().teams[1].label).toBe('A 지원 예약')
  b.clearOrders()
  expect(b.hud.snapshot().canUndo).toBe(false)
  b.toggle()
  expect(b.hud.snapshot().phase).toBe('run')
})

test('a fresh operation resets bus placement, time, and speed but keeps display preferences', () => {
  const b = new Battle(new Sound({}))
  b.flow(false)
  b.speed()
  b.pick(0)
  b.chooseBus()
  expect(b.hud.snapshot().busMode).toBe(true)
  b.send({ kind: 'bus', slot: 0 })
  b.tick(400, performance.now())
  expect(b.hud.snapshot().busCaption).toContain('취소')
  b.reset(false)
  expect(b.session.auto).toBe(false)
  expect(b.hud.snapshot()).toMatchObject({
    phase: 'plan',
    selection: 3,
    speed: 1,
    flow: false,
    busCaption: '1대 대기',
    busMode: false
  })
  expect(b.messages.snapshot().radio).toBe('')
})

test('delayed approach reports use the mission clock, and leaving the scene cancels them', () => {
  const reports = new Reports()
  const heard: number[] = []
  const signal = { code: 'approach', area: 1, tick: 50, message: '중앙' }
  reports.post(signal, e => heard.push(e.tick))
  reports.advance(75)
  reports.advance(75)
  expect(heard).toEqual([])
  reports.advance(77)
  reports.advance(78)
  expect(heard).toEqual([76])
  reports.post({ ...signal, tick: 80 }, e => heard.push(e.tick))
  reports.close()
  reports.advance(200)
  expect(heard).toEqual([76])
})

test('reset discards radio and queued warnings from the previous field', () => {
  const b = new Battle(new Sound({}))
  b.toggle()
  b.tick(10600, performance.now())
  expect(b.session.game.events.some(e => e.code === 'approach')).toBe(true)
  b.reset(true)
  expect(b.messages.snapshot().radio).toBe('')
})

test('the new field still delivers its own first approach after cleanup', () => {
  const sound = new Sound({})
  let now = 0
  sound.clock = () => now
  const battle = new Battle(sound)
  battle.leave()
  battle.reset(true)
  battle.deploy(0)
  battle.pick(1)
  battle.deploy(2)
  for (let i = 0; i < 130; i++) {
    now += 100
    battle.tick(100, now)
  }
  expect(battle.messages.snapshot().radio).not.toContain('왼쪽입니다')
  battle.tick(100, now + 100)
  expect(battle.messages.snapshot().radio).toContain('왼쪽입니다')
})

test('an order sent as play starts cannot leave the destination and message out of sync', () => {
  const b = new Battle(new Sound({}))
  const stop = b.hud.subscribe(() => {
    if (b.hud.snapshot().phase !== 'run') return
    stop()
    b.deploy(0)
  })
  b.deploy(1)
  expect(b.session.game.squads[3].site).toBe(0)
  expect(b.messages.snapshot().notice).toContain('A 지원')
})

test('reset during the first order discards the old deployment notice', () => {
  const b = new Battle(new Sound({}))
  const stop = b.hud.subscribe(() => {
    if (b.hud.snapshot().phase !== 'run') return
    stop()
    b.reset(true)
  })
  b.deploy(1)
  expect(b.messages.snapshot().notice).toContain('B를 눌러')
})

test('an old queue cannot deploy a squad, toggle play or cancel orders in a new operation', () => {
  const b = new Battle(new Sound({}))
  const stop = b.hud.subscribe(() => {
    if (b.hud.snapshot().phase !== 'run') return
    stop()
    b.deploy(0)
    b.toggle()
    b.clearOrders()
    b.reset(true)
  })
  b.deploy(1)
  expect(b.session.phase).toBe('plan')
  expect(b.session.game.squads[3].site).toBe(-1)
  expect(b.messages.snapshot().notice).toContain('B를 눌러')
  b.deploy(2)
  expect(b.session.game.squads[3].site).toBe(2)
})

test('reset from the final HUD update keeps the new game out of the old ending', () => {
  const b = new Battle(new Sound({}))
  b.reset(false)
  const stop = b.hud.subscribe(() => {
    if (b.hud.snapshot().phase !== 'finished') return
    stop()
    b.reset(true)
  })
  for (let squad = 0; squad < 4; squad++) b.send({ kind: 'rest', squad })
  expect(b.tick(20000, performance.now())).toBe(false)
  expect(b.session.phase).toBe('plan')
})

test('leaving the battlefield during a HUD update suppresses the rest of that tick', () => {
  const sound = new Sound({})
  const heard: string[] = []
  sound.radio = report => heard.push(report.code)
  const b = new Battle(sound)
  b.deploy(1)
  const stop = b.hud.subscribe(() => {
    stop()
    b.leave()
  })
  b.tick(2000, 2000)
  expect(heard).toEqual([])
  const tick = b.session.game.tick
  b.tick(1000, 3000)
  expect(b.session.game.tick).toBe(tick)
})

test('same-tick reports share one radio decision and keep the first silent journal entry', () => {
  const sound = new Sound({})
  const heard: [string, boolean][] = []
  sound.radio = (e, announce) => heard.push([e.code, announce])
  const battle = new Battle(sound)
  battle.toggle()
  const g = battle.session.game
  signal(g, 'impact', '접촉')
  signal(g, 'dispatch', '현장 대기')
  signal(g, 'secure', '중앙 횡단보도 수복', 1)
  signal(g, 'loss', '서쪽 이탈', 0)
  battle.tick(100, 100)
  battle.tick(0, 100)
  expect(heard).toEqual([
    ['impact', false],
    ['dispatch', true],
    ['secure', false],
    ['loss', false],
    ['start', false]
  ])
  expect(battle.messages.snapshot().radio).toBe('현장 대기')
  expect(battle.firstReport).toBe('20:53:50 · 중앙 횡단보도 수복')
  battle.leave()
  expect(battle.firstReport).toBe('20:53:50 · 중앙 횡단보도 수복')
  battle.reset(true)
  expect(battle.firstReport).toBe('')
  expect(battle.messages.snapshot().radio).toBe('')
  battle.leave()
})

test('a reset from an audio callback stops delivery of the old frame immediately', () => {
  const sound = new Sound({})
  const battle = new Battle(sound)
  const heard: string[] = []
  sound.radio = e => {
    heard.push(e.code)
    if (heard.length === 1) battle.reset(true)
  }
  battle.toggle()
  signal(battle.session.game, 'secure', '수복', 1)
  signal(battle.session.game, 'loss', '이탈', 0)
  battle.tick(100, 100)
  expect(heard).toEqual(['secure'])
  expect(battle.messages.snapshot().radio).toBe('')
  expect(battle.firstReport).toBe('')
  battle.leave()
})

test('repeated restarts and leaving release all delayed reports and subscriptions', async () => {
  const monitor = Diagnostics.makeUnsafe()
  const run = Effect.gen(function* () {
    const sound = new Sound({})
    const battle = new Battle(sound)
    const count = () => Diagnostics.snapshotUnsafe(monitor).length
    const baseline = count()
    for (let i = 0; i < 5; i++) {
      battle.toggle()
      for (let n = 0; n < 3; n++) signal(battle.session.game, 'approach', '접근', n)
      battle.tick(0, 0)
      expect(count()).toBe(baseline + 3)
      battle.reset(false)
      yield* Effect.yieldNow
      expect(count()).toBe(baseline)
    }
    battle.toggle()
    signal(battle.session.game, 'approach', '접근', 1)
    battle.tick(0, 0)
    expect(count()).toBe(baseline + 1)
    battle.leave()
    sound.dispose()
    yield* Effect.yieldNow
    expect(count()).toBe(baseline)
  })
  await Effect.runPromise(Effect.withSupervisor(run, monitor))
  expect(Diagnostics.statsUnsafe(monitor)).toMatchObject({ running: 0, blocked: 0, pending: 0 })
  expect(Diagnostics.unjoinedDefectsUnsafe(monitor)).toEqual([])
})

test('reset from a browser callback keeps delayed reports under the original supervisor', () => {
  const monitor = Diagnostics.makeUnsafe()
  const battle = Effect.runSync(
    Effect.withSupervisor(
      Effect.sync(() => new Battle(new Sound({}))),
      monitor
    )
  )
  try {
    for (let i = 0; i < 3; i++) {
      battle.toggle()
      signal(battle.session.game, 'approach', '접근', 1)
      battle.tick(0, 0)
      expect(Diagnostics.snapshotUnsafe(monitor)).toHaveLength(1)
      battle.reset(true)
      expect(Diagnostics.snapshotUnsafe(monitor)).toHaveLength(0)
    }
  } finally {
    battle.leave()
  }
})
