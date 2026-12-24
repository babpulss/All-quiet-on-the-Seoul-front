import {height,width,X,Y} from './projection'
import {areas,broadcast} from './world'
export type Paint=CanvasRenderingContext2D
export const font='Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
export function surface(w=width,h=height){
  const tile=document.createElement('canvas')
  tile.width=w;tile.height=h
  return tile
}
export function brush(seed:number){
  let x=seed
  return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
}
export function fill(c:Paint,x:number,y:number,w:number,h:number,color:string){
  c.fillStyle=color;c.fillRect(x,y,w,h)
}
export function line(c:Paint,x:number,y:number,u:number,v:number,color:string,weight=2){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=weight;c.strokeStyle=color;c.stroke()
}
export function label(c:Paint,msg:string,x:number,y:number,sz:number,color:string,align:CanvasTextAlign='center',weight=700){
  c.font=weight+' '+sz+'px '+font;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(msg,x,y)
}
export function glow(c:Paint,x:number,y:number,w:number,h:number,color:string){
  c.save();c.translate(x,y);c.scale(w,h)
  const s=c.createRadialGradient(0,0,0,0,0,1)
  s.addColorStop(0,color);s.addColorStop(1,'rgba(0,0,0,0)')
  c.fillStyle=s;c.fillRect(-1,-1,2,2);c.restore()
}
function island(c:Paint,x:number,w:number){
  const y=Y(30)
  fill(c,x-3,y-3,w+6,62,'#151825')
  fill(c,x,y,w,53,'#555261')
  for(let i=1;i<3;i++)fill(c,x,y+i*17,w,1,'#333345')
  for(let i=0;i<w;i+=19)fill(c,x+i,y,1,49,'#34384d')
  fill(c,x,y+48,w,7,'#202338')
  fill(c,x,y+47,w,2,'#a89278')
  fill(c,x,y+54,w,2,'#af753d')
}
function lamp(c:Paint,x:number,y:number,side=1){
  const tx=x+side*44
  glow(c,tx,y+27,194,134,'rgba(255,168,67,.33)')
  const rnd=brush(x)
  for(let j=0;j<100;j++){
    fill(c,tx-26+rnd()*50,y-27+rnd()*132,2+rnd()*24,1+rnd()*2,'#f0a95623')
  }
  line(c,x,y,x+29,y+25,'#080f204f',6)
  fill(c,x-6,y-6,13,9,'#171829')
  line(c,x,y,x,y-102,'#111827',7)
  line(c,x+1,y-6,x+1,y-102,'#82705b',2)
  line(c,x,y-101,tx,y-111,'#121425',7)
  line(c,x,y-103,tx,y-113,'#856d4b',1)
  glow(c,tx,y-104,68,55,'#ff8a1eaa')
  glow(c,tx,y-104,26,23,'#ff9900b0')
  fill(c,tx-10,y-112,22,8,'#302738')
  fill(c,tx-8,y-106,17,4,'#fff0b7')
}
function shrub(c:Paint,x:number,y:number,w:number,seed:number){
  const rnd=brush(seed)
  fill(c,x-1,y-1,w+2,24,'#151420')
  fill(c,x,y,w,19,'#796855')
  for(let i=0;i<w*3;i++){
    const tx=x+Math.round(rnd()*(w-5)),ty=y+Math.round(rnd()*15)-4
    fill(c,tx,ty,5,5,['#152431','#1d3134','#263a32','#40503d','#635434'][Math.floor(rnd()**1.6*5)])
  }
}
function gate(c:Paint,x:number,y:number,subway:boolean){
  fill(c,x+8,y-12,146,51,'#121726')
  for(let i=0;i<8;i++){
    fill(c,x+11,y-10+i*5,139,3,i<3?'#595263':'#958272')
    fill(c,x+11,y-8+i*5,139,2,'#2a2935')
  }
  for(const s of [x+7,x+151]){
    fill(c,s-4,y-10,9,44,'#191d2e')
    fill(c,s-4,y-12,8,40,'#b29975')
    fill(c,s-3,y-16,3,49,'#d2c1a8')
  }
  if(subway){
    fill(c,x+1,y-51,158,36,'#152032')
    fill(c,x+3,y-48,154,3,'#519485')
    fill(c,x+9,y-42,20,20,'#7061a4')
    label(c,'5',x+19,y-31,16,'#fff3df')
    label(c,'광화문',x+84,y-31,18,'#eadcc0')
    for(const s of [x+11,x+144])fill(c,s,y-16,5,17,'#292742')
    glow(c,x+80,y+20,71,54,'#e7782760')
  }else{
    line(c,x+80,y-26,x+80,y+14,'#1f2028',6)
    line(c,x+81,y-27,x+81,y+12,'#ddac70',2)
    fill(c,x+100,y-40,61,41,'#1f2639')
    for(let j=0;j<7;j++)fill(c,x+103,y-32+4*j,55,2,'#756665')
    fill(c,x+96,y-44,70,10,'#94563b')
  }
}
export function landscape(night:HTMLImageElement){
  const bg=surface(),c=bg.getContext('2d')!
  const rand=brush(20080610)
  c.drawImage(night,0,291,night.width,380,0,0,width,Y(9)+8)
  const street=c.createLinearGradient(0,292,0,960)
  street.addColorStop(0,'#20233a');street.addColorStop(.39,'#353648');street.addColorStop(.71,'#202438');street.addColorStop(1,'#171e2d')
  c.fillStyle=street;c.fillRect(0,Y(9)+8,width,680)
  for(const x of [65,245,589,798,1007,1324,1594,1738]){
    glow(c,x,310,177,167,'#ee953443')
    for(let i=0;i<82;i++)fill(c,x-38+rand()*73,297+rand()**2*115,rand()*33,rand()*3,'#ffaa481c')
  }
  // Lane seams, repair patches and the two east-west crossings.
  for(let i=0;i<1700;i++)fill(c,rand()*1920,300+rand()*680,rand()*90,rand()*18,'#080b1610')
  for(const y of [354,420,590,652,724]){
    for(let x=20;x<width;x+=132)fill(c,x,y,58,3,'#c6c4be64')
  }
  for(const y of [490,497])fill(c,0,y,width,3,'#dca542aa')
  for(const y of [738,745])fill(c,0,y,width,2,'#ce914378')
  for(const site of areas){
    const x=X(site.x)
    for(let k=-4;k<=4;k++)fill(c,x-11+k*31,465,19,90,'#c9bbb166')
    for(const y of [454,563])fill(c,x-144,y,288,4,'#c9b9a579')
  }
  for(let i=0;i<8;i++){
    const x=111+236*i
    for(let y=769;y<970;y+=72)fill(c,x,y,4,35,'#abb1b67f')
    if(i===7)continue
    const mid=x+114
    fill(c,mid-4,806,8,36,'#b8b5aa7a')
    for(let k=0;k<11;k++)fill(c,mid-k*1.3,796+k*1.7,k*2.6,2,'#b8b5aa7a')
  }
  for(const x of [211,1118,1866]){
    c.fillStyle='#161a28';c.beginPath();c.ellipse(x,651,18,10,0,0,7);c.fill()
    for(let i=-2;i<3;i++)fill(c,x-12,651+i*3,24,1,'#62574f')
  }
  for(let i=0;i<93000;i++){
    const x=Math.floor(rand()*960)*2,y=297+Math.floor(rand()*332)*2
    fill(c,x,y,2+Math.floor(rand()*3)*2,2,i%2?'#b6a19c0c':'#04061514')
  }
  for(const [x,w] of [[0,14],[32,7],[43,8],[69,8],[81,7],[106,14]]){
    island(c,X(x),X(w))
    if(x>0&&x<106)shrub(c,X(x)+5,Y(31.5),X(w)-10,256+x)
  }
  gate(c,38,499,false);gate(c,1726,499,true)
  for(const [x,s] of [[12,1],[34,1],[86,-1],[108,-1]])lamp(c,X(x),Y(34),s)
  // Cross-street tyre arcs, old road paint and the small handbills which
  // catch the street lamps. Draw into the static pavement once.
  for(const [x,y,a] of [[115,590,-.34],[764,699,.11],[1185,781,-.24],[1350,595,.14],[284,732,-.15]]){
    c.save();c.translate(x,y);c.scale(1,.48);c.rotate(a)
    for(const w of [0,55])for(let i=0;i<7;i++){
      c.strokeStyle='#0e112127';c.lineWidth=2
      c.beginPath();c.arc(0,-552,555+w+i*2,.79,1.89);c.stroke()
    }
    c.restore()
  }
  for(const [a,b] of [[11,590],[175,566],[551,560],[683,732],[1149,737],[1506,670],[1658,544],[1824,662]]){
    glow(c,a,b,200,247,'#ff963126')
    for(let i=0;i<115;i++){
      const r=rand(),w=rand()**2*58
      fill(c,Math.floor(a-w/2+(rand()-.5)*73),Math.floor(b+(r-.47)*334),w,rand()*2+1,i%2?'#ffa73c10':'#c16f4226')
    }
  }
  for(let j=0;j<190;j++){
    const x=Math.round(rand()*1920),y=Math.round(574+rand()*320)
    if(j%4===0){
      c.save();c.translate(x,y);c.rotate((rand()-.5)*1.5)
      fill(c,0,2,9,6,'#0a112888')
      fill(c,-1,0,9,5,j%3?'#d3c5ac91':'#d3755693')
      fill(c,0,1,6,2,'#2227374f')
      c.restore()
    }else fill(c,x,y,Math.round(rand()*6),2,'#edccb234')
  }
  // Deep shadows on the approaches keep bodies visible without outlines on the ground.
  const vignette=c.createLinearGradient(0,835,0,960)
  vignette.addColorStop(0,'#10122200');vignette.addColorStop(1,'#0b101bad')
  c.fillStyle=vignette;c.fillRect(0,834,1920,126)
  return bg
}

