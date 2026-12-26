import { useLayoutEffect, useRef } from 'react'
import type { Campaign } from '../campaign'
import { sources } from '../story'
import { Paper } from './Results'
import { Mute } from './Mute'
import { useView } from './useView'

export function Briefing({ client }: { client: Campaign }) {
  const { film } = client
  const v = useView(film.view)
  const progress = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    film.progress = progress.current
    film.tick(0)
    return () => {
      film.progress = null
    }
  }, [film])
  return (
    <>
      {film.sheet && (
        <div id="photoOverlay" hidden={v.part !== 'paper' && v.part !== 'recall'}>
          <Paper {...film.sheet} />
        </div>
      )}
      <div id="record" hidden={v.part !== 'record'}>
        <div>
          <span>실제 기록</span>
          <p>
            2008년 6월 10일 서울의 대규모 촛불집회는
            <br />
            전반적으로 비폭력 속에 마무리됐습니다.
          </p>
          <a id="mbc" href={sources[5].url} rel="noopener noreferrer" target="_blank">
            MBC 뉴스데스크 · 2008. 06. 11. ↗
          </a>
        </div>
      </div>
      <div id="film">
        <div id="filmHead">
          <span id="filmName">{v.name}</span>
          <Mute client={client} />
          <button id="filmPause" onClick={() => client.toggle()}>
            {v.paused ? '재개' : '일시정지'}
          </button>
          <button id="skip" onClick={() => client.next()}>
            {v.skip}
          </button>
        </div>
        <div id="slug" hidden={!v.date}>
          <span id="archiveDate">{v.date}</span>
          <strong id="archiveTitle">{v.title}</strong>
        </div>
        <div id="slate" hidden={v.art !== 'title'}>
          <b>서울 전선 이상 없다</b>
          <small>ALL QUIET ON THE SEOUL FRONT</small>
        </div>
        <div id="paused" hidden={!v.paused}>
          일시정지
        </div>
        <div id="subtitles" hidden={!v.words} aria-live="polite">
          <span id="speaker">{v.speaker}</span>
          <span id="words">{v.words}</span>
        </div>
        <span id="credit">{v.credit}</span>
        <div id="seek">
          <i ref={progress} />
        </div>
      </div>
    </>
  )
}
