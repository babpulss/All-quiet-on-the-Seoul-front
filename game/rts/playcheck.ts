import { create, hz, order, tick } from './sim'
import { plan } from './controls'
import { open } from './nav'

export type Style = 'ignore' | 'all' | 'static' | 'split' | 'relay' | 'leak'
export function play(style: Style, seed = 1) {
  const g = create(seed)
  const reserve = g.squads[2].members.map((m) => m.id)
  const all = g.officers.map((m) => m.id)
  function draw(ids: number[], x: number, y: number, width: number) {
    if (!order(g, plan(g, ids, { x: x - width / 2, y }, { x: x + width / 2, y })))
      throw Error('invalid replay')
  }
  if (style === 'all') draw(all, 60, 33, 32)
  if (style === 'static' || style === 'relay' || style === 'split') draw(reserve, 60, 31.68, 16)
  if (style === 'leak') draw([5], 50, 19, 1.32)
  while (!g.end && g.tick < 300 * hz) {
    if (style === 'split' && g.tick === 530) {
      reserve.sort((a, b) => g.officers[a].x - g.officers[b].x)
      draw(reserve.slice(0, 5), 47.44, 31.3, 6.6)
      draw(reserve.slice(-5), 72.56, 31.3, 6.6)
    }
    if (style === 'relay' && [500, 720, 940, 1160].includes(g.tick))
      draw(reserve, g.tick % 440 === 60 ? 52 : 68, 31.65, 16)
    tick(g)
    if (!g.officers.every((m) => open(m.x, m.y)) || !g.crowd.every((p) => open(p.x, p.y)))
      throw Error('outside block')
  }
  return { style, seed, seconds: g.tick / hz, result: g.end, passed: g.passed, remaining: g.crowd.length }
}
if (import.meta.main) {
  const option = process.argv[2] as Style | undefined
  const list: Style[] = option ? [option] : ['ignore', 'all', 'static', 'leak', 'split', 'relay']
  for (const style of list) console.log(JSON.stringify(play(style, Number(process.argv[3] ?? 1))))
}
