import {test,expect} from 'bun:test'
import {PNG} from 'pngjs'
import {join} from 'node:path'
import {units, directions, frames, motions} from './catalog'

const dir = join(import.meta.dir, '../../output/units/sprites')
test('every transparent cell has margin, direction, motion, pivot, and a usable duration',async()=>{
  const manifest= Bun.file(join(dir,'manifest.json'))
  expect(await manifest.exists()).toBe(true)
  const {sheets, rows, columns}=await manifest.json()
  expect(rows).toEqual([...directions])
  expect(columns).toBe(12)
  expect(sheets).toHaveLength(40)
  expect(new Set(sheets.map((s:any)=>s.file)).size).toBe(40)
  const failures:string[]=[]
  await Promise.all(units.flatMap(u=>motions(u.id).map(async clip=>{
    const entry = sheets.find((s:any)=>s.id===u.id && s.clip===clip)
    const key=u.id+' '+clip
    expect(entry,key).toBeTruthy()
    const {width,height,data}=PNG.sync.read(Buffer.from(await Bun.file(join(dir,entry.file)).arrayBuffer()))
    const {w,h,ax,ay}=u
    expect([width,height]).toEqual([12*w,8*h])
    expect(entry.pivot).toEqual([ax,ay])
    expect(entry.duration).toBe(clip==='brace'?1300:u.ms[clip])
    const orientations=new Set<number>()
    for(let d=0;d<8;d++){
      const hashes=new Set<number>()
      for(let t=0;t<frames;t++){
        let count=0,edge=false,hash=1
        for(let y=0;y<h;y++){
          let ptr=((d*h+y)*width+t*w)*4
          for(let x=0;x<w;x++,ptr+=4){
            if(!data[ptr+3])continue
            count++
            edge ||= x===0||x===w-1||y===0||y===h-1
            hash=Math.imul(hash^((y*w+x)*17+data[ptr]+data[ptr+1]*256+data[ptr+2]*65536),16777619)
          }
        }
        if(edge||count<(u.vehicle?500:100)) failures.push([key,d,t,count,edge?'clipped':'empty'].join(' '))
        hashes.add(hash)
        if(!t)orientations.add(hash)
      }
      if(hashes.size<2) failures.push(key+' '+d+' is static')
    }
    if(orientations.size!==8) failures.push(key+' directions overlap')
  })))
  expect(failures.slice(0,12)).toEqual([])
},60000)
