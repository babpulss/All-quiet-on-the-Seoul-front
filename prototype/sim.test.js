import { expect, test } from 'bun:test'
import { step, game, count, use, wave, order, cd, duration } from './sim'
function advance(g, seconds) {
  for (let i = 0; i < seconds * 30; i++) step(g, 1 / 30)
}
test('initial sector loss and unassisted defeat', () => {
  const g = game()
  expect(count(g)).toBe(2)
  advance(g, duration)
  expect(g.over).toBe('저지선 붕괴')
  expect(g.time).toBeLessThan(duration)
})
test('the reserve reaches the route and a coordinated advance recovers the center', () => {
  const g = game()
  expect(use(g, 3, 1)).toBe(false)
  expect(order(g, 3, 1)).toBe(true)
  expect(use(g, 3, 2)).toBe(false)
  for (let a of [0, 1, 2]) expect(use(g, 1, a)).toBe(true)
  expect(g.units[1].org).toBe(75)
  expect(use(g, 2, 2)).toBe(false)
  advance(g, 4)
  expect(g.units[3].moving).toBe(false)
  expect(count(g)).toBe(3)
  expect(g.bus).toBe(1)
  advance(g, 8)
  expect(g.bus).toBe(-1)
  advance(g, 30)
  expect(cd(g, 1, 0)).toBe(0)
  expect(cd(g, 1, 1)).toBe(0)
  expect(cd(g, 2, 2)).toBe(0)
})
test('orders across the map, relief, and reserve regeneration', () => {
  let g = game()
  order(g, 0, 2)
  advance(g, 10)
  expect(g.units[0].x).toBe(36)
  expect(g.units[0].moving).toBe(false)
  order(g, 1, -1)
  advance(g, 14)
  expect(g.units[1].org).toBe(100)
  expect(g.units[1].moving).toBe(false)
})
test('next wave is announced, moves to a different lane and games are winnable', () => {
  let wins = 0
  for (let seed = 1; seed <= 40; seed++) {
    let g = game(seed * 5431)
    for (let i = 0; i < 10 && !g.over; i++) {
      let lane = wave(g),
        next = g.waves[i + 1]
      expect(next).not.toBe(lane)
      order(g, 3, lane)
      for (let action of [0, 1, 2]) use(g, lane, action)
      advance(g, 15)
      if (!g.over) expect(wave(g)).toBe(next)
    }
    if (g.over === '방어 성공') wins++
    expect(g.over).not.toBe('')
  }
  console.log('wins', wins, '/ 40')
  expect(wins).toBeGreaterThan(25)
})
test('end conditions freeze commands and simulation', () => {
  for (const n of [0, 1, 2, 3]) {
    let g = game()
    g.time = duration - 1
    g.fronts.forEach((f, i) => (f.z = i < n ? 8 : -8))
    advance(g, 1)
    expect(g.over).toBe(n >= 2 ? '방어 성공' : '방어 실패')
    expect(order(g, 3, 1)).toBe(false)
    expect(use(g, 1, 0)).toBe(false)
    const snapshot = JSON.stringify(g)
    advance(g, 3)
    expect(JSON.stringify(g)).toBe(snapshot)
  }
})
