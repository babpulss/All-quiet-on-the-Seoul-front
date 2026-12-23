import {button,node,sayText,press,visible} from './dom'
import {clock,mmss,summary} from './outcome'
import {areas,endTick,type Game,type Squad,type Signal} from './world'
import type {Session} from './controller'
import type {Focus} from './scene'
import {reason} from './sim'
import {voice,speaker} from './story'
import {voiceForRadio} from './sound'

const name=(i:number)=>i===3?'기동':'방패'
const seconds=(ticks:number)=>Math.ceil(ticks/10)+'초'
const levels=(value:boolean)=>value?'yes':'no'
function row(a:string,b:string,cls=''){
  return '<div class="'+cls+'"><span>'+a+'</span><b>'+b+'</b></div>'
}
function goals(g:Game){
  const num=g.broken.filter(Boolean).length,org=Math.floor(Math.min(...g.squads.map(s=>s.org)))
  return row('시민 부상',g.injuries+'건 / 목표 0건','line '+levels(g.injuries===0))+
    row('시설 파손',num+'곳 / 목표 0곳',levels(!num))+
    row('전 소대 조직력 50 이상','최저 '+org,levels(org>=50))
}
function state(s:Squad,tick:number){
  if(s.rally)return '재정렬 '+seconds(s.rally-tick)
  if(s.advance)return '전진 '+seconds(s.advance-tick)
  if(s.blocked)return '진입 막힘'
  if(s.rest)return s.moving?'복귀 중':s.org<100?'재정비':'대기'
  if(s.moving)return '이동 '+s.arrived+'/54'
  if(s.contact)return '대치 중'
  if(s.ready>tick)return '전개 중'
  return s.id===3?'대기':'경계'
}
function queue(c:Session,i:number){
  const q=c.pending[i],a=q.action??c.after[i]
  if(!q.move&&!a)return ''
  return [q.move?.kind==='place'?'배치':q.move?'복귀':'',a?.kind==='rally'?'재정렬':a?'전진':''].filter(Boolean).join(' → ')
}
export function roster(g:Game){
  node('roster').innerHTML='<p>소대당 54명 · 조직력 100 기준</p>'+
    g.squads.map(s=>row((s.id+1)+'소대　'+name(s.id),state(s,g.tick)+'　'+Math.floor(s.org),s.org<40?'no':'')).join('')+
    '<p>부가 임무</p>'+goals(g)
}
export function showLog(g:Game){
  const result=summary(g)
  const complete=result.success
  node('photoCopy').append(node('paper'))
  sayText('outcome',complete?'임무 완수':g.end==='collapse'?'작전 조기 종료':'임무 미완')
  const site=g.zones.map((z,i)=>'<b class="'+levels(z.held)+'">'+areas[i].id+' '+(z.held?'확보':'상실')+'</b>').join('')
  const event=g.firstEvent
  node('details').innerHTML=row(clock(g.tick)+' 종료',result.count+' / 3곳 확보')+'<div>'+site+'</div>'+
    goals(g)+(result.away===null?'':row('귀가 완료',result.away+' / 12명','line'))+
    (event?'<p>첫 상황　'+clock(event.tick)+'　'+event.message+'</p>':'')+
    (!complete?'<p>'+(g.end==='collapse'?'세 곳을 모두 잃고 10초가 지났어.':'교대 시각에 두 곳을 확보하지 못했어.')+'</p>':'')
  node('log').scrollTop=0
}
export function makeButtons(){
  node('areas').innerHTML=areas.map((a,i)=>'<button id="area'+i+'" title="'+a.name+' 확대"><b>'+a.id+'</b><span>'+a.name+'</span><small></small><i></i></button>').join('')
  node('teams').innerHTML=[0,1,2,3].map(i=>'<button id="team'+i+'"><kbd>'+(i+1)+'</kbd>'+name(i)+'<span></span><small></small><i><u></u></i></button>').join('')
}
function textIn(parent:HTMLElement,tag:string,text:string){
  const el=parent.querySelector(tag)!
  if(el.textContent!==text)el.textContent=text
}
function squadCard(c:Session,s:Squad,selected:number){
  const i=s.id,key='team'+i,card=button(key),pending=queue(c,i)
  const org=Math.floor(s.org)
  press(key,i===selected)
  textIn(card,'span',String(org))
  card.querySelector('span')!.classList.toggle('low',org<40)
  card.querySelector('u')!.style.width=org+'%'
  textIn(card,'small',pending?pending+' 예약':state(s,c.game.tick))
}
const busCaption=(c:Session)=>{
  const b=c.game.bus
  if(c.busPlan>=0)return '예약 취소'
  if(b.stopped)return '정차 완료'
  if(b.waiting)return b.used?'진입 대기':'대기 취소'
  if(b.used)return '진입 중'
  if(b.slot>=0)return '취소 '+seconds(b.launch-c.game.tick)
  return '1대 대기'
}
function orders(c:Session,f:Focus){
  const {game:g}=c,i=f.selected,s=g.squads[i]
  for(const kind of ['rally','advance'] as const){
    const cool=(kind==='rally'?s.nextQ:s.nextE)-g.tick
    const b=button(kind)
    b.disabled=!!reason(g,{kind,squad:i})
    const desc=cool>0?seconds(cool):kind==='rally'?'조직력 +25':'조직력 −20'
    textIn(b,'small',desc)
    press(kind,(c.pending[i].action??c.after[i])?.kind===kind)
  }
  press('rest',c.pending[i].move?.kind==='rest'||s.rest)
  press('bus',f.busMode||c.busPlan>=0)
  textIn(button('bus'),'small',busCaption(c))
  button('bus').disabled=g.bus.used
  button('undo').disabled=!queue(c,i)
  visible('busChoose',f.busMode)
}
export function updateHUD(c:Session,f:Focus){
  const {game:g,phase}=c,plan=phase==='plan',running=phase==='run',t=g.tick
  sayText('now',clock(t))
  sayText('remain',mmss(Math.ceil((endTick-t)/10)))
  node('remain').classList.toggle('warn',endTick-t<=100)
  sayText('speed',c.speed+'×');press('speed',c.speed===2)
  for(const [i,z] of g.zones.entries()){
    const id='area'+i,b=button(id)
    b.classList.toggle('lost',!z.held)
    textIn(b,'small',z.held?'확보':'상실')
    b.querySelector('i')!.style.width=z.progress/30*100+'%'
    b.title=areas[i].name+' 확대 · 대원 '+z.police+'명 / 북행 '+z.north+'명'
  }
  for(const s of g.squads)squadCard(c,s,f.selected)
  orders(c,f)
  sayText('risk',g.lost?'전 구역 상실  ·  종료까지 '+((100-g.lost)/10).toFixed(1)+'초':'전 구역 10초 상실 시 종료')
  node('risk').classList.toggle('warn',g.lost>0)
  visible('home',g.turned)
  if(g.turned)sayText('home','귀가 완료 '+g.homes+' / 12명')
  sayText('state',plan?'배치 검토':running?'':c.notice?'자동 정지':'일시정지')
  visible('repeat',plan)
  textIn(button('play'),'span',plan?'작전 개시':running?'일시정지':'재개')
  button('play').classList.toggle('running',running)
  press('lines',f.flow)
  const q=queue(c,f.selected)
  const team=(f.selected+1)+'소대'
  const tap=matchMedia('(pointer:coarse)').matches
  const normal=tap?'빈 곳을 눌러 배치 · 끌어서 대열 조정':plan?'거점 이름 또는 도로 우클릭 · 끌어서 대열 조정':'우클릭 배치 · 끌어서 대열 조정 · Space 정지'
  const hint=f.busMode?'버스 1대 · 출발 전까지 취소 가능':
    q?team+'  ·  '+q+' 예약'+(c.after[f.selected]||!c.pending[f.selected].move?'':'  ·  '+(plan?'개시':'재개')+'하면 이동'):
    team+'  ·  '+(phase==='pause'?'이동과 행동 예약 가능  ·  Space 재개':normal)
  sayText('tip',hint)
}
export function radioText(e:Signal){
  const name=voiceForRadio(e)?.line
  if(!name)return e.message
  const intro=['fatigue','rally','crowded'].includes(e.code)?e.message.split('  ·  ')[0]:speaker(name)
  return intro+'  /  '+voice[name].words
}
