import * as Effect from 'effect/Effect'
import { areas, at, col, row, signal, type Agent, type Exchange, type Game, type Squad } from './world'
import type { CommandCommit } from './commands'

// Arrival times (seconds), entry sector, weight and leading shoulder.
// Entries with a fourth sector index turn toward the less covered neighbour.
const waves = [
  [2, 1, 1.3, 0],
  [24, 0, 1.1, 1],
  [43, 2, 1.17, -1],
  [59, 1, 0.87, 0],
  [77, 3, 1.26, -1],
  [92, 0, 0.89, -1],
  [97, 2, 0.93, 1],
  [114, 1, 1.24, 1],
  [133, 4, 1.18, 1],
  [147, 0, 1.06, -1],
  [164, 2, 1.28, -1],
  [181, 1, 1.15, 0],
  [199, 3, 1.1, 1],
  [227, 2, 0.97, 1],
  [239, 1, 1.25, -1],
  [257, 0, 1.19, 0],
  [274, 4, 1.24, -1],
  [290, 2, 1.14, 0],
  [307, 0, 1.14, 1],
  [319, 1, 1.26, -1],
  [332, 2, 1.05, -1],
  [345, 0, 1.23, 0],
  [355, 1, 1.27, 0],
  [361, 2, 1.16, 0]
]
export const warningTicks = 135
export const activeWave = (g: Game, f: Exchange) => f.crest > 0 && g.tick >= f.crest && g.tick < f.until
export const incoming = (g: Game, f: Exchange) => f.crest > g.tick

type Candidate = {
  site: number
  defense: number
  occupied: boolean
  redirect: number[]
}

// Only the choice of destination runs in a fiber. All moving feet use the same grid.
function evaluateSite(g: Game, site: number): Candidate {
  const f = g.fronts[site]
  const redirect: number[] = []
  for (let j = 216; j < g.people.length && redirect.length < 12; j++) {
    const a = g.people[j]
    if (
      a.state !== 'north' ||
      a.goal === site ||
      a.route !== -1 ||
      row(a.cell) < 40 ||
      Math.abs(col(a.cell) - areas[site].x) > 51
    )
      continue
    if (a.offset % 3 === 0) redirect.push(j)
  }
  return { site, defense: f.defense, occupied: incoming(g, f) || activeWave(g, f), redirect }
}

function chooseApproach(g: Game, index: number) {
  const candidates = index < 3 ? [index] : [index - 3, index - 2]
  const [left, right] = Effect.runSync(
    Effect.forEach(candidates, site => Effect.sync(() => evaluateSite(g, site)), { concurrency: 'unbounded' })
  )
  if (!right) return left
  const first = left.defense <= right.defense ? left : right
  if (!first.occupied) return first
  return first === left ? right : left
}

export function announce(g: Game) {
  for (const [time, index, force, edge] of waves) {
    const crest = time * 10,
      alert = Math.max(1, crest - warningTicks)
    if (g.tick < alert || g.tick > crest || (index > 2 && g.tick !== alert)) continue
    // A fixed arrival can wait for the previous push to finish.
    if (index < 3 && (g.fronts[index].crest >= crest || activeWave(g, g.fronts[index]))) continue
    const { site, redirect } = chooseApproach(g, index)
    const f = g.fronts[site]
    if (f.crest >= crest || activeWave(g, f)) continue
    g.commands.submit(() => {
      f.alert = g.tick
      f.crest = crest
      f.until = crest + 90
      f.force = force
      f.edge = edge
      if (time !== 2) signal(g, 'approach', areas[site].name + ' 쪽으로 행렬이 몰립니다', site)
      for (const id of redirect) {
        const a = g.people[id]
        a.goal = site
        a.wait = 0
      }
    })
  }
}

type Rank = {
  squad: Squad
  assigned: number
  left: number
  tops: readonly number[]
  depth: number
  width: number
}

// Measure the front once. Keep the shoulders open for units returning to the rear.
function ranks(g: Game, site: number): Rank[] {
  const squads = g.squads.filter(s => s.site === site).sort((a, b) => a.assigned - b.assigned)
  if (!squads.length) return []
  const left = areas[site].x - 9
  const assigned = squads.map(s => s.assigned)
  if (squads.length > 1) {
    const here = (s: Squad) =>
      s.members.filter(a => !a.duty && col(a.cell) >= left && col(a.cell) < left + 18 && row(a.cell) >= 21 && row(a.cell) <= 41)
        .length
    const [first, next] = squads
    if (here(first) < 7 && here(next) > 16) {
      squads[0] = next
      squads[1] = first
    }
  }
  const tops = new Array<number>(18).fill(35)
  let leaving = 0
  for (let j = 0; j < 18; j++) {
    for (let y = 23; y <= 41; y++) {
      const a: Agent | undefined = g.people[g.occ[at(left + j, y)]]
      if (!a || a.duty) continue
      if (a.state === 'north') tops[j] = Math.min(tops[j], y - 1)
      if (a.team < 0) continue
      const s = g.squads[a.team]
      if (s.rest || (s.site !== -1 && s.site !== site)) leaving++
    }
  }
  let depth = 0
  return squads.map((squad, i) => {
    const width = leaving >= 7 ? 12 : i ? 14 : 18
    const rank = { squad, assigned: assigned[i], left, tops, depth, width }
    depth += Math.ceil(54 / width)
    return rank
  })
}

function planRank(g: Game, { squad, assigned, left, tops, depth, width }: Rank): CommandCommit | undefined {
  const post: number[] = []
  for (let r = 0; r < 14 && post.length < 54; r++) {
    for (let j = (18 - width) / 2; j < 9 + width / 2 && post.length < 54; j++) {
      const k = at(left + j, tops[j] - depth - r)
      if (g.blocked[k] === 0) post.push(k)
    }
  }
  const changed = post.length === 54 && post.some((k, j) => squad.post[j] !== k)
  if (!changed && squad.assigned === assigned) return
  return () => {
    squad.assigned = assigned
    if (!changed) return
    squad.post = post
    squad.target = new Set(post)
    squad.flow = null
  }
}

export function lineUp(g: Game) {
  if (g.tick % 4 !== 1) return
  const formations = g.fronts.flatMap(f => (f.rush > g.tick || f.brace > g.tick ? [] : ranks(g, f.id)))
  if (!formations.length) return
  // Short, synchronous jobs only. Effect collects their results in input order.
  const plans = Effect.runSync(
    Effect.forEach(formations, rank => Effect.sync(() => planRank(g, rank)), { concurrency: 'unbounded' })
  )
  const changes = plans.filter(p => p !== undefined)
  if (changes.length) g.commands.submit(...changes)
}
