import {Sprites} from '../art/units/sprites'
import {lookup,type Motion} from '../art/units/catalog'
import {landscape,chart,fill,line,label,surface,type Paint} from './ground'
import {X,Y,camera,project} from './projection'
import {coach,nightStreet} from './city'
import {broadcast,areas,clamp,col,row,position,turnTick,type Game,type Shot,type Bus,type Agent} from './world'
import {routes,overlay,shieldArc,type Focus} from './markers'
import {Street} from './street'
import {Backdrop} from './backdrop'
import {briefTime} from './story'
import type {Session} from './controller'

type Row={person:Agent,x:number,y:number,scale:number,standing:boolean}
export type {Focus} from './markers'
export type Pictures=Record<string,HTMLImageElement>
function arrow(c:Paint,x:number,y:number,x1:number,y1:number,color:string,w=3,dashed=true){
  const rad=Math.atan2(y1-y,x1-x)
  c.save()
  if(dashed)c.setLineDash([12,9])
  line(c,x,y,x1,y1,color,w);c.setLineDash([])
  for(const side of [-1,1])line(c,x1,y1,x1-16*Math.cos(rad+side*.54),y1-16*Math.sin(rad+side*.54),color,w)
  c.restore()
}
const siteMarks=[briefTime.sites,briefTime.center,briefTime.east]
const squadMarks=[...siteMarks.map(t=>t+.2),briefTime.fourth]
function mapSymbols(c:Paint,time:number){
  const accent='#145960',red='#9c4126'
  if(time<briefTime.sites)return
  const reporting=time>=briefTime.report
  for(const [idx,a] of areas.entries()){
    const at=siteMarks[idx]
    if(time<at)continue
    const xx=X(a.x),y=Y(a.y),lost=idx===1&&reporting,tint=lost?red:accent
    c.beginPath();c.strokeStyle=tint;c.lineWidth=4
    c.ellipse(xx,y,144,54,idx===0?-.05:.04,0,Math.PI*2*clamp((time-at)*1.8,0,1));c.stroke()
    if(lost){
      c.save();c.clip()
      for(let j=-10;j<=10;j++)line(c,xx-43+j*23,y+65,xx+43+j*23,y-65,red+'80',5)
      c.restore()
    }
    const nameY=y
    fill(c,xx-103,nameY-26,206,52,tint)
    label(c,a.id+'  '+a.name,xx,nameY,25,'#fff8dd')
    if(time>=briefTime.reserve){
      label(c,lost?'상실':'확보',xx,nameY-88,23,tint)
      arrow(c,xx,y+276,xx+10,y+90,red,5)
    }
  }
  if(time>=briefTime.support){
    arrow(c,530,Y(37),763,Y(37),accent)
    arrow(c,1370,Y(37),1132,Y(37),accent)
  }
  if(time>=squadMarks[0]){
    for(let i=0;i<4;i++){
      if(time<squadMarks[i])continue
      const x=X([23,60,97,32][i])
      const y=Y([35,reporting?30:35,35,16][i])+(i===3?0:52)
      const tint='#193951'
      fill(c,x-65,y-3,130,7,tint)
      fill(c,x-26,y,52,34,tint)
      label(c,String(i+1),x,y+16,24,'#fff4dc')
      if(i===3)label(c,'예비대',x,y-34,22,tint)
      if(i===1&&reporting)label(c,'조직력 60',x,y+60,22,red)
    }
    if(time>=briefTime.support&&!reporting)label(c,'남쪽에서 오는 행렬',X(41),732,25,red)
  }
  if(time>=briefTime.objective&&!reporting){
    c.save();c.translate(1460,760);c.rotate(-.065);c.strokeStyle=red;c.lineWidth=5;c.strokeRect(-223,-76,446,152)
    fill(c,-220,-73,440,146,'#eae0c4ee')
    label(c,'21시  /  3곳 중 2곳 확보',0,-21,31,red)
    label(c,'전 구역 10초 상실 시 종료',0,30,24,red)
    c.restore()
  }
}
export class Scene{
  private bg:HTMLCanvasElement
  private city?:HTMLCanvasElement
  private paper=chart()
  private street=new Street()
  private backdrop=new Backdrop()
  private clipping=surface(350,226)
  private g:Paint
  private sprites:Sprites
  constructor(canvas:HTMLCanvasElement,pictures:Pictures,sprites:Sprites){
    this.g=canvas.getContext('2d')!;this.sprites=sprites
    this.bg=landscape(pictures.night)
    const t=this.clipping.getContext('2d')!,pic=pictures.cover
    fill(t,0,0,350,226,'#f8f4e4')
    t.save()
    t.filter='grayscale(100%) contrast(105%)'
    t.drawImage(pic,pic.width*.383,pic.height*.009,pic.width*.26,pic.height*.345,9,9,332,174)
    t.restore()
    label(t,'세종로 북단   /   현장 재구성',175,202,18,'#393930')
  }
  briefing(t:number,reduced=false){
    const c=this.g
    c.save();c.imageSmoothingEnabled=true
    const zoom=reduced?1:1+Math.max(0,1-t/8)*.27
    c.translate(960,480);c.scale(zoom,zoom);c.translate(-960,-480)
    c.drawImage(this.paper,0,0)
    // Align the marks with the four spoken instructions on the map.
    mapSymbols(c,t)
    if(t<briefTime.sites){
      c.save()
      c.translate(1240,342);c.rotate(.046)
      fill(c,9,10,350,226,'#513b2044')
      c.drawImage(this.clipping,0,0)
      fill(c,121,-11,98,32,'#c3ae7888')
      c.restore()
      line(c,1238,395,1043,242,'#97563c',3)
      line(c,1043,242,981,144,'#97563c',3)
      c.strokeStyle='#97563c';c.lineWidth=4
      c.beginPath();c.ellipse(960,120,47,40,.2,0,Math.PI*2*clamp((t-briefTime.statue)*1.5,0,1));c.stroke()
    }
    c.restore()
  }
  private vehicle(c:Paint,b:Bus,tick:number,drill:boolean){
    const f=clamp((tick-b.moved)/2,0,1)
    const u=b.ox+(b.x-b.ox)*f,v=b.oy+(b.y-b.oy)*f
    if(drill)return coach(c,u,v,b.ox!==b.x,true)
    const x=X(u),y=Y(v)
    const status=!b.used?'idle':b.stopped||b.waiting?'act':'move'
    this.sprites.draw(c,'bus',status,b.ox!==b.x?6:4,tick*100,x,y,1.1)
  }
  private people(c:Paint,shot:Shot,ambient:number,quiet:boolean,focus?:Focus,live?:Game){
    const crowd:Row[]=[],time=shot.tick
    const view=camera(live),drill=!!live?.training
    for(const p of shot.people){
      if(p.state==='gone')continue
      const spot=position(p,time)
      const pos=view(spot.x,spot.y)
      if(pos.x< -90||pos.x>2010||pos.y>1110)continue
      const sector=spot.x<41?0:spot.x<79?1:2
      const standing=Math.abs(spot.x-areas[sector].x)<9.375&&spot.y>=21&&spot.y<=44
      crowd.push({person:p,...pos,standing})
    }
    crowd.sort((a,b)=>a.y-b.y||a.x-b.x)
    const van=view(broadcast.x,broadcast.y)
    const bus=view(shot.bus.x,shot.bus.y)
    const broadcastVan=()=>this.sprites.draw(c,'broadcast',time>2090&&time<turnTick?'act':'idle',drill?5:6,ambient*100,van.x,van.y,.87*van.scale)
    let vanDrawn=!drill
    if(vanDrawn)broadcastVan()
    if(drill){
      c.beginPath()
      for(const {x,y,scale} of crowd){
        c.moveTo(x-6,y);c.lineTo(x+6,y);c.lineTo(x-8*scale,y+17*scale);c.lineTo(x-21*scale,y+14*scale)
      }
      c.fillStyle='#06091880';c.fill()
    }
    if(focus&&live&&!drill)for(const {x,y,person:p} of crowd){
      if(focus.group?!focus.group.includes(p.team):p.team!==focus.selected)continue
      c.beginPath();c.ellipse(x,y,10,4,0,0,Math.PI*2)
      c.fillStyle='#ffd875a6';c.fill()
      fill(c,x-3,y+3,6,2,'#ffdf81')
    }
    const selected=focus?.group??[focus?.selected]
    let last=false
    const flags:Row[]=[]
    for(const item of crowd){
      const {x,y,person:p}=item
      if(!vanDrawn&&y>van.y+14){
        broadcastVan();vanDrawn=true
      }
      if(!last&&y>bus.y+36*bus.scale){
        this.vehicle(c,shot.bus,time,drill);last=true
      }
      const inMotion=p.due>time,guard=p.team>=0||p.state==='rescue'||p.state==='relief',s=p.team>=0&&!p.duty?live?.squads[p.team]:null
      const role=p.role
      const scale=(guard?.79:.696+(p.offset%9)*.008)*item.scale
      const advance=p.lastAdvance>=0?time-p.lastAdvance:Infinity
      const sector=col(p.cell)<41?0:col(p.cell)<79?1:2
      const f=live?.fronts[sector]
      const ready=f&&item.standing&&(f.contact>=4||time===0&&sector===1)
      let face=p.face
      let clip:Motion=inMotion?'move':'idle'
      let ms=ambient*100+p.offset*59
      let frame:number|undefined
      if(inMotion){
        const q=clamp((time-p.moved)/Math.max(1,p.due-p.moved),0,1)
        const distance=Math.hypot(col(p.cell)-col(p.from),row(p.cell)-row(p.from))
        ms=lookup(role).ms.move*((p.strides-distance+distance*q)*.5+p.offset/100)
      }
      const incident=live?.training?.incident
      if(incident?.phase==='open'&&incident.actor===p){
        clip='act'
        frame=clamp(Math.floor(time*1.1)%12,0,11)
      }else if(drill&&p.braceUntil&&p.braceUntil>time&&!inMotion&&['shield','mobile','lead','candle'].includes(role)){
        clip='brace';frame=clamp(Math.round(7+3*Math.sin((time-(p.engagedAt??0))*.52)),2,11)
      }else if(p.state==='return'&&time<p.turnAt+20){
        if(role==='yellow'){
          clip='act';frame=clamp(Math.floor((time-p.turnAt)*.6),0,11)
        }else face=clamp(Math.floor((time-p.turnAt)*.21),0,4)
      }else if(s?.rally&&role==='chief'){
        clip='act';frame=clamp(Math.floor((13+time-s.rally)*.85),0,11)
      }else if(!p.duty&&(guard&&role!=='chief'||p.state==='north'&&(role==='lead'||role==='candle'))&&
        (advance<5||ready&&!inMotion&&(guard?!s?.rest&&(s?.contact||s?.rally||s?.advance):p.wait>0||time===0))){
        const forward=guard?p.cell>p.from:p.cell<p.from
        const press=s?.advance||!guard&&f&&f.crest>0&&time>=f.crest&&time<f.until
        clip='brace'
        face=guard?4:0
        if(advance<5){
          const drive=forward?1:-1
          frame=clamp(Math.round(7+drive*4*Math.sin(Math.min(1,advance/5)*Math.PI)),3,11)
        }else if(s?.rally){
          const delay=Math.abs(x-view(areas[sector].x,32).x)*.023
          frame=clamp(Math.round((13+time-s.rally-delay)*.68),1,7)
        }else if(press)frame=9+Math.round(2*Math.sin((ambient+p.offset)*.5))
        else frame=clamp(Math.round(4.5+1.5*Math.sin(ambient*.29+p.offset)),2,6)
      }else if(s?.ready&&s.ready>time&&!inMotion&&role==='mobile'){
        clip='act';frame=clamp(Math.floor((10+time-s.ready)*1.2),0,11)
      }else if(p.state==='north'&&!inMotion&&['lead','chant','march'].includes(role)&&Math.floor(ms/2600)%3===0)clip='act'
      else if(!inMotion&&role==='candle'&&Math.floor(ms/2300)%9===0)clip='act'
      const recoil=incident?.phase==='open'&&incident.other===p?Math.max(0,Math.sin((time-incident.start)*.58))*4:0
      const px=x+recoil+(guard?0:((p.offset%7)-3)*.87),py=y+(guard?0:((p.offset%5)-2)*1.3)
      if(drill){
        face=(face+7)%8
        if(focus&&(p.duty==='guard'||guard&&p.team>=0&&selected.includes(p.team))){
          c.beginPath();c.ellipse(px,py,11*item.scale,5*item.scale,-.2,0,Math.PI*2)
          c.strokeStyle=p.duty==='guard'?'#8bffe0':'#ffda7cee';c.lineWidth=2;c.stroke()
        }
      }
      this.sprites.draw(c,role,clip,face,ms,px,py,scale,{frame,variant:p.offset%6})
      if(role==='candle'&&p.offset%3!==1)this.street.candle(c,px+Math.sin(face*Math.PI/4-.43)*6,py-2,ambient,p.offset)
      if(!quiet&&advance<10)this.street.foot(c,p,time,px,py)
      if((p.state==='north'||p.state==='wait')&&role==='march')flags.push(item)
      if(p.injured&&time-p.holdUntil<70&&p.holdUntil>0)this.sprites.draw(c,'medic','act',5,time*100,x+13,y+4,.77*item.scale)
      if(focus?.flow&&p.state==='north'&&p.reaction&&(p.reactionUntil??0)>time){
        const turn=p.reaction==='detour'?(p.cell>p.from?1:-1):0
        const dy=p.reaction==='push'?-1:1
        c.strokeStyle=p.reaction==='push'?'#ff966d':turn?'#8acbff':'#85f4df'
        c.lineWidth=3;c.beginPath()
        c.moveTo(x-5+turn*3,y-44);c.lineTo(x+turn*6,y-44+dy*5)
        c.lineTo(x+5+turn*3,y-44);c.stroke()
      }
      if(focus?.flow&&p.state==='return'&&p.turnAt<=time){
        c.beginPath();c.strokeStyle='#ffefb7';c.lineWidth=3
        c.moveTo(x-5,y-50);c.lineTo(x,y-45);c.lineTo(x+5,y-50);c.stroke()
      }
    }
    if(!vanDrawn)broadcastVan()
    if(!last)this.vehicle(c,shot.bus,time,drill)
    const occupied:Row[]=[]
    for(const flag of flags){
      if(occupied.some(p=>Math.abs(p.x-flag.x)<100&&Math.abs(p.y-flag.y)<55))continue
      if(row(flag.person.cell)<37)continue
      this.street.flag(c,flag.person,flag.x,flag.y,ambient)
      occupied.push(flag)
    }
  }
  private field(c:Paint,shot:Shot,ambient:number,quiet:boolean,focus?:Focus,game?:Game){
    c.imageSmoothingEnabled=false
    c.drawImage(game?.training?(this.city??=nightStreet()):this.bg,0,0)
    this.street.road(c,ambient,quiet,game,focus?.hoverArea)
    if(game?.training&&focus)shieldArc(c,game,shot.tick)
    this.people(c,shot,ambient,quiet,focus,game)
    this.backdrop.draw(c,this.sprites,ambient,game?.training?project:undefined)
    this.street.weather(c,shot,ambient,quiet,game)
  }
  battle(session:Session,focus:Focus,now:number,quiet:boolean){
    const game=session.game,tick=game.tick+session.elapsed/100
    const c=this.g,time=session.phase==='plan'?now/100:tick
    c.save()
    this.field(c,{tick,people:game.people,bus:game.bus},quiet?0:time,quiet,focus,game)
    routes(c,session,focus,tick,quiet?0:time)
    overlay(c,session,focus,tick)
    c.restore()
  }
  photo(shot:Shot,game?:Game){
    const tile=surface(),c=tile.getContext('2d')!
    this.field(c,shot,shot.tick,false,undefined,game)
    return tile
  }
}
