import { useLayoutEffect, useRef } from 'react'
import type { Campaign } from '../campaign'
import type { operationReport } from '../hud'
import { areas } from '../world'

type Report = ReturnType<typeof operationReport>
type Sheet = { report: Report; image?: HTMLCanvasElement }

export function Paper({ report, image }: Sheet) {
  const photo = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (image) photo.current!.getContext('2d')!.drawImage(image, 0, 0)
  }, [image])
  return (
    <article id="paper">
      <div className="mast">
        <b>가상 보도</b>
        <span>2008년 6월 11일 아침</span>
      </div>
      <h2 id="headline">{report.title}</h2>
      <figure id="imageSlot">{image && <canvas ref={photo} width={image.width} height={image.height} />}</figure>
      <div className="caption">
        <span id="capture">촬영 {report.capture}</span>
        <span>세종로 사거리</span>
      </div>
      <p id="tally">{report.tally}</p>
    </article>
  )
}

const level = (ok: boolean) => (ok ? 'yes' : 'no')

export function Goals({ injuries, broken, minOrg }: Report['goals']) {
  return (
    <>
      <div className={'line ' + level(!injuries)}>
        <span>시민 부상</span>
        <b>{injuries}건 / 목표 0건</b>
      </div>
      <div className={level(!broken)}>
        <span>시설 파손</span>
        <b>{broken}곳 / 목표 0곳</b>
      </div>
      <div className={level(minOrg >= 50)}>
        <span>전 소대 조직력 50 이상</span>
        <b>최저 {minOrg}</b>
      </div>
    </>
  )
}

export function Results({ report, image, client }: Sheet & { client: Campaign }) {
  return (
    <section id="log">
      <div id="report">
        <div id="photoCopy">
          <Paper report={report} image={image} />
        </div>
        <article className="result">
          <div className="date">
            <i /> 작전일지 <em /> 2008. 06. 10
          </div>
          <h2 id="outcome">{report.outcome}</h2>
          <div id="details">
            <div>
              <span>{report.endedAt} 종료</span>
              <b>{report.count} / 3곳 확보</b>
            </div>
            <div>
              {report.held.map((held, i) => (
                <b key={i} className={level(held)}>
                  {areas[i].id} {held ? '확보' : '상실'}
                </b>
              ))}
            </div>
            {report.first && (
              <div>
                <span>첫 보고</span>
                <b>{report.first}</b>
              </div>
            )}
            {report.rescue && (
              <div>
                <span>구조 · 보도</span>
                <b>{report.rescue}</b>
              </div>
            )}
            {report.incident && (
              <div>
                <span>밀침 대응</span>
                <b>{report.incident}</b>
              </div>
            )}
            <Goals {...report.goals} />
            {report.away !== null && (
              <div className="line">
                <span>귀가 완료</span>
                <b>{report.away} / 12명</b>
              </div>
            )}
            <div>
              <span>일제 반격</span>
              <b>{report.counters}</b>
            </div>
            {report.reason && <p>{report.reason}</p>}
          </div>
          <div id="buttons">
            <button id="retry" onClick={() => client.retry()} className="primary">
              재도전
            </button>
            <button data-panel="sources" onClick={() => client.open('sources')}>
              기록 출처
            </button>
            <button className="leave" onClick={() => client.front()}>
              처음으로
            </button>
          </div>
        </article>
      </div>
    </section>
  )
}
