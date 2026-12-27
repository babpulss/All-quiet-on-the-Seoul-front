import { expect, test } from 'bun:test'
import { body } from './body'
import { plan } from './controls'
import { distance, east, kerb } from './nav'
import { charge, push, pushLine } from './push'
import { guard } from './rear'
import { create, halt, hz, order, tick, type Game } from './sim'

function advance(g: Game, ticks: number) {
  for (let i = 0; i < ticks; i++) tick(g)
}

test('the first lone walker is flagged after the gap shuts, well before leaving at 8.3 seconds', () => {
  const g = create()
  charge(g, g.squads[2].members.map(m => m.id))
  advance(g, 2 * hz)
  expect(g.front.edges.at(-1)!.open).toBe(false)
  expect(g.front.danger).toBeGreaterThan(22)
  expect(g.rear.intruders.map(p => p.id)).toEqual([59])
  expect(g.passed).toBe(0)
  advance(g, 125)
  expect(g.rear.intruders[0].id).toBe(59)
  tick(g)
  expect(g.passed).toBe(1)
  expect(g.rear.intruders).toHaveLength(0)
  expect(g.end).toBeNull()
})

test('front contact and a bent line alone do not produce an intrusion', () => {
  const g = create()
  advance(g, 10)
  expect(g.crowd.some(p => p.contact && p.y < 30)).toBe(true)
  expect(g.rear.intruders).toEqual([])
})

test('R assigns only the nearest pair and only physical contact lets F turn a walker back', () => {
  const g = create()
  const ids = g.squads[2].members.map(m => m.id)
  const walker = g.crowd[23]
  guard(g, ids)
  advance(g, 2 * hz)
  const responding = g.officers.filter(m => m.block?.actor === walker)
  expect(responding.map(m => m.id)).toEqual([29, 35])
  expect(responding.every(m => m.x > 64 && m.x < 70)).toBe(true)
  expect(pushLine(g, ids).front).toHaveLength(0)
  for (const m of g.squads[2].members.filter(m => !m.block)) expect(distance(m, m.target)).toBeLessThan(0.05)
  for (let t = 0; t < hz * 6 && !pushLine(g, ids).front.length; t++) tick(g)
  const y = walker.y
  expect(responding.some(m => distance(m, walker) < 1.5)).toBe(true)
  expect(push(g, ids).front.length).toBeGreaterThan(0)
  advance(g, 10)
  expect(walker.y).toBeGreaterThan(y)
  expect(g.crowd.includes(walker)).toBe(true)
  advance(g, 6 * hz)
  expect(g.passed).toBe(0)
  expect(g.crowd.includes(walker)).toBe(false)
  expect(g.rear.handedOver).toBe(0)
  expect(walker.x).toBeGreaterThan(east - kerb - 0.2)
  expect(responding.every(m => m.guarding && !m.block && distance(m, m.target) < 0.5)).toBe(true)
})

test('front-line selection never sends engaged shields chasing an isolated person', () => {
  const g = create()
  advance(g, 2 * hz)
  const before = g.officers.map(m => m.current)
  expect(guard(g, g.officers.map(m => m.id))).toEqual(g.squads[2].members.map(m => m.id))
  advance(g, 2 * hz)
  expect(g.officers.slice(0, 24).every(m => !m.guarding && m.current === before[m.id])).toBe(true)
  expect(g.officers.filter(m => m.block)).toHaveLength(2)
})

test('a changed order, a stop or a second R releases only the named guards', () => {
  const g = create()
  const list = [28, 29, 35]
  guard(g, list)
  advance(g, 2 * hz)
  expect(g.officers[29].block?.actor.id).toBe(59)
  order(g, plan(g, [29], { x: 68, y: 15 }))
  expect(g.officers[29].guarding).toBeFalsy()
  expect(g.officers[29].block).toBeUndefined()
  halt(g, [35])
  expect(g.officers[35].guarding).toBeFalsy()
  expect(g.officers[28].guarding).toBe(true)
  guard(g, [28])
  advance(g, 7 * hz)
  expect(g.passed).toBe(1)
  expect(g.officers.some(m => m.block || m.guarding)).toBe(false)
})

test('guarding is local, respects a pause and cannot undo passage at the rear boundary', () => {
  const g = create(1, false)
  const walker = { ...body(36, -1, 'candle', { x: 75, y: 12 }), patience: 1, lane: 75, give: 0, density: 0 }
  g.crowd.push(walker)
  g.paused = true
  expect(guard(g, [24])).toEqual([24])
  advance(g, 60)
  expect(g.tick).toBe(0)
  expect(g.officers[24].block).toBeUndefined()
  g.paused = false
  advance(g, 40)
  expect(g.passed).toBe(1)
  expect(g.officers[24].x).toBeCloseTo(56.7, 2)
  g.end = 'breach'
  expect(guard(g, [25])).toEqual([])
})
