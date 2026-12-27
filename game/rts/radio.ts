import { clips } from './voice-clips'
import { dispatchCall } from '../drill-radio'
import type { Game } from './sim'
import { distance } from './nav'

export const ranks = ['이경', '일경', '상경', '수경'] as const
// IDs follow the original three squads, even when an order mixes their members.
export const roster = [
  { rank: '상경', name: '박태수' },
  { rank: '이경', name: '김민재' },
  { rank: '일경', name: '장재영' },
  { rank: '상경', name: '최동혁' },
  { rank: '이경', name: '이준호' },
  { rank: '일경', name: '한승우' },
  { rank: '수경', name: '강석현' },
  { rank: '일경', name: '윤지훈' },
  { rank: '상경', name: '이재훈' },
  { rank: '일경', name: '서영민' },
  { rank: '수경', name: '조현우' },
  { rank: '수경', leader: true, name: '박태준' },

  { rank: '이경', name: '임도윤' },
  { rank: '일경', name: '이수환' },
  { rank: '상경', name: '이정호' },
  { rank: '수경', name: '정도진' },
  { rank: '일경', name: '최민석' },
  { rank: '이경', name: '한지호' },
  { rank: '상경', name: '장현수' },
  { rank: '이경', name: '양현준' },
  { rank: '수경', name: '김태영' },
  { rank: '일경', name: '남기범' },
  { rank: '상경', name: '김도형' },
  { rank: '수경', leader: true, name: '안기철' },

  { rank: '이경', name: '배성민' },
  { rank: '일경', name: '오진수' },
  { rank: '상경', name: '송재원' },
  { rank: '수경', name: '강현우' },
  { rank: '일경', name: '정인호' },
  { rank: '상경', name: '류성진' },
  { rank: '이경', name: '정준택' },
  { rank: '상경', name: '이진영' },
  { rank: '일경', name: '최동현' },
  { rank: '이경', name: '김지훈' },
  { rank: '수경', name: '문지석' },
  { rank: '수경', leader: true, name: '신동철' }
] as const
// The squad leader has a distinct voice and answers before other senior officers.
export function voiceRole(id: number) {
  return 'leader' in roster[id] ? 4 : ranks.indexOf(roster[id].rank)
}

export function representative(ids: number[]) {
  let best = -1
  for (const id of ids) {
    const diff = best < 0 ? 1 : voiceRole(id) - voiceRole(best)
    if (diff > 0 || (diff === 0 && id < best)) best = id
  }
  return best
}
type Cue = keyof typeof clips
type Report = 'intervene' | 'handover'
type Request = 'single' | 'group' | 'line' | 'move' | 'back' | 'stop'
export type Reply = {
  id: number
  key: Cue | Report
  text: string
  until: number
  urgent: boolean
  file: 'replies' | 'dispatch'
  start: number
  length: number
}
const rookieId = roster.findIndex((m) => m.name === '김민재')
const seniorId = roster.findIndex((m) => m.name === '강석현')
const rankCue = (action: Exclude<Request, 'single'> | 'tired' | 'clash', rank: number) =>
  (action + rank) as Cue

export class Radio {
  active: Reply | null = null
  private lastId = -1
  private lastAt = -Infinity
  private presses = 0
  private reported = false
  private calledForHelp = false
  private lastDetailAt = -1
  private reports: Report[] = []

  clear() {
    this.active = null
    this.reports.length = 0
    this.lastId = -1
  }

  private say(id: number, key: Cue, now: number, urgent = false) {
    const [text, start, end] = clips[key]
    const until = now + end - start
    this.active = { id, key, text, until, urgent, file: 'replies', start: start / 1000, length: (end - start) / 1000 }
  }

