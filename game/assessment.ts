import type { Game } from './world'
import type { Incident } from './incident'

export type Attempt = {
  tick: number
  home: number
  exposed: number
  rescued: boolean
}

// Save once when leaving the field, never from a React render. Local files
// and private browsing can deny storage, so keep the session copy as well.
export class DrillRecords {
  private recent = new Map<string, Attempt>()

  finish(g: Game) {
    const t = g.training!
    const key = 'seoul-front:drill:v1:' + t.lesson
    const result = { tick: g.tick, home: t.home, exposed: t.stats.exposed, rescued: g.end === 'rescued' }
    let previous = this.recent.get(key)
    try {
      const item = globalThis.localStorage?.getItem(key)
      if (item) {
        const data = JSON.parse(item)
        if (data && [data.tick, data.home, data.exposed].every(Number.isFinite) && typeof data.rescued === 'boolean')
          previous = data
      }
    } catch {}
    this.recent.set(key, result)
    try {
      globalThis.localStorage?.setItem(key, JSON.stringify(result))
    } catch {}
    return previous
  }
}

export function incidentResult(event: Incident) {
  if (event.handedOver !== undefined) return '분리·인계 완료'
  if (event.phase === 'resolved') return '대화로 해소'
  if (event.phase === 'mediating') return '대화 중'
  if (event.phase === 'ended') return '미개입 · 자진 중단'
  return event.officers.length ? '분리 중' : '미개입'
}

export const secondsText = (ticks: number) => (ticks / 10).toFixed(1) + '초'
export function compareAttempt(g: Game, last: Attempt) {
  if (!last.rescued || g.end !== 'rescued') return '복귀 ' + last.home + '명 · 노출 ' + secondsText(last.exposed)
  const difference = (ticks: number) => (ticks > 0 ? '+' : ticks < 0 ? '−' : '') + secondsText(Math.abs(ticks))
  return '시간 ' + difference(g.tick - last.tick) + ' · 노출 ' + difference(g.training!.stats.exposed - last.exposed)
}
