import { memo, useLayoutEffect, useRef, type Ref, type PointerEvent } from 'react'
import type { Battle } from '../battle'
import type { Site } from '../hud'
import { areas } from '../world'
import { sitePosition, markerBand, pin } from '../projection'
import { pointer } from '../pointer'
import { FieldOrders } from './FieldOrders'
import { useView } from './useView'

type TargetProps = { battle: Battle; site: Site; selected: string; help: boolean; marker?: Ref<HTMLButtonElement> }

const Target = memo(function Target({ battle, site, selected, help, marker }: TargetProps) {
  const i = site.id,
    area = areas[i],
    p = battle.session.game.training ? pin(i) : sitePosition(i)
  const hover = (id: number) => {
    battle.focus.hoverArea = id
    battle.dirty = true
  }
  const classes = [!site.held && 'lost', help && 'help', site.threat && 'threat', site.push && 'push']
  return (
    <button
      ref={marker}
      id={'area' + i}
      style={{ left: p.x / 19.2 + '%', top: p.y / 9.6 + '%' }}
      className={classes.filter(Boolean).join(' ')}
      title={selected + '소대 → ' + area.name + ' 지원 · 방패 ' + site.police + '열 / 행렬 ' + site.north + '열'}
      onClick={() => battle.deploy(i)}
      onContextMenu={(e) => {
        e.preventDefault()
        battle.deploy(i)
      }}
      onPointerEnter={() => hover(i)}
      onPointerLeave={() => hover(-1)}
    >
      <b>{area.id}</b>
      <span>{area.name}</span>
      <small>{site.held ? '확보' : '상실'}</small>
      <i style={{ width: (site.progress / 30) * 100 + '%' }} />
      <em>{site.display}</em>
    </button>
  )
})

export function Sites({ battle }: { battle: Battle }) {
  const { phase, selection, group, sites, drill } = useView(battle.hud)
  const control = useRef<HTMLButtonElement>(null)
  const layer = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    function measure() {
      const height = layer.current!.clientHeight
      battle.focus.band = markerBand(height, control.current!.offsetHeight, innerWidth <= 1100 || height < 520)
      battle.dirty = true
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [battle])
  return (
    <nav ref={layer} id="areas" className="hud" aria-label="지원할 거점">
      {sites.map((s) => (
        <Target
          key={s.id}
          site={s}
          battle={battle}
          selected={(group ?? [selection]).map((id) => id + 1).join('·')}
          marker={s.id === 1 ? control : undefined}
          help={drill ? drill.target === 'area' + s.id : phase === 'plan' && s.id === 1 && selection === 3}
        />
      ))}
    </nav>
  )
}

export function Advisory({ battle }: { battle: Battle }) {
  const { home, state, busMode } = useView(battle.hud)
  const { notice, radio } = useView(battle.messages)
  return (
    <>
      <div id="home" className="hud" hidden={!home}>
        {home}
      </div>
      <div className="hud" id="state">
        {state}
      </div>
      <div className="hud" id="advisory">
        <div id="radio" role="status" hidden={!radio}>
          {radio}
        </div>
        <div id="notice" hidden={!notice}>
          {notice}
        </div>
        <div id="busChoose" hidden={!busMode}>
          <b>정차 위치</b>
          <button id="west" onClick={() => battle.send({ kind: 'bus', slot: 0 })}>
            A – B 사이
          </button>
          <button id="east" onClick={() => battle.send({ kind: 'bus', slot: 1 })}>
            B – C 사이
          </button>
          <button id="drop" onClick={() => battle.cancelPointer()}>
            취소
          </button>
        </div>
      </div>
    </>
  )
}

export function Battlefield({
  battle,
  field,
  active
}: {
  battle: Battle
  field: Ref<HTMLCanvasElement>
  active: boolean
}) {
  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    if (active) pointer(battle, e)
  }
  return (
    <div id="viewport">
      <canvas
        id="field"
        ref={field}
        width="1920"
        height="960"
        aria-label="세종로 사거리 전체 조감"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={point}
        onPointerMove={point}
        onPointerLeave={() => {
          if (!battle.drag && battle.focus.hoverArea >= 0) {
            battle.focus.hoverArea = -1
            battle.dirty = true
          }
        }}
        onPointerUp={point}
        onPointerCancel={() => battle.cancelPointer()}
        onLostPointerCapture={(e) => {
          if (battle.drag?.id === e.pointerId) battle.cancelPointer()
        }}
      />
      {active && <Sites battle={battle} />}
      {active && <FieldOrders battle={battle} />}
    </div>
  )
}
