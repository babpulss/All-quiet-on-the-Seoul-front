import {previewFit} from './layout'
import {units, motions, frames, braceMs, type Clip, type Motion} from './catalog'
import {Sprites} from './sprites'
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const sprites=new Sprites(JSON.parse($('assets').textContent!))
const scene=$<HTMLCanvasElement>('view'),g=scene.getContext('2d')!
const slider=$<HTMLInputElement>('frame'),speed=$<HTMLSelectElement>('speed')
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
let role=units[0],direction=3,clip:Motion='act',mode='single'
let ms=0,duration=0,total=12,running=!reduced.matches,prev=0
const compass=['북','북동','동','남동','남','남서','서','북서']
const bg=document.createElement('canvas')
bg.width=800;bg.height=440
function road(){
  const b=bg.getContext('2d')!
  const grad=b.createLinearGradient(0,0,600,500)
  grad.addColorStop(0,'#131d2a');grad.addColorStop(.63,'#354256');grad.addColorStop(1,'#242939')
  b.fillStyle=grad;b.fillRect(0,0,800,440)
  let s=11
  const rand=()=>((s=Math.imul(16807,s)>>>0)/4294967296)
  for(let j=0;j<20000;j++){
    b.fillStyle=j%2?'#c6d9e609':'#000a190e'
    b.fillRect(Math.floor(rand()*800),Math.floor(rand()*440),Math.ceil(rand()*5),2)
  }
  b.save();b.translate(0,315);b.transform(1,-.09,.55,1,0,0)
  b.fillStyle='#c6d3db24'
  for(let i=-4;i<9;i++)b.fillRect(i*160,0,84,5)
  for(let i=-12;i<9;i++)b.fillRect(80,i*34,126,14)
  b.fillStyle='#ffd56438';b.fillRect(-100,116,1060,4);b.fillRect(-100,126,1060,4)
  b.restore()
  const warm=b.createRadialGradient(160,240,0,160,240,330)
  warm.addColorStop(0,'#ed972e35');warm.addColorStop(1,'#dd7e1300')
  b.fillStyle=warm;b.fillRect(0,0,800,440)
}
function paint(){
  const single=mode==='single'
  const f=Math.min(total-1,Math.floor(ms/duration*total))
  g.imageSmoothingEnabled=false
  g.drawImage(bg,0,0)
  if(single){
    const {scale,y}=previewFit(role)
    const x=role.vehicle?408:431
    g.strokeStyle='#dfecf561';g.setLineDash([5,6]);g.beginPath()
    g.ellipse(x,y,role.vehicle?298:154,role.vehicle?146:70,0,0,7);g.stroke();g.setLineDash([])
    const frame=Math.min(frames-1, f)
    sprites.draw(g,role.id,clip,direction,ms,x,y,scale,{frame})
  } else if(mode==='compare'){
    const far=ms>=4750, t=far?ms-4750:ms, distance=far?12:3
    g.textAlign='center';g.font='bold 21px Pretendard,sans-serif'
    for(let i=0;i<2;i++){
      const id=i?'mobile':'shield',walk=1000*distance/(i?1.2:1), ready=walk+1000*i
      const x=218+i*365
      const end=Math.min(1,t/walk)
      g.fillStyle='#ffc950aa';g.fillRect(x-133,312,266,3)
      for(let k=-2;k<=2;k++)sprites.draw(g,id,t<walk?'move':t<ready?'act':'idle',4,t<walk?t:t-walk,x+k*51,315-(1-end)*(far?175:76),1.98)
      g.fillStyle=t>=ready?'#ffd367':'#eef3ed'
      g.fillText((i?'기동  ':'방패  ')+(t<walk?'이동 중':t<ready?'준비 중':ready/1000+'초'),x,373)
    }
    g.fillStyle='#fff0ce';g.fillText(far?'먼 거리':'가까운 거리',684,58)
  } else {
    const actors=[]
    for(let i=0;i<12;i++){
      const elapsed=ms-i*180
      const startX=400+(i%6-2.5)*48
      const y=184+Math.floor(i/6)*51
      const dx=Math.max(0,elapsed-2400)
      const id=i===0?'yellow':i%2?'candle':'lead'
      const stage:Clip=elapsed>2400?'move':elapsed<0?'idle':i===0?'act':'idle'
      const dir=elapsed<0?0:i===0&&elapsed<=2400?0:dx>1600?5:Math.min(4,Math.floor(elapsed/500))
      actors.push({x:startX-Math.max(0,dx-1600)*.108,y:y+Math.min(dx,1600)*.054+Math.max(0,dx-1600)*.032,id,stage,dir,elapsed,dx})
    }
    for(const a of actors.sort((a,b)=>a.y-b.y)){
      sprites.draw(g,a.id,a.stage,a.dir,a.dx>0?a.dx:Math.max(0,a.elapsed),a.x,a.y,1.65)
    }
  }
  slider.value=String(f)
  $('count').textContent=String(f+1).padStart(2,'0')+' / '+total+'　'+(ms/1000).toFixed(2)+' s'
}
function toggle(on:boolean){
  running=on;prev=performance.now()
  $('play').textContent=on?'Ⅱ':'▶'
  $('play').setAttribute('aria-label',on?'일시정지':'재생')
}
function change(reset=true){
  const single=mode==='single',cmp=mode==='compare'
  if(reset)ms=0
  const clips=motions(role.id)
  if(!clips.includes(clip))clip='act'
  const label=(c:Motion)=>c==='brace'?'충돌':role.labels[c]
  duration=single?(clip==='brace'?braceMs:role.ms[clip]):cmp?18250:7950
  total=single?frames:Math.round(duration*.024)
  slider.max=String(total-1)
  $('name').textContent=single?role.name:cmp?'먼저 줄을 펴는 소대':'돌아선 사람들'
  $('tag').textContent=single?role.tag:cmp?'방패소대 · 기동소대':'03:40  /  세종로'
  const note=clip!=='brace'?role.description:role.police?'뒷발을 고정하고 무릎으로 충격을 받는다. 앞줄이 함께 일어서며 방패를 민다.':'밀려드는 힘에 상체가 뒤로 젖혀지고, 앞발로 버티며 중심을 되찾는다.'
  $('note').textContent=single?note:cmp?'가까운 길은 방패소대가 0.5초, 먼 길은 기동소대가 1초 앞선다. 기동소대는 멈춘 뒤 방패를 돌릴 시간이 필요하다.':'노란 바람막이가 먼저 돌아선다. 열한 명이 뒤따르고 마지막 사람은 한 박자 늦게 방향을 바꾼다.'
  document.querySelector<HTMLElement>('.rotate')!.hidden=!single
  $('actions').hidden=!single
  $('facing').textContent=compass[direction]
  for(const el of document.querySelectorAll<HTMLElement>('[data-mode]'))el.setAttribute('aria-pressed',String(mode===el.dataset.mode))
  for(const el of document.querySelectorAll<HTMLElement>('[data-unit]'))el.setAttribute('aria-pressed',String(single&&el.dataset.unit===role.id))
  $('actions').replaceChildren(...clips.map(c=>{
    const b=document.createElement('button')
    b.textContent=label(c);b.setAttribute('aria-pressed',String(c===clip))
    b.onclick=()=>{clip=c;change();($('actions').children[clips.indexOf(c)] as HTMLElement).focus()}
    return b
  }))
  scene.setAttribute('aria-label',$('name').textContent+' '+(single?label(clip)+' '+compass[direction]+'쪽':'비교 장면'))
  paint()
}
function rotate(n:number){
  if(mode!=='single')return
  direction=(direction+n+8)%8;change(false)
}
function run(time:number){
  if(running&&!document.hidden){
    ms=(ms+Math.min(80,Math.max(0,time-prev))*Number(speed.value))%duration
    paint()
  }
  prev=time;requestAnimationFrame(run)
}
async function init(){
  road();g.drawImage(bg,0,0)
  $('name').textContent='불러오는 중'
  await sprites.load()
  for(const u of units){
    const b=document.createElement('button'),tile=document.createElement('canvas')
    tile.width=132;tile.height=92
    const ctx=tile.getContext('2d')!;ctx.imageSmoothingEnabled=false
    sprites.draw(ctx,u.id,'idle',3,180,67,u.vehicle?61:83,u.vehicle?.82:u.id==='march'?1.1:1.38)
    b.dataset.unit=u.id;b.append(tile,document.createTextNode(u.name))
    b.onclick=()=>{role=u;mode='single';change()}
    $(u.police?'police':'people').append(b)
  }
  for(const el of document.querySelectorAll<HTMLButtonElement>('[data-mode]'))el.onclick=()=>{mode=el.dataset.mode!;change()}
  $('left').onclick=()=>rotate(-1);$('right').onclick=()=>rotate(1)
  $('play').onclick=()=>toggle(!running)
  slider.oninput=()=>{toggle(false);ms=duration*(Number(slider.value)+.0001)/total;paint()}
  window.addEventListener('keydown',e=>{
    if(e.target instanceof HTMLSelectElement||e.altKey||e.ctrlKey||e.metaKey)return
    // Space on an already selected clip pauses it instead of resetting
    // the first frame. Other focused buttons keep native activation.
    const unselected=e.target instanceof HTMLButtonElement&&e.target.getAttribute('aria-pressed')!=='true'
    if(e.code==='Space'&&!unselected){
      e.preventDefault()
      if(!e.repeat)toggle(!running)
      return
    }
    if(e.target===slider)return
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();rotate(e.code==='ArrowLeft'?-1:1)}
  })
  reduced.addEventListener('change',()=>{if(reduced.matches)toggle(false)})
  document.addEventListener('visibilitychange',()=>{prev=performance.now()})
  toggle(running);change();requestAnimationFrame(run)
}
init().catch(()=>{$('name').textContent='그림을 불러올 수 없어';$('note').textContent='도감 파일을 다시 열어 줘.'})
