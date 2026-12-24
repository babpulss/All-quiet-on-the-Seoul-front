import type { Battle } from '../battle'
import { project, width, height } from '../projection'
import { shelter } from '../rescue'
import type { TrainingView } from '../training-view'
import { useView } from './useView'

function Shelter({ battle, t, site }: { battle: Battle; t: TrainingView; site: 0 | 2 }) {
  const gate = shelter(site)
  const p = project(gate.x, gate.y)
  const side = site === 0 ? '서측' : '동측'
  const active = (t.plan ?? t.exit) === site
  const id = 'escort' + site
  const mode = t.plan === site ? '예약' : t.exit === site ? (t.blocked !== null ? '정체' : '이동 중') : ''
  return (
    <button
      id={id}
      className={'shelter' + (active && t.plan === null && t.blocked !== null ? ' severed' : '')}
      style={{ left: (p.x / width) * 100 + '%', top: (p.y / height) * 100 + '%' }}
      title={t.canEscort ? side + ' 구호소로 호송' : t.hint}
      aria-label={side + ' 구호소 · ' + side + ' 호송 ' + mode}
      disabled={!t.canEscort}
      aria-pressed={active}
      data-prompt={t.target === id || t.target === 'escort' || undefined}
      onClick={() => battle.escort(site)}
    >
      <svg viewBox="0 0 26 26" aria-hidden="true">
        <path d="M9 2h8v7h7v8h-7v7H9v-7H2V9h7Z" fill="currentColor" stroke="none" />
      </svg>
      <span>
        {t.canEscort && <kbd>{site === 0 ? 'Z' : 'X'}</kbd>}
        {side}
        {t.canEscort ? ' 호송' : ' 구호소'}
      </span>
      {mode && <small>{mode}</small>}
    </button>
  )
}

export function FieldOrders({ battle }: { battle: Battle }) {
  const { drill: t, phase, busMode } = useView(battle.hud)
  if (!t || busMode) return null
  const group = project(t.centerX + 0.5, t.centerY + 0.5)
  const incident = project(t.incidentX, t.incidentY)
  const recording = t.evidence === 'recording'
  return (
    <nav className="fieldOrders" aria-label="현장 명령">
      {((t.id === 0 && t.exit === null) || t.target === 'protect') && (
        <button
          id="protect"
          data-prompt={t.target === 'protect' || undefined}
          style={{ left: (group.x / width) * 100 + '%', top: ((group.y + 90) / height) * 100 + '%' }}
          title="선택한 소대로 원형 보호"
          onClick={() => battle.protect()}
          onContextMenu={e => {
            e.preventDefault()
            battle.protect()
          }}
        >
          <kbd>G</kbd>
          {t.protect}
        </button>
      )}
      {t.incident === 'open' && (
        <button
          id="intervene"
          disabled={phase !== 'run'}
          data-danger={t.confirm || undefined}
          style={{ left: (incident.x / width) * 100 + '%', top: ((incident.y + 145) / height) * 100 + '%' }}
          onClick={() => battle.intervene()}
        >
          <strong>{t.arrest}</strong>
          <span>주목도 {t.risk}</span>
        </button>
      )}
      <Shelter battle={battle} t={t} site={0} />
      {t.id > 0 && <Shelter battle={battle} t={t} site={2} />}
      {t.id === 3 && (t.evidence === 'open' || recording) && (
        <button
          id="captureEvidence"
          data-prompt={t.target === 'captureEvidence' || undefined}
          disabled={phase === 'pause' || !t.canRecord}
          onClick={() => battle.record()}
          title={t.hint}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 7h4l2-3h6l2 3h4v13H3Z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          <kbd>E</kbd>
          {recording ? t.recorder! + 1 + '소대 채증 ' + (t.recorded / 10).toFixed(1) + ' / 8초' : '중앙 채증'}
          {recording && <i style={{ width: (t.recorded / 80) * 100 + '%' }} />}
        </button>
      )}
    </nav>
  )
}
