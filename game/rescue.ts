import { protectionStep } from './protection'
import { signal, snapshot, type Game } from './world'
export { shelter, shelters } from './shelters'

export function rescueStep(g: Game) {
  const t = g.training!
  if (t.home === t.total) return
  protectionStep(g)
  if (t.home === t.total && t.operation) {
    t.guard = null
    t.blocked = null
    t.exit = null
    signal(g, 'rescued', '네 명 전원 복귀. 보호 대원은 원대 복귀합니다.')
    return
  }
  if (t.home === t.total) g.end = 'rescued'
  else if (!t.cohesion) g.end = 'isolated'
  if (g.end) snapshot(g, 'end')
}
