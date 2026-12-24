import { coverWings, middle, type Send } from '../playcheck'
import { order, step } from '../sim'
import { newGame, type Game } from '../world'
import { direct } from './fields'

// Observe the first route per platoon in a private replay. Count a fallback
// route as part of its original request, since its input depends on that result.
export function workload(plan: Send[]) {
  const g = newGame()
  const ticks = [0, 0, 0, 0, 0]
  const routed = new Set<number>()
  let frozen: Game | undefined
  let changed = 0,
    next = 0,
    differed = false
  for (const squad of g.squads) {
    let flow = squad.flow
    Object.defineProperty(squad, 'flow', {
      get: () => flow,
      set: (field: Int16Array | null) => {
        flow = field
        if (!field || routed.has(squad.id)) return
        routed.add(squad.id)
        if (differed) return
        if (!frozen) {
          // Freeze at the first BFS, before this platoon takes its step.
          frozen = { ...g, occ: g.occ.slice(), people: g.people.map(p => ({ ...p })) }
          return
        }
        const parallel = direct(frozen, squad)
        if (field.some((distance, i) => distance !== parallel[i])) {
          differed = true
        }
      }
    })
  }
  while (!g.end) {
    while (plan[next]?.[0] * 10 === g.tick) {
      const [, squad, area] = plan[next++]
      const message = order(g, area < 0 ? { kind: 'rest', squad } : { kind: 'support', squad, area })
      if (message) throw Error(message)
    }
    frozen = undefined
    differed = false
    routed.clear()
    step(g)
    if (differed) changed++
    ticks[routed.size]++
  }
  return { ticks, changed }
}

if (import.meta.main) {
  console.log(workload(Bun.argv.includes('--middle') ? middle : coverWings))
}
