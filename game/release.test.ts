import {expect,test} from 'bun:test'
import {join} from 'node:path'
import {prologue,brief,atTime,voice,signals} from './story'
import {viewPoint,worldPoint,fitCamera} from './projection'
import {readMedia} from '../art/units/media'
test('a transient media request retries once and keeps its original URL',async()=>{
  const reads:string[]=[]
  const path='assets/plaza.mp3'
  const result=await readMedia(path,async url=>{
    reads.push(url)
    if(reads.length===1)throw new TypeError('connection reset')
    return 38
  })
  expect(reads).toEqual([path,path])
  expect(result).toBe(38)
})
test('permanent media failures stop retrying and inline data fails immediately',async()=>{
  await Promise.all(['assets/night.png','data:image/png;base64,AA=='].map(async url=>{
    let reads=0
    const load=readMedia(url,async()=>{reads++;throw Error('bad source')})
    await expect(load).rejects.toThrow('bad source')
    expect(reads).toBe(url.startsWith('data:')?1:2)
  }))
})
test('archival cues change at the cut and never leak beyond the title or briefing',()=>{
  expect(atTime(prologue,6.99)?.art).toBe('memory')
  expect(atTime(prologue,7)?.art).toBe('cups')
  expect(atTime(prologue,62)?.art).toBe('tv')
  expect(atTime(prologue,69)?.art).toBe('title')
  expect(atTime(prologue,75)).toBeUndefined()
  expect(atTime(brief,37)?.voice).toBe('lostB')
  expect(atTime(brief,45)).toBeUndefined()
  for(const group of [prologue,brief])for(const c of group){
    expect(voice[c.voice].words.length).toBeGreaterThan(2)
    expect(c.to-c.at).toBeGreaterThanOrEqual(voice[c.voice].length-.1)
  }
  expect(signals.turn).toBe('out')
  expect(voice[signals.turn].words).toContain('나가려는')
})
test('unprojecting a tap after zoom or pan returns the same command, also at the edge',()=>{
  for(const zoom of [1,1.8,3])for(const focus of [[4,5],[60,40],[114,77]]){
    const cam=fitCamera(zoom,focus[0]*16,focus[1]*9+210)
    for(const [x,y] of [[2,58],[23,35],[97,35],[118,58],[60,33]]){
      const p=viewPoint(cam,x,y),q=worldPoint(cam,p.x,p.y)
      expect(q.x).toBeCloseTo(x,5);expect(q.y).toBeCloseTo(y,5)
    }
  }
})
test('the offline build has assets for every reference, no remote script and no private audio source',async()=>{
  const file=Bun.file(join(import.meta.dir,'../Seoul-Front-Pilot.html'))
  expect(await file.exists()).toBe(true)
  const doc=await file.text()
  expect(doc).not.toMatch(/<script[^>]+src=|<link[^>]+href="https|sediment:\/\/|\.dat"/)
  const a=JSON.parse(doc.split('id="assets">')[1].split('</script>')[0])
  for(const key of new Set(Object.values(voice).map(line=>line.file)))expect(a[key]?.startsWith('data:audio/')).toBe(true)
  for(const key of ['memory','history','tv','cover','night','shield-idle','mobile-act','yellow-act'])expect(a[key]?.startsWith('data:image/')).toBe(true)
})
import {cut,chapter,report} from './story'
import {createSession,play,issue,update} from './controller'
test('a newspaper cut still has the right caption after skipping to its log',()=>{
  expect(cut(4.99)).toEqual('freeze')
  expect(cut(5)).toEqual('paper')
  expect(cut(16)).toEqual('recall')
  expect(cut(23)).toEqual('record')
  expect(cut(30)).toEqual('log')
  expect(chapter('opening')).toBe('brief')
  expect(chapter('brief')).toBe('plan')
  const c=createSession(false)
  for(let i=0;i<4;i++)issue(c,{kind:'rest',squad:i})
  play(c);update(c,50000)
  expect(c.phase).toBe('finished')
  expect(report(c.game)).not.toContain('귀가')
  expect(report(c.game)).toContain('조기 종료')
})
import {aim,markPosition} from './projection'
import {newGame} from './world'
test('tapping a printed site name gives a legal placement but drawing stays free',()=>{
  const from={x:58,y:25}
  expect(aim(from,from,0,true)).toEqual({x:60,y:34,width:18,angle:0})
  expect(aim(from,from,0,false).x).toBe(58)
  expect(aim(from,{x:42,y:25},0,true).x).toBe(50)
  expect(aim({x:77,y:42},{x:77,y:42},0,true).x).toBe(77)
  const g=newGame()
  const mark=markPosition(g,0,true)
  expect(mark.y).toBeGreaterThan(210+35*9)
})
import {voiceForRadio,soundscape} from './sound'
test('radio and subtitles use the same priority and the stage recedes off camera',()=>{
  const loss=voiceForRadio({code:'loss',area:2,message:'',tick:0})
  const turn=voiceForRadio({code:'turn',message:'',tick:2200})
  const tired=voiceForRadio({code:'fatigue',message:'',tick:120})
  expect(loss?.line).toBe('east')
  expect(turn!.priority).toBeGreaterThan(loss!.priority)
  expect(loss!.priority).toBeGreaterThan(tired!.priority)
  const full=soundscape(fitCamera(1))
  const stage=soundscape(fitCamera(3,215,405))
  const east=soundscape(fitCamera(3,1640,405))
  expect(stage.music).toBeGreaterThan(east.music)
  expect(east.steps).toBeGreaterThan(full.steps)
  expect(east.pan).toBeGreaterThanOrEqual(-1)
})
test('fast-forward uses short takes of the call-and-response with the original voice pitch',()=>{
  expect(voice.callFast.length).toBeLessThanOrEqual(1)
  expect(voice.replyFast.length).toBeLessThanOrEqual(2)
  expect(voice.callFast.words).toEqual(voice.call.words)
  expect(voice.replyFast.words).toEqual(voice.reply.words)
  expect(voiceForRadio({code:'busDrive',tick:20,message:''})?.line).toBe('drive')
})
