import {Sprites,type Files} from '../art/units/sprites'
import {readPicture} from '../art/units/media'
import {Sound,soundscape,voiceForRadio} from './sound'
import {button,node,checkbox,showPage,visible,sayText} from './dom'
import {Film} from './film'
import {sources,chapter,type Reel} from './story'
import {areas,gaps,position,clamp,type Signal,type Point} from './world'
import {createSession,clearPlan,issue,update,pause,play} from './controller'
import {fitCamera,viewPoint,worldPoint,X,Y,aim,markPosition} from './projection'
import {type Command} from './sim'
import {Scene,type Focus,type Pictures} from './scene'
import {makeButtons,updateHUD,radioText,showLog,roster} from './hud'

const files=JSON.parse(node('assets').textContent!) as Files
const field=node<HTMLCanvasElement>('field'),panel=node<HTMLDialogElement>('panel')
const sound=new Sound(files)
const focus:Focus={selected:3,preview:null,busMode:false,hoverGap:-1,flow:true}
let screen:'front'|'film'|'tactical'|'log'='front'
let scene:Scene,film:Film
let session=createSession()
let camera=fitCamera(1)
let lastCamera=camera
let eventIndex=0,transition=0,ordered=false,stamp=0
let dirty=true,hudDirty=true
let toast='',toastUntil=0,radioUntil=0,importance=0
let drag:{start:Point,anchor:Point,mode:'pan'|'line',id:number}|null=null
let resumedFrom:'film'|'game'|null=null
let lastTime=0
const showPanelName:Record<string,string>={guide:'조작법',settings:'환경 설정',roster:'부대 현황',sources:'기록 출처',menu:'작전 메뉴'}
const screenReader=document.querySelectorAll<HTMLButtonElement>('.mute')
const switchSound=(on:boolean)=>{
  sound.mute(!on)
  checkbox('sound').checked=on
  const wave=on?'M15 8Q19 12 15 16M18 5Q25 12 18 19':'M16 9l6 6M16 15l6-6'
  for(const btn of screenReader){
    btn.setAttribute('aria-label',on?'소리 끄기':'소리 켜기')
    btn.innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3ZM'+wave.slice(1)+'"/></svg>'
  }
}
function setFlow(value:boolean){
  focus.flow=value;checkbox('flow').checked=value;invalidate()
}
function invalidate(){dirty=true;hudDirty=true}
function resetTimer(){lastTime=performance.now()}
function cancelPointer(){
  if(drag&&field.hasPointerCapture(drag.id))field.releasePointerCapture(drag.id)
  drag=null;focus.preview=null;focus.busMode=false;focus.hoverGap=-1
  invalidate()
}
function clean(){
  cancelPointer()
  sound.reset()
  toast='';toastUntil=0;radioUntil=0;importance=0;transition=0
  for(const id of ['radio','notice','film','record','photoOverlay'])visible(id,false)
  resumedFrom=null;panel.close()
  resetTimer()
}
function front(){
  clean();screen='front';showPage('front')
  node('imageSlot').replaceChildren()
  session=createSession(checkbox('auto').checked)
  void sound.effect('evening',.3,1.6,28.8,true)
}
function startGame(opening=false){
  session=createSession(checkbox('auto').checked)
  eventIndex=0;ordered=false;focus.selected=3
  camera=fitCamera(1);node('imageSlot').replaceChildren()
  sound.unlock()
  sound.prepare(['memo','command','one','two','three','plaza','squelch','gear','evening'])
  if(opening){
    sound.prepare(['archive','rally','bus','steps','stage'])
    beginFilm('opening')
  }else planning()
}
function beginFilm(reel:Reel){
  clean();screen='film'
  film.reduced=checkbox('reduced').checked
  film.start(reel,session.game)
}
function next(){
  if(screen!=='film')return
  const stop=chapter(film.reel)
  if(stop==='brief'){beginFilm('brief');return}
  if(stop==='plan'){planning();return}
  clean();screen='log'
  showPage('log');showLog(session.game)
}
function planning(){
  clean();screen='tactical'
  showPage('theatre')
  node('theatre').className='tactical'
  delete node('theatre').dataset.film
  void sound.effect('evening',.26,1.6,28.8,true)
  invalidate()
}
function halt(){
  if(session.phase!=='run')return
  pause(session)
  sound.suspend(true)
  transition=0;invalidate()
}
function toggle(){
  if(screen==='film'){film.toggle();resetTimer();return}
  if(screen!=='tactical')return
  if(session.phase==='run'){halt();return}
  cancelPointer()
  if(session.phase==='plan'){
    sound.reset()
    sound.listen(camera)
    sound.prepare(['steps','stage','rally','bus','orders'])
    void sound.effect('plaza',.39,1.2,34,true)
    void sound.effect('steps',soundscape(camera).steps,0,6.9,true)
    transition=checkbox('reduced').checked?0:460
    ordered=session.pending.some(q=>!!q.move)
  }
  toast='';toastUntil=0
  sound.suspend(false)
  play(session);resetTimer();invalidate()
}
function openPanel(id:string){
  if(!panel.open){
    cancelPointer()
    if(screen==='film'&&!film.paused){film.toggle();resumedFrom='film'}
    if(screen==='tactical'&&session.phase==='run'){halt();resumedFrom='game'}
  }
  for(const key of Object.keys(showPanelName))visible(key,key===id)
  if(id==='roster')roster(session.game)
  visible('restart',screen==='tactical')
  sayText('panelTitle',showPanelName[id])
  if(!panel.open)panel.showModal()
  panel.scrollTop=0;button('close').focus({preventScroll:true})
}
function closePanel(){
  panel.close()
  if(resumedFrom)toggle()
  resumedFrom=null
}
function lostFocus(){
  resumedFrom=null
  if(screen==='film'&&!film.paused)film.toggle()
  if(screen==='tactical'){
    cancelPointer()
    if(session.phase==='run')halt()
  }
  sound.suspend(true)
  resetTimer()
}
function toastFor(message:string,ms=2200){
  toast=message;toastUntil=performance.now()+ms
  invalidate()
}
function send(command:Command){
  const error=issue(session,command)
  if(error){toastFor(error);return}
  cancelPointer()
  if(command.kind==='place'||command.kind==='rest'){
    if(session.phase==='run')ordered=true
    const action=command.kind==='place'?'이동':'복귀'
    toastFor((command.squad+1)+'소대  ·  '+action+(session.phase==='run'?' 지시':' 예약'),1100)
  }else if(command.kind==='bus'||command.kind==='cancelBus'){
    toastFor(command.kind==='bus'?session.phase==='run'?'지원 버스  ·  2초 뒤 출발':'지원 버스 예약':'지원 버스 취소')
  }else if(session.phase!=='run')toastFor((command.squad+1)+'소대  ·  '+(command.kind==='rally'?'재정렬':'전진')+' 예약')
  invalidate()
}
function chooseBus(){
  if(session.game.bus.used){toastFor('지원 버스가 이미 출발했어');return}
  if(session.busPlan>=0||session.game.bus.slot>=0){send({kind:'cancelBus'});return}
  if(focus.busMode){cancelPointer();return}
  focus.busMode=true;focus.preview=null;invalidate()
}
function pick(i:number){cancelPointer();focus.selected=i;toast='';invalidate()}
function clearOrders(){
  clearPlan(session,focus.selected);cancelPointer();toastFor((focus.selected+1)+'소대 예약 취소',1300)
}
function radio(e:Signal,now:number){
  sound.radio(e,session.speed)
  const priority=voiceForRadio(e)?.priority??(e.code==='final'?4:
    ['loss','secure','retreat','injury','facility','firstHome','allHome'].includes(e.code)?3:
    e.code==='wave'?2:1)
  if(now<radioUntil&&priority<importance)return
  importance=priority
  sayText('radio',radioText(e))
  radioUntil=now+(e.code==='turn'?4700:priority>1?3200:2000)
}
function notify(now:number){
  const g=session.game
  let note=''
  if(session.phase==='plan')note='중앙 횡단보도 상실  ·  서쪽과 동쪽은 버티고 있어'
  if(session.phase==='run'&&g.tick>=80&&g.tick<180&&!ordered)note='4소대를 선택하고 도로 위를 우클릭해 봐'
  if(session.notice==='turn')note='흰 화살촉은 귀가 행렬  ·  양옆 출구로 가는 길을 확인해'
  if(session.notice==='loss'){
    const e=g.events.find(e=>e.code==='loss')!
    note=e.message+'  ·  빈 곳에 소대를 배치한 뒤 재개해'
  }
  if(now<toastUntil&&toast)note=toast
  visible('notice',!!note&&!focus.busMode)
  sayText('notice',note)
  visible('radio',!focus.busMode&&now<radioUntil)
}
function draw(now:number){
  const dt=clamp(now-lastTime,0,200)
  lastTime=now
  if(screen==='film'&&film.tick(dt))next()
  if(screen==='tactical'){
    if(camera!==lastCamera){sound.listen(camera);lastCamera=camera}
    const g=session.game,prior=g.tick
    const running=session.phase==='run'
    if(running){
      update(session,dt)
      transition=Math.max(0,transition-dt)
      while(eventIndex<g.events.length)radio(g.events[eventIndex++],now)
    }
    if(session.phase==='finished'){beginFilm('end')}
    else{
      if(hudDirty||prior!==g.tick){updateHUD(session,focus);hudDirty=false}
      if(dirty||running||stamp<toastUntil||stamp<radioUntil)notify(now)
      if(dirty||running){scene.battle(session,camera,focus,transition/460);dirty=false}
    }
  }
  stamp=now
  requestAnimationFrame(draw)
}

