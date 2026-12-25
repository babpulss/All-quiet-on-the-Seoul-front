import { expect, test } from 'bun:test'
import { create, order, halt, tick } from './sim'
import { plan } from './controls'
import { distance, open } from './nav'

test('a paused detachment leaves nine old places and reservations intact', () => {
  const g = create(1, false)
  expect(g.squads.map((s) => s.members.length)).toEqual([12, 12, 12])
  g.paused = true
  const ids = g.squads[2].members.map((m) => m.id)
  const a = plan(g, ids, { x: 54, y: 19 })
  order(g, a)
  const b = plan(g, ids, { x: 54, y: 21 }, undefined, true)
  order(g, b, true)
  const others = g.officers.slice(27)
  const before = structuredClone(others.map((m) => m.queue))
  order(g, plan(g, ids.slice(0, 3), { x: 67, y: 22 }))
  expect(others.map((m) => m.queue)).toEqual(before)
  expect(others.every((m) => m.current === a && m.queue[0] === b)).toBe(true)
  tick(g)
  expect(g.tick).toBe(0)
  expect(g.officers[24].queue).toHaveLength(0)
  halt(g, [27])
  expect(g.officers[27].queue).toHaveLength(0)
  expect(g.officers[28].queue).toHaveLength(1)
})
test('moving officers complete individual waypoints without waiting for the slowest or teleporting', () => {
  const g = create(1, false)
  expect(g.squads).toHaveLength(3)
  const ids = [24, 25, 26]
  order(g, plan(g, ids, { x: 52, y: 16 }))
  order(g, plan(g, ids, { x: 50, y: 20 }, undefined, true), true)
  for (let i = 0; i < 160; i++) {
    const m = g.officers[24],
      old = { x: m.x, y: m.y }
    tick(g)
    expect(open(m.x, m.y) && distance(m, old) < 0.65).toBe(true)
  }
  for (const id of ids) {
    const m = g.officers[id]
    expect(m.queue).toHaveLength(0)
    expect(m.y).toBeCloseTo(20, 1)
  }
})
