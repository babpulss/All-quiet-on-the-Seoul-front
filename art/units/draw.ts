// All geometry is in centimetres. +Y is up and +Z is south. The camera is
// orthographic at a 30 degree elevation. Quantization happens after shading.
export type V = [number,number,number]
export const add=([x,y,z]:V,[a,b,c]:V):V=>[x+a,y+b,z+c]
export const sub=([x,y,z]:V,[a,b,c]:V):V=>[x-a,y-b,z-c]
export const mul=([x,y,z]:V,s:number):V=>[x*s,y*s,z*s]
export const dot=([x,y,z]:V,[a,b,c]:V)=>x*a+y*b+z*c
export const cross=([x,y,z]:V,[a,b,c]:V):V=>[y*c-z*b,z*a-x*c,x*b-y*a]
export const norm=(v:V)=>mul(v,1/(Math.hypot(...v)||1))
export const mix=(a:V,b:V,f:number)=>add(a,mul(sub(b,a),f))
export function rotate([x,y,z]:V,angle:number):V {
  const c=Math.cos(angle),s=Math.sin(angle)
  return [x*c+z*s,y,z*c-x*s]
}
export const glow=(color:number)=>color|0x1000000
export const sides=[-1,1] as const
const sin=.5,cos=Math.sqrt(.75)
const splits=2

function shade(c:number,n:V){
  if(c&0x1000000)return c&0xffffff
  // Warm lamps from the west, cooler sky light from the east.
  if(n[1]*sin+n[2]*cos<0)n=mul(n,-1)
  const lamp=Math.max(0,-.68*n[0]+.69*n[1]+.26*n[2])
  const sky=Math.max(0,.68*n[0]+.66*n[1]-.34*n[2])
  const key=.64+Math.round(5*lamp)*.097
  const r=(c>>16)*(key+.14*lamp+.17*sky)+lamp**5*14
  const g=(c>>8&255)*(key+.27*sky)+lamp**5*8
  const b=(c&255)*(key-.06*lamp+.42*sky)+sky**6*16+4
  return Math.min(255,r)<<16|Math.min(255,g)<<8|Math.min(255,b)
}

export class Raster {
  private readonly stride:number
  private readonly depth:Float32Array
  private readonly color:Uint32Array
  constructor(readonly w:number,readonly h:number,private ax:number,private ay:number,private scale:number) {
    this.stride=w*splits
    this.depth=new Float32Array(w*h*4).fill(-10000)
    this.color=new Uint32Array(w*h*4)
  }
  project([x,y,z]:V):V{
    return [(this.ax+this.scale*x)*2,(this.ay+this.scale*(z*sin-y*cos))*2,z*cos+y*sin]
  }
  tri(a:V,b:V,c:V,color:number){
    const [xa,ya,za]=a, [xb,yb,zb]=b,[xc,yc,zc]=c
    const u=xb-xa,v=yb-ya, s=xc-xa,t=yc-ya,det=u*t-v*s
    if(Math.abs(det)<.001)return
    const left=Math.max(0,Math.floor(Math.min(xa,xb,xc))),right=Math.min(this.stride-1,Math.floor(Math.max(xa,xb,xc)))
    const low=Math.max(0,Math.floor(Math.min(ya,yb,yc))),high=Math.min(this.h*2-1,Math.floor(Math.max(ya,yb,yc)))
    for(let y=low;y<=high;y++)for(let x=left;x<=right;x++){
      const q=x+.5-xa,r=y+.5-ya, l=(q*t-r*s)/det,m=(u*r-v*q)/det
      if(l<-.00001||m<-.00001||l+m>1.00001)continue
      const index=y*this.stride+x, z=za+l*(zb-za)+m*(zc-za)
      if(z>=this.depth[index]-.0001){this.depth[index]=z;this.color[index]=color}
    }
  }
  pixels(){
    const {w,h,depth:z,color,stride}=this
    const output=new Uint8Array(w*h*4)
    const distance=new Float32Array(w*h).fill(-10000)
    const sample=[0,1,stride,stride+1]
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,p=i*4
      let r=0,g=0,b=0,n=0,d=-10000
      for(const offset of sample){
        const k=2*y*stride+2*x+offset
        if(z[k]<-9000)continue
        const c=color[k]
        d=Math.max(d,z[k]);r+=c>>16;g+=c>>8&255;b+=c&255;n++
      }
      if(n<2) continue
      distance[i]=d
      output[p]=r/n;output[p+1]=g/n;output[p+2]=b/n;output[p+3]=255
    }
    // One dark pixel around the silhouette; interior creases use the local depth jump.
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,p=4*i
      const left=x?distance[i-1]:-1e4, right=x<w-1?distance[i+1]:-1e4,
        up=y?distance[i-w]:-1e4,down=y<h-1?distance[i+w]:-1e4
      if(!output[p+3]){
        if(Math.max(left,right,up,down)>-9000){
          output[p]=11;output[p+1]=15;output[p+2]=28;output[p+3]=235
        }
        continue
      }
      const edge = up< -9000 || left< -9000
      const crease=Math.max(up,left,right,down)-distance[i]>23
      const factor=crease?.70:edge?1.1:1
      for(let channel=0;channel<3;channel++){
        const i=p+channel
        output[i]=Math.min(255,Math.round((output[i]*factor+(edge?[13,9,6][channel]:0))/6)*6)
      }
    }
    return output
  }
}

