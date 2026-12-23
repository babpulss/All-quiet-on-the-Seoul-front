import {lookup, sample, type Clip} from './catalog'
export type Files=Record<string,string>
export type DrawOptions={frame?:number,shadow?:boolean,opacity?:number,ratio?:number}
export class Sprites{
  private sources:Files
  private cache=new Map<string,HTMLImageElement>()
  constructor(files:Files){this.sources=files}
  async load(names=Object.keys(this.sources)){
    await Promise.all(names.map(async name=>{
      if(!this.cache.has(name)){
        const a=new Image()
        a.src=this.sources[name]
        this.cache.set(name,a)
      }
      await this.cache.get(name)!.decode()
    }))
  }
  draw(g:CanvasRenderingContext2D,id:string,clip:Clip,dir:number,ms:number,x:number,y:number,scale:number,options:DrawOptions={}){
    const u=lookup(id),image=this.cache.get(id+'-'+clip)
    if(!image?.naturalWidth)return
    const frame=options.frame??sample(ms,u.ms[clip])
    const width=Math.round(u.w*scale),height=Math.round(u.h*scale)
    const dx=Math.round(x-u.ax*scale),dy=Math.round(y-u.ay*scale)
    const alpha=g.globalAlpha
    g.globalAlpha=alpha*(options.opacity??1)
    if(options.shadow!==false){
      g.save();g.translate(x,y);g.fillStyle='rgba(3,7,18,.55)'
      g.beginPath()
      if(u.vehicle){
        const a=dir*Math.PI/4,px=scale*(id==='bus'?74:60),h=21*scale
        g.scale(1,.5);g.rotate(a);g.rect(-h,-px,h*2,px*2)
      }else{
        g.ellipse(3*scale,0,11*scale,4.2*scale,0,0,Math.PI*2)
      }
      g.fill();g.restore()
    }
    g.drawImage(image,u.w*frame,u.h*((dir+8)%8),u.w,u.h,dx,dy,width,height)
    g.globalAlpha=alpha
  }
}