export function chart(){
  const map=surface(),c=map.getContext('2d')!,r=brush(2468)
  fill(c,0,0,width,height,'#ddd4b8')
  for(let j=0;j<90;j++){
    const x=Math.floor(r()*27)*78,y=Math.floor(r()*14)*74
    fill(c,x+4,y+4,68,62,['#b4b1a0','#c9c0a4','#b0b3a3','#c8bfa3'][j%4])
    fill(c,x+9,y+8,59,49,'#d0c8af')
  }
  for(let i=0;i<51;i++){
    const x=r()*width,y=r()*height
    line(c,x,y,x+r()*68,y+230,'#9c927844',3)
  }
  for(const x of [X(23),X(60),X(97)]){
    line(c,x,-40,x,1110,'#afa791',296);line(c,x,-10,x,1180,'#f3ebd2',288)
    line(c,x,-10,x,1130,'#d1b58a',4)
  }
  for(const y of [393,678]){
    line(c,0,y,1920,y,'#aa9d84',206);line(c,0,y,1920,y,'#efe6cb',199)
    c.setLineDash([34,31]);line(c,0,y,1920,y,'#b6a889',2);c.setLineDash([])
  }
  fill(c,0,0,width,289,'#cac4ac')
  for(let i=0;i<25;i++)fill(c,i*80,26,71,187,'#bcb399')
  fill(c,762,0,399,264,'#ebe2c5')
  for(const x of [861,1059])line(c,x,0,x,277,'#d1b188',3)
  fill(c,941,103,38,40,'#787864')
  label(c,'이순신 장군 동상',960,182,25,'#5d5343')
  for(let i=0;i<10;i++){
    fill(c,365+i*119,234,117,52,'#6e6051')
    fill(c,367+i*119,236,113,47,'#887260')
  }
  label(c,'고 정    컨 테 이 너',958,260,21,'#fff5dc')
  label(c,'세종문화회관',404,172,27,'#685c4e')
  label(c,'교보빌딩',1516,172,27,'#685c4e')
  const truckX=X(broadcast.x),truckY=Y(broadcast.y)
  fill(c,truckX-X(broadcast.width)/2,truckY-broadcast.depth*4.5,X(broadcast.width),broadcast.depth*9,'#6e6051')
  label(c,'방송차',truckX,truckY-28,21,'#685c4e')
  label(c,'종로',1777,671,26,'#897965');label(c,'새문안로',145,671,26,'#897965')
  for(const a of areas)for(let j=-4;j<=4;j++)fill(c,X(a.x)+j*31-9,460,18,91,'#c9bea5')
  for(const x of [41,79])fill(c,X(x)-32,Y(27),64,90,'#eee7d0')
  for(const x of [480,960,1440])fill(c,x,0,3,960,'#85725128')
  fill(c,0,503,width,3,'#846d4c25')
  for(let i=0;i<80000;i++)fill(c,r()*width,r()*height,1+r()*3,1+r()*2,i%2?'#7357360f':'#fffdf014')
  return map
}
