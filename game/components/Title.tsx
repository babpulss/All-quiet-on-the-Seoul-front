import type { Ref } from 'react'
import type { Campaign, Shell } from '../campaign'
import { lessons, type Lesson } from '../training'
import { Mute } from './Mute'

const loading = {
  loading: '현장 자료 불러오는 중…',
  voice: '음성 불러오는 중…',
  ready: '',
  error: '작전 자료를 불러올 수 없습니다. 페이지를 새로고침하세요.'
}

type Props = {
  client: Campaign
  state: Shell
  panorama: Ref<HTMLImageElement>
  city: Ref<HTMLCanvasElement>
}

const insignia = [
  'M24 4 41 10v13q0 13-17 21Q7 36 7 23V10ZM24 14v17m-8-8h16',
  'M7 38h8l15-27h11m-7-7 7 7-7 7M7 11h7l4 7m12 13 4 7h7m-6-6 6 6-6 6',
  'M10 13 24 5l14 8M10 23l14-8 14 8M24 27v16m-8-8h16',
  'M5 15h9l4-7h12l4 7h9v24H5ZM33 26a9 9 0 1 1-18 0 9 9 0 1 1 18 0M37 20h1'
]

const modes = [
  ['drills', '기초 훈련'],
  ['operation', '통합 작전'],
  ['archive', '기록 작전']
] as const
const missions = {
  operation: {
    name: '교대 전야',
    skill: '구조 · 보도 대응 · 거점 방어',
    photo: 'cover',
    situation: '중앙에 네 명이 고립됐습니다. 잠시 뒤 노란 옷 일행이 귀가를 시작합니다.',
    objective: '전원을 구하고 기록을 공개하라. 밤 아홉 시에 두 곳을 확보하라'
  },
  archive: {
    name: '세종로 방어선',
    skill: '기존 방어 시나리오',
    photo: 'cover',
    situation: '중앙이 뚫렸습니다. 네 소대와 버스 한 대를 투입할 수 있습니다.',
    objective: '귀갓길을 열어라. 밤 아홉 시에 두 곳을 확보하라'
  }
} as const

export function Title({ client, state, panorama, city }: Props) {
  const { screen, status, lesson: id, settings, mode } = state
  const lesson = mode === 'drills' ? lessons[id] : missions[mode]
  const lit = lesson.photo === 'cover'
  const online = typeof location !== 'undefined' && /^https?:$/.test(location.protocol)
  return (
    <section id="front" hidden={screen !== 'front'} data-still={settings.reduced || undefined}>
      <div className="filmStill" data-photo={lesson.photo}>
        <img ref={panorama} hidden={!lit} id="panorama" alt="" />
        <canvas ref={city} hidden={!lit} id="city" width="1672" height="941" aria-hidden="true" />
        {!lit && <img key={id} src={client.briefingImage(id)} id="reconstruction" alt="" />}
      </div>
      <header className="masthead">
        <h1>
          <svg viewBox="0 0 42 48" aria-hidden="true">
            <path d="M2 0h38v9H2zm0 14h38v9H2zm0 14h38v8L21 48 2 36z" />
          </svg>
          서울 전선 이상 없다
          <small>ALL QUIET ON THE SEOUL FRONT</small>
        </h1>
        <nav aria-label="게임 설정">
          <button onClick={() => client.open('guide')}>조작법</button>
          <button onClick={() => client.open('sources')}>기록 출처</button>
          <button onClick={() => client.open('settings')}>환경 설정</button>
          <Mute client={client} />
        </nav>
      </header>
      <section className="brief" aria-label="현장 브리핑">
        <nav className="modes" aria-label="작전 선택">
          {modes.map(([value, name]) => (
            <button
              key={value}
              id={'mode-' + value}
              aria-pressed={mode === value}
              disabled={status === 'voice'}
              onClick={() => client.selectMode(value)}
            >
              {name}
            </button>
          ))}
          {online && <a href="./rts/" aria-label="끊어진 선 · 분대 RTS">끊어진 선 <span aria-hidden="true">↗</span></a>}
          {online && <a href="./lab/" aria-label="세종로 실험실">실험실 <span aria-hidden="true">↗</span></a>}
        </nav>
        <div key={mode + id} aria-live="polite">
          <div className="trainingNo">
            {mode === 'drills' ? (
              <>
                지휘 훈련 <b>0{id + 1}</b>
              </>
            ) : (
              <b>06:10</b>
            )}
            <i />
            {lesson.skill}
          </div>
          <h2>{lesson.name}</h2>
          <p>{lesson.situation}</p>
          <strong>{lesson.objective}.</strong>
        </div>
        <div className="launchMission">
          <button id="takeCommand" disabled={status !== 'ready'} onClick={() => client.launch()}>
            <svg viewBox="0 0 18 20" aria-hidden="true">
              <path d="M2 1 17 10 2 19Z" stroke="none" fill="currentColor" />
            </svg>
            바로 지휘 <kbd>Enter ↵</kbd>
          </button>
          {mode === 'drills' ? (
            <button
              id="guidance"
              aria-pressed={settings.guidance}
              onClick={() => client.configure('guidance', !settings.guidance)}
            >
              {settings.guidance ? '단계 안내 켜짐' : '자율 지휘 · 안내 꺼짐'}
            </button>
          ) : (
            <button id="withOpening" disabled={status !== 'ready'} onClick={() => client.launch(true)}>
              도입·브리핑부터
            </button>
          )}
        </div>
        {loading[status] && (
          <div className="loading" role="status">
            {loading[status]}
          </div>
        )}
      </section>
      <div className="shotCredit">
        <b>2008. 06. 10</b>서울 세종로 <i /> {lesson.photo === 'memory' ? 'AI 재구성 · 가상 인물' : '화면 재구성'}
      </div>
      {mode === 'drills' ? (
        <nav className="chapters" aria-label="지휘 훈련 선택">
          {lessons.map((item, i) => (
            <button
              id={'course' + i}
              key={item.name}
              aria-pressed={id === i}
              onClick={() => client.selectLesson(i as Lesson)}
            >
              <b>0{i + 1}</b>
              <span>{item.name}</span>
              <small>{item.skill}</small>
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <path d={insignia[i]} />
              </svg>
            </button>
          ))}
        </nav>
      ) : (
        <ol className="schedule">
          <li>
            <time>20:53:50</time>
            {mode === 'operation' ? '고립 대원 구조 · 중앙 채증' : '중앙 지원 요청'}
          </li>
          <li>
            <time>20:57:30</time>노란 옷 일행 12명 귀가
          </li>
          <li>
            <time>21:00:00</time>교대 · 현장 보고
          </li>
        </ol>
      )}
    </section>
  )
}
