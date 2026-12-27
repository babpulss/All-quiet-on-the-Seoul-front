import { expect, test } from 'bun:test'
import { plan } from './controls'
import { cancelDetail, detain } from './custody'
import { distance, open } from './nav'
import { charge, chargeLine, push, pushLine } from './push'
import { guard, holding } from './rear'
import { create, halt, hz, order, tick, type Game } from './sim'
import { spray } from './water'

function post(seed = 1, ids?: number[]) {
  const g = create(seed)
  guard(g, ids ?? g.squads[2].members.map(m => m.id))
  return g
}

function until(g: Game, condition: () => boolean, seconds = 12) {
  const stop = g.tick + seconds * hz
  while (!g.end && !condition() && g.tick < stop) tick(g)
  return condition()
}

test('only an actual shove after sustained contact marks the walker and moves the officer back', () => {
  const g = post()
  expect(until(g, () => g.rear.intruders.length > 0)).toBe(true)
  expect(g.rear.shove).toBeUndefined()
  const p = g.rear.intruders[0]
  expect(detain(g, [29, 35], p)).toBeTruthy()
  expect(until(g, () => !!p.contact)).toBe(true)
  expect(g.rear.shove).toBeUndefined()
  expect(until(g, () => !!g.rear.shove, 3)).toBe(true)
  const { actor, victim } = g.rear.shove!
  expect(actor).toBe(p)
  expect(distance(victim, actor)).toBeLessThan(1.55)
  const before = victim.y
  for (let i = 0; i < 7; i++) tick(g)
  expect(victim.y).toBeLessThan(before - 0.35)
  expect(g.rear.detail).toBeUndefined()
})

test('a shove does not authorize a different actor, a single officer or a distant selection', () => {
  const g = post(1, [29])
  expect(until(g, () => !!g.rear.shove)).toBe(true)
  const actor = g.rear.shove!.actor
  expect(detain(g, [29, 35], g.crowd[0])).toBeTruthy()
  expect(detain(g, [29], actor)).toBeTruthy()
  expect(detain(g, [0, 1, 24, 30], actor)).toBeTruthy()
  expect(g.officers.some(m => m.duty)).toBe(false)
  expect(g.rear.detail).toBeUndefined()
  expect(g.crowd.includes(actor)).toBe(true)
})

for (const [seed, delay] of [[1, 0], [1, 85], [1, 119], [3, 25], [8, 65]]) {
  test(`pair walks to the rear on seed ${seed} after ${delay} ticks, then returns to its posts`, () => {
    const g = post(seed)
    expect(until(g, () => !!g.rear.shove)).toBe(true)
    for (let i = 0; i < delay; i++) tick(g)
    const actor = g.rear.shove!.actor
    const initial = actor.y
    const original = g.officers.map(m => m.current)
    const people = g.crowd.length
    expect(detain(g, [], actor)).toBe('')
    expect(detain(g, [], actor)).toBeTruthy()
    const pair = g.officers.filter(m => m.duty)
    expect(pair).toHaveLength(2)
    expect(g.rear.detail?.phase).toBe('approach')
    expect(g.crowd).toHaveLength(people)
    expect(until(g, () => g.rear.detail?.phase === 'escort', 3)).toBe(true)
    expect(g.rear.shove).toBeUndefined()
    expect(pair.every(m => distance(m, actor) < 1.9)).toBe(true)
    let steps = 0, stride = 0, separation = 0
    while (g.crowd.includes(actor) && steps < 8 * hz) {
      tick(g)
      for (const p of [actor, ...pair]) {
        stride = Math.max(stride, distance(p, { x: p.oldX, y: p.oldY }))
        separation = Math.max(separation, distance(p, actor))
      }
      steps++
    }
    expect(steps).toBeGreaterThan(15)
    expect(stride).toBeLessThan(0.45)
    expect(separation).toBeLessThan(2.3)
    expect(actor.y).toBeLessThan(initial - 2)
    expect(actor.y).toBeWithin(11, 13)
    expect([actor, ...pair].every(m => open(m.x, m.y))).toBe(true)
    expect(g.rear.detail?.phase).toBe('return')
    expect(g.crowd).toHaveLength(people - 1)
    expect(g.passed).toBe(0)
    expect(until(g, () => !g.rear.detail, 6)).toBe(true)
    expect(pair.every(m => !m.duty && m.guarding && distance(m, m.target) < 0.55)).toBe(true)
    expect(g.officers.every(m => m.current === original[m.id])).toBe(true)
  })
}

test('whole squad orders, F and Q cannot break an escort or count the two as support', () => {
  const g = post()
  until(g, () => !!g.rear.shove)
  const actor = g.rear.shove!.actor
  expect(detain(g, [], actor)).toBe('')
  expect(until(g, () => g.rear.detail?.phase === 'escort')).toBe(true)
  const pair = g.officers.filter(m => m.duty)
  const ids = g.squads[2].members.map(m => m.id)
  const detached = pair.map(m => m.id)
  expect(chargeLine(g, detached)).toEqual([])
  expect(pushLine(g, detached).front).toEqual([])
  const move = plan(g, ids, { x: 58, y: 21 })
  expect(move.spots).toHaveLength(10)
  expect(order(g, move)).toBe(true)
  halt(g, detached)
  expect(spray(g, { x: actor.x, y: actor.y })).toBe(true)
  for (let i = 0; i < 20; i++) tick(g)
  expect(pair.every(m => m.duty && !m.support)).toBe(true)
  expect(g.front.edges.some(e => pair.some(m => e.a === m || e.b === m))).toBe(false)
  expect(actor.give).toBe(0)
  expect(until(g, () => !g.rear.detail)).toBe(true)
  expect(g.crowd.includes(actor)).toBe(false)
  expect(g.passed).toBe(0)
})

