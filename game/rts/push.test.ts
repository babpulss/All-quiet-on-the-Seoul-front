import { expect, test } from 'bun:test'
import { body } from './body'
import { plan } from './controls'
import { distance } from './nav'
import { plantTicks, pushLine, push, stepTicks } from './push'
import { Session } from './session'
import { create, halt, hz, order, tick, type Game } from './sim'

function advance(g: Game, n: number) {
  for (let i = 0; i < n; i++) tick(g)
}

function contact(backed = false) {
  const g = create(1, false)
  const m = g.officers[11]
  const r = g.officers[24]
  if (backed) {
    Object.assign(r, { x: m.x, y: m.y - 1.32 })
    halt(g, [r.id])
  }
  const p = {
    ...body(36, -1, 'lead', { x: m.x, y: m.y + 1.2 }),
    patience: 1, lane: m.x, give: 0, density: 0
  }
  g.crowd.push(p)
  return { g, m, p, r }
}

test('a push plants first, then takes and holds a step through real body contact', () => {
  const { g, m, p } = contact()
  const start = m.y, walker = p.y
  const line = push(g, [m.id])
  expect(line.front).toEqual([m])
  advance(g, 3)
  expect(m.y).toBeCloseTo(start, 1)
  for (let i = 0; i < hz; i++) {
    tick(g)
    expect(m.y - m.oldY).toBeLessThan(0.35)
    expect(p.y).toBeGreaterThan(m.y)
  }
  expect(p.y - walker).toBeGreaterThan(0.7)
  expect(m.y - start).toBeGreaterThan(0.7)
  expect(m.stamina).toBeLessThan(95)
  expect(g.officers[0].y).toBe(27)
  expect(pushLine(g, [m.id]).front).toHaveLength(0)
  expect(pushLine(g, [m.id]).wait).toBeGreaterThan(0)
  advance(g, 5 * hz)
  // The original walker can slide around to the side during recovery.
  Object.assign(p, { x: m.x, y: m.y + 1.2 })
  expect(pushLine(g, [m.id]).front).toEqual([m])
})

test('a reserve push in the opening moves the crowd and shields farther than passive support', () => {
  const g = create()
  const ids = g.squads[2].members.map((m) => m.id)
  order(g, plan(g, ids, { x: 52, y: 31.68 }, { x: 68, y: 31.68 }))
  advance(g, 3 * hz)
  const idle = structuredClone(g)
  const line = push(g, ids)
  expect(line.back.length).toBeGreaterThan(6)
  const lead = g.officers[11]
  const i = g.crowd.findIndex((p) => distance(lead, p) < 1.49)
  advance(g, hz)
  advance(idle, hz)
  expect(lead.y - idle.officers[11].y).toBeGreaterThan(1)
  expect(g.crowd[i].y - idle.crowd[i].y).toBeGreaterThan(1)
  expect(g.front.edges.some((e) => e.open)).toBe(false)
  expect(g.passed).toBe(0)
  expect(g.end).toBeNull()
})

test('the second rank can initiate a stronger step only where it actually braces the first', () => {
  const solo = contact(), pair = contact(true)
  expect(pushLine(solo.g, [solo.r.id]).front).toHaveLength(0)
  push(solo.g, [solo.m.id])
  const line = push(pair.g, [pair.r.id])
  expect(line.front).toEqual([pair.m])
  expect(line.back).toEqual([pair.r])
  advance(solo.g, hz)
  advance(pair.g, hz)
  expect(pair.m.y - solo.m.y).toBeGreaterThan(0.55)
  expect(pair.p.y - solo.p.y).toBeGreaterThan(0.55)
  expect(distance(pair.r, pair.m)).toBeLessThan(1.78)
  expect(pair.r.stamina).toBeLessThan(98)
  expect(pushLine(pair.g, [pair.m.id]).front).toHaveLength(0)
})

test('sideways shields, distant walkers, expired contact and spent officers cannot push', () => {
  const { g, m, p } = contact()
  m.angle = Math.PI / 2
  expect(pushLine(g, [m.id]).front).toHaveLength(0)
  m.angle = 0
  m.stamina = 3
  expect(pushLine(g, [m.id]).front).toHaveLength(0)
  m.stamina = 100
  m.contact = 5
  p.y = m.y - 1.2
  expect(pushLine(g, [m.id]).front).toHaveLength(0)
  p.y = m.y + 4
  expect(pushLine(g, [m.id]).front).toHaveLength(0)
})

test('a reserve ordered away during windup gives no remote impulse', () => {
  const { g, m, r } = contact(true)
  push(g, [r.id])
  order(g, plan(g, [r.id], { x: r.x, y: 19 }))
  advance(g, hz)
  expect(m.y).toBeCloseTo(27, 1)
  expect(m.stamina).toBeGreaterThan(99)
  expect(r.y).toBeLessThan(25)
})

test('renewed crowd pressure rolls back an unbraced step, not a supported one', () => {
  for (const backed of [false, true]) {
    const { g, m } = contact(backed)
    for (const row of [0, 1, 2]) {
      for (const dx of [-1.1, 0, 1.1]) {
        if (!row && !dx) continue
        const pos = { x: m.x + dx, y: m.y + 1.2 * (row + 1) }
        g.crowd.push({
          ...body(36 + g.crowd.length, -1, 'lead', pos),
          patience: 1, lane: pos.x, give: 0, density: 0
        })
      }
    }
    advance(g, hz)
    push(g, [m.id])
    advance(g, plantTicks + stepTicks - 1)
    const peak = m.y
    expect(peak).toBeGreaterThan(27.6)
    advance(g, hz)
    if (backed) expect(m.y).toBeGreaterThan(peak - 0.2)
    else expect(m.y).toBeLessThan(peak - 0.5)
  }
})

test('a queued retreat waits for the step and cannot reset its recovery', () => {
  const { g, m } = contact()
  push(g, [m.id])
  const next = plan(g, [m.id], { x: m.x, y: 20 }, undefined, true)
  order(g, next, true)
  advance(g, plantTicks + stepTicks - 1)
  expect(m.y).toBeGreaterThan(27.6)
  expect(m.queue[0]).toBe(next)
  tick(g)
  expect(m.current).toBe(next)
  expect(push(g, [m.id]).wait).toBeGreaterThan(0)
  advance(g, hz)
  expect(m.y).toBeLessThan(25)
})

test('first push starts play, planning pause preserves the windup and stop cancels it', () => {
  const ui = new Session()
  ui.push()
  expect(ui.ready).toBe(true)
  expect(ui.signal?.bad).toBe(true)
  ui.choose(0)
  ui.push()
  expect(ui.game.paused).toBe(false)
  expect(ui.ready).toBe(false)
  const planning = new Session()
  planning.pause()
  planning.choose(0)
  planning.push()
  const m = planning.game.officers[11]
  expect(m.push).toBeDefined()
  advance(planning.game, hz)
  expect(planning.game.tick).toBe(0)
  expect(m.stamina).toBe(100)
  planning.stop()
  planning.togglePlay()
  advance(planning.game, hz)
  expect(m.push).toBeUndefined()
  expect(m.stamina).toBeGreaterThan(99)
})
