import { useLayoutEffect, useRef } from 'react'
import type { Campaign, Mode, Panel, Settings } from '../campaign'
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
  ['guidance', '기초 훈련 단계별 안내'],
  ['auto', '작전 중 첫 거점 상실·귀가 시 자동 정지'],
  ['flow', '행렬 진행 방향 표시'],
  ['reduced', '조명과 움직임 줄이기']
]

function Guide({ mode }: { mode: Mode }) {
  const objective = {
    drills: '고립된 대원이 포위되면 결속이 떨어집니다. 결속이 0이 되기 전에 대원들을 감싸고 구호소로 호송하세요.',
    operation:
      '전원을 구조하고 중앙 기록을 공개하세요. 교대 시 거점 두 곳을 확보해야 합니다. 모든 거점을 10초간 잃으면 작전이 종료됩니다.',
    archive: '밤 아홉 시에 거점 두 곳을 확보하세요. 모든 거점을 10초간 잃으면 작전이 종료됩니다.'
  }[mode]
  return (
    <section id="guide">
      <p>{objective}</p>
      <dl>
        <dt>1 – 4</dt>
        <dd>소대를 선택합니다. 숫자패드와 소대 목록도 사용할 수 있습니다.</dd>
        <dt>Shift</dt>
        <dd>Shift를 누른 채 번호 키나 소대를 눌러 선택을 추가·해제하세요. 왼쪽 버튼으로 드래그하면 여러 소대를 선택합니다.</dd>
        <dt>A · B · C</dt>
        <dd>서측·중앙·동측을 지원합니다. 전열이 3초간 우세하면 거점을 확보합니다.</dd>
        <dt>우클릭</dt>
        <dd>횡단보도를 누르면 거점을 지원하고 빈 도로를 누르면 이동합니다. 드래그로 대열의 폭과 방향을 정하세요.</dd>
        {mode !== 'archive' && (
          <>
            <dt>G 원형 보호</dt>
            <dd>고립 대원을 우클릭하세요. 여러 소대를 선택하면 가장 가까운 가용 소대가 보호합니다. 전원 보호 후 구호소를 누르면 함께 이동합니다.</dd>
            <dt>Z · X</dt>
            <dd>서측·동측 구호소로 호송합니다. 길이 막히면 반대편 구호소를 선택하세요.</dd>
            <dt>Q 증원</dt>
            <dd>주목도 +16. 60부터 4초, 80부터 10초 뒤에 출발합니다. 100에 도달하면 경질됩니다.</dd>
            <dt>E · P</dt>
            <dd>중앙에 도착한 소대를 선택해 8초간 채증하세요. 보도 창에서 기록을 공개하면 주목도가 25 내려갑니다.</dd>
            <dt>밀침 발생</dt>
            <dd>
              과밀이 3초간 이어지면 후미가 멈춥니다. 대화에는 대원 1명과 4초가 필요합니다. 분리·체포에는 2명이 투입되고 주목도가 18 오릅니다.
            </dd>
            <dt>행렬 표시</dt>
            <dd>호송로에서 민트색은 양보, 주황색은 강행, 파란색은 우회를 뜻합니다.</dd>
          </>
        )}
        <dt>R · F</dt>
        <dd>후방 복귀 · 버스 배치. 버스가 막은 길은 귀가 행렬도 통과할 수 없습니다.</dd>
        <dt>Space</dt>
        <dd>작전을 정지하거나 재개합니다. 정지 중에 예약한 명령은 Backspace로 취소할 수 있습니다.</dd>
      </dl>
      <p className="dim">M 소리 전환 · Esc 취소 또는 메뉴</p>
    </section>
  )
}

function Sources() {
  return (
    <section id="sources">
      <p>
        이 게임은 2008년 미국산 쇠고기 수입을 둘러싼 촛불집회를 배경으로 합니다. 등장인물과 세종로 사거리 작전, 다음 날 신문은
        창작입니다.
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
        당시 기사와 사진을 참고해 보도 장면을 재구성했습니다. 내레이션과 무전에는 가상 음성을 사용했습니다.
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
          <button id="restart" hidden={screen !== 'tactical'} onClick={() => client.retry()}>
            작전 다시 시작
          </button>
          <button className="leave" onClick={() => client.front()}>
            처음으로
          </button>
        </section>
      )}
      {panel === 'guide' && <Guide mode={client.shell.snapshot().mode} />}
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
