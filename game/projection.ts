import {areas,clamp,makeLine,position,type Point,type Game} from './world'

export const width=1920,height=960
export const X=(x:number)=>x*16
export const Y=(y:number)=>210+y*9
export function screenPoint(rect:Pick<DOMRect,'left'|'top'|'width'|'height'>,x:number,y:number){
  return {x:(x-rect.left)*width/rect.width,y:(y-rect.top)*height/rect.height}
}
export function worldPoint(p:Point){return {x:p.x/16,y:(p.y-210)/9}}
// The camera looks north-east. Rotate first, then pitch the street floor
// towards the horizon. Units stand upright on the projected ground plane.
const right = 13.6, cross = 5.34, uphill = 3.35, downhill = 8.55
const lens = 2450, origin = 410, determinant = right * downhill + cross * uphill
export function project(x:number, y:number, z=0) {
  const u=x-60, v=y-32
  const depth = downhill*v-uphill*u
  const scale = lens/(lens-depth-z*5)
  return {x:width/2+(right*u+cross*v)*scale, y:origin+(depth-z*12)*scale, scale}
}
export function groundAt(p:Point) {
  const dy=p.y-origin, inverse=1+dy/lens
  const u=(p.x-width/2)/inverse, v=dy/inverse
  return {x:60+(downhill*u-cross*v)/determinant,y:32+(uphill*u+right*v)/determinant}
}
export function flat(x:number,y:number){return {x:X(x),y:Y(y),scale:1}}
export const camera=(g?:Game)=>g?.training?project:flat
export function pin(i:number) {
  const p=project(areas[i].x,32)
  // Keep the west reserve and the bus under the east side clear to click.
  return {x:p.x+[-65,0,107][i],y:p.y-[305,205,192][i]*p.scale}
}
export const crossing={start:27,end:39,half:9}
export function crossingAt(p:Point){
  const ground=groundAt(p)
  if(ground.y<crossing.start-1e-6||ground.y>crossing.end+1e-6)return -1
  return areas.findIndex(a=>Math.abs(ground.x-a.x)<=crossing.half+1e-6)
}
export const aim=makeLine
export const sitePosition=(i:number)=>({x:X(areas[i].x),y:292})
export function siteAt(p:Point){
  return areas.findIndex((_,i)=>{
    const a=sitePosition(i)
    return Math.abs(p.x-a.x)<93&&Math.abs(p.y-a.y)<34
  })
}
export function centerOf(g:Game,i:number,tick=g.tick){
  const squad=g.squads[i]
  const people=g.training?squad.members.filter(a=>!a.duty):squad.members
  let x=0,y=0
  for(const a of people){const p=position(a,tick);x+=p.x;y+=p.y}
  return {x:x/people.length,y:y/people.length}
}
// Site names have a minimum font size. Reserve their actual height plus
// the pointer below them, in canvas coordinates, when the view scales.
export function markerBand(screenHeight:number,tagHeight:number,compact:boolean){
  const scale=height/Math.max(screenHeight,1)
  const y=sitePosition(1).y
  return {
    top:compact?0:y-26-(tagHeight/2+3)*scale,
    bottom:y+26+(tagHeight/2+10)*scale
  }
}
const defaultBand=markerBand(height,46,false)
// The same pennant anchors are used for painting and hit testing. Place
// them above the actual unit, including while units are exchanging places.
export function markers(g:Game,tick=g.tick,band=defaultBand){
  const points:Point[]=[]
  for(const s of g.squads){
    const p=centerOf(g,s.id,tick),foot=camera(g)(p.x,p.y),x=foot.x
    let y=foot.y-78*foot.scale
    if(g.training){
      for(const i of [0,1,2]){
        const label=pin(i)
        if(Math.abs(x-label.x)<162&&Math.abs(y-label.y)<band.bottom-sitePosition(1).y+20)
          y=label.y+band.bottom-sitePosition(1).y
      }
      y=clamp(y,32,height-32)
    } else if(y>band.top&&y<band.bottom)y=band.top&&y<sitePosition(1).y?band.top:band.bottom
    if(g.training){
      // Reserve the entire picking rectangle and separate the banners in
      // both axes. Never shift a banner back under a site label.
      const clear=(q:Point)=>!points.some(a=>Math.abs(a.x-q.x)<74&&Math.abs(a.y-q.y)<62)
        &&[0,1,2].every(i=>{
          const a=pin(i)
          return Math.abs(a.x-q.x)>=176||Math.abs(a.y-q.y)>=band.bottom-sitePosition(1).y+12
        })
      if(clear({x,y})){points.push({x,y});continue}
      const options=[0,-80,80,-160,160,-240,240].flatMap(dx=>
        [0,66,-66,132,-132].map(dy=>({x:clamp(x+dx,42,width-42),y:clamp(y+dy,39,height-39)})))
      const score=(a:Point)=>Math.abs(a.x-x)+1.35*Math.abs(a.y-y)
      const best=options.filter(clear).reduce<Point|undefined>((a,b)=>!a||score(b)<score(a)?b:a,undefined)
      if(best){points.push(best);continue}
    }
    let pos={x,y}
    for(const dx of [0,-64,64,-128,128,-192,192]){
      pos.x=clamp(x+dx,32,width-32)
      if(!points.some(q=>Math.abs(q.x-pos.x)<56&&Math.abs(q.y-pos.y)<47))break
    }
    points.push(pos)
  }
  return points
}
