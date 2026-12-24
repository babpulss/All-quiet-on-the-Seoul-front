import {type Damage,type Game,type Signal} from './world'
export const pad=(value:number)=>String(value).padStart(2,'0')
export const mmss=(n:number)=>pad(Math.floor(n/60))+':'+pad(Math.floor(n)%60)
export function clock(tick:number){
  const n=20*3600+53*60+50+Math.floor(tick/10)
  return pad(Math.floor(n/3600))+':'+mmss(n%3600)
}
export function firstReport(g:Game){
  for(const e of g.events){
    const report=journalEntry(e)
    if(report)return report
  }
  return ''
}
export function journalEntry(e:Signal){
  if(!['loss','secure','injury','facility','turn'].includes(e.code))return ''
  const title=e.code==='turn'?'귀가 시작':e.message
  return clock(e.tick)+' · '+title
}
export function headline(success:boolean,turned:boolean,away:number,damage:Damage|null) {
  if(!turned)return '세종로 세 구역 통제 중단'
  if(!success)return '세종로 일부 구역 통제 회복 못 해'
  if(damage==='injury')return '세종로 현장서 시민 구호'
  if(damage==='facility')return '사거리 시설 파손 확인'
  return away===12?'인파 엇갈린 세종로, 귀갓길 열렸다':'교대 시각까지 사거리에 남은 사람들'
}
export function summary(g:Game){
  const count=g.zones.filter(z=>z.held).length
  const success=count>=2&&g.end==='time'
  const shot=(success&&g.damage?g.shots.damage:success&&g.homes===12?g.shots.last:null)??g.shots.end
  if(!shot)throw Error('진행 중인 작전')
  const radio=g.end==='collapse'?'collapsed':success&&!g.damage&&g.homes===12?'clear':'handover'
  const recall=!g.turned?'watch':g.homes===12?'all':g.homes?'part':'none'
  return {count,success,shot,radio,recall,title:headline(success,g.turned,g.homes,g.damage),away:g.turned?g.homes:null,
    goals:[g.injuries===0,!g.broken.some(Boolean),g.squads.every(s=>s.org>=50)]}
}
