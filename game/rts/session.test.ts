import { expect, test } from 'bun:test'
import { Session } from './session'
import { distance } from './nav'
import { tick } from './sim'

test('start runs on the first click while Space lets the player plan first', () => {
  const ui = new Session()
  ui.togglePlay()
  tick(ui.game)
  expect(ui.ready).toBe(false)
  expect(ui.game.tick).toBe(1)
  ui.togglePlay()
  tick(ui.game)
  expect(ui.game.tick).toBe(1)
  const planning = new Session()
  planning.pause()
  tick(planning.game)
  expect(planning.ready).toBe(false)
  expect(planning.game.tick).toBe(0)
  planning.togglePlay()
  tick(planning.game)
  expect(planning.game.tick).toBe(1)
})
test('changing Shift during a turn cannot queue a pivot at a stale position', () => {
  const ui = new Session()
  ui.pause()
  const first = ui.camera.screen({ x: 60, y: 26 })
  ui.begin(2, first)
  ui.release(first, false)
  ui.ids = [24]
  const next = ui.camera.screen({ x: 54, y: 21 })
  ui.begin(2, next)
  ui.release(next, true)
  ui.choose(2)
  expect(ui.handles(true)).toHaveLength(0)
  ui.append = false
  ui.begin(2, ui.handles()[1].at)
  const to = ui.camera.screen({ x: 63, y: 21 })
  ui.move(to)
  expect(ui.release(to, true)).toBe(false)
  expect(ui.game.officers[24].queue).toHaveLength(1)
  expect(ui.game.officers[25].queue).toHaveLength(0)
})
test('the foot of a rear officer takes picking priority over the front torso', () => {
  const ui = new Session()
  for (const zoom of [1, 2, 3]) {
    ui.camera.zoomAt({ x: 640, y: 360 }, zoom)
    for (const m of ui.game.officers.slice(24)) expect(ui.pick(ui.camera.screen(m))).toBe(m.id)
  }
})

test('home hotkeys select bodies, mixed commands survive reselection and regroup only on order', () => {
  const ui = new Session(1)
  ui.pause()
  ui.choose(0)
  expect(ui.ids).toHaveLength(12)
  ui.ids = [0, 1, 2, 12, 13]
  const a = ui.camera.screen({ x: 52, y: 21 }),
    b = ui.camera.screen({ x: 59, y: 21 })
  ui.begin(2, a)
  ui.move(b)
  const spots = ui.preview()!.spots
  expect(ui.release(b, false)).toBe(true)
  const group = ui.game.officers[0].current
  expect(group.spots).toEqual(spots)
  ui.choose(0)
  expect(ui.game.officers[0].current).toBe(group)
  ui.begin(2, a)
  ui.release(a, false)
  expect(ui.game.officers[0].current).not.toBe(group)
  expect(ui.game.officers[12].current).toBe(group)
  ui.selectPeers(13)
  expect(ui.ids).toEqual([12, 13])
  ui.choose(3)
  expect(ui.ids).toHaveLength(36)
  expect(ui.game.paused).toBe(true)
})
test('end handle rotates a bent row around the other real end and cancel does not start', () => {
  const ui = new Session(1)
  ui.choose(0)
  expect(ui.ids).toHaveLength(12)
  const pivot = ui.game.officers[0],
    end = ui.game.officers[11]
  const from = ui.camera.screen(end)
  const a = 0.25,
    dx = end.x - pivot.x,
    dy = end.y - pivot.y
  const to = ui.camera.screen({
    x: pivot.x + dx * Math.cos(a) - dy * Math.sin(a),
    y: pivot.y + dx * Math.sin(a) + dy * Math.cos(a)
  })
  ui.begin(2, from)
  ui.move(to)
  const p = ui.preview()!
  expect(distance(p.spots[0], pivot)).toBeLessThan(0.001)
  expect(distance(p.spots[11], pivot)).toBeCloseTo(distance(end, pivot))
  expect(p.spots[11].arc!.length).toBeGreaterThan(1)
  ui.clear()
  expect(ui.ready).toBe(true)
  ui.begin(2, from)
  expect(ui.release(to, false)).toBe(true)
  expect(ui.game.paused).toBe(false)
})
test('drag on three selected reserve officers uses only three memberships', () => {
  const ui = new Session(1)
  ui.choose(2)
  expect(ui.ids).toHaveLength(12)
  const [a, , b] = ui.game.officers.slice(24).map((m) => ui.camera.screen(m))
  ui.begin(0, { x: a.x - 2, y: a.y - 15 * a.scale + 1 })
  ui.release({ x: b.x + 2, y: b.y - 15 * b.scale - 1 }, false)
  expect(ui.ids).toEqual([24, 25, 26])
})
test('the offline game packages the micro battle with all local frames and sound', async () => {
  const { page } = await import('./build')
  const html = await page()
  expect(html.slice(0, 300).includes('끊어진 선')).toBe(true)
  const files = JSON.parse(html.match(/id="media">([^<]+)</)![1])
  expect(files['shield-brace'].startsWith('data:image/png;base64,')).toBe(true)
  expect(files['water-act'].startsWith('data:image/png;base64,')).toBe(true)
  expect(files['impact'].startsWith('data:audio/mpeg;base64,')).toBe(true)
  expect(files.replies?.startsWith('data:audio/mpeg;base64,')).toBe(true)
  expect(html.includes('radio-portrait')).toBe(true)
  expect(html.includes('<script src=')).toBe(false)
  expect(files['yellow-idle']).toBeUndefined()
})
test('single isolated helmet and boots both pick the officer', () => {
  const ui = new Session()
  const m = ui.game.officers[2],
    p = ui.camera.screen(m)
  expect(ui.pick({ x: p.x, y: p.y - 41 * p.scale })).toBe(2)
  expect(ui.pick({ x: p.x, y: p.y })).toBe(2)
})

test('mixed marquee previews and selects reserves unless adding with Shift', () => {
  const ui = new Session()
  for (const m of ui.game.officers) m.contact = m.id < 24 ? 1 : 0
  const from = { x: -1, y: -1 }, to = { x: 2000, y: 2000 }
  for (const append of [false, true]) {
    ui.append = append
    ui.begin(0, from)
    ui.move(to)
    const preview = ui.selected()
    expect(preview.length).toBe(append ? 36 : 12)
    if (!append) expect(preview.every(id => id >= 24)).toBe(true)
    ui.release(to, append)
    expect(new Set(ui.ids)).toEqual(new Set(preview))
  }
  ui.choose(0)
  expect(ui.ids).toEqual(ui.game.squads[0].members.map(m => m.id))
})

test('a right press 17 screen pixels from a diamond grabs it, 19 pixels misses', () => {
  const ui = new Session()
  const [left] = ui.handles()
  ui.begin(2, { x: left.at.x - 17, y: left.at.y })
  expect(ui.drag?.turn?.fixed).toBe(left.turn.fixed)
  ui.begin(2, { x: left.at.x - 19, y: left.at.y })
  expect(ui.drag?.turn).toBeUndefined()
})
