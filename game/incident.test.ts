import { expect, test } from 'bun:test'
import { Battle } from './battle'
import { startRecord, publishRecord } from './support'
import { intervene } from './incident'
import { Sound } from './sound'
import { trainingGame } from './training'
import { order, step } from './sim'
import { col, row, type Game } from './world'

function advance(g: Game, until: () => boolean, limit = 1600) {
  for (let n = 0; !g.end && !until() && n < limit; n++) {
    step(g)
    for (const p of g.people) {
      if (p.state === 'gone') continue
      if (g.occ[p.cell] !== p.id || g.blocked[p.cell]) throw Error('illegal cell at ' + g.tick)
      if (Math.abs(col(p.cell) - col(p.from)) > 1 || Math.abs(row(p.cell) - row(p.from)) > 1) throw Error('jump')
    }
  }
}
test('the eastern platoon can take over en route without trapping a relieved officer', () => {
  const g = trainingGame(1),
    t = g.training!
  order(g, { kind: 'escort', area: 2 })
  advance(g, () => g.tick === 100)
  order(g, { kind: 'protect', squad: 2 })
  advance(g, () => !!g.end, 950)
  expect(t.guard?.team).toBe(2)
  expect(g.end).toBe('rescued')
})
test('a new handover leaves only the remaining escort budget for a split tail', () => {
  const g = trainingGame(1),
    t = g.training!
  order(g, { kind: 'support', squad: 0, area: 0 })
  order(g, { kind: 'escort', area: 2 })
  advance(g, () => t.people.some(p => p.rescueGate === 2))
  order(g, { kind: 'escort', area: 0 })
  order(g, { kind: 'protect', squad: 2 })
  let peak = 0
  advance(g, () => {
    peak = Math.max(peak, g.people.filter(p => p.duty === 'guard').length)
    return false
  })
  expect(peak).toBeLessThanOrEqual(16)
  expect(t.home).toBe(8)
})
test('a handover while crossing assigns the old escort to the advance party before turning back', () => {
  const g = trainingGame(1),
    t = g.training!
  order(g, { kind: 'support', squad: 0, area: 0 })
  order(g, { kind: 'escort', area: 2 })
  advance(g, () => t.people.some(p => p.rescueGate === 2))
  order(g, { kind: 'protect', squad: 2 })
  for (let i = 0; i < 3; i++) step(g)
  expect(order(g, { kind: 'escort', area: 0 })).toBe('')
  expect(t.advance[0].guards.every(a => a.team === 1)).toBe(true)
  advance(g, () => !!g.end)
  expect(t.home).toBe(8)
})
test('the west crowd occupies the crossing until a field order opens a route', () => {
  const g = trainingGame(1),
    t = g.training!
  advance(g, () => g.tick === 500)
  expect(t.home).toBe(5)
  expect(t.blocked).toBe(0)
  order(g, { kind: 'support', squad: 0, area: 0 })
  advance(g, () => !!g.end)
  expect(g.end).toBe('rescued')
})
test('a fully committed convoy cannot wait for a crossing it has cleared', () => {
  const g = trainingGame(1),
    t = g.training!
  order(g, { kind: 'support', squad: 0, area: 0 })
  advance(g, () => t.people.every(p => p.rescueGate === 0), 350)
  expect(t.people.every(p => p.rescueGate === 0)).toBe(true)
  order(g, { kind: 'rest', squad: 0 })
  advance(g, () => !!g.end, 350)
  expect(t.blocked).toBeNull()
  expect(t.home).toBe(8)
})
test('the three start inside an escort and can take the open east street even if B is lost', () => {
  const g = trainingGame(1),
    t = g.training!
  expect(t.guard?.formed).toBe(true)
  expect(t.safe.length).toBe(3)
  g.zones[1].held = false
  expect(order(g, { kind: 'escort', area: 2 })).toBe('')
  step(g)
  expect(t.guard!.x).toBeGreaterThan(37)
  advance(g, () => !!g.end)
  expect(g.end).toBe('rescued')
  expect(t.home).toBe(8)
})
test('only the tail turns back, with the advance party still accompanied', () => {
  const g = trainingGame(1),
    t = g.training!
  order(g, { kind: 'support', squad: 0, area: 0 })
  order(g, { kind: 'escort', area: 2 })
  advance(g, () => t.people.some(p => p.rescueGate === 2))
  expect(t.people.filter(p => p.rescueGate === 2)).toHaveLength(1)
  expect(order(g, { kind: 'escort', area: 0 })).toBe('')
  const first = t.people.find(p => p.rescueGate === 2)!
  advance(g, () => {
    if (first.state === 'gone') return true
    const nearby = g.people.filter(
      a =>
        a.duty === 'guard' &&
        Math.max(Math.abs(col(a.cell) - col(first.cell)), Math.abs(row(a.cell) - row(first.cell))) <= 6
    )
    if (!nearby.length) throw Error('abandoned at ' + g.tick)
    return false
  })
  expect(first.state).toBe('gone')
  advance(g, () => !!g.end)
  expect(t.home).toBe(8)
  expect(t.people.filter(p => p.rescueGate === 0)).toHaveLength(2)
})
function scene(side: 0 | 2 = 2) {
  const b = new Battle(new Sound({}))
  b.reset(false, 3)
  const g = b.session.game,
    t = g.training!
  b.intervene()
  expect(t.attention).toBe(92)
  b.deploy(1)
  b.tick(21500, performance.now())
  b.record()
  b.tick(8000, performance.now())
  b.publish()
  expect(t.attention).toBe(67)
  expect(t.incident).toBeNull()
  b.escort(side)
  advance(g, () => !!t.incident, 650)
  expect(t.incident?.phase).toBe('open')
  return { g, t, b }
}
test('congestion, dialogue and intervention produce distinct delays and costs at the same incident', () => {
  for (const choice of ['observe', 'talk', 'intervene']) {
    const { g, t, b } = scene(0)
    const event = t.incident!
    expect(event.density).toBeGreaterThanOrEqual(9)
    b.halt()
    if (choice === 'talk') {
      b.mediate()
      expect(b.session.actions).toHaveLength(1)
      b.clearOrders()
      expect(b.session.actions).toHaveLength(0)
      b.mediate()
    }
    if (choice === 'intervene') b.intervene()
    expect(event.phase).toBe('open')
    expect(t.attention).toBe(67)
    expect(event.officers).toHaveLength(0)
    b.toggle()
    expect(event.officers).toHaveLength(choice === 'talk' ? 1 : choice === 'intervene' ? 2 : 0)
    advance(g, () => !!g.end)
    expect(g.end).toBe('rescued')
    expect(event.officers.every(a => !a.duty)).toBe(true)
    expect(event.phase).toBe(choice === 'talk' ? 'resolved' : choice === 'intervene' ? 'done' : 'ended')
    expect(t.attention).toBe(choice === 'intervene' ? 85 : 67)
    if (choice === 'observe') {
      expect(event.delayed).toBeGreaterThan(40)
      expect(g.events.some(e => e.code === 'incidentPressure')).toBe(true)
    } else expect(event.delayed).toBe(choice === 'talk' ? 40 : 0)
    b.leave()
  }
})
test('a late incident stays behind the departing shields and cannot trap the escort', () => {
  const g = trainingGame(3),
    t = g.training!
  order(g, { kind: 'support', squad: 3, area: 1 })
  advance(g, () => g.tick === 156)
  expect(startRecord(g, 3)).toBe('')
  advance(g, () => t.evidence === 'ready')
  publishRecord(g)
  order(g, { kind: 'escort', area: 2 })
  advance(g, () => !!t.incident)
  const i = t.incident!
  expect(t.guard!.x - col(i.actor.cell)).toBeGreaterThan(6)
  expect(intervene(g)).toBe('')
  advance(g, () => !!g.end)
  expect(i.phase).toBe('done')
  expect(g.end).toBe('rescued')
})
test('the visible altercation can end with no intervention or attention penalty', () => {
  const { g, t, b } = scene()
  advance(g, () => !!g.end)
  expect(t.incident?.phase).toBe('ended')
  expect(t.incident?.delayed).toBe(0)
  expect(t.attention).toBe(67)
  expect(g.end).toBe('rescued')
  b.leave()
})
test('only the involved person is handed over and the two assigned officers return', () => {
  const { g, t, b } = scene(),
    incident = t.incident!
  const start = incident.actor.cell
  b.intervene()
  b.intervene()
  expect(t.attention).toBe(85)
  expect(incident.officers.length).toBe(2)
  expect(incident.officers.every(a => a.duty === 'custody' && !t.guard?.guards.includes(a))).toBe(true)
  advance(g, () => incident.phase === 'returning')
  expect(incident.actor.cell).not.toBe(start)
  expect(incident.actor.state).toBe('gone')
  expect(incident.phase).toBe('returning')
  advance(g, () => !!g.end)
  expect(incident.phase).toBe('done')
  expect(incident.officers.every(a => !a.duty)).toBe(true)
  expect(g.end).toBe('rescued')
  b.leave()
})
test('another order, expiration and resetting the lesson all clear the dismissal warning', () => {
  const { g, t, b } = scene()
  b.reinforce()
  expect(t.attention).toBe(83)
  b.intervene()
  expect(t.confirm).toBe('incident')
  b.escort(0)
  expect(t.confirm).toBeNull()
  b.intervene()
  expect(g.end).toBeNull()
  advance(g, () => t.incident?.phase === 'ended')
  expect(t.confirm).toBeNull()
  b.intervene()
  expect(t.attention).toBe(83)
  b.reset(false, 3)
  expect(b.session.game.training?.incident).toBeNull()
  b.leave()
})
test('a second deliberate order at 83 plus 18 dismisses the commander', () => {
  const { g, t, b } = scene()
  b.reinforce()
  b.intervene()
  expect(g.end).toBeNull()
  expect(t.attention).toBe(83)
  b.intervene()
  expect(g.end).toBe('dismissed')
  expect(t.attention).toBe(100)
  expect(b.session.phase).toBe('finished')
  b.leave()
})
