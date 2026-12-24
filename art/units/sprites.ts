import {lookup, sample, type Motion} from './catalog'
import {readPicture} from './media'
export type Files=Record<string,string>
export type DrawOptions={frame?:number,shadow?:boolean,opacity?:number,variant?:number}
export class Sprites{
  private sources:Files
  private cache=new Map<string,HTMLImageElement>()
  private jackets=new Map<string,HTMLCanvasElement>()
  constructor(files:Files){this.sources=files}
  async load(names=Object.keys(this.sources),signal?:AbortSignal){
    await Promise.all(names.map(async name=>{
      if(this.cache.has(name))return
      const picture=await readPicture(this.sources[name],undefined,signal)
      signal?.throwIfAborted()
      this.cache.set(name,picture)
    }))
  }
  // Palette swaps apply only to the garment ramp of the generated crowd sprites.
  makeWardrobe(){
    const colors=[[111,133,160],[219,208,181],[71,68,89],[147,132,159],[83,118,112]]
    for(const clip of ['idle','move','brace'] as const){
      const image=this.cache.get('candle-'+clip)
      if(!image)continue
      const c=document.createElement('canvas')
      c.width=image.width;c.height=image.height
      const ctx=c.getContext('2d')!
      ctx.drawImage(image,0,0)
      const pixels=ctx.getImageData(0,0,c.width,c.height)
      const cells:number[]=[]
      for(let k=0;k<pixels.data.length;k+=4){
        const r=pixels.data[k],g=pixels.data[k+1],b=pixels.data[k+2]
        if(r>76&&r<231&&g/r>.48&&g/r<.73&&b/g>.70&&b/g<1.12&&pixels.data[k+3]===255)cells.push(k)
      }
      colors.forEach((rgb,i)=>{
        const tile=document.createElement('canvas')
        tile.width=c.width;tile.height=c.height
        const data=new ImageData(new Uint8ClampedArray(pixels.data),c.width,c.height)
        for(const k of cells)for(let channel=0;channel<3;channel++)
          data.data[k+channel]=Math.round(rgb[channel]*pixels.data[k]/188)
        tile.getContext('2d')!.putImageData(data,0,0)
        this.jackets.set(clip+i,tile)
      })
    }
  }
  draw(g:CanvasRenderingContext2D,id:string,clip:Motion,dir:number,ms:number,x:number,y:number,scale:number,options:DrawOptions={}){
    const u=lookup(id),image=this.cache.get(id+'-'+clip)
    if(!image?.naturalWidth)return
    const frame=options.frame??(clip==='brace'?0:sample(ms,u.ms[clip]))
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
    const sprite=id==='candle'&&options.variant!==undefined?this.jackets.get(clip+options.variant)??image:image
    g.drawImage(sprite,u.w*frame,u.h*((dir+8)%8),u.w,u.h,dx,dy,width,height)
    g.globalAlpha=alpha
  }
}
