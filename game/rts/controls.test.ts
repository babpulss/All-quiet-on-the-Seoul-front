import { expect, test } from 'bun:test'
import { Camera, box } from './controls'
import { distance } from './nav'
import { create } from './sim'

test('camera stays on the cursor and the whole block fits on reset', () => {
  const c = new Camera()
  c.resize(1160, 595)
  const a = { x: 55, y: 27 },
    p = c.screen(a)
  c.zoomAt(p, 1.8)
  expect(distance(c.ground(p), a)).toBeLessThan(0.001)
  c.reset()
  for (const x of [44, 76])
    for (const y of [14, 47]) {
      const q = c.screen({ x, y })
      expect(q.x > 0 && q.x < c.w && q.y > 0 && q.y < c.h).toBe(true)
    }
})
test('selection on one officer stays individual when zoomed and dragged backwards', () => {
  const g = create(1, false),
    c = new Camera()
  c.resize(1200, 700)
  const a = g.squads[2].members[0]
  c.zoomAt(c.screen(a), 2)
  const p = c.screen(a),
    y = p.y - 15 * p.scale
  expect(box(g, c, { x: p.x + 5, y: y + 5 }, { x: p.x - 5, y: y - 5 })).toEqual([24])
})
test('a marquee across only helmet tops still finds the visible back row', () => {
  const c = new Camera(),
    g = create(1)
  c.resize(1500, 696)
  const ids = box(g, c, { x: 609, y: 186 }, { x: 674, y: 193 })
  expect(ids).toEqual([30, 31, 32])
  g.officers[31].contact = 1
  const a = { x: 609, y: 186 }, b = { x: 674, y: 193 }
  expect(box(g, c, b, a)).toEqual([30, 32])
  expect(box(g, c, b, a, true)).toEqual(ids)
  g.officers[30].contact = g.officers[32].contact = 1
  expect(box(g, c, a, b)).toEqual(ids)
})
