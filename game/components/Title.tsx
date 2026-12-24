import type { Ref } from 'react'
import type { Campaign, Shell } from '../campaign'
import { lessons, type Lesson } from '../training'
import { Mute } from './Mute'

const loading = {
  loading: '현장 자료 불러오는 중…',
  voice: '음성 불러오는 중…',
  ready: '',
  error: '작전 자료를 열 수 없어. 새로고침해 줘.'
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

export function Title({ client, state, panorama, city }: Props) {
  const { screen, status, lesson: id, settings } = state
  const lesson = lessons[id]
  const lit = lesson.photo === 'cover'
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
        <div key={id} aria-live="polite">
          <div className="trainingNo">
            지휘 훈련 <b>0{id + 1}</b>
            <i />
            {lesson.skill}
          </div>
          <h2>{lesson.name}</h2>
          <p>{lesson.situation}</p>
          <strong>{lesson.objective}.</strong>
        </div>
        <button id="takeCommand" disabled={status !== 'ready'} onClick={() => client.train(id)}>
          <svg viewBox="0 0 18 20" aria-hidden="true">
            <path d="M2 1 17 10 2 19Z" stroke="none" fill="currentColor" />
          </svg>
          바로 지휘 <kbd>Enter ↵</kbd>
        </button>
        {loading[status] && (
          <div className="loading" role="status">
            {loading[status]}
          </div>
        )}
      </section>
      <div className="shotCredit">
        <b>2008. 06. 10</b>서울 세종로 <i /> 화면 재구성
      </div>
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
    </section>
  )
}
