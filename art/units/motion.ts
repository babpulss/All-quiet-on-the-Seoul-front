import type {Motion} from './catalog'
const tau=Math.PI*2
function ease(t:number,a:number,b:number){
  const x=Math.min(1,Math.max(0,(t-a)/(b-a)))
  return x*x*(3-2*x)
}
export function gait(t:number) {
  const p=t-Math.floor(t)
  // A 1.2 m cycle. The planted boot recedes at precisely the root's walking speed.
  if(p<=.5)return {travel:30-120*p,height:0,roll:0}
  const q=(p-.5)*2
  return {travel:-30+60*ease(q,0,1),height:14*Math.sin(Math.PI*q)**1.25,roll:-.55*Math.sin(tau*q)*Math.sin(Math.PI*q)}
}
export function pose(id:string,clip:Motion,phase:number) {
  const t = Math.min(1, Math.max(0,phase))
  const act=clip==='act', move=clip==='move'
  const beat=Math.sin(t*tau), sway=Math.cos(t*tau)
  const action=act?ease(t,0,.32)*(1-ease(t,.71,1)):0
  const breath=move?0:Math.sin(t*tau)
  const turn=id==='yellow'&&act?Math.PI*ease(t,.42,1):0
  const collect=id==='yellow'&&act?ease(t,.03,.4):0
  const signal=(id==='chief'||id==='chant'||id==='lead'||id==='march'||id==='candle')?action:0
  const shield=id==='mobile'?(act?ease(t,.06,.94):move?0:1):id==='shield'?(act?ease(t,.05,.8):move?.7:1):0
  const bend=id==='medic'?action:0
  const look=act&&id==='yellow'?Math.sin(Math.PI*ease(t,.29,.94))*.98:
    id==='lead'?-action*1.4:move?.045*beat:.17*beat
  const bob=move?2.9*Math.sin(t*tau*2-Math.PI/2):breath*1.1
  // Set the back foot, absorb the first blow, then shift weight on to
  // the forward knee. These are anatomical offsets in cm and radians.
  const stance=clip==='brace'?ease(t,.02,.35):0
  const hit=stance*ease(t,.37,.64),extend=hit*ease(t,.64,.98)
  const drop=stance*15+hit*11-extend*15
  const lean=stance*.28-hit*.32+extend*.46
  const reach=stance*3-hit*7+extend*16
  return {stance,drop,lean,reach,t,action,move,act,beat,sway,breath,turn,collect,signal,shield,bend,look,bob}
}
export type Pose = ReturnType<typeof pose>
