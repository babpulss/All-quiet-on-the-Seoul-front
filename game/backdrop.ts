import type {Sprites} from '../art/units/sprites'
import {brush,fill,label,line,surface,type Paint} from './ground'
import {StreetLight} from './night'
import type {project} from './projection'

// Only the very bottom of the street is scenery. Feet stay outside the
// walkable grid. The simulation above this curb accounts for every person.
type Extra={x:number,y:number,phase:number,face:number,role:string,scale:number,variant:number}
function procession(){
  const r=brush(6102008)
  const people:Extra[]=[]
  for(let j=0;j<5;j++){
    for(let i=0;i<120;i++){
      const x=i*16+Math.floor(r()*13),y=929+Math.floor(j*10+r()*7+Math.sin(x*.021)*5)
      const gap=.09+.09*Math.cos(x*.015)+.13*Math.sin(x*.011)
      if(r()<gap)continue
      const role=r()<.24?'lead':r()<.08?'chant':'candle'
      people.push({x,y,role,scale:.77+r()*.14,face:r()<.68?0:r()<.5?7:1,variant:Math.floor(r()*6),phase:r()*600})
    }
  }
  return people.sort((a,b)=>a.y-b.y)
}
function placard(text:string,ink:string,card:string){
  const tile=surface(76,34),c=tile.getContext('2d')!
  fill(c,0,0,76,34,'#1c1f2900')
  fill(c,1,1,74,32,card)
  fill(c,1,30,74,2,'#2c162954')
  label(c,text,38,17,17,ink,'center',900)
  return tile
}
export class Backdrop{
  private lights=new StreetLight()
  private people=procession()
  private signs=[
    placard('재협상','#ffedc2','#de3224'),placard('고시 철회','#1b1c2b','#f4deac'),
    placard('촛불','#f5dda7','#9f2818'),placard('함께','#332934','#efb438')
  ]
  draw(c:Paint,sprites:Sprites,t:number,view?:typeof project){
    const light=this.lights
    for(const {x,y,phase,face,role,scale,variant} of this.people){
      const ms=t*100+phase*47
      const act=Math.floor(ms/2020)%6===1
      const p=view?.(x/16,80+(y-924)/9)
      const px=(p?.x??x)+Math.round(2.4*Math.sin(phase+t*.12))
      const py=(p?.y??y)+Math.round(1.7*Math.cos(phase+t*.23))
      if(px>1970||py>1060)continue
      sprites.draw(c,role,act?'act':'idle',p?(face+7)%8:face,ms,px,py,scale*(p?.scale??1),{shadow:false,variant})
      if(role!=='candle'||variant===2)continue
      const v=.54+.31*Math.cos(phase+t*.54)
      light.point(c,px+3,py-32,39,48,v,'amber')
      fill(c,px+2,py-34,2,4,'#ffeaad')
    }
    for(const [i,[x,y]] of [[118,908],[306,892],[432,915],[726,901],[1095,888],[1317,909],[1555,896],[1637,916],[1821,891]].entries()){
      const p=view?.(x/16,81)
      const px=(p?.x??x)+Math.sin(t*.12+i*18)*6,py=(p?p.y-58:y)+Math.sin(t*.25+i)*3
      line(c,p?.x??x,p?.y??936,px,py,'#b4a077',3)
      c.save();c.translate(px,py);c.rotate(Math.sin(t*.16+i*9)*.082+(i%2?-.06:.06))
      c.drawImage(this.signs[i%4],-38,-17);c.restore()
    }
    if(view)return
    c.save()
    c.globalCompositeOperation='screen'
    for(let i=0;i<12;i++){
      const x=56+i*174
      light.point(c,x,923,376,115,.18+.10*Math.cos(i*62+t*.12),'amber')
    }
    c.restore()
  }
}
