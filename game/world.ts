import type {Training} from './training'
import {CommandQueue} from './commands'

// Map units are one walking place wide. Discrete cells are exclusive, while
// interpolation, facing and footfall time are continuous at render time.
export const W=120,H=80,size=W*H
export const tickMs=100,endTick=3700,turnTick=2200
export const areas=[
  {id:'A',name:'서측 계단',x:23,y:32},
  {id:'B',name:'중앙 횡단보도',x:60,y:32},
  {id:'C',name:'동측 출구',x:97,y:32}
]
export const gaps=[41,79]
export const broadcast={x:13,y:22,width:6,depth:2}
export const facilities=[{x:14,y:35,name:'매점 셔터'},{x:105,y:35,name:'출구 유리'}]
export const col=(i:number)=>i%W
export const row=(i:number)=>Math.floor(i/W)
export const at=(x:number,y:number)=>x<0||x>=W||y<0||y>=H?-1:Math.floor(x)+Math.floor(y)*W
export const point=(i:number)=>({x:col(i)+.5,y:row(i)+.5})
export type Point={x:number,y:number}
export type Line=Point&{width:number,angle:number}
export const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
export const deltas=[-W,-W+1,1,W+1,W,W-1,-1,-W-1]
export const sector=(dx:number,dy:number)=>(Math.round(Math.atan2(dx,-dy)*4/Math.PI)+8)%8
export function walkable(k:number){
  const x=col(k),y=row(k)
  if(x<1||x>=119||y<9||y>=79)return false
  if(Math.abs(x+.5-broadcast.x)<broadcast.width/2&&Math.abs(y+.5-broadcast.y)<broadcast.depth/2)return false
  if(y<30||y>=36)return true
  return areas.some(a=>x>=a.x-9&&x<a.x+9)||gaps.some(g=>x>=g-2&&x<g+2)
}
export function zoneFor(k:number) {
  if(row(k)<28||row(k)>=36)return -1
  const x=col(k)
  return areas.findIndex(a=>x>=a.x-9&&x<a.x+9)
}
export type CrowdState='north'|'wait'|'choir'|'watch'|'return'|'gone'|'duty'|'rescue'|'relief'
export type Agent={
  rescueGate?:0|2,
  reaction?:'yield'|'push'|'detour',reactionUntil?:number,
  duty?:'guard'|'custody'|'replacement'|'mediator', braceUntil?:number, engagedAt?:number, frontAt?:number,
  id:number,team:number,role:string,state:CrowdState,cell:number,from:number,moved:number,due:number,
  face:number,offset:number,goal:number,rank:number,launch:number,entered:number,wait:number,
  pressure:number,injured:boolean,holdUntil:number,turnAt:number,lastAdvance:number,
  retired:boolean,route:number,routeUntil:number,strides:number
}
export type Squad={
  site:number,assigned:number,id:number,line:Line,org:number,post:number[],target:Set<number>,members:Agent[],flow:Int16Array|null,
  arrived:number,rest:boolean,rally:number,advance:number,
  ready:number,quiet:number,contact:number,contactSite:number,backing:number,moving:boolean,started:number,lastLow:number,blocked:boolean
}
export type Exchange={
  id:number,crest:number,force:number,edge:number,alert:number,until:number,
  brace:number,rush:number,regroup:number,hit:number,defense:number,contact:number,
  yieldAt:number,counters:number
}
function front(id:number):Exchange{
  return {id,crest:0,force:0,edge:0,alert:-1,until:0,brace:0,rush:0,regroup:0,hit:-500,
    defense:0,contact:0,yieldAt:0,counters:0}
}
export type Zone={held:boolean,police:number,north:number,progress:number}
export type Bus={x:number,y:number,slot:number,launch:number,used:boolean,stopped:boolean,waiting:boolean,moved:number,ox:number,oy:number}
export type Damage='injury'|'facility'
export type Mark='turn'|'last'|'damage'|'end'
export type Signal={tick:number,code:string,message:string,area?:number}
export type Shot={tick:number,people:Agent[],bus:Bus}
export type Game={
  training?:Training,commands:CommandQueue,
  tick:number,fronts:Exchange[],end:'collapse'|'time'|'rescued'|'isolated'|'dismissed'|'withdrawn'|null,lost:number,squads:Squad[],people:Agent[],zones:Zone[],
  bus:Bus,occ:Int16Array,blocked:Uint8Array,paths:Map<string,Int16Array>,events:Signal[],
  homes:number,turned:boolean,injuries:number,damage:Damage|null,wear:number[],broken:boolean[],
  shots:Partial<Record<Mark,Shot>>,firstLoss:boolean,warnAt:number,
  crowding:number[],busObstacle:number[],orders:number
}
export const restLine=(id:number):Line=>({x:[21,63,91,35][id],y:id===3?16:12,width:18,angle:0})
export function rank(line:Line):number[]{
  const {x,y,angle}=line
  const width=Math.round(clamp(line.width,12,24))
  const c=Math.cos(angle),s=Math.sin(angle)
  const set=new Set<number>()
  // Rows extend behind the indicated front. A rounded diagonal may lose a
  // cell to its neighbour, so continue to the next row until all 54 fit.
  for(let i=0;i<width*12&&set.size<54;i++){
    const dx=(i%width)-(width-1)*.5,back=Math.floor(i/width)
    set.add(at(x+dx*c+back*s,y+.5+dx*s-back*c))
  }
  return [...set]
}
export function busCells(bus:Pick<Bus,'x'|'y'> & {ox?:number}){
  const cells:number[]=[]
  const west=bus.ox!==undefined&&bus.ox!==bus.x
  const w=west?5:2,h=west?2:5
  for(let y=bus.y-h;y<bus.y+h;y++)for(let x=bus.x-w;x<bus.x+w;x++)cells.push(at(x,y))
  return cells
}
export function validLine(g:Game,l:Line){
  if(!Number.isFinite(l.angle+l.x+l.y+l.width)||l.width<12||l.width>24)return false
  const cells=rank(l)
  return cells.length===54&&cells.every(k=>g.blocked[k]===0)
}
export function position(a:Agent,tick:number){
  const d=clamp((tick-a.moved)/Math.max(1,a.due-a.moved),0,1)
  return {x:col(a.from)*(1-d)+col(a.cell)*d+.5,y:row(a.from)*(1-d)+row(a.cell)*d+.5}
}
export function signal(g:Game,code:string,message:string,area?:number){
  const e={tick:g.tick,code,message,area}
  g.events.push(e)
}
export function snapshot(g:Game,key:Mark){
  g.shots[key]={tick:g.tick,people:g.people.map(a=>({...a})),bus:{...g.bus}}
}
export function makeLine(a:Point,b:Point,previous=0):Line{
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
  if(len<2)return {x:Math.round(b.x),y:Math.floor(b.y),angle:0,width:18}
  let angle=Math.atan2(dy,dx)
  if(Math.cos(angle-previous)<0)angle+=Math.PI
  return {x:Math.round((a.x+b.x)*.5),y:Math.floor((a.y+b.y)*.5),angle,width:clamp(Math.round(len),12,24)}
}
export function spawnAgent(g:Game,cell:number,role:string,state:CrowdState,team=-1,goal=0,rank=0,launch=0){
  if(g.occ[cell]!==-1||g.blocked[cell])throw Error('중복된 초기 위치 '+cell)
  const id=g.people.length
  const a:Agent={id,cell,from:cell,team,role,state,goal,launch,rank,
    moved:-20,due:0,face:team<0?0:4,offset:(id*97+13)%101,entered:-1,wait:0,pressure:0,injured:false,
    turnAt:0,holdUntil:0,retired:false,lastAdvance:-1,route:-1,routeUntil:0,strides:0}
  g.occ[cell]=id;g.people.push(a)
  return a
}
export function newGame(centreHeld=false):Game{
  const bus:Bus={x:103,y:15,slot:-1,launch:-1,used:false,stopped:false,waiting:false,moved:-10,ox:103,oy:15}
  const g:Game={
    commands:new CommandQueue(),
    tick:0,fronts:areas.map((_,i)=>front(i)),end:null,lost:0,squads:[],people:[],zones:areas.map((_,i)=>({held:centreHeld||i!==1,police:i===1&&!centreHeld?0:18,north:i===1&&!centreHeld?12:0,progress:0})),
    bus,occ:new Int16Array(size).fill(-1),blocked:new Uint8Array(size),paths:new Map(),events:[],homes:0,
    turned:false,injuries:0,damage:null,wear:[0,0],broken:[false,false],shots:{},firstLoss:false,
    warnAt:-200,crowding:[],orders:0,busObstacle:busCells(bus)
  }
  for(let k=0;k<size;k++)if(!walkable(k))g.blocked[k]=1
  for(const cell of g.busObstacle)g.blocked[cell]=2
  const spawn=spawnAgent.bind(null,g)
  const bend=(x:number)=>Math.abs(x+.5-60)>=6?1:Math.abs(x+.5-60)<3?-1:0
  for(let i=0;i<4;i++){
    const line:Line={x:[23,60,97,32][i],y:[35,centreHeld?35:30,35,16][i],angle:0,width:18}
    const post=rank(line).map(k=>i===1&&!centreHeld?k+bend(col(k))*W:k)
    const members=post.map((k,j)=>spawn(k,j===45?'chief':i===3?'mobile':'shield','duty',i,0,j))
    g.squads.push({site:i===3?-1:i,assigned:0,id:i,line,org:i===1&&!centreHeld?60:100,post,target:new Set(post),members,flow:null,arrived:54,rest:false,
      rally:0,advance:0,ready:0,quiet:0,contact:0,contactSite:-1,backing:0,moving:false,started:0,lastLow:-300,blocked:false})
  }
  for(let n=0;n<(centreHeld?0:12);n++){
    const a=spawn(at(54+n,31+bend(54+n)),'lead','north',-1,1,n)
    a.entered=0
  }
  for(let n=0;n<12;n++){
    const a=spawn(at(52+n%6,19+Math.floor(n/6)*2),n===0?'yellow':n%4===1?'lead':'candle','choir',-1,0,n)
    a.face=n===0?0:((n%3)+7)%8
  }
  // Scatter once, in the same order on every replay. Distances and collisions
  // use these actual cells. Only the uniformed platoons deploy on a grid.
  let seed=20080610
  const random=(span:number)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(seed/4294967296*span)
  }
  function gather(x:number,y:number,wide:number,deep:number){
    for(let k=0;k<wide*deep;k++){
      const spot=at(x+random(wide),y+random(deep))
      if(!g.blocked[spot]&&g.occ[spot]<0)return spot
    }
    throw Error('집결 공간 부족')
  }
  for(let n=0;n<48;n++){
    const a=spawn(gather(n%2?108:2,11,10,17),'candle','watch')
    a.face=(n%2?4:2)+random(3)
  }
  const groups=[[56,0],[16,400],[14,1000],[10,2800]]
  for(const [wave,[count,time]] of groups.entries()){
    for(let j=0;j<count;j++)for(let lane=0;lane<3;lane++){
      const width=[24,27,30,35][wave]
      const x=areas[lane].x-Math.floor(width/2)
      const spot=wave?gather(x,[0,60,66,72][wave],width,[0,6,6,7][wave]):
        gather(areas[lane].x-9+(j*7)%18,(lane===1&&!centreHeld?32:37)+Math.floor(j/18)*(lane===1&&!centreHeld?2:4),1,lane===1&&!centreHeld?2:4)
      const role=j===0&&wave===0?'chant':j===2?'march':j%5===4?'lead':'candle'
      const start=wave?time+Math.floor(j*110/count):j%5
      const person=spawn(spot,role,wave?'wait':'north',-1,lane,j,start)
      if(wave)person.face=[0,0,7,1,7,0,1][random(7)]
    }
  }
  return g
}
