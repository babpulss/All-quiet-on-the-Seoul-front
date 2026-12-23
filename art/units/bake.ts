import {units,lookup,frames,directions,clips,type Clip} from './catalog'
import {Raster,Model} from './draw'
import {pose} from './motion'
import {actor} from './actors'
import {vehicle} from './vehicles'
import {PNG} from 'pngjs'
import {join} from 'node:path'
import {mkdir} from 'node:fs/promises'

const destination=join(import.meta.dir,'../../output/units/sprites')
export function render(id:string,clip:Clip,direction:number,frame:number):Uint8Array{
  const u=lookup(id)
  const canvas=new Raster(u.w,u.h,u.ax,u.ay,u.vehicle?.165:.335)
  const m=new Model(canvas,Math.PI-direction*Math.PI/4)
  const state=pose(id,clip,frame/(clip==='act'?frames-1:frames))
  if(u.vehicle)vehicle(m,id,state)
  else actor(m,id,state)
  return canvas.pixels()
}
function sheet(id:string,clip:Clip) {
  const {w,h}=lookup(id)
  const image=new PNG({width:w*frames,height:h*directions.length})
  for(let d=0;d<directions.length;d++)for(let t=0;t<frames;t++){
    const data=render(id,clip,d,t)
    for(let y=0;y<h;y++)
      image.data.set(data.subarray(y*w*4,(y+1)*w*4),((d*h+y)*image.width+t*w)*4)
  }
  return PNG.sync.write(image,{deflateLevel:9,filterType:0})
}
async function run(){
  await mkdir(destination,{recursive:true})
  const id=process.argv[2]
  if(id){
    await Promise.all(clips.map(async c=>Bun.write(join(destination,id+'-'+c+'.png'),sheet(id,c))))
    return
  }
  await Promise.all(units.map(async u=>{
    const child=Bun.spawn([process.execPath,import.meta.path,u.id],{stderr:'inherit'})
    if(await child.exited)throw Error('Unable to render '+u.id)
  }))
  const sheets=units.flatMap(u=>clips.map(clip=>({
    id:u.id,name:u.name,clip,file:u.id+'-'+clip+'.png',label:u.labels[clip],
    cell:[u.w,u.h],pivot:[u.ax,u.ay],duration:u.ms[clip],loop:clip!=='act'
  })))
  await Bun.write(join(destination,'manifest.json'),JSON.stringify({
    columns:frames,rows:directions,origin:'top-left',timeUnit:'ms',sheets
  },null,2))
  console.log(sheets.length+' sheets, '+sheets.length*frames*directions.length+' frames')
}
if(import.meta.main)await run()
