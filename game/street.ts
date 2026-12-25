import {StreetLight} from './night'
import {brush,fill,line,label,surface,type Paint} from './ground'
import {X,camera,project,crossing} from './projection'
import {floor} from './city'
import {areas,clamp,col,row,W,type Agent,type Game,type Shot} from './world'
import {activeWave,incoming} from './clash'

// One small cloth texture per banner. The edge lags the pole and rolls
// through the wind. All poles are carried by people in the crowd.
function cloth(bg:string,ink:string,words:string){
  const tile=surface(88,32),c=tile.getContext('2d')!
  fill(c,0,0,88,32,bg)
  fill(c,0,0,88,2,'#fff2bcac')
  fill(c,0,29,88,3,'#1e132849')
  fill(c,3,1,3,30,'#fff3ce4d')
  label(c,words,45,16,words.length>4?14:17,ink,'center',900)
  return tile
}
const signColors=[['#cc392a','#ffdeb2','재협상'],['#e7d5ad','#6f2721','고시 철회'],['#ba361d','#ffe3b1','촛불'],['#d0ac70','#211a23','재협상']]

function pennant(c:Paint,cloth:HTMLCanvasElement,x:number,y:number,t:number,tilt:number){
  const px=Math.round(x+tilt),py=Math.round(y-80+Math.sin(t*.43)*2)
  line(c,x,y-13,px,py-2,'#191521',4)
  line(c,x+1,y-13,px+1,py-3,'#e3bd85',2)
  let dx=0
  for(let k=0;k<22;k++){
    const phase=k*.39-t*.43
    const top=py+Math.round(k*.25+Math.sin(phase)*k*.18)
    const dw=4+(Math.cos(phase)>.52?1:0)
    const h=28+Math.round(Math.sin(phase+.2)*1.9)
    c.drawImage(cloth,k*4,0,4,32,px+dx,top,dw,h)
    if(Math.cos(phase)<-.08)fill(c,px+dx,top,dw,h,'#3b102128')
    dx+=dw
  }
}
function bits(c:Paint,light:StreetLight,x:number,y:number,age:number,scale:number){
  if(age<0||age>11)return
  const u=age/11
  light.point(c,x,y-14,104*scale,55*scale,.38*(1-u)**4,'white')
  for(let j=0;j<6;j++){
    const dx=Math.round((j-3)*u*(13+j%3*10))
    const dy=Math.round(-4*u*(1-u)*(12+j%4*7))
    fill(c,x+dx,y+dy,2+Math.floor(3*(1-u)),2,j%2?'#f5dcb74a':'#adafc977')
  }
}
export class Street {
  private lights=new StreetLight()
  private banners=signColors.map(([bg,ink,text])=>cloth(bg,ink,text))
  private motes:{x:number,y:number,v:number}[]
  constructor(){
    const r=brush(617)
    this.motes=Array.from({length:55},()=>({x:r()*1920,y:r()*617,v:.4+r()*1.1}))
  }
  road(c:Paint,t:number,quiet:boolean,g?:Game,selected=-1){
    const l=this.lights
    c.save()
    c.globalCompositeOperation='screen'
    if(g?.training){
      for(const [i,x] of [15,29,46,70,86,101].entries()) {
        const p=project(x,1.2,4),q=project(x,10)
        const kind=i%2?'red':'blue'
        const flash=quiet?.38:l.beacon(c,p.x,p.y,t*.1,kind,i*2.1)
        l.point(c,p.x,p.y,310,173,.57*flash,kind)
        l.point(c,q.x,q.y,143,246,.3*flash,kind)
      }
      for(const [i,a] of areas.entries()){
        const f=g.fronts[i],hot=incoming(g,f)||activeWave(g,f),p=project(a.x,32)
        l.point(c,p.x,p.y,506,210,f.brace>g.tick||f.rush>g.tick?.49:.19,'blue')
        l.point(c,p.x+56*f.edge,p.y+85,329,232,hot?.44:.17,'gold')
        const held=g.zones[i].held
        if(selected===i)floor(c,a.x-crossing.half,crossing.start,crossing.half*2,crossing.end-crossing.start,'#ffc76037')
        for(const side of [-1,1])for(const end of [crossing.start,crossing.end]){
          const x=a.x+side*crossing.half,q=project(x,end)
          floor(c,x,end,-side*1.9,.22,held?'#85e9d1':'#ff7542')
          floor(c,x,end,.17,end===crossing.start?1.7:-1.7,held?'#85e9d1':'#ff7542')
          l.point(c,q.x,q.y,65,37,.66,held?'blue':'red')
        }
      }
      c.restore()
      return
    }
    for(const [i,[x,y]] of [[672,204],[886,176],[1198,196],[1458,170]].entries()){
      const kind=i%2?'red':'blue'
      const r=quiet?.36:l.beacon(c,x,y,t*.1,kind,i*2.7)
      l.point(c,x,y+53,327,121,.39*r,kind)
      l.point(c,x,y+143,119,225,.29*r,kind)
    }
    for(const [i,spot] of areas.entries()){
      const x=X(spot.x),f=g?.fronts[i]
      const angle=1.3*Math.sin(i+t*.37)
      const edge=f?.edge??0
      const warning=g&&f&&(activeWave(g,f)||incoming(g,f))
      const press=f&&g&&(f.brace>g.tick||f.rush>g.tick)
      const power=warning?.51+(quiet?0:.13*angle):.18
      l.point(c,x+58*edge,552,460,222,power,'gold')
      l.point(c,x,451,502,148,press?.49:.23,'blue')
      l.point(c,x-52,682,444,245,warning?.23:.13,'amber')
      if(!g)continue
      const color=g.zones[i].held?'#8ad9ea':'#ff8a55'
      for(const side of [-1,1]){
        const xx=x+side*139
        fill(c,xx-2,456,4,102,color+'4b')
        for(const yy of [455,558]){
          l.point(c,xx,yy,42,24,.68,g.zones[i].held?'blue':'red')
          fill(c,xx-5,yy-1,10,3,color)
        }
      }
      if(i===selected)l.point(c,x,481,423,194,.38,'amber')
    }
    for(const a of [236,588,1332,1684]){
      l.point(c,a,412,94,81,.6,'gold')
      l.point(c,a,494,159,234,.25,'amber')
      l.point(c,a,426,188,3,.26,'amber')
    }
    c.restore()
  }
  flag(c:Paint,a:Pick<Agent,'id'|'rank'>,x:number,y:number,t:number){
    const version=(a.id+a.rank)%this.banners.length
    const k=t+a.id*1.2
    pennant(c,this.banners[version],x-4,y,k,-8+Math.cos(k*.18)*5)
  }
  candle(c:Paint,x:number,y:number,t:number,id:number){
    const light=this.lights,u=.53+.13*Math.sin(t*.68+id)+.22*Math.sin(t*.21+id*.3)
    light.point(c,x,y-26,39,43,u,'gold')
    light.point(c,x,y-26,12,14,u,'amber')
    fill(c,Math.round(x)-1,Math.round(y-26),3,4,'#ffe8ab')
  }
  foot(c:Paint,p:Agent,t:number,x:number,y:number){
    if(p.lastAdvance<0||t-p.lastAdvance>=10||p.offset%4!==0)return
    bits(c,this.lights,x,y,t-p.lastAdvance,.69)
  }
  weather(c:Paint,shot:Shot,t:number,quiet:boolean,g?:Game){
    if(quiet)return
    const l=this.lights
    c.save()
    c.globalCompositeOperation='screen'
    for(const {x,y,v} of this.motes){
      const px=(x+t*v*1.4+9*Math.sin(v*t*.04))%1920
      const py=938-(y+t*v*.62)%617
      const fade=Math.sin((py-321)/617*Math.PI)
      c.globalAlpha=clamp(fade*(.5+.4*Math.sin(v*t*.23)),0,1)
      fill(c,Math.round(px),Math.round(py),Math.round(1+v),2,'#ebaf61')
    }
    c.globalAlpha=1
    for(const [x,y,delay] of [[540,563,23],[1698,473,71],[93,379,21],[1346,521,134],[697,618,111],[1890,380,57]]){
      l.flash(c,x,y,Math.max(0,1-((t+delay)%185)*.39)**2)
    }
    const view=camera(g)
    for(const f of g?.fronts??[]){
      const age=shot.tick-f.hit
      if(age<0||age>14)continue
      const blue=f.rush>shot.tick
      let y=0,n=0
      for(let k=0;k<216;k++){
        const a=shot.people[k],px=col(a.cell),py=row(a.cell)
        if(Math.abs(px+.5-areas[f.id].x)>9||py<22)continue
        if(g!.people[g!.occ[a.cell+W]]?.state==='north'){y+=py;n++}
      }
      const rowY=n?y/n:areas[f.id].y,contact=view(areas[f.id].x,rowY)
      l.point(c,contact.x+f.edge*36,contact.y-12,380,96,.57*(1-age/14)**2,blue?'blue':'gold')
      for(let j=0;j<9;j++){
        const p=view(areas[f.id].x+(j-4)*1.875,rowY)
        bits(c,l,p.x,p.y+Math.cos(j)*4,age-Math.abs(j-4)*.81,p.scale)
      }
    }
    c.restore()
  }
}
