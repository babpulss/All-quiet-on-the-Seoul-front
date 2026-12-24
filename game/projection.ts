import {areas,clamp,makeLine,position,type Point,type Game} from './world'

export const width=1920,height=960
export const X=(x:number)=>x*16
export const Y=(y:number)=>210+y*9
export function screenPoint(rect:Pick<DOMRect,'left'|'top'|'width'|'height'>,x:number,y:number){
  return {x:(x-rect.left)*width/rect.width,y:(y-rect.top)*height/rect.height}
}
export function worldPoint(p:Point){return {x:p.x/16,y:(p.y-210)/9}}
export const aim=makeLine
export const sitePosition=(i:number)=>({x:X(areas[i].x),y:292})
export function siteAt(p:Point){
  return areas.findIndex((_,i)=>{
    const a=sitePosition(i)
    return Math.abs(p.x-a.x)<93&&Math.abs(p.y-a.y)<34
  })
}
export function centerOf(g:Game,i:number,tick=g.tick){
  const people=g.squads[i].members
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
    const p=centerOf(g,s.id,tick),x=X(p.x)
    let y=Y(p.y)-78
    if(y>band.top&&y<band.bottom)y=band.top&&y<sitePosition(1).y?band.top:band.bottom
    let pos={x,y}
    for(const dx of [0,-64,64,-128,128,-192,192]){
      pos.x=clamp(x+dx,32,width-32)
      if(!points.some(q=>Math.abs(q.x-pos.x)<56&&Math.abs(q.y-pos.y)<47))break
    }
    points.push(pos)
  }
  return points
}
