import { memo, useLayoutEffect, useRef } from 'react'
import type { Campaign } from '../campaign'
import type { Team } from '../hud'

const SquadCard = memo(function SquadCard({
  client,
  team,
  selected,
  suggested
}: {
  client: Campaign
  team: Team
  selected: boolean
  suggested: boolean
}) {
  const portrait = useRef<HTMLCanvasElement>(null)
  const { id, org, push, label, title, name } = team
  useLayoutEffect(() => {
    const ctx = portrait.current!.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    const role = id === 3 ? 'mobile' : 'shield'
    client.sprites.draw(ctx, role, id === 1 ? 'brace' : 'idle', id === 2 ? 5 : 3, 0, 39, id === 1 ? 140 : 153, 2.6, {
      shadow: false,
      frame: id === 1 ? 4 : id * 2
    })
  }, [client, id])
  return (
    <button
      id={'team' + id}
      aria-pressed={selected}
      title={title}
      data-prompt={suggested || undefined}
      onClick={e => client.battle.pick(id, e.shiftKey)}
      className={[org < 40 && 'low', push && 'push'].filter(Boolean).join(' ')}
    >
      <canvas ref={portrait} aria-hidden="true" width="80" height="86" />
      <b>
        <kbd>{id + 1}</kbd> {name}
      </b>
      <span>{org}</span>
      <small>{label}</small>
      {team.support && <em>{team.support}</em>}
      <i>
        <u style={{ width: org + '%' }} />
      </i>
    </button>
  )
})

export const SquadPanel = memo(function SquadPanel({
  client,
  teams,
  selection,
  group,
  target
}: {
  client: Campaign
  teams: Team[]
  selection: number
  group?: number[]
  target?: string
}) {
  return (
    <nav id="teams" aria-label="소대">
      {teams.map(team => (
        <SquadCard
          key={team.id}
          client={client}
          team={team}
          suggested={target === 'team' + team.id}
          selected={group ? group.includes(team.id) : selection === team.id}
        />
      ))}
    </nav>
  )
})
