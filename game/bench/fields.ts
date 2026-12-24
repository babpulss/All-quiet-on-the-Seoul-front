import { distanceField, distances, free } from '../routing'
import { order, step } from '../sim'
import { newGame, type Game, type Squad } from '../world'

export type Buffers = { blocked: Uint8Array; out: Int16Array }
export type Request = { blocked: Uint8Array; targets: number[]; out?: Int16Array }

export function battlefield(tick: number) {
  const g = newGame()
  order(g, { kind: 'support', squad: 3, area: 1 })
  while (g.tick < tick && !g.end) step(g)
  return g
}

function goals(g: Game, s: Squad) {
  const open = s.post.filter(k => free(g, k))
  return open.length ? open : s.post
}

export function direct(g: Game, s: Squad) {
  return distances(g, goals(g, s), p => p.team !== s.id || s.target.has(p.cell))
}

// Only copy immutable routing input. A worker never receives a live Game.
export function snapshot(g: Game, s: Squad, shared?: Buffers): Request {
  const targets = goals(g, s)
  const blocked = shared?.blocked ?? new Uint8Array(g.blocked.length)
  blocked.set(g.blocked)
  for (const p of g.people) {
    if (g.occ[p.cell] !== p.id || (p.team === s.id && !s.target.has(p.cell))) continue
    blocked[p.cell] = 1
  }
  // Occupants restrict traversal but never exclude a BFS seed.
  for (const k of targets) blocked[k] = g.blocked[k]
  return { blocked, targets, out: shared?.out }
}

export function calculate({ blocked, targets, out }: Request) {
  return distanceField(blocked, targets, out)
}

export function check(expected: Int16Array, actual: Int16Array) {
  if (expected.length !== actual.length) throw Error('거리 지도 크기 불일치')
  for (let i = 0; i < expected.length; i++) {
    if (expected[i] !== actual[i]) throw Error('거리 불일치 ' + i + '번 칸 ' + expected[i] + ' / ' + actual[i])
  }
}