export function pitch([x,y,z]:V,angle:number):V{
  if(angle===0)return [x,y,z]
  const cos=Math.cos(angle),sin=Math.sin(angle)
  return [x,y*cos-z*sin,z*cos+y*sin]
}
export class Model {
  constructor(public screen:Raster,private yaw:number,private origin:V=[0,0,0],private tilt=0){}
  world(local:V):V{return add(this.origin,rotate(pitch(local,this.tilt),this.yaw))}
  local(p:V,angle=0,tilt=0){return new Model(this.screen,this.yaw+angle,this.world(p),this.tilt+tilt)}
  face(points:V[],c:number){
    const world=points.map(q=>this.world(q))
    const n=norm(cross(sub(world[1],world[0]),sub(world[2],world[0])))
    const fill=shade(c,n), projected=world.map(q=>this.screen.project(q))
    for(let i=1;i<projected.length-1;i++)this.screen.tri(projected[0],projected[i],projected[i+1],fill)
  }
  box([x,y,z]:V,[w,h,d]:V,c:number){
    const a=x-w/2,b=x+w/2,s=y-h/2,t=y+h/2,p=z-d/2,q=z+d/2
    // Only the top and two potentially visible side faces are necessary.
    this.face([[a,t,p],[b,t,p],[b,t,q],[a,t,q]],c)
    const u=Math.sin(this.yaw)>0?a:b, v=Math.cos(this.yaw)>0?q:p
    this.face([[u,s,p],[u,s,q],[u,t,q],[u,t,p]],c)
    this.face([[a,s,v],[b,s,v],[b,t,v],[a,t,v]],c)
  }
  // Loft through horizontal rings: [height, x radius, z radius, z offset, x offset].
  loft([x,y,z]:V,rings:[number,number,number,number?,number?][],c:number,steps=9){
    let last:V[]=[]
    for(const [dy,rx,rz,dz=0,dx=0] of rings){
      const row:V[]=[]
      for(let k=0;k<steps;k++){
        const a=Math.PI*2*(k+.5)/steps
        row.push([x+dx+Math.sin(a)*rx,y+dy,z+dz+Math.cos(a)*rz])
      }
      if(last.length)for(let k=0;k<steps;k++){
        const q=(k+1)%steps
        this.face([last[k],last[q],row[q],row[k]],c)
      }
      last=row
    }
    this.face(last,c)
  }
  tube(a:V,b:V,width:number,end:number,c:number,n=7){
    const axis=norm(sub(b,a))
    const ex=norm(cross(axis,Math.abs(axis[0])<.94?[1,0,0]:[0,1,0])), ez=cross(axis,ex)
    const low:V[]=[],high:V[]=[]
    for(let i=0;i<n;i++){
      const k=i*Math.PI*2/n
      const dir=add(mul(ex,Math.cos(k)),mul(ez,Math.sin(k)))
      low.push(add(a,mul(dir,width)));high.push(add(b,mul(dir,end)))
    }
    for(let i=0;i<n;i++){
      const q=(i+1)%n
      this.face([low[i],low[q],high[q],high[i]],c)
    }
    this.face(high,c);this.face(low,c)
  }
}