function zoom(factor:number,x=960,y=480){
  const point=worldPoint(camera,x,y)
  const scale=clamp(camera.zoom*factor,1,3)
  camera=fitCamera(scale,X(point.x)-(x-960)/scale,Y(point.y)-(y-480)/scale)
  dirty=true
}
function locate(i:number){
  const area=areas[i]
  camera=fitCamera(Math.max(1.8,camera.zoom),X(area.x),Y(area.y))
  dirty=true
}
function resetView(){camera=fitCamera(1);dirty=true}
function screenPoint(e:MouseEvent){
  const rect=field.getBoundingClientRect()
  return {x:(e.clientX-rect.left)*1920/rect.width,y:(e.clientY-rect.top)*960/rect.height}
}
function cursor(p:Point){return worldPoint(camera,p.x,p.y)}
function hit(pt:Point){
  const g=session.game
  let selected=-1,best=Infinity
  function test(team:number,x:number,y:number,w:number,h:number){
    const d=((pt.x-x)/w)**2+((pt.y-y)/h)**2
    if(d<=1&&d<best){best=d;selected=team}
  }
  for(const s of g.squads){
    const plan=session.phase==='plan'
    const spot=markPosition(g,s.id,plan)
    test(s.id,960+(spot.x-camera.x)*camera.zoom,480+(spot.y-camera.y)*camera.zoom,42*camera.zoom,29*camera.zoom)
    for(const p of s.members){
      const q=position(p,g.tick+session.elapsed/100)
      const screen=viewPoint(camera,q.x,q.y)
      test(s.id,screen.x,screen.y-(plan?0:14)*camera.zoom,15*camera.zoom,(plan?11:22)*camera.zoom)
    }
  }
  return selected
}
function slot(point:Point){
  return gaps.findIndex(x=>Math.abs(point.x-x)<=5&&point.y>20&&point.y<=40)
}
function pointer(e:PointerEvent){
  if(screen!=='tactical'||panel.open)return
  const pos=screenPoint(e),p=cursor(pos)
  if(e.type==='pointerdown'){
    if(drag||!e.isPrimary||e.button>2)return
    e.preventDefault()
    const pan=e.button===1||e.shiftKey
    if(!pan&&focus.busMode){
      const gap=slot(p)
      if(gap<0)toastFor('점선 안을 누르거나 아래에서 위치를 골라 줘')
      else send({kind:'bus',slot:gap})
      return
    }
    if(e.button===0&&!pan){
      const team=hit(pos)
      if(team>=0){pick(team);return}
      if(e.pointerType==='mouse')return
    }
    field.setPointerCapture(e.pointerId)
    drag={start:p,anchor:pos,id:e.pointerId,mode:pan?'pan':'line'}
  }
  if(!drag){
    if(!focus.busMode)return
    const gap=slot(p)
    if(gap!==focus.hoverGap){focus.hoverGap=gap;dirty=true}
    return
  }
  if(e.pointerId!==drag.id)return
  if(drag.mode==='pan'){
    camera=fitCamera(camera.zoom,camera.x-(pos.x-drag.anchor.x)/camera.zoom,
      camera.y-(pos.y-drag.anchor.y)/camera.zoom)
    drag.anchor=pos
  }else focus.preview=aim(drag.start,p,session.game.squads[focus.selected].line.angle,session.phase==='plan')
  dirty=true
  if(e.type==='pointerup'){
    const line=focus.preview
    cancelPointer()
    if(line)send({kind:'place',squad:focus.selected,line})
  }
}
function wireField(){
  field.oncontextmenu=e=>e.preventDefault()
  field.onpointerdown=pointer;field.onpointermove=pointer;field.onpointerup=pointer
  field.onpointercancel=cancelPointer
  field.onlostpointercapture=e=>{if(drag?.id===e.pointerId)cancelPointer()}
  field.addEventListener('wheel',e=>{
    if(screen!=='tactical'||drag)return
    e.preventDefault()
    const p=screenPoint(e)
    zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?26:1),-240,240)*.0027),p.x,p.y)
  },{passive:false})
  button('plus').onclick=()=>zoom(1.35)
  button('minus').onclick=()=>zoom(1/1.35)
  button('reset').onclick=resetView
  for(let i=0;i<3;i++)button('area'+i).onclick=()=>locate(i)
  for(let i=0;i<4;i++)button('team'+i).onclick=()=>pick(i)
  for(const kind of ['rally','advance','rest'] as const)button(kind).onclick=()=>send({kind,squad:focus.selected})
  button('bus').onclick=chooseBus
  button('west').onclick=()=>send({kind:'bus',slot:0})
  button('east').onclick=()=>send({kind:'bus',slot:1})
  button('drop').onclick=cancelPointer
  button('lines').onclick=()=>setFlow(!focus.flow)
  button('speed').onclick=()=>{session.speed=session.speed===1?2:1;invalidate()}
  button('undo').onclick=clearOrders
  button('repeat').onclick=()=>beginFilm('brief')
  button('play').onclick=toggle
}
function keyboard(e:KeyboardEvent){
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||panel.open||e.isComposing)return
  if(e.code==='KeyM'){switchSound(sound.muted);return}
  if(e.code==='Escape'){
    e.preventDefault()
    if(drag||focus.busMode){cancelPointer();return}
    if(screen==='tactical'||screen==='film')openPanel('menu')
    return
  }
  if(e.code==='Space'&&(screen==='film'||screen==='tactical')){
    e.preventDefault()
    toggle();return
  }
  if(e.code==='Enter'&&!(e.target instanceof HTMLButtonElement)){
    if(screen==='film')next()
    else if(screen==='front'&&!button('begin').disabled)startGame(true)
    else if(screen==='tactical'&&session.phase!=='run')toggle()
    return
  }
  if(screen!=='tactical')return
  if(/^Digit[1-4]$/.test(e.code)){pick(Number(e.code.slice(-1))-1);return}
  if(e.code==='KeyZ'){resetView();return}
  if(e.code==='KeyF'){chooseBus();return}
  if(e.code==='Backspace'){e.preventDefault();clearOrders();return}
  const cmd=({KeyQ:'rally',KeyE:'advance',KeyR:'rest'} as const)[e.code as 'KeyQ'|'KeyE'|'KeyR']
  if(cmd)send({kind:cmd,squad:focus.selected})
}

