import {brush,fill,surface,type Paint} from './ground'

// Light and paper in the air share the street's coordinate system.
// Build the little pools of light once, outside the animation loop.
function flare(color:string){
  const tile=surface(96,96),c=tile.getContext('2d')!
  const falloff=c.createRadialGradient(48,48,1,48,48,48)
  for(const [t,a] of [[0,'ff'],[.14,'b0'],[.45,'47'],[1,'00']] as const)falloff.addColorStop(t,color+a)
  c.fillStyle=falloff;c.fillRect(0,0,96,96)
  return tile
}
export class StreetLight{
  private blue=flare('#2677ff')
  private red=flare('#ff3821')
  private gold=flare('#ff981d')
  private white=flare('#cddffa')
  private amber=flare('#ffad36')
  point(c:Paint,x:number,y:number,w:number,h:number,opacity:number,kind:'red'|'blue'|'gold'|'white'|'amber'){
    if(opacity<=0)return
    const prev=c.globalAlpha
    c.globalAlpha=Math.min(1,opacity)*prev
    c.drawImage(this[kind],x-w/2,y-h/2,w,h)
    c.globalAlpha=prev
  }
  beacon(c:Paint,x:number,y:number,t:number,kind:'red'|'blue',phase:number){
    const wave=.5+.5*Math.cos(t*5.25+phase)
    const bright=wave**5
    this.point(c,x,y,182,99,.57*bright,kind)
    this.point(c,x,y,61,29,.84*bright,kind)
    this.point(c,x,y,175,3,.32*bright,kind)
    this.point(c,x,y,16,8,bright,'white')
    return bright
  }
  flash(c:Paint,x:number,y:number,amount:number){
    if(amount<=0)return
    this.point(c,x,y,177,120,amount*.43,'white')
    this.point(c,x,y,100,4,amount*.89,'white')
    this.point(c,x,y,24,20,amount,'white')
  }
}

const candles=[
  [573,472],[601,466],[623,425],[641,500],[668,503],[694,518],[723,681],[785,569],[829,596],
  [859,537],[875,469],[918,535],[932,668],[1000,692],[990,586],[1050,833],[1109,766],[1211,750],
  [1271,823],[1307,762],[1341,600],[1400,631],[1449,663],[1493,664],[1605,757],[1551,785],
  [1183,905],[1352,903],[1001,781],[927,771],[898,726],[825,820],[881,878],[811,755],[665,803],
  [780,859],[693,767],[735,867],[669,882],[784,921],[546,653],[618,751],[795,663],[869,715]
]
export class TitleLights{
  private ctx:Paint
  private lights=new StreetLight()
  private last=-Infinity
  private flecks: {x:number,y:number,k:number,v:number}[]
  constructor(canvas:HTMLCanvasElement){
    this.ctx=canvas.getContext('2d')!
    const random=brush(610)
    this.flecks=Array.from({length:42},()=>({x:random()*1672,y:random()*650,k:random()*6.28,v:random()**2}))
  }
  draw(ms:number,still:boolean){
    const t=still?0:ms*.001
    if(Math.abs(t-this.last)<1/24)return
    this.last=t
    const c=this.ctx,l=this.lights
    c.clearRect(0,0,1672,941)
    c.save()
    c.globalCompositeOperation='screen'
    const red=l.beacon(c,1152,122,t,'red',0)
    const blue=l.beacon(c,745,40,t,'blue',Math.PI)
    l.point(c,1184,228,381,64,.54*red,'red')
    l.point(c,697,227,469,66,.53*blue,'blue')
    l.point(c,1208,349,102,194,.55*red,'red')
    l.point(c,769,418,288,95,.35*blue,'blue')
    l.point(c,1268,427,367,102,.31*red,'red')
    for(const [i,[x,y]] of candles.entries()){
      const strength=.47+.12*Math.sin(7*t+i)+.24*Math.sin(3.3*t+i*2.51)
      const r=42+26*strength
      l.point(c,x,y,r,r*1.14,strength,'gold')
      l.point(c,x,y,11,15,strength+.18,'amber')
    }
    for(const {x,y,k,v} of this.flecks){
      const u=(x+t*(4+v*37)+8*Math.sin(k+t*.8))%1672
      const j=941-(y+t*(4+v*11)+10*Math.sin(k+t*.56))%650
      const dim=Math.max(0,Math.sin((j-295)*.0048))*(.5+.4*Math.sin(k+t*1.8))
      c.globalAlpha=dim
      fill(c,Math.round(u),Math.round(j),1+v*2,1+v*2,'#ffc872')
      if(v>.68)l.point(c,u,j,18,18,.44,'gold')
    }
    c.globalAlpha=1
    for(const [x,y,offset] of [[1118,481,3.1],[736,575,8.9],[1510,756,13.4]]){
      l.flash(c,x,y,Math.max(0,1-((t+offset)%15.5)*4)**2)
    }
    c.restore()
  }
}