test('pending separation can be cancelled before the next tick without releasing the guard', () => {
  const g = post()
  until(g, () => !!g.rear.shove)
  const event = g.rear.shove!
  g.paused = true
  expect(detain(g, [], event.actor)).toBe('')
  const time = g.tick
  for (let i = 0; i < 40; i++) tick(g)
  expect(g.tick).toBe(time)
  expect(g.rear.detail?.phase).toBe('approach')
  expect(cancelDetail(g)).toBe(true)
  expect(g.rear.shove).toBe(event)
  expect(g.officers.some(m => m.duty)).toBe(false)
  expect(g.officers.filter(m => m.block?.actor === event.actor)).toHaveLength(2)
  expect(g.rear.handedOver).toBe(0)
})

test('only a completed handover counts, once, independently of prior passes, return and restart', () => {
  const g = post()
  g.passed = 4
  expect(until(g, () => !!g.rear.shove)).toBe(true)
  expect(detain(g, [], g.rear.shove!.actor)).toBe('')
  expect(until(g, () => g.rear.detail?.phase === 'escort')).toBe(true)
  expect(g.rear.handedOver).toBe(0)
  expect(until(g, () => g.rear.detail?.phase === 'return')).toBe(true)
  expect(g.rear.handedOver).toBe(1)
  expect(until(g, () => !g.rear.detail)).toBe(true)
  expect(g.rear.handedOver).toBe(1)
  expect(g.passed).toBe(4)
  expect(g.end).toBeNull()
  expect(create(g.seed).rear.handedOver).toBe(0)
})

test('a last-moment order does not keep a shove alive if the person actually backs off', () => {
  const g = post()
  until(g, () => !!g.rear.shove)
  const { actor, start } = g.rear.shove!
  until(g, () => g.tick === start + 119)
  expect(detain(g, [], actor)).toBe('')
  actor.give = 20
  tick(g)
  expect(g.rear.shove).toBeUndefined()
  expect(g.rear.detail).toBeUndefined()
  expect(g.officers.some(m => m.duty)).toBe(false)
  expect(actor.inCustody).toBeFalsy()
  expect(g.crowd).toContain(actor)
})

test('a stopped walker who yields is not marked, independent of clothing', () => {
  const g = post()
  const walker = g.crowd[23]
  walker.patience = 0.1
  walker.role = 'lead'
  expect(until(g, () => !!walker.contact)).toBe(true)
  expect(until(g, () => !!g.rear.shove, 8)).toBe(false)
  expect(g.passed).toBe(0)
})

test('pushing during a shove stops the incident without detaining anyone', () => {
  const g = post()
  expect(until(g, () => !!g.rear.shove)).toBe(true)
  const p = g.rear.shove!.actor
  expect(push(g, g.squads[2].members.map(m => m.id)).front.length).toBeGreaterThan(0)
  expect(until(g, () => !g.rear.shove, 1)).toBe(true)
  expect(p.give).toBeGreaterThan(0)
  expect(g.rear.detail).toBeUndefined()
  expect(g.passed).toBe(0)
  const y = p.y
  for (let i = 0; i < 25; i++) tick(g)
  expect(p.y).toBeGreaterThan(y + 1)
  expect(g.crowd.includes(p)).toBe(true)
  expect(until(g, () => g.rear.shove?.actor === p, 7)).toBe(true)
})

test('repeated unanswered shoves can break the guard instead of pinning the actor to the map boundary', () => {
  const g = post()
  expect(until(g, () => !!g.rear.shove)).toBe(true)
  const actor = g.rear.shove!.actor
  expect(until(g, () => g.passed === 1, 30)).toBe(true)
  expect(g.crowd.includes(actor)).toBe(false)
  expect(g.rear.shove).toBeUndefined()
  expect(g.officers.some(m => m.block?.actor === actor)).toBe(false)
  expect(g.rear.detail).toBeUndefined()
})

// Both paths use the same follow-up orders. Neither automatically awards a win.
for (const response of ['push', 'handover']) {
  test(`the opening can be retaken without a pass after a rear ${response}`, () => {
    const g = post()
    const ids = g.squads[2].members.map(m => m.id)
    expect(until(g, () => g.officers.some(m => m.block))).toBe(true)
    expect(charge(g, ids)).toHaveLength(10)
    if (response === 'push') {
      expect(until(g, () => g.officers.some(holding))).toBe(true)
      expect(push(g, ids).front.some(m => m.block)).toBe(true)
    } else {
      expect(until(g, () => !!g.rear.shove)).toBe(true)
      for (let i = 0; i < 16; i++) tick(g)
      expect(detain(g, ids, g.rear.shove!.actor)).toBe('')
    }
    expect(until(g, () => g.tick === 12 * hz)).toBe(true)
    expect(g.rear.detail).toBeUndefined()
    expect(g.rear.handedOver).toBe(response === 'push' ? 0 : 1)
    expect(g.end).toBeNull()
    expect(order(g, plan(g, ids, { x: 52, y: 31.68 }, { x: 68, y: 31.68 }))).toBe(true)
    expect(until(g, () => g.tick === 31 * hz, 20)).toBe(true)
    ids.sort((a, b) => g.officers[a].x - g.officers[b].x)
    expect(order(g, plan(g, ids.slice(0, 5), { x: 44.14, y: 31.3 }, { x: 50.74, y: 31.3 }))).toBe(true)
    expect(order(g, plan(g, ids.slice(-5), { x: 69.26, y: 31.3 }, { x: 75.86, y: 31.3 }))).toBe(true)
    expect(until(g, () => g.end === 'retaken', 60)).toBe(true)
    expect(g.passed).toBe(0)
  })
}
