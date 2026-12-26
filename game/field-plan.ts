import { intervene, interventionCost, mediate } from './incident'
import type { Session } from './controller'
import type { Focus } from './markers'
import { closestTeam } from './protection'
import { reason } from './sim'
import { callError, publishRecord, recordError, requestSupport, startRecord, waitSeconds } from './support'
import { signal, type Game } from './world'

export type FieldAction = 'call' | 'record' | 'publish' | 'mediate' | 'intervene'
export type Reservation = { confirmed: boolean } & (
  { action: 'call' | 'record'; squad: number } | { action: 'mediate' | 'intervene' | 'publish'; squad: null }
)

// Recompute after undo. An unconfirmed call must never become fatal because
// the player cancelled the publication it depended on.
export function forecast(c: Session, squad: number) {
  const g = c.game,
    t = g.training!
  let attention = t.attention
  let waiting = false,
    called = false,
    published = false,
    recording = -1
  let response: 'mediate' | 'intervene' | undefined
  for (const q of c.actions) {
    if (q.action === 'publish') {
      published = true
      attention = Math.max(0, attention - 25)
    } else if (q.action === 'record') recording = q.squad
    else if (q.action === 'intervene' || q.action === 'mediate') {
      response = q.action
      if (q.action === 'intervene') attention = Math.min(100, attention + interventionCost)
    } else {
      if (q.squad === squad) called = true
      attention = Math.min(100, attention + 16)
      if (waitSeconds(attention)) waiting = true
    }
  }
  const denied = called ? '증원 예약' : callError(g, squad, attention, waiting)
  return { attention, denied, published, recording, response, called }
}

// Use the same recipient for button availability, keyboard orders and the field.
export function fieldSquad(c: Session, f: Focus, action: 'call' | 'record' | 'protect') {
  const { group, selected } = f
  if (!group) return selected
  if (action === 'protect') {
    const available = group.filter(squad => !reason(c.game, { kind: 'protect', squad }))
    return available.length ? closestTeam(c.game, available) : -1
  }
  // Prefer the most recently selected eligible squad. If none qualify, keep
  // the current recipient so fieldOrder can report the actual refusal.
  for (let i = group.length - 1; i >= 0; i--) {
    const id = group[i]
    if (action === 'call' ? !forecast(c, id).denied : !recordError(c.game, id)) return id
  }
  return selected
}

const attentionCost = (action: FieldAction) => (action === 'call' ? 16 : action === 'intervene' ? interventionCost : 0)

function execute(g: Game, action: FieldAction, squad: number) {
  if (action === 'call') return requestSupport(g, squad)
  if (action === 'record') return startRecord(g, squad)
  if (action === 'intervene') return intervene(g)
  if (action === 'mediate') return mediate(g)
  return publishRecord(g)
}

export function fieldOrder(c: Session, action: FieldAction, squad: number) {
  const g = c.game,
    t = g.training
  if (!t || c.phase === 'finished') return '작전 종료'
  const confirm = action === 'call' ? squad : action === 'intervene' ? 'incident' : null
  if (t.confirm !== confirm) t.confirm = null
  if (c.phase !== 'pause') return execute(g, action, squad)
  const plan = forecast(c, squad)
  if (action === 'record') {
    const error = recordError(g, squad)
    if (error) return error
    if (plan.recording >= 0) return '이미 채증을 예약했습니다'
  }
  if (action === 'publish' && (t.evidence !== 'ready' || plan.published)) return '공개할 기록이 없습니다'
  if (action === 'call' && plan.denied) return plan.denied
  if (action === 'mediate' || action === 'intervene') {
    if (t.incident?.phase !== 'open') return '진행 중인 위험 행동이 없습니다'
    if (plan.response) return '이미 대응을 예약했습니다'
  }
  const cost = attentionCost(action)
  const confirmed = cost > 0 && plan.attention + cost >= 100
  if (confirmed && t.confirm !== confirm) {
    t.confirm = confirm
    return '주목도 100 · 다시 누르면 경질 예약'
  }
  t.confirm = null
  const personal = action === 'call' || action === 'record'
  c.actions.push(personal ? { action, squad, confirmed } : { action, squad: null, confirmed })
  return ''
}

export function applyFieldOrders(c: Session) {
  const g = c.game
  for (const q of c.actions.splice(0)) {
    if (g.end || !g.training) break
    const cost = attentionCost(q.action)
    if (!q.confirmed && g.training.attention + cost >= 100) {
      signal(g, 'cancel', '예약 취소 · 주목도 변동으로 경질 위험')
      continue
    }
    g.training.confirm = q.confirmed ? (q.squad ?? 'incident') : null
    const error = execute(g, q.action, q.squad ?? -1)
    g.training.confirm = null
    if (error) signal(g, 'cancel', '예약 취소 · ' + error)
  }
}
