import { test, expect } from 'bun:test'
import { createSession, issue, play, pause, update } from './controller'
import { hudSnapshot } from './hud'
import { ViewStore } from './view'
import type { Focus } from './scene'

const focus: Focus = { selected: 3, preview: null, busMode: false, hoverGap: -1, hoverArea: -1, flow: true }
test('drawing another frame without a visible change does not wake the commands or copy the world', () => {
  const c = createSession()
  const original = hudSnapshot(c, focus)
  const store = new ViewStore(original)
  let notified = 0
  const stop = store.subscribe(() => {
    notified++
  })
  play(c)
  store.publish(hudSnapshot(c, focus, original))
  const running = store.snapshot()
  expect(running.phase).toBe('run')
  expect(running.teams).toBe(original.teams)
  expect(notified).toBe(1)
  update(c, 40)
  store.publish(hudSnapshot(c, focus, running))
  expect(store.snapshot()).toBe(running)
  expect(notified).toBe(1)
  stop()
  pause(c)
  store.publish(hudSnapshot(c, focus, running))
  expect(notified).toBe(1)
  expect(store.snapshot().phase).toBe('pause')
})
test('a planned deployment changes one card and preserves the previous values until resume', () => {
  const c = createSession(false)
  play(c)
  pause(c)
  const initial = hudSnapshot(c, focus)
  expect(issue(c, { kind: 'support', squad: 3, area: 1 })).toBe('')
  const planned = hudSnapshot(c, focus, initial)
  expect(planned.teams[3].label).toContain('B 지원 예약')
  expect(planned.teams[0]).toBe(initial.teams[0])
  expect(planned.sites).toBe(initial.sites)
  expect(planned.canUndo).toBe(true)
  play(c)
  update(c, 18000)
  const moved = hudSnapshot(c, focus, planned)
  expect(moved.sites[1].held).toBe(true)
  expect(moved.canUndo).toBe(false)
  expect(initial.teams[3].label).toBe('대기')
  expect(initial.sites[1].held).toBe(false)
  expect(initial.teams[1].org).toBe(60)
})
test('transient pointer changes are canvas-only, selecting a platoon does update the destination hint', () => {
  const c = createSession()
  const current = hudSnapshot(c, focus)
  const hover = hudSnapshot(c, { ...focus, hoverArea: 0, preview: { x: 23, y: 32, width: 12, angle: 0 } }, current)
  expect(hover).toEqual(current)
  const other = hudSnapshot(c, { ...focus, selected: 1 }, current)
  expect(other.hint).toContain('2소대')
  expect(other.selection).toBe(1)
  expect(current.selection).toBe(3)
})
