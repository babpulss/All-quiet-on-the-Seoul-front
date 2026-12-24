import { expect, test } from 'bun:test'
import { Battle } from './battle'
import { Sound } from './sound'
import { trainingGame } from './training'
import { order, step, reason } from './sim'
import { col, row, type Game } from './world'

function tick(g: Game, n: number) {
  for (let i = 0; i < n && !g.end; i++) {
    step(g)
    for (const a of g.people) {
      if (a.state === 'gone') continue
      if (g.occ[a.cell] !== a.id || g.blocked[a.cell]) throw Error('position ' + a.id + ' at ' + g.tick)
      if (Math.max(Math.abs(col(a.cell) - col(a.from)), Math.abs(row(a.cell) - row(a.from))) > 1)
        throw Error('teleport')
    }
  }
}
test('site control does not release a single unaccompanied person', () => {
  const g = trainingGame(0)
  order(g, { kind: 'support', squad: 3, area: 1 })
  tick(g, 215)
  expect(g.zones[1].held).toBe(true)
  expect(order(g, { kind: 'escort', area: 0 })).toContain('보호')
  expect(g.training!.exit).toBeNull()
})
test('the selected squad encloses the four, waits for the tail, then moves with them without site checks', () => {
  const g = trainingGame(0),
    t = g.training!
  expect(order(g, { kind: 'protect', squad: 3 })).toBe('')
  order(g, { kind: 'support', squad: 0, area: 0 })
  const sizes = new Set<number>()
  while (!g.end && g.tick < 500 && reason(g, { kind: 'escort', area: 0 })) {
    tick(g, 1)
    sizes.add(t.safe.length)
  }
  expect(sizes.has(3)).toBe(true)
  expect(t.safe.length).toBe(4)
  const ring = g.people.filter(p => p.duty === 'guard')
  expect(ring).toHaveLength(16)
  expect(ring.every(p => p.team === 3)).toBe(true)
  expect(g.squads[3].arrived).toBeLessThanOrEqual(38)
  const rows = ring.map(p => row(p.cell)),
    cols = ring.map(p => col(p.cell))
  for (const p of t.people) {
    expect(row(p.cell)).toBeGreaterThan(Math.min(...rows))
    expect(row(p.cell)).toBeLessThan(Math.max(...rows))
    expect(col(p.cell)).toBeGreaterThan(Math.min(...cols))
    expect(col(p.cell)).toBeLessThan(Math.max(...cols))
  }
  g.zones[1].held = false
  expect(order(g, { kind: 'escort', area: 0 })).toBe('')
  const last = t.people.at(-1)!,
    start = t.people.map(a => a.cell)
  last.due = g.tick + 12
  tick(g, 10)
  expect(t.people.map(a => a.cell)).toEqual(start)
  while (g.tick < 1100 && !g.end) {
    tick(g, 1)
    for (const p of t.people.filter(p => p.state !== 'gone')) {
      const near = ring.some(
        a => Math.abs(col(a.cell) - col(p.cell)) <= 5 && Math.abs(row(a.cell) - row(p.cell)) <= 5
      )
      if (!near) throw Error('left alone at ' + g.tick)
    }
  }
  expect(g.end).toBe('rescued')
  expect(t.home).toBe(4)
})
test('the old guard waits for a replacement, direct withdrawal stops movement until recovery', () => {
  const g = trainingGame(0),
    t = g.training!
  expect(order(g, { kind: 'protect', squad: 3 })).toBe('')
  tick(g, 390)
  expect(t.safe).toHaveLength(4)
  order(g, { kind: 'protect', squad: 1 })
  expect(t.guard?.team).toBe(3)
  tick(g, 180)
  expect(t.guard?.team).toBe(1)
  expect(g.people.filter(p => p.duty === 'guard').length).toBeLessThanOrEqual(16)
  expect(order(g, { kind: 'escort', area: 0 })).toBe('')
  tick(g, 20)
  order(g, { kind: 'rest', squad: 1 })
  const still = t.people.map(a => a.cell)
  tick(g, 12)
  expect(t.people.map(a => a.cell)).toEqual(still)
  expect(t.safe).toHaveLength(0)
  order(g, { kind: 'protect', squad: 3 })
  order(g, { kind: 'support', squad: 0, area: 0 })
  tick(g, 800)
  expect(g.end).toBe('rescued')
})
test('no marcher slips between the shields during an eastward crossing', () => {
  const g = trainingGame(1),
    t = g.training!
  order(g, { kind: 'escort', area: 2 })
  while (!g.end && g.tick < 1000) {
    tick(g, 1)
    const r = t.guard!
    if (!r.formed) continue
    for (const a of g.people) {
      if (a.state !== 'north') continue
      if (Math.hypot((col(a.cell) - r.x) / 5, (row(a.cell) - r.y) / (r.compressed ? 3 : 4)) < 0.9)
        throw Error('intrusion at ' + g.tick)
    }
  }
  expect(g.end).toBe('rescued')
})
test('an incoming platoon walks across the street for handover, cancelling releases it', () => {
  const g = trainingGame(0),
    t = g.training!
  order(g, { kind: 'protect', squad: 3 })
  tick(g, 280)
  order(g, { kind: 'protect', squad: 2 })
  tick(g, 8)
  expect(t.guard?.team).toBe(3)
  expect(t.safe.length).toBe(4)
  order(g, { kind: 'protect', squad: 3 })
  expect(t.guard?.replacement).toBeNull()
  expect(g.squads[2].members.some(p => p.duty)).toBe(false)
  order(g, { kind: 'protect', squad: 2 })
  tick(g, 320)
  expect(t.guard?.team).toBe(2)
  expect(t.safe.length).toBe(4)
})
test('a replacement can recover the stopped escort halfway between two crossings', () => {
  const g = trainingGame(0),
    t = g.training!
  order(g, { kind: 'protect', squad: 3 })
  tick(g, 260)
  order(g, { kind: 'escort', area: 0 })
  while (!g.end && g.tick < 650 && t.blocked !== 0) tick(g, 1)
  expect(t.blocked).toBe(0)
  order(g, { kind: 'rest', squad: 3 })
  order(g, { kind: 'protect', squad: 1 })
  order(g, { kind: 'support', squad: 0, area: 0 })
  tick(g, 1000)
  expect(g.end).toBe('rescued')
})
test('pause can schedule, replace and cancel protection, a new drill has no assignments', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 0)
  b.deploy(1)
  b.halt()
  b.protect()
  expect(b.session.pending[3].move?.kind).toBe('protect')
  b.clearOrders()
  b.toggle()
  expect(b.session.game.training?.guard).toBeNull()
  b.protect()
  b.protect()
  b.tick(40000, performance.now())
  expect(b.session.game.people.filter(p => p.duty === 'guard')).toHaveLength(16)
  b.reset(false, 0)
  expect(b.session.game.training?.guard).toBeNull()
  b.leave()
})
