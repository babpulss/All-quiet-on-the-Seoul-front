import { expect, test } from 'bun:test'
import { Battle } from './battle'
import { Sound } from './sound'
import { fieldSupport } from './support'
import { trainingGame } from './training'

test('paused recording, publish and reinforcement do not mutate the street until resume', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 3)
  const g = b.session.game,
    t = g.training!
  b.deploy(1)
  b.tick(21500, performance.now())
  b.halt()
  b.record()
  expect(b.session.actions).toHaveLength(1)
  expect(t.evidence).toBe('open')
  b.clearOrders()
  expect(b.session.actions).toHaveLength(0)
  b.record()
  b.record()
  expect(b.session.actions).toHaveLength(1)
  b.toggle()
  expect(t.evidence).toBe('recording')
  b.tick(8000, performance.now())
  b.halt()
  b.publish()
  b.reinforce()
  expect(b.session.actions).toHaveLength(2)
  expect(t.attention).toBe(92)
  expect(t.evidence).toBe('ready')
  b.toggle()
  expect(t.evidence).toBe('published')
  expect(t.attention).toBe(83)
  expect(t.support[3]?.depart).toBe(g.tick + 100)
  expect(b.session.actions).toHaveLength(0)
  b.leave()
})

test('paused dismissal still takes two orders and can be cancelled before resuming', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 3)
  b.toggle()
  b.halt()
  b.reinforce()
  expect(b.session.actions).toHaveLength(0)
  expect(b.session.game.training?.confirm).toBe(3)
  b.reinforce()
  expect(b.session.game.end).toBeNull()
  expect(b.session.actions).toHaveLength(1)
  b.clearOrders()
  b.toggle()
  expect(b.session.game.end).toBeNull()
  b.halt()
  b.reinforce()
  b.reinforce()
  b.toggle()
  expect(b.session.game.end).toBe('dismissed')
  expect(b.session.phase).toBe('finished')
  b.leave()
})

test('a paused bus can also be withdrawn before launch with undo', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 2)
  b.toggle()
  b.halt()
  b.send({ kind: 'bus', slot: 0 })
  expect(b.hud.snapshot().canUndo).toBe(true)
  b.clearOrders()
  b.toggle()
  expect(b.session.game.bus.slot).toBe(-1)
  b.leave()
})

test('support follows its platoon fatigue, assignments and return status', () => {
  const g = trainingGame(3),
    t = g.training!,
    s = g.squads[1]
  t.support[1] = { squad: 1, people: [], depart: 0, arrived: 12, returning: false }
  s.org = 100
  expect(fieldSupport(g, 1)).toBeCloseTo(12 / 54)
  s.org = 50
  expect(fieldSupport(g, 1)).toBeCloseTo((0.64 * 12) / 54)
  t.recorder = 1
  expect(fieldSupport(g, 1)).toBe(0)
  t.recorder = null
  s.rest = true
  expect(fieldSupport(g, 1)).toBe(0)
})

test('undoing a publication cannot turn another squad’s queued call into dismissal', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 3)
  const t = b.session.game.training!
  b.deploy(1)
  b.tick(21500, performance.now())
  b.record()
  b.tick(8000, performance.now())
  b.halt()
  b.publish()
  b.reinforce()
  b.pick(0)
  b.clearOrders()
  expect(b.session.actions.map(q => q.action)).toEqual(['call'])
  b.toggle()
  expect(b.session.phase).toBe('run')
  expect(t.evidence).toBe('ready')
  expect(t.attention).toBe(92)
  expect(t.support[3]).toBeNull()
  expect(t.confirm).toBeNull()
  expect(b.session.game.events.at(-1)?.code).toBe('cancel')
  b.leave()
})

test('a field recording cannot silently survive an incompatible queued redeployment', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 3)
  b.deploy(1)
  b.tick(21500, performance.now())
  b.halt()
  b.record()
  b.rest()
  b.toggle()
  expect(b.session.game.training?.evidence).toBe('open')
  expect(b.session.game.events.at(-1)?.code).toBe('cancel')
  b.leave()
})
