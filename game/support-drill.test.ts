import { expect, test } from 'bun:test'
import { Battle } from './battle'
import { Sound } from './sound'

function drill(id: 2 | 3) {
  const b = new Battle(new Sound({}))
  b.reset(false, id)
  return b
}
function advance(b: Battle, ticks: number) {
  for (let i = 0; i < ticks && !b.session.game.end; i++) b.tick(100, performance.now())
}
test('request is charged once, and support must actually arrive before the third escort', () => {
  const b = drill(2)
  const g = b.session.game,
    t = g.training!
  b.pick(1)
  b.reinforce()
  b.reinforce()
  expect(t.attention).toBe(76)
  advance(b, 39)
  expect(t.support[1]?.people.length).toBe(0)
  b.halt()
  b.pick(3)
  b.reinforce()
  advance(b, 100)
  expect(t.attention).toBe(76)
  expect(g.tick).toBe(39)
  b.toggle()
  advance(b, 1)
  expect(t.support[1]?.people.length).toBe(12)
  expect(t.joined).toBe(false)
  advance(b, 260)
  expect(t.joined).toBe(true)
  expect(g.zones[1].held).toBe(true)
  g.zones[1].held=false
  b.escort(0)
  expect(t.guard).toBeTruthy()
  advance(b, 800)
  expect(g.end).toBe('rescued')
  b.leave()
})
test('high attention delays deployment, withdrawal frees a slot without refund', () => {
  const b = drill(2),
    t = b.session.game.training!
  b.pick(1)
  b.reinforce()
  advance(b, 50)
  b.pick(2)
  b.reinforce()
  expect(t.attention).toBe(92)
  advance(b, 99)
  expect(t.support[2]?.people.length).toBe(0)
  advance(b, 1)
  expect(t.support[2]?.people.length).toBe(12)
  b.rest()
  advance(b, 350)
  expect(t.support[2]).toBeNull()
  expect(t.attention).toBe(92)
  b.leave()
})
test('a fatal request must be confirmed for the same platoon and a new order disarms it', () => {
  const b = drill(3),
    g = b.session.game
  b.reinforce()
  expect(g.end).toBeNull()
  b.deploy(1)
  b.reinforce()
  expect(g.end).toBeNull()
  b.reinforce()
  expect(g.end).toBe('dismissed')
  expect(b.session.phase).toBe('finished')
  b.leave()
})
test('central evidence requires the scene, eight uninterrupted seconds and one publication', () => {
  const b = drill(3),
    g = b.session.game,
    t = g.training!
  b.record()
  b.publish()
  expect(t.attention).toBe(92)
  b.deploy(1)
  advance(b, 225)
  b.pick(1)
  b.record()
  advance(b, 46)
  expect(t.evidence).toBe('recording')
  b.rest()
  expect(t.evidence).toBe('open')
  b.pick(3)
  b.record()
  b.halt()
  advance(b, 100)
  expect(t.recorded).toBe(0)
  b.toggle()
  advance(b, 79)
  b.publish()
  expect(t.attention).toBe(92)
  advance(b, 1)
  expect(t.evidence).toBe('ready')
  b.publish()
  b.publish()
  expect(t.attention).toBe(67)
  b.reinforce()
  expect(t.attention).toBe(83)
  b.escort(2)
  expect(t.guard).toBeTruthy()
  advance(b, 850)
  expect(g.end).toBe('rescued')
  b.leave()
})

test('selecting a bus destination clears the pending dismissal confirmation', () => {
  const b = drill(3)
  b.reinforce()
  b.chooseBus()
  expect(b.session.game.training?.confirm).toBeNull()
  b.reinforce()
  expect(b.session.game.end).toBeNull()
  b.leave()
})

test('withdrawing every reinforcement before contact offers a retry instead of an impossible escort', () => {
  const b = drill(2),
    g = b.session.game
  b.reinforce()
  b.rest()
  advance(b, 2)
  expect(g.end).toBeNull()
  b.pick(2)
  b.reinforce()
  b.rest()
  advance(b, 2)
  expect(g.training?.attention).toBe(92)
  expect(g.end).toBe('withdrawn')
  expect(b.session.phase).toBe('finished')
  b.leave()
})

test('reinforcements at B add no weight to A until they move there', () => {
  const b = drill(2),
    g = b.session.game
  b.reinforce()
  advance(b, 80)
  const s = g.training!.support[1]!
  expect(s.arrived).toBeGreaterThan(0)
  b.deploy(0)
  expect(s.people.every((a) => a.cell % 120 > 50)).toBe(true)
  expect(s.arrived).toBe(0)
  advance(b, 1)
  expect(g.fronts[0].defense).toBeLessThanOrEqual(1)
  b.leave()
})
