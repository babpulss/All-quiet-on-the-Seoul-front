import type { Ref } from 'react'
import type { Campaign, Shell } from '../campaign'

const loading = {
  loading: '작전 자료 불러오는 중…',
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

export function Title({ client, state, panorama, city }: Props) {
  const { screen, status } = state
  return (
    <section id="front" hidden={screen !== 'front'}>
      <img ref={panorama} id="panorama" alt="" />
      <canvas ref={city} id="city" width="1672" height="941" aria-hidden="true"></canvas>
      <div className="opening">
        <div className="date">
          <i></i> 2008. 06. 10 <em></em> 서울 세종로
        </div>
        <h1>
          <span>서울 전선</span>
          <br />
          <span>이상 없다</span>
        </h1>
        <p className="english">ALL QUIET ON THE SEOUL FRONT</p>
        <p className="episode">
          <span>01</span> 잠들지 않는 서울
        </p>
        <div className="start">
          <button
            id="begin"
            className="primary"
            disabled={status !== 'ready'}
            onClick={() => void client.start(true)}
          >
            캠페인 시작 <span>▶</span>
          </button>
          <button id="quick" disabled={status !== 'ready' && status !== 'voice'} onClick={() => void client.start()}>
            바로 지휘
          </button>
        </div>
        <div className="links">
          <button data-panel="guide" onClick={() => client.open('guide')}>
            조작법
          </button>
          <button data-panel="sources" onClick={() => client.open('sources')}>
            기록 출처
          </button>
          <button data-panel="settings" onClick={() => client.open('settings')}>
            환경 설정
          </button>
        </div>
        <div id="load" role="status" hidden={!loading[status]}>
          {loading[status]}
        </div>
      </div>
      <div className="stamp">
        <b>세종로 사거리</b>
        <span>20:53:50</span>
      </div>
    </section>
  )
}
