import { expect, test } from 'bun:test'
import { type Game } from './world'
import { order, step } from './sim'
import { createSession, play, update } from './controller'
import { Battle } from './battle'
import { Sound } from './sound'

function checkCells(g: Game) {
  for (const a of g.people) {
    if (a.state === 'gone') continue
    if (g.occ[a.cell] !== a.id || g.blocked[a.cell]) throw Error('occupied cell ' + a.cell + ' at ' + g.tick)
  }
}

function playDrill(id: 0 | 1, early: boolean, speed: 1 | 2 = 1) {
  const s = createSession(false, id)
  const g = s.game
  expect(g.training?.lesson).toBe(id)
  order(g, id === 0 ? { kind: 'protect', squad: 3 } : { kind: 'support', squad: 3, area: 1 })
  if (id === 1) {
    expect(g.zones[1].held).toBe(true)
    expect(g.training?.blocked).toBe(0)
    expect(order(g, { kind: 'escort', area: 2 })).toBe('')
  }
  if (early) order(g, { kind: 'support', squad: 0, area: 0 })
  s.speed = speed
  play(s)
  let stopped = false
  let firstArrival = 0
  while (!g.end && g.tick < 1450) {
    const t = g.training!
    if (t.exit === null && t.safe.length === 4)
      expect(order(g, { kind: 'escort', area: id === 0 ? 0 : 2 })).toBe('')
    if (!early && id === 0 && t.blocked === 0 && !stopped) {
      stopped = true
      order(g, { kind: 'support', squad: 0, area: 0 })
    }
    update(s, 100 / speed)
    checkCells(g)
    if (!firstArrival && t.home > (id === 1 ? 5 : 0)) firstArrival = g.tick
    if (!g.end) expect(t.home).toBeLessThan(t.total)
  }
  expect(g.tick - firstArrival).toBeLessThan(120)
  if (!early && id === 0) expect(stopped).toBe(true)
  expect(g.end).toBe('rescued')
  expect(g.training?.home).toBe(id === 0 ? 4 : 8)
  expect(g.training!.people.every(a => a.state === 'gone')).toBe(true)
  return g.tick
}
test('the last officer arrives through a prepared west exit or a recaptured one', () => {
  const early = playDrill(0, true)
  const delayed = playDrill(0, false)
  expect(delayed - early).toBeGreaterThan(50)
  expect(playDrill(0, false, 2)).toBe(delayed)
})
test('the back three can finish on the east route after five have crossed in the west', () => {
  expect(playDrill(1, false)).toBeLessThan(1450)
})
test('no order leaves the isolated unit exposed once play begins', () => {
  const idle = createSession(false, 0).game
  for (let i = 0; i < 900 && !idle.end; i++) step(idle)
  expect(idle.end).toBe('isolated')
})
test('an escort can be queued during a pause and starts only on resume', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 0)
  b.escort(0)
  expect(b.session.phase).toBe('plan')
  b.protect()
  b.tick(40000, performance.now())
  b.halt()
  b.escort(0)
  expect(b.session.game.training?.exit).toBeNull()
  b.toggle()
  expect(b.session.game.training?.exit).toBe(0)
  b.leave()
})

test('rerouting after the east gate cannot turn the people inside it back into the crowd', () => {
  const c = createSession(false, 1)
  const g = c.game
  order(g, { kind: 'support', squad: 3, area: 1 })
  order(g, { kind: 'escort', area: 2 })
  while (g.tick < 1200 && !g.end && !g.training!.people.every(p => p.rescueGate === 2)) step(g)
  const people = g.training!.people
  expect(people.every(p => p.cell % 120 >= 88)).toBe(true)
  order(g, { kind: 'escort', area: 0 })
  for (let i = 0; i < 400 && !g.end; i++) step(g)
  expect(g.end).toBe('rescued')
  expect(people.every(p => p.cell % 120 > 108)).toBe(true)
})

test('equal 100 ms frames at 2x and 1x match at the same world ticks including final arrival', () => {
  function replay(speed: 1 | 2) {
    const s = createSession(false, 0),
      g = s.game
    s.speed = speed
    order(g, { kind: 'protect', squad: 3 })
    play(s)
    let frames = 0
    const positions = []
    while (!g.end && frames < 1200) {
      if (g.tick === 380) order(g, { kind: 'escort', area: 0 })
      if (g.tick === 320) order(g, { kind: 'support', squad: 0, area: 0 })
      update(s, 100)
      frames++
      if (g.tick % 20 === 0) positions.push([g.tick, g.training!.home, ...g.training!.people.map(p => p.cell)])
    }
    expect(g.end).toBe('rescued')
    return { frames, positions, tick: g.tick, home: g.training!.home }
  }
  const one = replay(1),
    two = replay(2)
  expect(two.positions).toEqual(one.positions)
  expect(two.tick).toBe(one.tick)
  expect(two.frames).toBe(Math.ceil(one.frames / 2))
  expect(two.home).toBe(4)
})
