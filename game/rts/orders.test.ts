import { expect, test } from 'bun:test'
import { plan } from './controls'
import { open } from './nav'
import { create, order } from './sim'

test('a 32-wide street has solid edges right beside each bus', () => {
  expect(open(45, 33)).toBe(true)
  expect(open(75, 33)).toBe(true)
  expect(open(43, 33)).toBe(false)
  expect(open(40, 23)).toBe(false)
  expect(open(76.2, 23)).toBe(false)
})
test('five officers from multiple squads fit in 3 + 2 places and face south from either drag direction', () => {
  const g = create(1, false),
    ids = [0, 5, 18, 23, 34]
  expect(g.squads).toHaveLength(3)
  const a = { x: 58, y: 23 },
    b = { x: 62, y: 23 },
    p = plan(g, ids, a, b)
  expect(p.cols).toBe(3)
  expect(p.spots.map((s) => s.id).sort((a, b) => a - b)).toEqual(ids)
  expect(p.spots.map((s) => s.y)).toEqual([23, 23, 23, 21.68, 21.68])
  expect(p.spots.map((s) => s.x)).toEqual([58.68, 60, 61.32, 59.34, 60.66])
  expect(plan(g, ids, b, a)).toEqual(p)
  for (const end of [{ x: 62, y: 21 }, { x: 62, y: 26 }, { x: 58, y: 27 }]) {
    const forward = plan(g, ids, a, end, true)
    expect(plan(g, ids, end, a, true)).toEqual(forward)
    expect(Math.cos(forward.angle)).toBeGreaterThanOrEqual(0)
  }
})
test('each preview uses only selected positions and refused orders preserve every target', () => {
  const g = create(1, false)
  expect(g.squads).toHaveLength(3)
  for (const n of [1, 2, 3, 5, 12, 24, 36]) {
    const ids = Array.from({ length: n }, (_, i) => i)
    const p = plan(g, ids, { x: 44, y: 30 }, { x: 76, y: 30 })
    expect(p.valid).toBe(true)
    expect(p.spots).toHaveLength(n)
    expect(order(g, p)).toBe(true)
    for (const s of p.spots) expect(g.officers[s.id].target).toMatchObject({ x: s.x, y: s.y })
    const bad = plan(g, ids, { x: 42, y: 33 })
    expect(order(g, bad)).toBe(false)
    expect(g.officers[0].current).toBe(p)
  }
})
test('a rotation whose middle passes outside the curb is refused even with both endpoints inside', async () => {
  const { turn } = await import('./orders')
  const p = turn(
    {
      points: [
        { id: 1, x: 47, y: 26 },
        { id: 2, x: 47, y: 21 }
      ],
      fixed: 0,
      angle: 0,
      cols: 2
    },
    { x: 46.9, y: 31 }
  )
  expect(p.valid).toBe(false)
  expect(open(p.spots[1].x, p.spots[1].y)).toBe(true)
})
