import { expect, test } from 'bun:test'
import { body } from './body'
import { plan } from './controls'
import { distance, open } from './nav'
import { charge, chargeCost, chargeLine, push } from './push'
import { Session } from './session'
import { create, halt, hz, order, tick, type Game } from './sim'
import { spray, sprayRadius } from './water'

function advance(g: Game, n: number) {
  for (let i = 0; i < n; i++) tick(g)
}

function walker(g: Game, x: number, y: number) {
  const p = { ...body(36 + g.crowd.length, -1, 'lead', { x, y }), lane: x, patience: 1, give: 0, density: 0 }
  g.crowd.push(p)
  return p
}

test('Q from the initial selection closes the distance and pushes only the part the reserves reach', () => {
  const ui = new Session()
  const g = ui.game
  const idle = structuredClone(g)
  ui.charge()
  expect(ui.ready).toBe(false)
  expect(g.paused).toBe(false)
  const joined = new Set<number>()
  for (let i = 0; i < 2 * hz; i++) {
    tick(g)
    tick(idle)
    for (const m of g.officers) {
      expect(distance(m, { x: m.oldX, y: m.oldY })).toBeLessThan(0.68)
      if (m.push?.front) joined.add(m.id)
    }
  }
  expect(joined.has(11)).toBe(true)
  expect(joined.has(0)).toBe(false)
  expect(g.officers[11].y).toBeGreaterThan(idle.officers[11].y + 1)
  expect(g.crowd[11].y).toBeGreaterThan(idle.crowd[11].y + 1)
  expect(g.squads[2].members.every((m) => m.y > 20 && !m.charge)).toBe(true)
  expect(g.passed).toBe(0)
  expect(g.end).toBeNull()
  advance(g, 70)
  const second = push(g, ui.ids)
  expect(second.front.length).toBeGreaterThan(3)
  expect(second.back.length).toBeGreaterThan(3)
})

test('the back row charges with its squad but never through a stationary row', () => {
  const g = create()
  const members = g.squads[2].members.map((m) => m.id)
  expect(chargeLine(g, members.slice(6))).toHaveLength(0)
  expect(chargeLine(g, members.reverse())).toHaveLength(12)
  expect(chargeLine(g, g.officers.map((m) => m.id))).toHaveLength(12)
})

test('charging into a walker uses the same contact, recovery and collision rules as F', () => {
  const g = create(1, false)
  const m = g.officers[11]
  const p = walker(g, m.x, m.y + 5)
  expect(charge(g, [m.id])).toHaveLength(1)
  expect(charge(g, [m.id])).toHaveLength(0)
  for (let i = 0; i < 2 * hz; i++) {
    tick(g)
    expect(p.y).toBeGreaterThan(m.y)
    expect(open(m.x, m.y)).toBe(true)
  }
  expect(p.y).toBeGreaterThan(32)
  expect(m.stamina).toBeLessThan(100 - chargeCost)
  expect(push(g, [m.id]).wait).toBeGreaterThan(0)
  expect(charge(g, [m.id])).toHaveLength(0)
})

test('Q cannot be used by an engaged or spent shield and cannot replace an order when rejected', () => {
  const g = create(1, false)
  const m = g.officers[11]
  const p = walker(g, m.x, m.y + 1.2)
  expect(charge(g, [m.id])).toHaveLength(0)
  p.y = m.y + 6
  m.stamina = chargeCost
  const to = plan(g, [m.id], { x: 59, y: 22 })
  order(g, to)
  expect(charge(g, [m.id])).toHaveLength(0)
  expect(m.current).toBe(to)
})

test('charge cancels for free in a pause, respects a new order and stops after a short run', () => {
  const ui = new Session()
  ui.pause()
  ui.charge()
  advance(ui.game, hz)
  ui.stop()
  ui.togglePlay()
  tick(ui.game)
  const m = ui.game.officers[24]
  expect(m.charge).toBeUndefined()
  expect(m.stamina).toBe(100)
  expect(m.chargeReadyAt).toBe(0)

  const g = create(1, false)
  const a = g.officers[3], b = g.officers[11], c = g.officers[20]
  charge(g, [a.id, b.id, c.id])
  advance(g, 3)
  halt(g, [b.id])
  const line = b.y
  order(g, plan(g, [c.id], { x: c.x, y: 22 }))
  advance(g, 3 * hz)
  expect(a.y).toBeGreaterThan(34)
  expect(a.y).toBeLessThanOrEqual(37)
  expect(b.y).toBeCloseTo(line, 1)
  expect(c.y).toBeCloseTo(22, 1)
  expect(a.charge).toBeUndefined()
})

test('a spray acts on the marked patch only, and expires without removing anyone', () => {
  const g = create(1, false)
  const target = { x: 60, y: 34 }
  const a = walker(g, target.x, target.y)
  const b = walker(g, target.x + sprayRadius + 4, target.y)
  const idle = structuredClone(g)
  expect(spray(g, target)).toBe(true)
  expect(spray(g, target)).toBe(false)
  advance(g, hz)
  advance(idle, hz)
  expect(a.y).toBeGreaterThan(idle.crowd[0].y + 2)
  expect(b.y).toBeCloseTo(idle.crowd[1].y, 5)
  expect(g.water.left).toBe(1)
  expect(g.crowd).toHaveLength(2)
  expect(g.passed).toBe(0)
  advance(g, 3 * hz)
  expect(g.water.shot).toBeUndefined()
  expect(a.vy).toBeLessThan(0)
})

test('E uses the camera projection, leaves the squad selected and can cancel before a paused shot', () => {
  const ui = new Session()
  ui.pause()
  const target = { x: 55, y: 33 }
  ui.camera.zoomAt({ x: 500, y: 350 }, 1.6)
  const at = ui.camera.screen(target)
  const ids = [...ui.ids]
  ui.aimWater()
  ui.begin(2, at)
  ui.release(at, false)
  expect(ui.aiming).toBe(false)
  expect(ui.game.water.shot).toBeUndefined()
  ui.aimWater()
  ui.begin(0, at)
  ui.release(at, false)
  expect(ui.game.water.shot!.at.x).toBeCloseTo(target.x)
  expect(ui.game.water.shot!.at.y).toBeCloseTo(target.y)
  advance(ui.game, hz)
  expect(ui.ids).toEqual(ids)
  expect(ui.game.water.left).toBe(2)
  expect(ui.cancelWater()).toBe(true)
  expect(ui.game.water.shot).toBeUndefined()
  expect(ui.game.water.left).toBe(2)
})

test('water is shared, limited to two uses and resets on restart', () => {
  const g = create(1, false)
  const target = { x: 60, y: 31 }
  expect(spray(g, { x: 42, y: 33 })).toBe(false)
  for (let i = 0; i < 2; i++) {
    expect(spray(g, target)).toBe(true)
    advance(g, 3 * hz)
    expect(spray(g, target)).toBe(false)
    advance(g, 6 * hz)
  }
  expect(g.water.left).toBe(0)
  expect(spray(g, target)).toBe(false)
  expect(create().water.left).toBe(2)
  const ui = new Session()
  ui.game.end = 'breach'
  ui.aimWater()
  expect(ui.aiming).toBe(false)
  expect(spray(ui.game, target)).toBe(false)
  expect(charge(ui.game, ui.ids)).toHaveLength(0)
})
