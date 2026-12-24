import { protectionStep } from './protection'
import { snapshot, type Game } from './world'
export { shelter, shelters } from './shelters'

export function rescueStep(g: Game) {
  const t = g.training!
  protectionStep(g)
  if (t.home === t.total) g.end = 'rescued'
  else if (!t.cohesion) g.end = 'isolated'
  if (g.end) snapshot(g, 'end')
}
