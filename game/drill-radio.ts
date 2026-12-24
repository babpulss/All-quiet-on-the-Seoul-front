import type { Signal } from './world'
import type { Voice } from './story'

export type RadioEvent = Signal & { drill?: boolean }
export function distress(lesson: number): RadioEvent {
  return { code: lesson === 1 ? 'tail' : 'isolated', message: '', tick: 0, drill: true }
}

// Times are seconds in the single mono recording, independent of simulation speed.
const take = (unit: number, start: number, end: number, words: string) => {
  const clip: Voice = { file: 'dispatch', start, length: end - start, words }
  return { clip, actor: unit ? unit + '소대' : '현장' }
}

const reports = {
  tail: take(1, 0.0, 2.46, '본부, 뒤에 세 명 남았습니다.'),
  westApproach: take(1, 2.46, 3.85, '왼쪽 또 옵니다.'),
  westLost: take(1, 3.85, 6.48, '계단 쪽이 밀립니다. 지원 바랍니다.'),
  westOpen: take(1, 6.48, 8.31, '서쪽 길 열렸습니다.'),
  tired: take(0, 8.31, 10.97, '본부, 여기 교대 좀 부탁합니다.'),
  isolated: take(2, 10.97, 13.51, '본부, 중앙에 네 명 고립됐습니다.'),
  centerApproach: take(2, 13.51, 15.1, '중앙으로 몰립니다.'),
  centerLost: take(2, 15.1, 17.88, '본부, 횡단보도 뚫렸습니다!'),
  centerOpen: take(2, 17.88, 20.24, '됐습니다. 중앙 잡았습니다.'),
  crowded: take(0, 20.24, 22.53, '잠깐, 여기 사람이 끼었습니다.'),
  eastApproach: take(3, 22.53, 24.59, '오른쪽, 출구 쪽입니다.'),
  eastLost: take(3, 24.59, 27.55, '동쪽이 밀립니다. 지원 바랍니다.'),
  eastOpen: take(3, 27.55, 29.37, '동쪽 확보했습니다.'),
  joined: take(0, 29.37, 31.9, '본부, 지원 분대 도착했습니다.'),
  recorded: take(0, 31.9, 33.75, '영상 확보했습니다.')
}

export function dispatchCall(event: Signal) {
  const i = event.area ?? 1
  const select = (line: keyof typeof reports, priority: number) => ({ line, priority, ...reports[line] })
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
    case 'recorded':
    case 'isolated':
    case 'tail':
      return select(event.code, 3)
    default:
      return null
  }
}
