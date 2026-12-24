import { test, expect } from 'bun:test'
import { groundAt, project, crossingAt, pin, markers, screenPoint } from './projection'
import { areas, position } from './world'
import { shelters } from './rescue'
import { Battle } from './battle'
import { Sound } from './sound'
import { pointer } from './pointer'

test('an oblique camera shows nearer people larger and street furniture above the point of contact', () => {
  const a = project(23, 32),
    b = project(60, 32),
    c = project(97, 32)
  expect(a.y - b.y).toBeGreaterThan(90)
  expect(b.y - c.y).toBeGreaterThan(90)
  expect(a.scale).toBeGreaterThan(c.scale)
  expect(project(60, 32, 5).y).toBeLessThan(b.y - 40)
  for (const rect of [
    { left: 160, top: 68, width: 1340, height: 792 },
    { left: 132, top: 58, width: 892, height: 542 }
  ]) {
    for (const { x, y } of [...areas, ...shelters, { x: 1, y: 9 }, { x: 118, y: 76 }, { x: 56.5, y: 38.5 }]) {
      const p = project(x, y)
      const q = groundAt(screenPoint(rect, rect.left + (p.x * rect.width) / 1920, rect.top + (p.y * rect.height) / 960))
      expect(q.x).toBeCloseTo(x, 6)
      expect(q.y).toBeCloseTo(y, 6)
    }
  }
  for (const [i, { x, y }] of areas.entries()) {
    expect(crossingAt(project(x, y))).toBe(i)
    expect(crossingAt(pin(i))).toBe(-1)
  }
})

test('a squad can be picked by its projected feet or pennant, boxed in screen space and sent onto the road', () => {
  const battle = new Battle(new Sound({}))
  battle.reset(false, 0)
  const field = {
    getBoundingClientRect: () => ({ left: 132, top: 58, width: 960, height: 480 }),
    setPointerCapture() {},
    hasPointerCapture: () => false
  }
  const drag = (start: { x: number; y: number }, end = start, button = 0) => {
    for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
      const p = type === 'pointerdown' ? start : end
      pointer(battle, {
        type,
        button,
        currentTarget: field,
        clientX: 132 + p.x / 2,
        clientY: 58 + p.y / 2,
        pointerType: 'mouse',
        pointerId: 2,
        isPrimary: true,
        preventDefault() {}
      } as unknown as Parameters<typeof pointer>[1])
    }
  }
  const g = battle.session.game
  const p = position(g.squads[2].members[5], 0)
  drag(project(p.x, p.y))
  expect(battle.focus.selected).toBe(2)
  drag(markers(g)[0])
  expect(battle.focus.selected).toBe(0)
  drag({ x: 770, y: 245 }, { x: 1650, y: 470 })
  expect(battle.focus.group).toEqual([1, 2])
  expect(battle.session.phase).toBe('plan')
  battle.pick(3)
  drag(project(56.5,35.5),project(69,36),2)
  expect(g.training?.guard).toBeNull()
  drag(project(56.5,35.5),undefined,2)
  expect(g.training?.guard?.team).toBe(3)
  drag(project(60, 32), undefined, 2)
  expect(g.squads[3].site).toBe(1)
  battle.halt()
  drag(project(48, 17.5), project(68, 17.5), 2)
  expect(battle.session.pending[3].move).toMatchObject({ kind: 'place', line: { x: 58, y: 17, width: 20 } })
  battle.leave()
})

test('both painted ends of every crossing accept support orders', () => {
  for (const [id, area] of areas.entries()) {
    for (const y of [27.1, 38, 38.98]) expect(crossingAt(project(area.x + 0.5, y))).toBe(id)
    for (const y of [26.9, 39.2]) expect(crossingAt(project(area.x + 0.5, y))).toBe(-1)
  }
})
