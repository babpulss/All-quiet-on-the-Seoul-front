import {Model, add, sub, mul, dot, norm, mix, sides, pitch, glow, type V} from './draw'
import {gait, type Pose} from './motion'

const navy=0x263550, boot=0x171929, armor=0x334461, trim=0x7298be, steel=0x88a5bc, white=0xeee5d1
const skin=0xe39967, palm=0xf1ae79, hair=0x2a202b, dark=0x171c29, jean=0x3b445f, gold=0xffbe34
const fabrics:Record<string,number>={shield:navy,mobile:0x2c405b,chief:navy,medic:0x358787,candle:0xbc735f,march:0x477688,chant:0xa94a3e,lead:0x416f68,yellow:0xf9ac17}

// Location of the joint on a two-bone chain, solved from its end and a bend direction.
function joint(a:V,b:V,bend:V,upper:number,lower:number):V {
  const ab=sub(b,a), k=norm(ab), len=Math.max(.01,Math.hypot(...ab))
  const along=Math.max(0,Math.min(len,(upper*upper-lower*lower+len*len)/(2*len)))
  const side=norm(sub(bend,mul(k,dot(k,bend))))
  return add(mix(a,b,along/len),mul(side,Math.sqrt(Math.max(0,upper*upper-along*along))))
}
function legs(m:Model,p:Pose,hip:number,uniform:boolean) {
  for(const sign of sides){
    const g=gait(p.t+(sign<0?.5:0))
    const sideStep=sign===1?Math.sin(p.turn)*7:0
    const stride=p.move?g.travel:sign*(6+p.stance*22)
    const lower=p.bend*(sign>0?33:-29)
    const ankle:V=[sign*(p.move?10:14+4*p.stance),8+(p.move?g.height:0)+sideStep,stride+lower]
    const h:V=[sign*10,hip,p.reach*.65]
    const knee=joint(h,ankle,[.07*sign,0,1],45,44)
    const trousers=uniform?0x26324b:jean
    m.tube(h,knee,11,8.4,trousers)
    m.tube(knee,ankle,9,5.6,trousers)
    m.tube(mix(ankle,knee,.02),mix(ankle,knee,uniform?.53:.22),7,7.7,uniform?boot:dark)
    m.tube(mix(h,knee,.84),mix(ankle,knee,.84),9.4,9.3,uniform?armor:0x434861)
    if(uniform)m.box(add(knee,[0,0,7]),[12,11,5],0x171f32)
    const shoe=m.local(ankle,sign*.10)
    shoe.box([0,-2,4],[13,9,24],uniform?boot:0x232133)
    shoe.box([0,-6.5,4],[14,3,25],uniform?dark:0xc7bca5)
    shoe.box([0,0,11],[12,4,8],uniform?0x333c4b:0x645964)
  }
}
function head(m:Model,id:string,uniform:boolean,p:Pose){
  const f=m.local([0,66,6+10*p.bend],p.look)
  f.loft([0,0,0],[[-8,7,6],[-4,11,11,2],[5,13,13],[16,12,12],[21,7,7]],skin)
  f.box([0,3,13],[4,5,4],0xfeaf71)
  for(const s of sides)f.box([5*s,7,12.5],[3.8,2.4,2],0x382633)
  f.box([0,-.4,12],[5,1.5,2],0x904b3c)
  if(uniform){
    f.loft([0,0,-1],[[5,16,17],[12,17,18],[20,16.5,16],[27,11,12],[29,5,6]],0x21304a,12)
    f.loft([0,0,-1],[[9,17.2,18.5],[12,17.2,18.5]],id==='chief'?white:id==='mobile'?0x60b4b5:steel,12)
    f.box([0,12,16],[28,4,7],boot)
    f.box([0,7,17],[25,6,3],0x577490)
    f.box([-5,8,19],[11,2,1.4],glow(0xb6d5dd))
    f.box([-6,22,10],[7,2.8,5],0xb1cfdf)
    for(const s of sides)f.box([14*s,1,1],[5,15,15],0x172336)
    f.box([0,-6,9],[16,3,8],0x242636)
  } else {
    f.loft([0,0,-3],[[4,13,12],[15,14,15],[22,12,12],[25,7,7]],hair)
    f.box([0,7,-10],[21,16,10],hair)
    f.box([-4,12,9],[17,7,7],hair)
    if(id==='candle'||id==='lead'){
      f.loft([0,-16,-11],[[0,13,7,-4],[17,15,10],[27,13,7]],0x372632)
      f.box([-12,0,2],[5,23,8],hair)
    }
    if(id==='medic'||id==='chant'){
      const tint=id==='chant'?0xd0493d:white
      f.loft([0,0,0],[[11,15,16],[20,14,14],[25,8,9]],tint)
      f.box([0,11,16],[25,3,15],tint)
      if(id==='medic')f.box([0,18,14],[6,7,3],0x218a7d)
    }
    if(id==='yellow')f.box([6,14,10],[12,4,7],0x312633)
  }
}
function shield(m:Model,small:boolean){
  const w=small?44:62,h=small?64:106
  const pane=small?0x3a637b:0x475f7e
  m.box([0,0,0],[w,h,4],0x1b293e)
  m.box([0,0,1],[w-5,h-5,4],pane)
  for(const s of sides){
    m.box([s*(w/2-2),0,2],[3,h-4,3],steel)
    m.box([0,s*(h/2-2),2],[w,3,3],0xa9bfc7)
    m.box([s*(w/2-6),0,0],[3,h-9,8],0x34516a)
    m.box([s*10,0,-4],[4,19,9],boot)
  }
  m.face([[-w*.34,h*.45,3.2],[-w*.17,h*.45,3.2],[w*.24,-h*.43,3.2],[w*.09,-h*.43,3.2]],0x7491aa)
  m.box([0,h*.24,4],[w-5,small?11:17,3],0x223451)
  if(!small){
    const glyphs=['11101101111','00100100001','01101101111','00100101101','01110000100','01010011111','01110001001']
    for(const [y,s] of glyphs.entries())for(let j=0;j<s.length;j++)if(s[j]==='1')
      m.box([(j-5)*3,h*.24+7-y*2.3,6],[3.3,2.5,1],glow(0xe1e6dd))
  }else m.box([0,h*.24,6],[w*.55,3,1],glow(0xc2e3da))
}
function horn(m:Model){
  m.box([0,3,0],[5,12,6],dark)
  m.tube([0,9,-5],[0,10,6],5,5,navy)
  m.tube([0,10,4],[0,11,22],6,13,white,10)
  m.tube([0,11,21],[0,11,24],14,14,0xcb5533,10)
  m.tube([0,11,24],[0,11,25],11,11,0x462633,10)
  m.tube([0,11,24],[0,11,26],4,4,steel)
}
function flag(m:Model,p:Pose){
  m.tube([0,-94,0],[0,108,0],1.9,1.9,0xd1b189)
  const wave=(k:number,h:number):V=>[-k*10,104-h*39-k*1.2+Math.sin(k*.73-p.t*6.28)*k*.44,
    Math.sin(k*1.12-p.t*6.28)*k*1.6+(k*.2*h)]
  for(let k=0;k<7;k++){
    m.face([wave(k,0),wave(k,.83),wave(k+1,.83),wave(k+1,0)],k%3===0?0xc34637:0xdf6840)
    m.face([wave(k,.83),wave(k,1),wave(k+1,1),wave(k+1,.83)],0xffc370)
  }
}
function cup(m:Model,lit:boolean,t:number){
  m.loft([0,0,0],[[0,4,4],[13,7,7]],lit?glow(0xffce78):white,8)
  m.tube([0,12,0],[0,14,0],8,8,glow(0xfff0ba))
  if(!lit)return
  const f=Math.sin(t*12*Math.PI)
  m.loft([0,14,0],[[0,3,3],[5,4,4],[13+3*f,.7,.7,1,f*2]],glow(0xff9f1e))
  m.box([0,17,2],[4,6,3],glow(0xfffec0))
}
function bag(m:Model){
  m.box([0,-13,0],[15,23,32],0xe6dfc9)
  m.box([0,-1,0],[16,5,32],0x21665e)
  for(const s of sides){
    m.box([8*s,-13,0],[2,15,5],0x107566)
    m.box([8*s,-13,0],[2,5,15],0x107566)
  }
}
export function actor(model:Model,id:string,p:Pose){
  const m=model.local([0,0,0],p.turn)
  const uniform=['shield','mobile','chief'].includes(id)
  const isShield=id==='shield'||id==='mobile'
  const hip=94+p.bob-42*p.bend-p.drop
  legs(m,p,hip,uniform)
  const tilt=p.move?5:0
  const base=m.local([p.move?p.beat*2.5:0,hip,tilt+6*p.bend+p.reach*.65],p.move?-.13*p.sway:id==='lead'?-p.action*.86:0,p.lean)
  const color=fabrics[id]
  base.loft([0,0,0],[[-9,18,12],[3,19,15],[19,16,12,3],[44,22,14,4],[53,20,11,5],[56,10,9,6]],color,10)
  base.tube([0,51,5],[0,62,6],8,8,skin)
  base.loft([0,0,0],[[2,19,15],[7,19,15]],uniform?boot:color)
  if(uniform){
    base.box([0,32,4],[33,38,26],boot)
    for(const z of [-11,20]){
      base.box([0,33,z],[31,29,7],armor)
      base.box([0,38,z],[25,6,8],0x192c47)
      base.box([0,38,z],[14,2,9],steel)
      for(const s of sides)base.box([13*s,36,z],[4,30,8],0x1f2c44)
    }
    for(const s of sides)base.box([s*17,6,1],[12,12,15],0x161f32)
    base.box([0,6,16],[9,5,4],steel)
  }else if(id==='yellow'){
    base.loft([0,0,-5],[[33,12,10,-7],[47,19,14],[55,16,14]],0xb05b14)
    base.box([0,29,17.4],[2,43,3],0x5b371c)
    base.box([0,46,-17],[21,5,5],gold)
    for(const s of sides)base.box([13*s,14,12],[7,2,3],0x905623)
  }else if(id==='lead'||id==='march'){
    base.box([0,26,-12],[30,34,15],0x29293b)
    base.box([0,23,-21],[24,16,6],0x4e4150)
    for(const s of sides)base.box([13*s,41,13],[4,24,7],0x3b3440)
  }else if(id==='medic'){
    base.box([0,34,-10],[31,19,3],white)
    base.box([0,34,-12],[6,15,2],0x288c82)
    base.box([0,34,-12],[15,5,2],0x288c82)
  }
  head(base,id,uniform,p)
  const small=id==='mobile'
  const angle=(1-p.shield)*(small?1.42:.48)
  const wall:V=[(1-p.shield)*(small?30:17),small?2: -21+(1-p.shield)*8,small?13+p.shield*28:45]
  // Keep the plate in front of the lead boot as the pelvis drops.
  const slope=-p.lean*.79-.12*p.stance
  if(isShield){
    wall[1]+=p.stance*(small?17:27)+p.lean*36
    wall[2]+=p.reach*.67
  }
  const handles=base.local(wall,angle,slope)
  for(const sign of sides){
    const shoulder:V=[21*sign,46,5]
    const walk=sign*p.sway*(p.move?24:3)
    let hand:V=[sign*26,-13+Math.abs(walk)*.36,8+walk]
    const s=p.signal
    if(isShield&&(!small||sign===1||p.shield>.25)){
      const grip=pitch([sign*10,2,-8],slope)
      const target=add(wall,[grip[0]*Math.cos(angle)+grip[2]*Math.sin(angle),grip[1],grip[2]*Math.cos(angle)-grip[0]*Math.sin(angle)])
      if(small&&sign===-1)hand=mix(hand,target,p.shield)
      else hand=target
    }
    if((id==='chief'||id==='chant')&&sign===-1){
      hand=mix([-26,12,29],[-8,51,28],s)
      horn(base.local(hand,.38*(1-s)))
    }else if(id==='chant'&&sign>0){
      hand=mix(hand,[30,104+p.sway*4,17],s)
    }else if(id==='chief'&&sign>0){
      hand=mix(hand,[57,50+p.beat*16,22],s)
    }else if(id==='lead'&&sign<0){
      hand=mix(hand,[-56,68+p.beat*12,15],s)
    }else if(id==='medic'&&sign>0){
      hand=[29,-10-10*p.bend,14+walk*.42+20*p.bend];bag(base.local(hand))
    }else if(id==='medic'&&sign<0){
      hand=mix(hand,[-12,-12,31],p.bend)
    }else if(id==='candle'){
      if(sign>0){hand=[14,27+p.beat*2,33];cup(base.local(hand),true,p.t*.75)}
      else hand=mix(hand,[5,48,39],s)
    }else if(id==='yellow'){
      hand=sign>0?[14,25-p.collect*19,32]:mix([-14,31,32],[12,12,32],p.collect)
      if(sign===1||p.collect<.96)cup(base.local(hand),false,p.t)
      if(p.collect>.9&&sign===1)cup(base.local(add(hand,[0,3,0])),false,p.t)
    }else if(id==='march'&&sign===-1){
      hand=[-25,22+10*s,30]
      flag(base.local(hand,p.beat*.13+p.signal*.67),p)
    }
    if(!uniform&&p.stance){
      const guard:V=[sign*18,42+sign*5,43+p.reach]
      if(id!=='candle'||sign<0)hand=mix(hand,guard,p.stance)
    }
    const elbow=joint(shoulder,hand,[sign*.36,-.46,-1],32,31)
    base.tube(shoulder,elbow,9,7,color)
    base.tube(elbow,hand,7.4,4.2,uniform?navy:color)
    base.tube(mix(shoulder,elbow,.04),mix(shoulder,elbow,.34),10,9.5,uniform?armor:color)
    if(uniform)base.tube(mix(shoulder,elbow,.35),mix(shoulder,elbow,.48),9.6,9,id==='chief'?gold:trim)
    base.box(hand,[9,10,10],uniform?dark:palm)
  }
  if(isShield)shield(handles,small)
}
