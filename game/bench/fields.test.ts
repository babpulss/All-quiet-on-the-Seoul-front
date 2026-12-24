import { expect, test } from 'bun:test'
import * as SharedMemory from 'effect/workers/SharedMemory'
import { coverWings } from '../playcheck'
import { workload } from './workload'
import { size } from '../world'
import { distances, free } from '../routing'
import { battlefield, calculate, check, snapshot } from './fields'

test('routing snapshots match the game for all four platoons, including occupied targets', () => {
  for (const tick of [0, 44, 125, 250]) {
    const game = battlefield(tick)
    expect(game.tick).toBe(tick)
    for (const squad of game.squads) {
      const vacancies = squad.post.filter(k => free(game, k))
      const base = distances(
        game,
        vacancies.length ? vacancies : squad.post,
        p => p.team !== squad.id || squad.target.has(p.cell)
      )
      const copy = snapshot(game, squad)
      expect(copy.blocked.buffer).not.toBe(game.blocked.buffer)
      const result = calculate(copy)
      check(base, result)
      expect(result).toHaveLength(size)
      if (!SharedMemory.isAvailable()) continue
      const shared = snapshot(game, squad, {
        blocked: SharedMemory.make(Uint8Array, size),
        out: SharedMemory.make(Int16Array, size)
      })
      const field = calculate(shared)
      expect(SharedMemory.isShared(field)).toBe(true)
      expect(field).toBe(shared.out!)
      check(base, field)
    }
  }
})

test('a single changed or missing cell aborts the measurement', () => {
  const expected = new Int16Array(size)
  const actual = expected.slice()
  actual[size - 1] = 1
  expect(() => check(expected, actual)).toThrow(String(size - 1))
  expect(() => check(expected, expected.subarray(1))).toThrow()
})

test('actual assignments depend on other platoons moving earlier in the tick', () => {
  const { ticks, changed } = workload(coverWings)
  expect(ticks.reduce((sum, n) => sum + n, 0)).toBe(3700)
  expect(changed).toBeGreaterThan(0)
  expect(changed).toBeLessThanOrEqual(ticks[2] + ticks[3] + ticks[4])
})