  call(game: Game, ids: number[], kind: Request, now = performance.now()) {
    if (game.end || !ids.length) return this.clear()
    if (this.active?.urgent && now < this.active.until) return
    const id = representative(ids)
    const rank = voiceRole(id)
    const elapsed = now - this.lastAt
    const repeat = kind === 'single' && id === this.lastId
    if (repeat && elapsed < 390) return
    this.lastId = kind === 'single' ? id : -1
    this.presses = repeat && elapsed < 6000 ? (this.presses + 1) % 5 : 0
    const officer = game.officers[id]
    const pressure = game.front.danger <= 22 || game.officers.some((m) => m.load >= 1.25)
    let key: Cue
    if (rank === 3 && (kind === 'line' || kind === 'back') && (pressure || officer.contact)) {
      key = officer.contact ? 'clash3' : 'move3'
    } else if (kind !== 'single' && kind !== 'group') {
      key = rankCue(kind, rank)
    } else if (ids.some((i) => game.officers[i].contact) || game.front.danger <= 22) {
      key = rankCue('clash', rank)
      this.presses = 0
    } else if (officer.stamina < 35) {
      key = rankCue('tired', rank)
      this.presses = 0
    } else if (kind === 'single' && pressure) {
      this.presses = 0
      key = rankCue('group', rank)
    } else if (kind === 'group' && ids.length > 1) {
      const squad = game.squads[officer.team]
      if (ids.length === game.officers.length) key = 'all'
      else if (ids.length === squad.members.length && ids.every((i) => game.officers[i].team === squad.id))
        key = (['groupA', 'groupB', 'groupC'] as const)[squad.id]
      else key = rankCue('group', rank)
    } else {
      key = [
        'name' + id,
        'second' + rank,
        'third' + rank,
        id === rookieId ? 'crack' : 'fourth' + rank,
        'quip' + id
      ][this.presses] as Cue
    }
    if (this.active?.key === key && this.active.id === id && elapsed < 800) return
    this.lastAt = now
    this.say(id, key, now)
  }

  // A general warning must not mask the one personal exchange in a round.
  watch(game: Game, now = performance.now()) {
    if (game.end) return this.clear()
    const detail = game.rear.detail
    if (!game.paused && detail && detail.phase !== 'approach' && this.lastDetailAt !== detail.since) {
      this.reports.push(detail.phase === 'escort' ? 'intervene' : 'handover')
      this.lastDetailAt = detail.since
    }
    // The simulation can run at 2× while the recorded voices play at 1×.
    if (!game.paused && this.reports.length) {
      if (this.active?.file === 'dispatch' && this.active.until > now) return
      const key = this.reports.shift()!
      const { start, length, words } = dispatchCall({ code: key, tick: game.tick, message: '' })!.clip
      this.lastId = -1
      this.presses = 0
      this.active = { id: -1, key, text: words, until: now + length * 1000, urgent: true, file: 'dispatch', start, length }
      return
    }
    if (this.active && now >= this.active.until) {
      const previous = this.active
      this.active = null
      if (
        !game.paused &&
        previous.urgent &&
        previous.id === rookieId &&
        distance(game.officers[rookieId], game.officers[seniorId]) < 8
      ) {
        return this.say(seniorId, 'rescue', now, true)
      }
    }
    if (game.paused || this.active?.urgent) return
    if (this.active && this.presses && this.lastId === this.active.id && game.officers[this.lastId].contact) {
      this.say(this.lastId, rankCue('clash', voiceRole(this.lastId)), now)
      this.lastId = -1
    }
    const minjae = game.officers[rookieId]
    if (!this.calledForHelp && minjae.contact && minjae.load >= 1.4) {
      this.calledForHelp = this.reported = true
      this.lastId = -1
      return this.say(rookieId, 'clash0', now, true)
    }
    if (this.reported) {
      if (game.officers.every((m) => m.load < 0.8)) this.reported = false
      return
    }
    const rookie = game.officers.find((m) => roster[m.id].rank === '이경' && m.contact && m.load >= 1.4)
    if (!rookie) return
    this.reported = true
    this.lastId = -1
    const chief = game.squads[rookie.team].members.find((m) => 'leader' in roster[m.id])!
    this.say(chief.id, 'gap', now, true)
  }
}
