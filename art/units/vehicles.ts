import {Model, sides, glow} from './draw'
import type {Pose} from './motion'
const rubber=0x151824, rim=0x8194a2, glass=0x213047, glint=0x41607c
const pale=0xe6dfcb, blue=0x2f5b89, teal=0x3f716e, iron=0x4a5766
function wheel(m:Model,s:number,z:number,p:Pose){
  const x=s*110, a=p.move?p.t*Math.PI/2:p.act?p.t*1.2:0
  m.tube([x-18*s,44,z],[x+16*s,44,z],43,43,rubber,18)
  m.tube([x+15*s,44,z],[x+19*s,44,z],24,24,rim,12)
  m.tube([x+18*s,44,z],[x+21*s,44,z],12,12,iron)
  for(let k=0;k<4;k++){
    const angle=a+Math.PI*k/2
    m.box([x+21*s,44+17*Math.sin(angle),z+17*Math.cos(angle)],[5,9,9],p.move&&k===0?pale:glass)
  }
}
function bars(m:Model,z:number,p:Pose){
  m.box([0,282,z],[138,9,25],rubber)
  for(const s of sides){
    const active=p.sway*s>.28
    m.box([s*43,293,z],[57,15,23],active?glow(s===1?0x42aaff:0xff5148):s===1?0x3472ac:0x853d46)
    if(active)m.box([s*43,300,z],[24,5,19],glow(0xffffdd))
  }
}
function body(m:Model,style:string,p:Pose,front:number,back:number){
  const bus=style==='bus', body=bus?teal:style==='broadcast'?pale:blue
  const center=(front-back)/2,L=front+back
  m.box([0,59,center],[218,63,L-12],rubber)
  m.box([0,103,center],[234,93,L],body)
  m.box([0,74,center],[236,8,L],bus?0xdba654:iron)
  const cabin=bus?L:191,cz=front-cabin/2
  m.box([0,206,cz],[234,130,cabin],bus?0xa6b0ae:body)
  m.box([0,271,cz],[228,15,cabin-8],pale)
  m.box([0,201,front+3],[216,101,9],glass)
  m.box([0,212,front+9],[206,57,5],glint)
  m.box([0,213,front+13],[6,90,6],rubber)
  for(const s of sides){
    m.box([s*60,164,front+11],[76,5,7],rubber)
    m.box([s*79,115,front+1],[60,42,13],iron)
    m.box([s*81,117,front+10],[41,23,9],glow(p.act?0xffdfac:0xfffccd))
    m.box([s*115,211,front-25],[53,6,11],rubber)
    m.box([s*140,193,front-25],[14,37,20],iron)
    m.box([s*118,202,front-72],[6,90,118],glass)
    m.box([s*121,218,front-59],[4,44,83],glint)
    m.box([s*96,101,-back-4],[22,53,10],glow(p.act&&p.t>.33?0xff4935:0xa13436))
    m.box([s*96,122,-back-10],[17,11,5],p.beat>.7?glow(0xffbf4b):0xa8783f)
    for(const z of [front-160,-back+162]){
      m.box([s*113,56,z],[17,42,101],rubber)
      wheel(m,s,z,p)
    }
    for(let i=0;i<Math.floor(L/110);i++)m.box([s*119,101,front-i*110-40],[4,44,3],iron)
    if(bus){
      for(let k=0;k<9;k++){
        const z=front-184-k*84
        m.box([119*s,203,z],[5,91,75],rubber)
        m.box([122*s,205,z],[4,81,68],k%3===2?0x283646:glass)
        m.box([124*s,230,z],[4,29,59],k%3===0?0x586578:glint)
        m.box([125*s,213,z],[3,4,68],iron)
        if(k===1||k===6)m.box([126*s,184,z],[3,15,29],0xb9a884)
      }
      m.box([s*120,144,center],[5,9,L-18],pale)
      if(s===-1){
        m.box([s*127,137,front-41],[5,190,69],rubber)
        m.box([s*130,152,front-41],[4,150,56],glint)
        m.box([s*132,152,front-41],[3,162,5],rubber)
      }
    }
  }
  m.box([0,112,front+5],[74,36,12],iron)
  for(let k=0;k<3;k++)m.box([0,102+11*k,front+12],[69,4,5],rubber)
  for(const z of [front,-back]){
    m.box([0,65,z],[239,22,21],0x36455a)
    m.box([0,70,z+Math.sign(z)*12],[52,16,6],0xebbf61)
  }
  if(!bus)return
  m.box([0,210,-back-3],[203,80,7],glass)
  m.box([0,224,-back-7],[190,37,3],glint)
  for(const z of [-190,124]){
    m.box([0,286,z],[147,18,144],rim)
    m.box([0,298,z],[137,10,132],0xc7cbc2)
    for(let k=0;k<6;k++)m.box([0,305,z-44+k*16],[101,6,7],iron)
  }
  for(const s of sides)m.box([106*s,280,0],[7,5,L-50],rim)
  bars(m,346,p)
}
export function vehicle(m:Model,id:string,p:Pose){
  if(id==='bus'){body(m,id,p,448,448);return}
  const water=id==='water'
  body(m,id,p,360,360)
  if(water){
    m.box([0,186,-89],[221,99,511],iron)
    m.tube([0,195,-343],[0,195,156],106,106,rim,14)
    for(let z=-322;z<150;z+=114)m.tube([0,195,z],[0,195,z+9],110,110,iron,14)
    for(const s of sides){
      m.box([112*s,179,-87],[6,33,489],blue)
      m.box([116*s,171,-87],[4,7,482],pale)
    }
    bars(m,287,p)
    const turret=m.local([0,306,-38],p.act?p.beat*.93:0)
    turret.tube([0,0,0],[0,21,0],55,44,iron)
    turret.box([0,33,0],[31,36,51],blue)
    turret.tube([0,44,0],[0,62,153],11,7,rim)
    turret.box([0,61,147],[20,17,22],rubber)
    return
  }
  m.box([0,193,-98],[225,110,492],pale)
  m.box([0,252,-98],[237,12,515],iron)
  const power = p.act ? .56 + .44*Math.sin(6*Math.PI*p.t) : .35+.3*p.beat
  m.box([0,285,238],[108,14,35],rubber)
  m.box([0,295,238],[25+65*power,7,24],glow(power>.55?0xff9c43:0x91c9ac))
  m.box([0,188,-98],[227,33,495],0xb35b40)
  for(let i=0;i<3;i++){
    const z=-270+i*157
    m.box([0,304,z],[186,101,132],rubber)
    for(const s of sides){
      m.tube([76*s,308,z],[109*s,308,z],30,45,iron,12)
      m.tube([108*s,308,z],[111*s,308,z],38,38,0x191c26,12)
      m.tube([111*s,308,z],[115*s,308,z],15,16,rim,9)
      const energy= p.act?.6+.38*Math.sin(p.t*6.28*3+i):.14+.12*p.beat
      m.box([114*s,245,z],[5,12,10+energy*84],glow(energy>.55?0xffba51:0x78bdb1))
    }
  }
}
