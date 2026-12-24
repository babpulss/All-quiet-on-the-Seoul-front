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
  ['flow', '행렬 진행 방향 표시'],
  ['reduced', '조명과 움직임 줄이기']
]

function Guide() {
  return (
    <section id="guide">
      <p>고립된 대원을 구호소까지 호송하라. 포위가 계속되면 결속이 떨어진다.</p>
      <dl>
        <dt>1 – 4</dt>
        <dd>소대 선택. 숫자패드와 왼쪽 소대 목록도 사용할 수 있다.</dd>
        <dt>Shift</dt>
        <dd>번호나 소대 클릭으로 추가·해제. 마우스 왼쪽으로 끌어 여러 소대를 선택한다.</dd>
        <dt>A · B · C</dt>
        <dd>서측·중앙·동측 지원. 전열이 3초간 우세하면 거점을 확보한다.</dd>
        <dt>우클릭</dt>
        <dd>횡단보도를 찍으면 지원한다. 빈 도로를 찍으면 이동하고, 끌면 대열의 폭과 방향을 정한다.</dd>
        <dt>G 원형 보호</dt>
        <dd>한 소대로 고립 대원을 우클릭하라. 전원 보호 후 구호소를 누르면 함께 이동한다.</dd>
        <dt>Z · X</dt>
        <dd>지도에서 서측·동측 구호소를 누르면 호송한다. 길이 막히면 반대편 구호소를 눌러라.</dd>
        <dt>Q 증원</dt>
        <dd>주목도 +16. 60부터 4초, 80부터 10초 후 출발한다. 100이면 경질된다.</dd>
        <dt>E · P</dt>
        <dd>중앙에 도착한 소대 하나를 골라 현장에서 8초간 채증하고 보도 창에서 공개하라. 주목도가 25 내려간다.</dd>
        <dt>분리·체포</dt>
        <dd>04에서 밀침이 발생하면 선택할 수 있다. 대원 2명이 빠지고 주목도가 18 오른다. 개입 없이도 전원 복귀가 가능하다.</dd>
        <dt>R · F</dt>
        <dd>후방 복귀 · 버스 정차 위치 선택</dd>
        <dt>Space</dt>
        <dd>정지·재개. 정지 중 명령 예약, Backspace로 취소.</dd>
      </dl>
      <p className="dim">M 소리 전환 · Esc 취소 또는 메뉴</p>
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
        {sources.map((s) => (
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
      onCancel={(e) => {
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
          <button id="restart" hidden={screen !== 'tactical'} onClick={() => client.retry()}>
            작전 다시 시작
          </button>
          <button className="leave" onClick={() => client.front()}>
            훈련 목록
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
                onChange={(e) => client.configure(key, e.currentTarget.checked)}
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
          {battle.hud.snapshot().teams.map((t) => (
            <div key={t.id} className={t.org < 40 ? 'no' : ''}>
              <span>
                {t.id + 1}소대　{t.name}
              </span>
              <b>
                {t.status}　{t.org}
              </b>
            </div>
          ))}
          {!battle.session.game.training && (
            <>
              <p>부가 임무</p>
              <Goals {...goals(battle.session.game)} />
            </>
          )}
        </section>
      )}
    </dialog>
  )
}
