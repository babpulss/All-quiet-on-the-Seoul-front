import { useLayoutEffect, useRef } from 'react'
import { isFilm, type Campaign } from './campaign'
import { useView } from './components/useView'
import { Debrief } from './components/Training'
import { FieldHeader, Platoons, Radio } from './components/FieldCommand'
import { Title } from './components/Title'
import { Battlefield, Advisory } from './components/Battlefield'
import { CommandBar, Header } from './components/CommandBar'
import { Briefing } from './components/Briefing'
import { Results } from './components/Results'
import { Dialog } from './components/Panel'

export function App({ client }: { client: Campaign }) {
  const field = useRef<HTMLCanvasElement>(null)
  const city = useRef<HTMLCanvasElement>(null)
  const panorama = useRef<HTMLImageElement>(null)
  const state = useView(client.shell)
  const { screen, panel } = state
  const tactical = screen === 'tactical'
  const film = isFilm(screen)
  const debrief = screen === 'debrief'
  const training = !!client.battle.session.game.training

  useLayoutEffect(() => client.attach(field.current!, city.current!, panorama.current!), [client])
  return (
    <>
      <Title client={client} state={state} city={city} panorama={panorama} />
      <section
        id="theatre"
        hidden={!tactical && !film && !debrief}
        className={debrief ? 'tactical reporting' : tactical ? (training ? 'tactical training' : 'tactical') : ''}
        data-film={film ? screen : undefined}
      >
        {tactical && (training ? <FieldHeader client={client} /> : <Header client={client} />)}
        {tactical && training && <Platoons client={client} />}
        <div id="frame">
          <Battlefield field={field} battle={client.battle} active={tactical} />
          {tactical && (training ? <Radio battle={client.battle} /> : <Advisory battle={client.battle} />)}
          {debrief && <Debrief client={client} />}
          {film && <Briefing client={client} />}
        </div>
        {tactical && !training && <CommandBar client={client} />}
      </section>
      {screen === 'log' && client.film.sheet && <Results client={client} {...client.film.sheet} />}
      {panel && <Dialog client={client} panel={panel} />}
    </>
  )
}
