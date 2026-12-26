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

test('group protection chooses the nearest eligible detail inside the selection', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 0)
  b.select([1, 3])
  b.protect()
  expect(b.session.game.training!.guard?.team).toBe(1)
  expect(b.focus.selected).toBe(1)
  expect(b.focus.group).toBeUndefined()
  b.leave()

  b.reset(false, 0)
  b.select([0, 3])
  for (const m of b.session.game.squads[3].members) m.injured = true
  b.protect()
  expect(b.session.game.training!.guard?.team).toBe(0)
  b.leave()
})

test('group reinforcement respects existing reservations and narrows only on success', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 2)
  b.session.game.training!.attention = 20
  b.toggle()
  b.halt()
  b.reinforce()
  b.select([0, 1])
  expect(b.hud.snapshot().drill?.denied).toBeFalsy()
  b.reinforce()
  expect(b.session.actions.map(a => a.squad)).toEqual([1, 0])
  expect(b.focus.selected).toBe(0)
  expect(b.focus.group).toBeUndefined()
  b.select([0, 1])
  b.reinforce()
  expect(b.session.actions).toHaveLength(2)
  expect(b.focus.group).toEqual([0, 1])
  b.leave()
})

test('only an eligible selected squad can request or confirm a risky call', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 3)
  b.session.game.squads[3].rest = true
  b.select([0, 3])
  b.reinforce()
  expect(b.session.game.training!.confirm).toBe(0)
  expect(b.focus.selected).toBe(0)
  expect(b.focus.group).toBeUndefined()
  b.cancelPointer()
  b.select([0, 3])
  b.record()
  expect(b.session.game.training!.recorder).toBeNull()
  expect(b.focus.group).toEqual([0, 3])
  b.leave()
})

test('a resting platoon does not take the group hint away from an available caller', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 2)
  b.session.game.squads[1].rest = true
  b.select([0, 1])
  expect(b.hud.snapshot().drill?.hint).toContain('1소대에 지원')
  b.reinforce()
  expect(b.session.game.training!.support[0]?.squad).toBe(0)
  expect(b.focus.selected).toBe(0)
  b.leave()
})

test('an unavailable detail cannot take protection from outside the selection', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 0)
  for (const id of [0, 2]) {
    for (const m of b.session.game.squads[id].members) m.injured = true
  }
  b.select([0, 2])
  b.protect()
  expect(b.session.game.training!.guard).toBeNull()
  expect(b.focus.group).toEqual([0, 2])
  expect(b.session.phase).toBe('plan')
  b.leave()
})
