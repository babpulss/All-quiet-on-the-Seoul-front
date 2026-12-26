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
function assessment(g:Game,count:number) {
  const failure=(title:string,reason:string)=>({success:false,title,reason})
  if(g.end==='dismissed')return failure('세종로 현장 지휘관 경질','주목도가 100에 도달해 지휘권을 잃었습니다.')
  if(g.end==='isolated')return failure('중앙 고립 대원 구조 중단','고립 대원의 결속이 무너졌습니다.')
  if(g.end==='collapse')return failure(headline(false,g.turned,g.homes,g.damage),'모든 거점을 잃은 채 10초가 지났습니다.')
  const t=g.training
  if(t?.operation&&t.home<t.total)return failure('교대까지 복귀 못 한 대원들','교대 전에 고립 대원 전원을 구호소로 호송하세요.')
  if(t?.operation&&t.evidence!=='published')return failure('중앙 구조 현장 기록 미공개','교대 전에 중앙 기록을 공개하세요.')
  if(g.end!=='time'||count<2)return failure(headline(false,g.turned,g.homes,g.damage),'교대 시각에 거점 두 곳을 확보하지 못했습니다.')
  return {success:true,title:headline(true,g.turned,g.homes,g.damage),reason:''}
}

export function summary(g:Game){
  const count=g.zones.filter(z=>z.held).length
  const {title,reason,success}=assessment(g,count)
  const shot=(success&&g.damage?g.shots.damage:success&&g.homes===12?g.shots.last:null)??g.shots.end
  if(!shot)throw Error('진행 중인 작전')
  const radio=g.end==='isolated'||g.end==='dismissed'?'':g.end==='collapse'?'collapsed':success&&!g.damage&&g.homes===12?'clear':'handover'
  const recall=!g.turned?'watch':g.homes===12?'all':g.homes?'part':'none'
  return {count,success,shot,radio,recall,title,reason,away:g.turned?g.homes:null,
    goals:[g.injuries===0,!g.broken.some(Boolean),g.squads.every(s=>s.org>=50)]}
}
