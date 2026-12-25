import type { Signal } from './world'
import type { Voice } from './story'

export type RadioEvent = Signal & { drill?: boolean }
export function distress(lesson: number): RadioEvent {
  return { code: lesson === 1 ? 'tail' : 'isolated', message: '', tick: 0, drill: true }
}

// Times are seconds in the single mono recording, independent of simulation speed.
const take = (unit: number | '지휘관', start: number, end: number, words: string) => {
  const clip: Voice = { file: 'dispatch', start, length: end - start, words }
  return { clip, actor: unit === '지휘관' ? unit : unit ? unit + '소대' : '현장' }
}

const reports = {
  tail: take(1, 0.0, 2.73, '본부, 뒤에 세 명 남았습니다.'),
  westApproach: take(1, 3.03, 4.55, '왼쪽 또 옵니다.'),
  westLost: take(1, 4.85, 8.32, '계단 쪽이 밀립니다. 지원 바랍니다.'),
  westOpen: take(1, 8.62, 10.36, '서쪽 길 열렸습니다.'),
  tired: take(0, 10.66, 13.33, '본부, 여기 교대 좀 부탁합니다.'),
  isolated: take(2, 13.63, 16.09, '본부, 중앙에 네 명 고립됐습니다.'),
  centerApproach: take(2, 16.39, 17.9, '중앙으로 몰립니다.'),
  centerLost: take(2, 18.2, 20.55, '본부, 횡단보도 뚫렸습니다!'),
  centerOpen: take(2, 20.85, 23.22, '됐습니다. 중앙 잡았습니다.'),
  crowded: take(0, 23.52, 26.0, '잠깐, 여기 사람이 끼었습니다.'),
  eastApproach: take(3, 26.3, 28.74, '오른쪽, 출구 쪽입니다.'),
  eastLost: take(3, 29.04, 32.35, '동쪽이 밀립니다. 지원 바랍니다.'),
  eastOpen: take(3, 32.65, 34.39, '동쪽 확보했습니다.'),
  joined: take(0, 34.69, 37.96, '본부, 지원 분대 도착했습니다.'),
  recorded: take(0, 38.26, 40.03, '영상 확보했습니다.'),
  protect: take(0, 40.334, 41.923, '원형으로 보호합니다.'),
  partial: take(0, 42.223, 44.221, '한 명 더 남았습니다!'),
  covered: take(0, 44.521, 46.113, '전원 보호 중입니다!'),
  published: take(0, 46.413, 48.261, '구조 영상 공개됐습니다.'),
  interrupted: take(0, 48.561, 50.663, '영상 촬영이 중단됐습니다.'),
  altercation: take(0, 50.963, 52.769, '중앙에서 밀치고 있습니다!'),
  intervene: take(0, 53.069, 55.582, '대원 두 명, 분리 중입니다.'),
  handover: take(0, 55.882, 59.376, '인계 마쳤습니다. 두 명 복귀합니다.'),
  dispersed: take(0, 59.676, 61.25, '몸싸움 끝났습니다.'),
  mediate: take(0, 61.55, 62.715, '대화 중입니다.'),
  resolved: take(0, 63.015, 65.83, '진정됐습니다. 호송 재개합니다.'),
  incidentPressure: take(0, 66.13, 68.681, '사람이 몰려서 후미가 멈췄습니다.'),
  rescued: take(0, 68.981, 71.01, '네 명 전원 복귀했습니다.'),
  exposed: take('지휘관', 71.31, 72.773, '고립 대원을 보호하라!'),
  collapseRisk: take('지휘관', 73.073, 75.859, '한 곳이라도 즉시 수복하라!')
}

// Only the newest unsent report about the same situation remains relevant.
export type Topic = 'danger' | 'incident' | 'evidence' | 'escort' | 'support'

export function dispatchCall(event: Signal) {
  const i = event.area ?? 1
  const select = (line: keyof typeof reports, priority: number, topic?: Topic) => ({
    line, priority, topic, ...reports[line]
  })
  switch (event.code) {
    case 'approach':
      return select((['westApproach', 'centerApproach', 'eastApproach'] as const)[i], 2)
    case 'loss':
      return select((['westLost', 'centerLost', 'eastLost'] as const)[i], 3)
    case 'secure':
      return select((['westOpen', 'centerOpen', 'eastOpen'] as const)[i], 3)
    case 'fatigue':
      return select('tired', 1)
    case 'crowded':
      return select('crowded', 2)
    case 'joined':
      return select(event.code, 3, 'support')
    case 'recorded':
    case 'published':
    case 'interrupted':
      return select(event.code, 3, 'evidence')
    case 'protect':
    case 'partial':
    case 'covered':
    case 'exposed':
    case 'rescued':
      return select(event.code, 3, 'escort')
    case 'altercation':
    case 'mediate':
    case 'resolved':
    case 'incidentPressure':
    case 'intervene':
    case 'handover':
    case 'dispersed':
      return select(event.code, 3, 'incident')
    case 'collapseRisk':
      return select(event.code, 3, 'danger')
    case 'isolated':
    case 'tail':
      return select(event.code, 3)
    default:
      return null
  }
}
