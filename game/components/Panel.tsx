import { useLayoutEffect, useRef } from 'react'
import type { Campaign, Panel, Settings } from '../campaign'
import { sources } from '../story'
import { goals } from '../hud'
import { Goals } from './Results'

const titles: Record<Panel, string> = {
  guide: '조작법',
  settings: '환경 설정',
  roster: '부대 현황',
  sources: '기록 출처',
  menu: '작전 메뉴'
}
const options: [keyof Settings, string][] = [
  ['sound', '전체 소리'],
  ['speech', '내레이션과 무전 음성'],
  ['auto', '첫 거점 상실과 주요 무전에서 자동 정지'],
  ['flow', '행렬 진행 방향 표시'],
  ['reduced', '조명과 움직임 줄이기']
]

function Guide() {
  return (
    <section id="guide">
      <p>21시 교대 때 두 곳을 지켜. 세 곳을 모두 놓치고 10초가 지나면 작전이 끝나.</p>
      <dl>
        <dt>1 – 4</dt>
        <dd>소대를 골라. 화면의 대원이나 아래 소대 버튼을 눌러도 돼.</dd>
        <dt>A · B · C</dt>
        <dd>거점을 누르면 지원을 나가. 처음엔 4소대가 선택돼 있어. B로 보내면 중앙을 도울 수 있어.</dd>
        <dt>반격</dt>
        <dd>
          지원대가 도착해 앞줄을 받치면 함께 밀어내. 횡단보도 절반 이상에서 3초간 우세하면 확보해. 대원이 모두 떠나면
          바로 뺏겨.
        </dd>
        <dt>R 복귀</dt>
        <dd>조직력이 낮은 소대를 불러들여. 후방에 40명이 돌아오면 초당 5씩 회복해. 0이 되면 강제 복귀해.</dd>
        <dt>Space</dt>
        <dd>멈추거나 재개해. 멈춘 동안 소대별로 마지막 명령 하나를 예약해.</dd>
        <dt>우클릭</dt>
        <dd>도로를 찍거나 끌어서 대열을 직접 그려. 짧게 그으면 두껍게 서. 터치는 빈 곳을 눌러.</dd>
        <dt>F 버스</dt>
        <dd>두 통로 중 한 곳을 막아. 귀가자도 지날 수 없어. 출발 전까지만 취소할 수 있어.</dd>
      </dl>
      <p className="dim">노란 옷 일행은 양옆 출구로 귀가해. M 음소거 · Esc 취소 또는 메뉴.</p>
    </section>
  )
}

function Sources() {
  return (
    <section id="sources">
      <p>
        2008년 미국산 쇠고기 수입을 둘러싼 촛불집회를 배경으로 한 게임이야. 등장인물과 사거리 작전, 다음 날 신문은
        창작이야.
      </p>
      <div id="refs">
        {sources.map(s => (
          <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">
            <span>{s.date}</span>
            {s.outlet}
            <b>{s.title}</b>
            <i>↗</i>
          </a>
        ))}
      </div>
      <p className="dim">
        보도 장면은 당시 기사와 사진을 바탕으로 재구성했어. 내레이션과 무전은 가상 목소리로 녹음했어.
      </p>
    </section>
  )
}

export function Dialog({ client, panel }: { client: Campaign; panel: Panel }) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const { screen, settings } = client.shell.snapshot()
  const { battle } = client
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useLayoutEffect(() => {
    ref.current!.scrollTop = 0
    close.current!.focus({ preventScroll: true })
  }, [panel])
  return (
    <dialog
      id="panel"
      ref={ref}
      aria-labelledby="panelTitle"
      onCancel={e => {
        e.preventDefault()
        client.close()
      }}
    >
      <div className="dialogTitle">
        <h2 id="panelTitle">{titles[panel]}</h2>
        <button id="close" ref={close} aria-label="닫기" onClick={() => client.close()}>
          ×
        </button>
      </div>
      {panel === 'menu' && (
        <section id="menu">
          <button id="back" onClick={() => client.close()} className="primary">
            돌아가기
          </button>
          <button data-panel="guide" onClick={() => client.open('guide')}>
            조작법
          </button>
          <button data-panel="settings" onClick={() => client.open('settings')}>
            환경 설정
          </button>
          <button data-panel="sources" onClick={() => client.open('sources')}>
            기록 출처
          </button>
          <button id="restart" hidden={screen !== 'tactical'} onClick={() => void client.start()}>
            작전 다시 시작
          </button>
          <button className="leave" onClick={() => client.front()}>
            타이틀로
          </button>
        </section>
      )}
      {panel === 'guide' && <Guide />}
      {panel === 'sources' && <Sources />}
      {panel === 'settings' && (
        <section id="settings">
          {options.map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                id={key}
                checked={settings[key]}
                onChange={e => client.configure(key, e.currentTarget.checked)}
              />{' '}
              {label}
            </label>
          ))}
          <button id="save" className="primary" onClick={() => client.close()}>
            확인
          </button>
        </section>
      )}
      {panel === 'roster' && (
        <section id="roster">
          <p>소대당 54명 · 조직력 100 기준</p>
          {battle.hud.snapshot().teams.map(t => (
            <div key={t.id} className={t.org < 40 ? 'no' : ''}>
              <span>
                {t.id + 1}소대　{t.name}
              </span>
              <b>
                {t.status}　{t.org}
              </b>
            </div>
          ))}
          <p>부가 임무</p>
          <Goals {...goals(battle.session.game)} />
        </section>
      )}
    </dialog>
  )
}
