import {areas,clamp,makeLine,point,type Point,type Game} from './world'
export const width=1920,height=960
export const X=(x:number)=>x*16
export const Y=(y:number)=>210+y*9
export type Camera={zoom:number,x:number,y:number}
export function fitCamera(scale:number,cx=960,cy=480):Camera{
  const zoom=clamp(scale,1,3)
  return {zoom,x:clamp(cx,960/zoom,width-960/zoom),y:clamp(cy,480/zoom,height-480/zoom)}
}
export const viewPoint=(cam:Camera,x:number,y:number)=>({x:960+(X(x)-cam.x)*cam.zoom,y:480+(Y(y)-cam.y)*cam.zoom})
export const worldPoint=(cam:Camera,x:number,y:number)=>({x:((x-960)/cam.zoom+cam.x)/16,y:((y-480)/cam.zoom+cam.y-210)/9})

// Printed names are explicit destinations. A line drawn through or next to
// them still uses the two endpoints, with no snapping to an objective.
export function aim(a:Point,b:Point,previous:number,paper:boolean){
  const line=makeLine(a,b,previous)
  if(!paper||Math.hypot(b.x-a.x,b.y-a.y)>=2)return line
  const marker=areas.find(site=>Math.abs(b.x-site.x)<=6.5&&Math.abs(b.y-25)<3)
  if(!marker)return line
  return {...line,x:marker.x,y:34}
}
export function centerOf(g:Game,i:number){
  const people=g.squads[i].members
  let x=0,y=0
  for(const a of people){const p=point(a.cell);x+=p.x;y+=p.y}
  return {x:x/people.length,y:y/people.length}
}
export function markPosition(g:Game,i:number,paper:boolean){
  const p=centerOf(g,i)
  if(paper)return {x:X(p.x),y:Y(p.y)+(i===3?32:p.y>35?38:68)}
  const steer=areas.some(site=>Math.abs(site.x-p.x)<3&&p.y>26&&p.y<37)
  return {x:X(p.x)+(steer?56:0),y:Y(p.y)-67}
}
