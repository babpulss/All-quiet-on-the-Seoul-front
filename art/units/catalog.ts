export const directions = ['N','NE','E','SE','S','SW','W','NW'] as const
export const clips = ['idle','move','act'] as const
export type Clip = typeof clips[number]
// The game drives these poses by contact phase. The guide can scrub the same cells.
export type Motion=Clip|'brace'
const formations=['shield','mobile','lead','candle']
export function motions(id:string):readonly Motion[]{
  return formations.includes(id)?[...clips,'brace']:clips
}
export const frames = 12
export const braceMs=1300
export type Unit = {
  id:string, name:string, police:boolean, vehicle:boolean, tag:string, description:string,
  ms:Record<Clip,number>, labels:Record<Clip,string>, w:number,h:number, ax:number,ay:number
}
const rows: [string,string,string,string,string,number,number][] = [
  ['shield','방패소대','1 · 2 · 3소대','방패를 맞물린다. 팔을 내리고 나란히 서는 순간 틈이 닫힌다.','방패 결속',1200,1600],
  ['mobile','기동소대','4소대 · 예비대','작은 방패를 옆에 붙여 이동한다. 멈춘 뒤 1초에 걸쳐 앞으로 돌린다.','대열 전개',1000,1000],
  ['chief','지휘관','소대별 1명','확성기를 들어 구령을 내린다. 대열을 다시 세우는 데 3초가 걸린다.','재정렬 구령',1200,3000],
  ['bus','전경버스','공용 1대','차체가 멈추고 제동등이 켜진다. 정차한 자리는 양쪽 모두 지나갈 수 없다.','제동',1200,1700],
  ['water','살수차','지원 후보','높은 물탱크와 지붕 위 장치로 구분한다. 첫 임무의 지원 차량은 전경버스 한 대다.','장치 회전',1450,2800],
  ['medic','의무대','구호 인계','가방을 내리고 몸을 낮춘다. 의무대가 인계받은 뒤에도 부상 기록은 남는다.','구호',1100,2500],
  ['candle','일반 참가자','대기 · 관망','촛불이 흔들리면 반대 손으로 불을 가린다. 관망 중에도 한 사람의 자리를 차지한다.','촛불 가리기',1380,2200],
  ['march','행진대','북행','기수가 먼저 어깨를 돌린다. 발을 옮긴 뒤에야 깃발 끝이 따라온다.','깃발 신호',1200,1800],
  ['chant','구호 선창자','첫 행렬 3명','손확성기를 입가에 대고 반대 손을 치켜든다. 가까운 쪽에서부터 화답한다.','구호 선창',1240,2100],
  ['lead','적극 행동대','중앙 선두 12명','먼저 걷다가 뒤를 돌아본다. 손짓을 하고 뒤에 있는 사람을 기다린다.','뒤돌아보기',1080,2100],
  ['yellow','문화제 참가자','북쪽 합창 12명','노래가 잦아든다. 종이컵을 포개고 돌아서면 열한 사람이 뒤를 따른다.','귀가 전환',1370,2400],
  ['broadcast','방송차량','무대 옆','연단의 스피커가 울리고 표시등이 바뀐다. 현장에서는 무대 옆에 고정된다.','현장 방송',1400,2400]
]
export const units:Unit[]=rows.map(([id,name,tag,description,action,move,act],i)=>{
  const vehicle=['bus','water','broadcast'].includes(id)
  return {id,name,tag,description,police:i<6,vehicle,
    ms:{idle:2400,move,act},labels:{idle:vehicle?'정차':'대기',move:vehicle?'주행':'보행',act:action},
    ...(vehicle?{w:192,h:160,ax:96,ay:98}:id==='march'?{w:96,h:112,ax:48,ay:96}:{w:80,h:96,ax:40,ay:80})}
})
const byId = new Map(units.map(unit=>[unit.id,unit]))
export function lookup(id:string):Unit {
  const u=byId.get(id)
  if(!u) throw new Error('알 수 없는 역할 '+id)
  return u
}
export function sample(ms:number,duration:number) {
  return Math.floor(((ms%duration+duration)%duration)*frames/duration)
}
