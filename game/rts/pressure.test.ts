import { expect, test } from 'bun:test'
import { create, tick, order, type Game } from './sim'
import { plan } from './controls'
import { open, distance, kerb, west, east } from './nav'
import { body } from './body'
import { inspect, reach } from './front'

function wait(g: Game, n: number) {
  for (let i = 0; i < n && !g.end; i++) tick(g)
}
function walk(g: Game, x: number, y: number) {
  const id = 36 + g.crowd.length
  const m = { ...body(id, -1, 'lead', { x, y }), patience: 1, lane: x, give: 0, density: 0 }
  g.crowd.push(m)
  return m
}
function wall(y: number) {
  const g = create(1, false)
  for (const m of g.officers.slice(0, 24)) {
    m.y = m.oldY = y
    m.target = { x: m.x, y }
  }
  return g
}
test('front follows the actual wall when an extra officer steps ahead of it', () => {
  for (const y of [27, 33]) {
    const g = wall(y)
    Object.assign(g.officers[24], { x: g.officers[4].x, y: y + 4 })
    const front = inspect(g)
    expect(front.closed).toBe(y === 33)
    expect(front.edges.some((e) => e.open)).toBe(false)
    expect(front.edges.some((e) => e.b === g.officers[4])).toBe(true)
  }
})
test('walkers cannot squeeze through an almost wide enough central opening', () => {
  const g = wall(27)
  for (const m of g.officers.slice(0, 24)) {
    m.x += ((m.id < 12 ? -1 : 1) * (2.35 / 2 - 0.66) * Math.min(m.id, 23 - m.id)) / 11
    m.target.x = m.x
  }
  const p = walk(g, 60, 29)
  g.front = inspect(g)
  for (let i = 0; i < 75; i++) {
    tick(g)
    const a = g.officers[11],
      b = g.officers[12]
    expect(distance(a, b)).toBeLessThan(reach * 2)
    expect(p.y).toBeGreaterThan((a.y + b.y) / 2)
  }
})
for (const side of [-1, 1]) {
  test('a shield blocks an undersized opening against the ' + (side < 0 ? 'west' : 'east') + ' kerb', () => {
    const g = wall(27)
    const end = side < 0 ? west : east
    const lineup = g.officers.slice(0, 24)
    if (side > 0) lineup.reverse()
    for (let i = 0; i < 7; i++) {
      const m = lineup[i]
      m.x -= side * 0.84 * (1 - i / 7)
      m.target.x = m.x
    }
    const p = walk(g, end - side * 0.7, 30)
    g.front = inspect(g)
    for (let i = 0; i < 75; i++) {
      tick(g)
      expect(Math.abs(lineup[0].x - end)).toBeLessThan(reach + kerb)
      expect(p.y).toBeGreaterThan(lineup[0].y)
    }
  })
}
test('one place opens traffic and a returned shield stops the next walker', () => {
  const g = wall(27),
    ids = [11]
  const first = walk(g, 59.34, 30)
  wait(g, 34)
  expect(first.y).toBeGreaterThan(27)
  order(g, plan(g, ids, { x: 54, y: 22 }))
  wait(g, 80)
  expect(first.y).toBeLessThan(26)
  order(g, plan(g, ids, { x: 59.34, y: 27 }))
  wait(g, 50)
  const second = walk(g, 59.34, 30)
  wait(g, 55)
  expect(second.y).toBeGreaterThan(g.officers[11].y)
  expect(g.end).toBeNull()
})
test('two units of daylight break the shield link but do not let a walker through', () => {
  const g = wall(33)
  for (const m of g.officers.slice(0, 24)) {
    m.x += m.id < 12 ? -0.34 : 0.34
    m.target = { x: m.x, y: m.y }
  }
  const w = walk(g, 60, 35)
  wait(g, 42)
  expect(w.y).toBeGreaterThan(33)
  expect(g.end).toBeNull()
})
test('the last grounded shield wins, a reversed shield and moving feet cannot', () => {
  const g = wall(33),
    m = g.officers[11]
  m.angle = Math.PI
  tick(g)
  expect(g.end).toBeNull()
  m.angle = 0
  m.pace = 3
  tick(g)
  expect(g.end).toBeNull()
  wait(g, 20)
  expect(g.end).toBe('retaken')
  const t = g.tick
  tick(g)
  expect(g.tick).toBe(t)
})
test('a broken column is safe until the dense column connects across the actual opening', () => {
  const g = create(10, false)
  g.officers = g.officers.filter((m) => m.x > 52)
  for (let y = 13; y <= 38; y += 1.1) for (const x of [45, 46.1, 47.2]) if (y < 25 || y > 29) walk(g, x, y)
  tick(g)
  expect(g.end).toBeNull()
  for (let y = 25.1; y < 29.4; y += 1.1) for (const x of [45, 46.1, 47.2]) walk(g, x, y)
  tick(g)
  expect(g.end).toBe('breach')
})
test('support appears only where the actual second rank arrives', () => {
  const g = wall(27)
  const m = g.officers[11],
    r = g.officers[24]
  order(g, plan(g, [24], { x: m.x, y: 25.68 }))
  tick(g)
  expect(m.support).toBe(0)
  wait(g, 52)
  expect(distance(m, r)).toBeLessThan(1.6)
  expect(m.support).toBeGreaterThan(0.5)
  expect(g.officers[16].support).toBe(0)
})
test('first deployment is finite and repeatable, open sides fall if ignored', () => {
  const a = create(1),
    b = create(1)
  expect(a.crowd).toHaveLength(108)
  expect(a.officers).toHaveLength(36)
  expect(create(2).crowd.length).toBeWithin(80, 150)
  expect(create(2).crowd[0].x).not.toBe(a.crowd[0].x)
  wait(a, 120)
  for (let i = 0; i < 60; i++) {
    tick(b)
    tick(b)
  }
  expect(a.crowd).toEqual(b.crowd)
  expect(a.officers.some((m) => m.stamina < 100)).toBe(true)
  expect(a.crowd.every((m) => open(m.x, m.y))).toBe(true)
  wait(a, 6000)
  expect(a.end).toBe('breach')
  expect(a.crowd.length).toBeLessThanOrEqual(108)
})
test('a straggler leaves past the rear and is never recycled', () => {
  const g = wall(27)
  walk(g, 60, 12)
  wait(g, 200)
  expect(g.crowd).toHaveLength(0)
  expect(g.end).toBeNull()
})
test('a stream of solitary leaks eventually costs the line, even without a column', () => {
  const g = wall(27)
  for (let i = 0; i < 23; i++) {
    walk(g, 60, 11.01)
    tick(g)
  }
  expect(g.end).toBeNull()
  walk(g, 60, 11.01)
  tick(g)
  expect(g.end).toBe('breach')
})
test('large deployments start on road without overlapping bodies', () => {
  for (const seed of [1, 2, 10, 31, 99, 134, 9999]) {
    const g = create(seed)
    const all = [...g.officers, ...g.crowd]
    expect(all.every((p) => open(p.x, p.y))).toBe(true)
    expect(all.every((m, i) => all.slice(i + 1).every((p) => distance(p, m) > 1))).toBe(true)
  }
})
test('the opening engagement occurs at the shields and does not award a free advance', () => {
  const g = create()
  const start = g.officers[11].y
  wait(g, 16)
  expect(g.officers[11].y).toBeLessThan(start + 1)
  expect(g.officers.filter((m) => m.contact).length).toBeGreaterThan(10)
})
test('a reserve cannot ram a bent line back into place in a few seconds', () => {
  const g = create()
  order(
    g,
    plan(
      g,
      g.squads[2].members.map((m) => m.id),
      { x: 52, y: 31.68 },
      { x: 68, y: 31.68 }
    )
  )
  wait(g, 160)
  expect(g.officers[11].y).toBeLessThan(28)
  expect(g.officers[11].y).toBeGreaterThan(24)
})
test('a live gap at the bus cannot simultaneously register as a win', () => {
  const g = wall(33)
  for (let i = 0; i < 6; i++) {
    const m = g.officers[i]
    m.x += (6 - i) * 0.16
    m.target = { x: m.x, y: m.y }
  }
  tick(g)
  expect(g.front.edges[0].open).toBe(true)
  expect(g.end).toBeNull()
})
