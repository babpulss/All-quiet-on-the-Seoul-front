import { expect, test } from 'bun:test'
import { createSession, issue, play, update } from './controller'
import { fieldOrder } from './field-plan'
import { summary } from './outcome'
import { operationReport } from './hud'
import { endTick, tickMs, turnTick } from './world'
import type { ExitSite } from './training'
import { markerBand, markers } from './projection'

function replay(side: ExitSite, calls: boolean) {
  const session = createSession(true, 'operation')
  const g = session.game,
    t = g.training!
  const pauses: string[] = []
  const reactions = new Set<string>()
  const deploy = (squad: number, area: number) => {
    expect(issue(session, area < 0 ? { kind: 'rest', squad } : { kind: 'support', squad, area })).toBe('')
  }
  const times = calls ? [5, 800, 1730] : []
  deploy(3, 1)
  play(session)
  while (!g.end && g.tick < endTick) {
    if (session.phase === 'pause') {
      pauses.push(session.notice)
      play(session)
    }
    if (g.tick === (calls ? 200 : 120)) deploy(2 - side, side)
    if (g.tick === (calls ? 215 : 210)) expect(fieldOrder(session, 'record', 3)).toBe('')
    if (t.evidence === 'ready') {
      expect(fieldOrder(session, 'publish', 3)).toBe('')
      expect(issue(session, { kind: 'escort', area: side })).toBe('')
    }
    if (t.incident?.phase === 'open' && t.incident.density >= 9) expect(fieldOrder(session, 'mediate', 3)).toBe('')
    if (times.includes(g.tick))
      expect(fieldOrder(session, 'call', g.tick === 5 ? 3 : g.tick === 800 ? side : 1)).toBe('')
    if (g.tick > 400 && g.tick % 20 === 0) {
      for (const s of g.squads) {
        const site = s.id % 2 ? 1 : side
        if (s.rest && s.org >= 92) deploy(s.id, site)
        else if (
          g.tick < 3230 &&
          !s.rest &&
          t.guard?.team !== s.id &&
          s.org < (calls ? 40 : 50) &&
          g.squads.some(a => a.site === site && a !== s)
        )
          deploy(s.id, -1)
      }
    }
    update(session, tickMs)
    if (g.tick % 5 === 0 && t.home < t.total) {
      const coords = markers(g, g.tick, markerBand(560, 33, true))
      for (const [i, a] of coords.entries())
        for (const b of coords.slice(i + 1)) {
          if (Math.abs(a.x - b.x) < 74 && Math.abs(a.y - b.y) < 62) throw Error('badge overlap at ' + g.tick)
        }
    }
    for (const person of g.people) {
      if (person.state === 'gone') continue
      if (g.occ[person.cell] !== person.id || g.blocked[person.cell]) throw Error('cell overlap at tick ' + g.tick)
      if (person.reaction && person.reactionUntil! > g.tick) reactions.add(person.reaction)
    }
  }
  expect(g.end).toBe('time')
  expect(g.tick).toBe(endTick)
  expect(pauses).toEqual(['loss', 'turn'])
  expect(g.events.find(e => e.code === 'turn')?.tick).toBe(turnTick)
  expect(g.homes).toBe(12)
  expect(t.home).toBe(4)
  expect(t.guard).toBeNull()
  expect(t.people.every(p => p.rescueGate === side)).toBe(true)
  expect(g.people.some(p => p.duty)).toBe(false)
  expect(t.evidence).toBe('published')
  expect(t.attention).toBe(calls ? 83 : 35)
  expect(t.incident).toBeTruthy()
  expect([...reactions].sort()).toEqual(['detour', 'push', 'yield'])
  expect(summary(g).success).toBe(true)
  expect(operationReport(g).rescue).toContain('4/4명 · 기록 공개')
  expect(operationReport(g).away).toBe(12)
  expect(operationReport(g).outcome).toBe('임무 완수')
  return g
}

test('eastbound joint operation can finish the entire shift with relief and turnover', () => {
  const g = replay(2, true)
  g.training!.evidence = 'ready'
  expect(summary(g).success).toBe(false)
  expect(operationReport(g).title).toContain('미공개')
}, 30000)
test('westbound joint operation can finish without calling additional officers', () => {
  const g = replay(0, false)
  g.training!.home = 3
  expect(summary(g).success).toBe(false)
  expect(operationReport(g).title).toContain('복귀 못 한')
}, 30000)
test('joint rescue can precede publication, early failure carries the actual cause', () => {
  const session = createSession(false, 'operation')
  const g = session.game
  expect(issue(session, { kind: 'escort', area: 0 })).toBe('')
  play(session)
  expect(g.training?.guard).toBeTruthy()
  expect(g.training?.evidence).toBe('open')
  const idle = createSession(false, 'operation')
  issue(idle, { kind: 'support', squad: 3, area: 1 })
  play(idle)
  update(idle, 100000)
  expect(idle.game.end).toBe('isolated')
  expect(operationReport(idle.game).reason).toContain('결속')
  expect(summary(idle.game).radio).toBe('')
})
test('losing every crossing warns once and ends the operation after ten seconds', () => {
  const c = createSession(false, 'operation')
  for (const squad of [0, 1, 2, 3]) issue(c, { kind: 'rest', squad })
  play(c)
  update(c, 60000)
  const warnings = c.game.events.filter(e => e.code === 'collapseRisk')
  expect(warnings).toHaveLength(1)
  expect(c.game.tick - warnings[0].tick).toBe(99)
  expect(c.game.end).toBe('collapse')
})
