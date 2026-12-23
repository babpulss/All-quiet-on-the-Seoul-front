import {Sprites} from '../art/units/sprites'
import {lookup,type Clip} from '../art/units/catalog'
import {landscape,chart,fill,line,label,glow,surface,type Paint} from './ground'
import {X,Y,centerOf,markPosition,fitCamera,type Camera} from './projection'
import {broadcast,gaps,areas,clamp,point,rank,validLine,facilities,position,restLine,turnTick,
  type Game,type Shot,type Bus,type Agent,type Line,type Point} from './world'
import type {Session} from './controller'

type Row={person:Agent,x:number,y:number}
export type Focus={selected:number,preview:Line|null,busMode:boolean,flow:boolean,hoverGap:number}
export type Pictures=Record<string,HTMLImageElement>
const amber='#ffd364',mint='#75ebe1',orange='#ff8965'
function arrow(c:Paint,x:number,y:number,x1:number,y1:number,color:string,w=3,dashed=true){
  const rad=Math.atan2(y1-y,x1-x)
  c.save()
  if(dashed)c.setLineDash([12,9])
  line(c,x,y,x1,y1,color,w);c.setLineDash([])
  for(const side of [-1,1])line(c,x1,y1,x1-16*Math.cos(rad+side*.54),y1-16*Math.sin(rad+side*.54),color,w)
  c.restore()
}
function zoneColor(g:Game,i:number){return g.zones[i].held?mint:orange}
function areaEdges(c:Paint,g:Game,i:number){
  const x=X(areas[i].x)-144,y=Y(28),z=g.zones[i],color=zoneColor(g,i)
  fill(c,x,y,288,72,color+'12')
  for(const start of [0,288])for(const top of [0,72]){
    fill(c,x+start,y+top,start?-23:23,top?-4:4,color)
    fill(c,x+start,y+top,start?-4:4,top?-19:19,color)
  }
  if(z.progress)fill(c,x,y+72,288*z.progress/30,5,z.held?orange:mint)
}
function token(c:Paint,x:number,y:number,msg:string,color:string,active=false){
  const scale=Math.min(1,1.28/c.getTransform().a)
  c.save()
  c.translate(x,y);c.scale(scale,scale)
  const w=msg.length>1?112:39
  fill(c,-w/2,-16,w,34,active?amber:'#111a27f5')
  fill(c,-w/2,-16,3,34,color)
  label(c,msg,1,2,21,active?'#15222a':color)
  c.restore()
}
function drawTarget(c:Paint,g:Game,l:Line,hard:boolean){
  const valid=validLine(g,l)
  const occupied=rank(l).some(k=>g.occ[k]>=216)
  const color=!valid?'#ee533d':occupied?'#f7a644':hard?'#00899b':'#ffda64'
  c.save()
  c.globalAlpha=hard?1:.86
  for(const k of rank(l)){
    if(k<0)continue
    const q=point(k)
    fill(c,X(q.x)-6,Y(q.y)-3,12,6,color+(hard?'ad':'af'))
  }
  c.globalAlpha=1
  const dx=Math.cos(l.angle)*l.width/2,dy=Math.sin(l.angle)*l.width/2
  const ax=X(l.x-dx),ay=Y(l.y+.5-dy),bx=X(l.x+dx),by=Y(l.y+.5+dy)
  line(c,ax,ay,bx,by,color,4)
  for(const [x,y] of [[ax,ay],[bx,by]])fill(c,x-5,y-6,11,12,color)
  const x=X(l.x),y=Y(l.y+.5)
  arrow(c,x,y,x-54*Math.sin(l.angle),y+37*Math.cos(l.angle),color,4,false)
  if(!valid||occupied)token(c,x,y+(hard?66:-52),!valid?'배치 불가':'혼잡',color)
  c.restore()
}
function planning(c:Paint,session:Session,f:Focus,paper:boolean){
  const g=session.game
  for(const [i,q] of session.pending.entries()){
    if(!q.move)continue
    const l=q.move.kind==='place'?q.move.line:restLine(i)
    const from=centerOf(g,i)
    arrow(c,X(from.x),Y(from.y),X(l.x),Y(l.y),paper?'#166870':amber,3)
    drawTarget(c,g,l,true)
  }
  if(f.preview&&!f.busMode)drawTarget(c,g,f.preview,paper)
  for(const [slot,x] of gaps.entries()){
    const selected=g.bus.slot===slot||session.busPlan===slot
    if(!f.busMode&&!selected||g.bus.stopped)continue
    const col=paper?'#984724':selected||slot===f.hoverGap?amber:'#eef4e8'
    c.strokeStyle=col;c.lineWidth=4;c.setLineDash([10,5]);c.strokeRect(X(x-2),Y(27),64,90);c.setLineDash([])
    if(selected||slot===f.hoverGap)fill(c,X(x-2),Y(27),64,90,col+'46')
    token(c,X(x),Y(24.5),session.busPlan===slot?'예약':g.bus.slot===slot?'진입':'버스 '+(slot+1),paper?amber:col)
  }
}
function targetExit(c:Paint,right:boolean,note:string){
  const x=right?1804:116,y=Y(58)
  fill(c,x-76,y-18,152,40,'#14242beb')
  label(c,note,x,y+2,22,amber)
  arrow(c,x+(right?79:-79),y,right?1916:4,y,amber,5,false)
}
function mapSymbols(c:Paint,time:number,game?:Game,selected=-1){
  const stage=!!game
  const accent='#145960',red='#9c4126'
  if(time<9)return
  for(const [idx,a] of areas.entries()){
    if(time<9+idx*2)continue
    const xx=X(a.x),y=Y(a.y),lost=idx===1&&time>=37,tint=lost?red:accent
    c.beginPath();c.strokeStyle=tint;c.lineWidth=4
    c.ellipse(xx,y,144,54,idx===0?-.05:.04,0,Math.PI*2*clamp((time-9-idx*2)*1.6,0,1));c.stroke()
    if(lost){
      c.save();c.clip()
      for(let j=-10;j<=10;j++)line(c,xx-43+j*23,y+65,xx+43+j*23,y-65,red+'80',5)
      c.restore()
    }
    const nameY=stage?Y(25):y
    fill(c,xx-103,nameY-26,206,52,tint)
    label(c,a.id+'  '+a.name,xx,nameY,25,'#fff8dd')
    if(time>=19){
      label(c,lost?'상실':'확보',xx,nameY-(stage?52:88),23,tint)
      if(!stage)arrow(c,xx,y+276,xx+10,y+90,red,5)
    }
  }
  if(time>=15&&!stage){
    arrow(c,530,Y(37),763,Y(37),accent)
    arrow(c,1370,Y(37),1132,Y(37),accent)
  }
  if(time>=19){
    for(let i=0;i<4;i++){
      if(time<19+i*1.4&&!stage)continue
      const board=game?centerOf(game,i):{x:[23,time>=37?74:60,97,32][i],y:[35,time>=37?39:35,35,16][i]}
      const x=X(board.x),cy=Y(board.y)
      const y=game?markPosition(game,i,true).y-16:cy+(i===3?0:board.y>35?12:52)
      if(stage){
        for(const j of game!.squads[i].members){
          const u=point(j.cell)
          fill(c,X(u.x)-6,Y(u.y)-3,12,6,i===selected?'#b16a1d':'#244f62')
        }
      }
      const tint=i===selected?'#a44b20':'#193951'
      fill(c,x-65,y-3,130,7,tint)
      fill(c,x-26,y,52,34,tint)
      label(c,String(i+1),x,y+16,24,'#fff4dc')
      if(i===3)label(c,'예비대',x,y-(stage?55:34),22,tint)
      if(!stage&&i===1&&time>=37)label(c,'조직력 60',x,y+60,22,red)
    }
    if(time>=23&&time<37)label(c,'남쪽에서 오는 행렬',960,840,25,red)
  }
  if(time>=28&&time<37){
    c.save();c.translate(1460,760);c.rotate(-.065);c.strokeStyle=red;c.lineWidth=5;c.strokeRect(-223,-76,446,152)
    fill(c,-220,-73,440,146,'#eae0c4ee')
    label(c,'21시  /  3곳 중 2곳 확보',0,-21,31,red)
    label(c,'전 구역 10초 상실 시 종료',0,30,24,red)
    c.restore()
  }
}
export class Scene{
  private bg:HTMLCanvasElement
  private paper=chart()
  private flame=surface(40,40)
  private clipping=surface(350,226)
  private g:Paint
  private canvas:HTMLCanvasElement
  private sprites:Sprites
  constructor(canvas:HTMLCanvasElement,pictures:Pictures,sprites:Sprites){
    this.canvas=canvas;this.g=canvas.getContext('2d')!;this.sprites=sprites
    this.bg=landscape(pictures.night)
    glow(this.flame.getContext('2d')!,20,20,20,20,'rgba(255,169,37,.75)')
    const t=this.clipping.getContext('2d')!,pic=pictures.cover
    fill(t,0,0,350,226,'#f8f4e4')
    t.save()
    t.filter='grayscale(100%) contrast(105%)'
    t.drawImage(pic,pic.width*.383,pic.height*.009,pic.width*.26,pic.height*.345,9,9,332,174)
    t.restore()
    label(t,'세종로 북단   /   현장 재구성',175,202,18,'#393930')
  }
  private begin(camera:Camera,paper:boolean){
    const c=this.g
    c.save()
    c.imageSmoothingEnabled=paper
    c.translate(960,480);c.scale(camera.zoom,camera.zoom);c.translate(-camera.x,-camera.y)
    c.drawImage(paper?this.paper:this.bg,0,0)
    return c
  }
  briefing(t:number,reduced=false){
    const cam=fitCamera(reduced?1:1+Math.max(0,1-t/8)*.27,960,435)
    const c=this.begin(cam,true)
    mapSymbols(c,t)
    if(t<9){
      c.save()
      c.translate(1240,342);c.rotate(.046)
      fill(c,9,10,350,226,'#513b2044')
      c.drawImage(this.clipping,0,0)
      fill(c,121,-11,98,32,'#c3ae7888')
      c.restore()
      line(c,1238,395,1043,242,'#97563c',3)
      line(c,1043,242,981,144,'#97563c',3)
      c.strokeStyle='#97563c';c.lineWidth=4
      c.beginPath();c.ellipse(960,120,47,40,.2,0,Math.PI*2*clamp((t-1)*1.5,0,1));c.stroke()
    }
    c.restore()
  }
  private vehicle(c:Paint,b:Bus,tick:number){
    const f=clamp((tick-b.moved)/2,0,1)
    const x=X(b.ox+(b.x-b.ox)*f),y=Y(b.oy+(b.y-b.oy)*f)
    const status=!b.used?'idle':b.stopped||b.waiting?'act':'move'
    this.sprites.draw(c,'bus',status,b.ox!==b.x?6:4,tick*100,x,y,1.1)
  }
  private people(c:Paint,shot:Shot,focus?:Focus,live?:Game){
    const crowd:Row[]=[],time=shot.tick
    for(const p of shot.people){
      if(p.state==='gone')continue
      const spot=position(p,time)
      crowd.push({person:p,x:X(spot.x),y:Y(spot.y)})
    }
    crowd.sort((a,b)=>a.y-b.y||a.x-b.x)
    this.sprites.draw(c,'broadcast',time>2090&&time<2200?'act':'idle',6,time*100,X(broadcast.x),Y(broadcast.y),.87)
    if(focus&&live){
      for(const {x,y,person:p} of crowd)if(p.team===focus.selected){
        fill(c,x-7,y-2,14,5,'#69dbcfac')
      }
    }
    let last=false
    for(const {x,y,person:p} of crowd){
      if(!last&&y>Y(shot.bus.y+4)){
        this.vehicle(c,shot.bus,time);last=true
      }
      const inMotion=p.due>time
      const guard=p.team>=0
      const s=guard?live?.squads[p.team]:null
      const crowded=p.pressure>=80
      let role=p.role
      let scale=guard?.704:.624+(p.offset%9)*.006
      let face=p.face
      let clip:Clip=inMotion?'move':'idle'
      let ms=time*100+p.offset*59
      let frame:number|undefined
      if(inMotion){
        // A full stride covers two grid cells at the command's current pace.
        const q=clamp((time-p.moved)/Math.max(1,p.due-p.moved),0,1)
        ms=lookup(role).ms.move*((p.strides-1+q)*.5+p.offset/100)
      }
      if(p.state==='return'&&time<p.turnAt+20){
        if(p.role==='yellow'){
          clip='act';frame=clamp(Math.floor((time-p.turnAt)*.6),0,11)
        }else face=clamp(Math.floor((time-p.turnAt)*.21),0,4)
      }else if(s?.rally&&p.role==='chief'){
        clip='act';frame=clamp(Math.floor((30+time-s.rally)*.4),0,11)
      }else if(s?.rally&&!inMotion){
        // The command travels from the squad leader to the ends of the line.
        const chief=s.members[45],spot=position(chief,time)
        const delay=4+Math.min(11,Math.hypot(X(spot.x)-x,Y(spot.y)-y)/16)
        const age=30+time-s.rally-delay
        if(age>=0){clip='act';frame=clamp(Math.floor(age*.86),0,11)}
      }else if(s?.ready&&s.ready>time&&!inMotion&&role==='mobile'){
        clip='act';frame=clamp(Math.floor((10+time-s.ready)*1.2),0,11)
      }else if(p.state==='north'&&!inMotion&&['lead','chant','march'].includes(role)&&Math.floor(ms/2600)%3===0)clip='act'
      else if(!inMotion&&role==='candle'&&Math.floor(ms/2300)%9===0)clip='act'
      if(crowded)scale*=.68
      const px=x+(guard?0:((p.offset%7)-3)*.67),py=y+(guard?0:((p.offset%5)-2)*.74)
      this.sprites.draw(c,role,clip,face,ms,px,py,scale,{frame,variant:p.offset%6})
      if(role==='candle'&&p.offset%3!==1){
        const ax=px+Math.sin(face*Math.PI/4-.43)*6
        c.globalAlpha=.36+.24*Math.sin(time*.71+p.offset)
        c.drawImage(this.flame,ax-16,py-41,32,31);c.globalAlpha=1
        fill(c,ax-1,py-24,2,3,'#ffe8a6')
      }
      if(p.injured&&time-p.holdUntil<70&&p.holdUntil>0)this.sprites.draw(c,'medic','act',5,time*100,x+13,y+4,.71)
      if(focus?.flow&&p.state==='return'&&p.turnAt<=time){
        c.beginPath();c.strokeStyle='#fff3c5';c.lineWidth=2
        c.moveTo(x-5,y-44);c.lineTo(x,y-39);c.lineTo(x+5,y-44);c.stroke()
      }
      if(focus?.flow&&p.state==='north'&&p.offset%5===0){
        c.beginPath();c.fillStyle='#ffbd7f';c.moveTo(x-4,y-38);c.lineTo(x,y-45);c.lineTo(x+4,y-38);c.fill()
      }
    }
    if(!last)this.vehicle(c,shot.bus,time)
  }
  private signals(c:Paint,tick:number){
    for(const x of [688,1180,1491]){
      const on=Math.sin(tick*.49+x)
      c.globalAlpha=.47*Math.abs(on)
      glow(c,x,256,105,44,on>0?'#ec412f':'#2f7aff')
      c.globalAlpha=1
    }
  }
  battle(session:Session,cam:Camera,focus:Focus,blend:number){
    const game=session.game,plan=session.phase==='plan'
    const c=this.begin(cam,plan)
    if(plan)mapSymbols(c,45,game,focus.selected)
    else{
      const time=game.tick+session.elapsed/100
      this.signals(c,time)
      for(let i=0;i<3;i++)areaEdges(c,game,i)
      this.people(c,{tick:time,people:game.people,bus:game.bus},focus,game)
      if(blend>0){
        c.globalAlpha=blend;c.drawImage(this.paper,0,0);mapSymbols(c,45,game,focus.selected);c.globalAlpha=1
      }
      for(const [i,z] of game.zones.entries()){
        const site=areas[i]
        token(c,X(site.x),Y(23),site.id,zoneColor(game,i))
        if(z.progress)token(c,X(site.x),Y(39),((30-z.progress)/10).toFixed(1)+'초',z.held?orange:mint)
      }
      for(const s of game.squads){
        const selected=s.id===focus.selected
        const at=markPosition(game,s.id,false)
        token(c,at.x,at.y,String(s.id+1),s.org<40?orange:mint,selected)
        if(selected&&s.moving){
          const {x,y}=centerOf(game,s.id)
          arrow(c,X(x),Y(y),X(s.line.x),Y(s.line.y),amber)
          drawTarget(c,game,s.line,false)
        }
      }
      if(game.turned&&game.homes<12){
        targetExit(c,false,'서쪽 출구');targetExit(c,true,'동쪽 출구')
      }
      for(let i=0;i<game.wear.length;i++){
        if(game.wear[i]<40&&!game.broken[i])continue
        const f=facilities[i]
        token(c,X(f.x),Y(f.y)-54,game.broken[i]?'파손':'흔들림',orange)
      }
      for(const cell of game.crowding){
        const p=point(cell)
        line(c,X(p.x)-6,Y(p.y)+3,X(p.x)+6,Y(p.y)-4,'#ff905f',3)
      }
    }
    planning(c,session,focus,plan)
    c.restore()
  }
  // Recreate the selected immutable tick from the press position. This pass
  // cannot see selection markers, orders, camera pan or the current simulation.
  photo(shot:Shot){
    const tile=surface(),c=tile.getContext('2d')!
    c.imageSmoothingEnabled=false
    c.drawImage(this.bg,0,0);this.signals(c,shot.tick);this.people(c,shot)
    return tile
  }
}