function setup(){
  makeButtons();wireField()
  checkbox('reduced').checked=matchMedia('(prefers-reduced-motion: reduce)').matches
  switchSound(true)
  button('begin').onclick=()=>startGame(true)
  button('quick').onclick=()=>startGame()
  button('restart').onclick=()=>startGame()
  button('retry').onclick=()=>startGame()
  for(const b of document.querySelectorAll<HTMLButtonElement>('.leave'))b.onclick=front
  for(const b of document.querySelectorAll<HTMLButtonElement>('[data-panel]'))b.onclick=()=>openPanel(b.dataset.panel!)
  for(const b of screenReader)b.onclick=()=>switchSound(sound.muted)
  for(const id of ['close','save','back'])button(id).onclick=closePanel
  checkbox('flow').onchange=()=>setFlow(checkbox('flow').checked)
  checkbox('auto').onchange=()=>{session.auto=checkbox('auto').checked}
  checkbox('sound').onchange=()=>switchSound(checkbox('sound').checked)
  checkbox('reduced').onchange=()=>{if(film)film.reduced=checkbox('reduced').checked}
  button('skip').onclick=next
  button('filmPause').onclick=toggle
  panel.oncancel=e=>{e.preventDefault();closePanel()}
  node('refs').innerHTML=sources.map(s=>'<a href="'+s.url+'" target="_blank" rel="noopener noreferrer"><span>'+s.date+'</span>'+s.outlet+'<b>'+s.title+'</b><i>↗</i></a>').join('')
  node<HTMLAnchorElement>('mbc').href=sources[5].url
  window.addEventListener('keydown',keyboard)
  window.addEventListener('blur',lostFocus)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)lostFocus()})
  window.addEventListener('focus',()=>{
    if(screen==='front'||screen==='log'||screen==='tactical'&&session.phase==='plan')sound.suspend(false)
  })
  window.addEventListener('resize',()=>{invalidate();film?.resize()})
  document.addEventListener('pointerdown',()=>sound.unlock(),{capture:true})
  document.addEventListener('keydown',()=>sound.unlock(),{capture:true})
}
async function load(){
  setup()
  const sprites=new Sprites(Object.fromEntries(Object.entries(files).filter(([k])=>/-(idle|move|act)$/.test(k))))
  const art:Pictures={}
  await Promise.all([
    sprites.load(),
    ...['cover','night','tv','history','memory'].map(async id=>{
      art[id]=await readPicture(files[id],id==='cover'?node<HTMLImageElement>('panorama'):undefined)
    })
  ])
  sprites.makeWardrobe()
  scene=new Scene(field,art,sprites)
  film=new Film(scene,sound,art)
  visible('load',false)
  button('quick').disabled=button('begin').disabled=false
  const mac=window as Window&{webkit?:{messageHandlers?:{seoulFrontDidStart?:{postMessage:(body:string)=>void}}}}
  mac.webkit?.messageHandlers?.seoulFrontDidStart?.postMessage("pilot")
  requestAnimationFrame(draw)
}
load().catch(error=>{
  console.error(error)
  sayText('load','작전 자료를 열 수 없어. 새로고침해 줘.')
  visible('load',true)
})
