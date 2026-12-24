import { expect, test } from 'bun:test'
import { trainingGame } from './training'
import { at, col, gaps, row, makeLine, rank, newGame, sector } from './world'
import { step, order } from './sim'
import { press } from './routing'
import { clash } from './clash'
import { createSession, issueGroup, play } from './controller'

test('a reserved passage stops the entire shove before anyone starts a stride', () => {
  const g = trainingGame(1),
    r = g.training!.guard!
  const a = g.squads[2].members.find(p => row(p.cell) === 35 && g.occ[p.cell + 120] === -1)!
  r.passage.add(a.cell + 120)
  const from = a.cell
  expect(press(g, a, 4)).toBe(false)
  expect(a.due).toBe(0)
  expect(a.cell).toBe(from)
})
test('right drag behind the central crossing reinforces the current front instead of targeting friendly feet', () => {
  const g = trainingGame(0)
  const line = makeLine({ x: 51.1, y: 38.5 }, { x: 68.9, y: 38.5 })
  order(g, { kind: 'place', squad: 3, line })
  expect(g.squads[3].post.some(k => g.people[g.occ[k]]?.team === 1)).toBe(false)
  for (let i = 0; i < 250 && !g.end; i++) step(g)
  expect(g.fronts[1].counters).toBeGreaterThan(0)
  expect(g.zones[1].held).toBe(true)
})
test('a platoon starting in C can leave to the rear for a new posting or support at A', () => {
  for (const cmd of [
    { kind: 'place', squad: 2, line: { x: 79, y: 25, angle: 0, width: 18 } },
    { kind: 'support', squad: 2, area: 0 }
  ] as const) {
    const g = trainingGame(0)
    expect(order(g, cmd)).toBe('')
    const gapsUsed = new Set()
    for (let i = 0; i < 300; i++) {
      step(g)
      for (const a of g.squads[2].members)
        if (row(a.cell) >= 30 && row(a.cell) < 36 && gaps.some(m => Math.abs(col(a.cell) + 0.5 - m) < 2))
          gapsUsed.add(a.id)
    }
    expect(g.squads[2].members.every(a => a.strides > 0)).toBe(true)
    expect(gapsUsed.size).toBe(0)
  }
})
test('side contact in the assigned crossing is visible without duplicating a frontal exchange', () => {
  const g = trainingGame(0),
    a = g.squads[1].members[0],
    p = g.people.find(p => p.state === 'north')!
  for (const [who, k] of [
    [a, at(55, 23)],
    [p, at(56, 23)]
  ] as const) {
    expect(g.occ[k]).toBe(-1)
    g.occ[who.cell] = -1
    who.cell = who.from = k
    g.occ[k] = who.id
  }
  g.tick = 13
  clash(g)
  expect(a.face).toBe(sector(1, 0))
  expect(p.face).toBe(sector(-1, 0))
  expect(a.braceUntil).toBeGreaterThan(g.tick)
})
test('the choir leaves no invisible obstacle in drills, the timed scenario still contains the choir', () => {
  const drill = trainingGame(0)
  expect(drill.people.some(a => a.state === 'choir')).toBe(false)
  expect(drill.occ[at(54, 19)]).toBe(-1)
  expect(drill.people.filter(a => a.state === 'watch').every(a => col(a.cell) <= 4 || col(a.cell) >= 115)).toBe(
    true
  )
  expect(newGame().people.filter(a => a.state === 'choir')).toHaveLength(12)
})
for (const [x, y, w] of [
  [60, 38.5, 17.8],
  [60, 44, 18],
  [41, 40, 18],
  [79, 40, 14]
]) {
  test('platoon stays together when dragged across ' + [x, y, w], () => {
    const g = trainingGame(0),
      s = g.squads[3]
    const line = makeLine({ x: x - w / 2, y }, { x: x + w / 2, y })
    expect(order(g, { kind: 'place', squad: 3, line })).toBe('')
    const throughGap = new Set()
    let reactions = 0
    while (g.tick < 460 && !g.end) {
      step(g)
      for (const a of s.members) {
        if (row(a.cell) >= 30 && row(a.cell) < 36 && gaps.some(m => col(a.cell) >= m - 2 && col(a.cell) < m + 2))
          throughGap.add(a.id)
        if (g.occ[a.cell] !== a.id || g.blocked[a.cell]) throw Error('overlap')
      }
      if (s.backing || s.contact) reactions++
    }
    expect(throughGap.size).toBe(0)
    expect(s.line.y).toBeLessThanOrEqual(35)
    if (x === 60) expect(reactions).toBeGreaterThan(0)
  })
}
test('a group cannot collapse onto one corrected line and a bad target keeps its old order', () => {
  const c = createSession(false, 0)
  const line = { x: 41, y: 50, width: 18, angle: 0 }
  const error = issueGroup(c, [
    { kind: 'place', squad: 3, line },
    { kind: 'place', squad: 0, line: { ...line, y: 46 } }
  ])
  if (error) expect(c.queue.size).toBe(0)
  else {
    play(c)
    expect(new Set([0, 3].flatMap(i => rank(c.game.squads[i].line))).size).toBe(108)
    expect(c.game.squads[3].line.y).toBeLessThan(30)
  }
  const before = c.game.squads[3].line
  expect(order(c.game, { kind: 'place', squad: 3, line: { ...line, x: -20 } })).toBeTruthy()
  expect(c.game.squads[3].line).toEqual(before)
})
for (const [dx, dy] of [
  [1, 0],
  [1, 1],
  [-1, -1]
]) {
  test('off-crossing contact turns toward actual neighbour ' + [dx, dy], () => {
    const g = trainingGame(0),
      a = g.squads[3].members[0],
      p = g.people.find(a => a.state === 'north')!
    for (const [who, k] of [
      [a, at(39, 23)],
      [p, at(39 + dx, 23 + dy)]
    ] as const) {
      expect(g.occ[k]).toBe(-1)
      g.occ[who.cell] = -1
      g.occ[k] = who.id
      who.cell = who.from = k
    }
    g.tick = 13
    clash(g)
    expect(a.face).toBe(sector(dx, dy))
    expect(p.face).toBe(sector(-dx, -dy))
    expect(g.squads[3].contact).toBeGreaterThan(0)
  })
}
