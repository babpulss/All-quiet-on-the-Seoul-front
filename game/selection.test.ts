import { expect, test } from 'bun:test'
import { Battle } from './battle'
import { Sound } from './sound'
import { pointer } from './pointer'
import { Campaign } from './campaign'
import { rank } from './world'
import { project } from './projection'

test('both rows of numbers select the same platoons and modifiers do not steal browser shortcuts', () => {
  const c = new Campaign({})
  c.shell.publish({ ...c.shell.snapshot(), screen: 'tactical' })
  const key = (code: string, options: Partial<KeyboardEvent> = {}) =>
    c['keyboard']({ code, preventDefault() {}, ...options } as KeyboardEvent)
  key('Digit1')
  expect(c.battle.focus.selected).toBe(0)
  key('Numpad4')
  expect(c.battle.focus.selected).toBe(3)
  key('Digit5')
  key('Numpad2', { ctrlKey: true })
  key('Digit1', { isComposing: true })
  expect(c.battle.focus.selected).toBe(3)
  key('Digit2', { shiftKey: true })
  key('KeyA')
  expect(c.battle.session.game.squads.map((s) => s.site)).toEqual([0, 0, 2, 0])
  c.battle.leave()
})
test('a paused group can be redirected, cancelled or sent together without overlapping ranks', () => {
  const b = new Battle(new Sound({}))
  b.deploy(1)
  b.halt()
  b.pick(0, true)
  b.deploy(2)
  expect(b.session.queue.size).toBe(2)
  b.clearOrders()
  expect(b.session.queue.size).toBe(0)
  b.place({ x: 38, y: 12, width: 18, angle: 0 })
  expect(b.session.queue.size).toBe(0)
  b.place({ x: 55, y: 50, width: 18, angle: 0 })
  b.toggle()
  const lines = [0, 3].flatMap((i) => rank(b.session.game.squads[i].line))
  expect(new Set(lines).size).toBe(108)
  expect(b.session.game.squads[0].line.x).toBe(55)
  b.rest()
  expect(b.session.game.squads.map((s) => s.rest)).toEqual([true, false, false, true])
  b.leave()
})
test('box selection on the scaled field is not an order and cancelled drags do not deploy', () => {
  const b = new Battle(new Sound({}))
  const field = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 480 }),
    setPointerCapture() {},
    hasPointerCapture: () => false
  }
  const send = (type: string, x: number, y: number) =>
    pointer(b, {
      currentTarget: field,
      type,
      button: 0,
      pointerType: 'mouse',
      pointerId: 1,
      clientX: x,
      clientY: y,
      isPrimary: true,
      preventDefault() {}
    } as unknown as Parameters<typeof pointer>[1])
  send('pointerdown', 60, 200)
  send('pointermove', 570, 290)
  b.cancelPointer()
  expect(b.focus.selected).toBe(3)
  send('pointerdown', 60, 200)
  send('pointermove', 570, 290)
  send('pointerup', 570, 290)
  expect(b.session.phase).toBe('plan')
  b.rest()
  expect(b.session.game.squads.map((s) => s.rest)).toEqual([true, true, false, false])
  b.leave()
})

test('cancelling a box started at the edge of a site does not dispatch a patrol', () => {
  const b = new Battle(new Sound({}))
  b.reset(false, 0)
  const field = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1920, height: 960 }),
    setPointerCapture() {},
    hasPointerCapture: () => false
  }
  const send = (type: string) =>
    pointer(b, {
      currentTarget: field,
      type,
      button: 0,
      pointerType: 'mouse',
      pointerId: 1,
      clientX: project(68, 33).x,
      clientY: project(68, 33).y,
      isPrimary: true,
      preventDefault() {}
    } as unknown as Parameters<typeof pointer>[1])
  send('pointerdown')
  b.cancelPointer()
  expect(b.session.phase).toBe('plan')
  expect(b.session.game.squads[3].site).toBe(-1)
  send('pointerdown')
  send('pointerup')
  expect(b.session.game.squads[3].site).toBe(1)
  b.leave()
})
