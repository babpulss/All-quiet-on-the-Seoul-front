import { expect, test } from 'bun:test'
import { newGame, row } from './world'
import { order } from './sim'
import { lineUp, clash } from './clash'

test('the first squad to arrive takes the front only after both assignments are ready', () => {
  const g = newGame()
  expect(order(g, { kind: 'support', squad: 3, area: 1 })).toBe('')
  const previous = g.squads[1],
    relief = g.squads[3]
  // Put the first platoon assigned to B behind the support squad.
  for (const [i, person] of previous.members.entries()) {
    const other = relief.members[i],
      first = person.cell
    person.cell = person.from = other.cell
    other.cell = other.from = first
    g.occ[person.cell] = person.id
    g.occ[other.cell] = other.id
  }
  const old = relief.post
  g.tick = 1
  g.commands.submit(() => {
    lineUp(g)
    expect(previous.assigned).toBe(0)
    expect(relief.assigned).toBe(1)
    expect(relief.post).toBe(old)
  })
  expect(relief.assigned).toBe(0)
  expect(previous.assigned).toBe(1)
  expect(row(relief.post[0])).toBeGreaterThan(row(previous.post[0]))
  expect(g.squads[3].site).toBe(1)
})

test('adjacent approaches read one defense snapshot and commit the selected approach once', () => {
  const g = newGame()
  g.tick = 635
  g.fronts[0].defense = 0.1
  g.fronts[1].defense = 0.8
  g.commands.submit(() => {
    clash(g)
    expect(g.fronts[0].crest).toBe(0)
    expect(g.events.filter(e => e.code === 'approach')).toHaveLength(0)
  })
  expect(g.fronts[0].crest).toBe(770)
  expect(g.fronts[1].crest).toBe(0)
  expect(g.events.filter(e => e.code === 'approach').map(e => e.area)).toEqual([0])
})

test('an occupied weaker site leaves the neighbouring site as the only choice', () => {
  const g = newGame()
  g.tick = 635
  g.fronts[0].defense = 0.1
  g.fronts[0].crest = 620
  g.fronts[0].until = 710
  g.fronts[1].defense = 0.8
  clash(g)
  expect(g.fronts[0].crest).toBe(620)
  expect(g.fronts[1].crest).toBe(770)
  expect(g.events.filter(e => e.code === 'approach').map(e => e.area)).toEqual([1])
})
