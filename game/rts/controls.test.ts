import { expect, test } from 'bun:test'
import { Camera, box, squadKeys } from './controls'
import { distance } from './nav'
import { Session } from './session'
import { create } from './sim'

function shortcuts() {
  const ui = new Session()
  let focused = false
  const select = squadKeys(ui, {
    focus() {
      focused = true
    }
  })
  function press(event: Partial<KeyboardEvent>) {
    let prevented = false
    focused = false
    const handled = select({
      preventDefault() {
        prevented = true
      },
      ...event
    } as KeyboardEvent)
    expect(prevented).toBe(handled)
    expect(focused).toBe(handled)
    return handled
  }
  return { ui, press }
}

test('number row and keypad take focus back from the last clicked button and select the whole squad', () => {
  const { ui, press } = shortcuts()
  ui.choose(0)
  for (const code of ['Digit2', 'Numpad3', 'Digit1', 'Numpad4']) {
    expect(press({ code })).toBe(true)
    const n = Number(code.at(-1))
    const men = n === 4 ? ui.game.officers : ui.game.squads[n - 1].members
    expect(ui.selected()).toEqual(men.map(m => m.id))
    expect(ui.ready).toBe(true)
  }
})
test('key-only and legacy digit events work while paused and during urgent radio', () => {
  const { ui, press } = shortcuts()
  ui.pause()
  press({ key: '1' })
  expect(ui.ids[0]).toBe(0)
  press({ key: '２', code: 'Unidentified' })
  expect(ui.ids[0]).toBe(12)
  ui.togglePlay()
  ui.game.officers[1].contact = 1
  ui.game.officers[1].load = 2
  ui.radio.watch(ui.game)
  expect(ui.radio.active?.urgent).toBe(true)
  press({ keyCode: 99 })
  expect(ui.ids[0]).toBe(24)
  press({ keyCode: 52 })
  expect(ui.ids).toHaveLength(36)
  expect(ui.radio.active?.urgent).toBe(true)
})
test('Shift toggles once, double-tap focuses, and unrelated keys keep browser behavior', () => {
  const { ui, press } = shortcuts()
  press({ code: 'Digit1', key: '!', shiftKey: true })
  expect(ui.ids).toHaveLength(24)
  for (const options of [
    { altKey: true }, { ctrlKey: true }, { metaKey: true }, { repeat: true },
    { isComposing: true }, { defaultPrevented: true }
  ]) {
    expect(press({ code: 'Digit2', ...options })).toBe(false)
  }
  expect(press({ key: '5', code: 'Digit5' })).toBe(false)
  expect(ui.ids).toHaveLength(24)
  press({ code: 'Digit2' })
  expect(ui.camera.zoom).toBe(1)
  press({ code: 'Digit2' })
  expect(ui.camera.zoom).toBeGreaterThan(1)
  ui.game.end = 'breach'
  expect(press({ code: 'Digit1' })).toBe(false)
})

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
