import {expect,test} from 'bun:test'
import {join} from 'node:path'
import {prologue,brief,atTime,voice,signals,lengths,captionAt,speaker} from './story'
import {X,Y,worldPoint,screenPoint,markerBand,markers,sitePosition,siteAt,aim} from './projection'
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
  expect(atTime(prologue,5.49)?.art).toBe('memory')
  expect(atTime(prologue,5.5)?.art).toBe('cups')
  expect(atTime(prologue,42)?.art).toBe('tv')
  expect(atTime(prologue,47.5)?.art).toBe('title')
  expect(atTime(brief,24)?.voice).toBe('lostB')
  for(const [group,duration] of [[prologue,52],[brief,29]] as const){
    expect(group[0].at).toBe(0)
    expect(group.at(-1)!.to).toBe(duration)
    expect(atTime(group,duration)).toBeUndefined()
    for(let i=1;i<group.length;i++)expect(group[i].at).toBe(group[i-1].to)
  }
  expect(lengths.opening).toBe(52)
  expect(lengths.brief).toBe(29)
  for(const group of [prologue,brief])for(const c of group){
    expect(voice[c.voice].words.length).toBeGreaterThan(2)
    expect(c.to-c.at).toBeGreaterThanOrEqual(voice[c.voice].length-.1)
  }
  expect(signals.turn).toBe('out')
  expect(voice[signals.turn].words).toContain('집에 가려는')
})
test('the commander gives direct orders before the second platoon reports in',()=>{
  const orders=brief.slice(0,-1)
  for(const cue of orders){
    expect(speaker(cue.voice)).toBe('지휘관')
    expect(voice[cue.voice].words).not.toMatch(/(?:요|십시오|니다)(?:[.!?]|$)/)
  }
  expect(captionAt('map',.5)).toMatch(/하라[.!]$/)
  expect(captionAt('reserve',2.5)).toMatch(/4소대.*하라[.!]$/)
  expect(captionAt('objective',3)).toBe('그때까지 두 곳을 확보하라.')
  expect(orders.at(-1)?.to).toBe(24)
  expect(speaker(brief.at(-1)!.voice)).toBe('2소대')
  expect(captionAt('lostB',.5)).toContain('뚫렸습니다')
})
test('the archive subtitle only shows the thought currently being spoken',()=>{
  expect(captionAt('may2',.1)).toBe('5월 2일 밤, 청계광장에 촛불이 켜졌습니다.')
  expect(captionAt('may2',4)).toContain('미국산 쇠고기')
  expect(captionAt('may2',8.2)).toContain('만여 명')
  expect(captionAt('may2',9.9)).toBe('')
  for(const c of [...prologue,...brief]){
    const parts=new Set<string>()
    for(let t=0;t<voice[c.voice].length;t+=.1)parts.add(captionAt(c.voice,t))
    expect([...parts].join(' ')).toBe(voice[c.voice].words)
    expect(Math.max(...[...parts].map(p=>p.length))).toBeLessThanOrEqual(35)
  }
})
test('the same site and line are targeted on a scaled field from a laptop to a wide monitor',()=>{
  for(const [width,height] of [[390,251],[844,314],[1280,617],[1520,730],[2560,1232]]){
    const rect={left:25,top:33,width,height}
    for(const [x,y] of [[2,58],[23,35],[97,35],[118,58],[60,33]]){
      const pt=screenPoint(rect,rect.left+X(x)*width/1920,rect.top+Y(y)*height/960)
      const q=worldPoint(pt)
      expect(q.x).toBeCloseTo(x,5);expect(q.y).toBeCloseTo(y,5)
    }
    for(const i of [0,1,2]){
      const p=sitePosition(i)
      expect(siteAt(screenPoint(rect,rect.left+p.x*width/1920,rect.top+p.y*height/960))).toBe(i)
    }
  }
})
test('the offline build has assets for every reference, no remote script and no private audio source',async()=>{
  const file=Bun.file(join(import.meta.dir,'../Seoul-Front-Pilot.html'))
  expect(await file.exists()).toBe(true)
  const doc=await file.text()
  expect(doc).not.toMatch(/<script[^>]+src=|<link[^>]+href="https|sediment:\/\/|\.dat"/)
  const a=JSON.parse(doc.split('id="assets">')[1].split('</script>')[0])
  for(const key of new Set([...Object.values(voice).map(line=>line.file),'impact','wave']))expect(a[key]?.startsWith('data:audio/')).toBe(true)
  for(const key of ['memory','history','tv','cover','night','shield-idle','mobile-act','yellow-act','shield-brace','mobile-brace','lead-brace','candle-brace'])expect(a[key]?.startsWith('data:image/')).toBe(true)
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
import {squadStatus} from './hud'
test('squad pennants clear each other and the three site labels even on simultaneous arrivals',()=>{
  const from={x:58,y:25}
  expect(aim(from,from,0).x).toBe(58)
  expect(aim(from,{x:42,y:25},0).x).toBe(50)
  const c=createSession(false)
  for(const squad of [0,2,3])issue(c,{kind:'support',squad,area:1})
  play(c)
  for(let i=0;i<45;i++){
    const points=markers(c.game)
    expect(points).toHaveLength(4)
    for(const [j,p] of points.entries()){
      expect(siteAt(p)).toBe(-1)
      for(const q of points.slice(j+1))expect(Math.abs(q.x-p.x)>51||Math.abs(q.y-p.y)>42).toBe(true)
    }
    update(c,700)
  }
})
test('the full pennant and its click target stay clear of the label and arrow on a small screen',()=>{
  const c=createSession(false)
  issue(c,{kind:'support',squad:3,area:1})
  play(c)
  for(let i=0;i<19;i++){
    for(const [h,tag,compact] of [[218,27,true],[265,27,true],[318,25,true],[538,30,true],[616,31,false],[929,46,false]] as const){
      const band=markerBand(h,tag,compact)
      for(const p of markers(c.game,c.game.tick,band)){
        const dy=(p.y-sitePosition(1).y)*h/960
        expect(dy>0?dy-26*h/960-8:-dy-26*h/960).toBeGreaterThanOrEqual(tag/2)
        if(compact)expect(dy).toBeGreaterThan(0)
      }
    }
    update(c,500)
  }
})
import {Radio,voiceForRadio,soundscape,waveMix} from './sound'
test('radio and subtitles use the same priority and directional effects follow the point of contact',()=>{
  const loss=voiceForRadio({code:'loss',area:2,message:'',tick:0})
  const turn=voiceForRadio({code:'turn',message:'',tick:2200})
  const tired=voiceForRadio({code:'fatigue',message:'',tick:120})
  expect(loss?.line).toBe('east')
  expect(turn!.priority).toBeGreaterThan(loss!.priority)
  expect(loss!.priority).toBeGreaterThan(tired!.priority)
  expect(soundscape.pan).toBeLessThan(0)
  expect(waveMix(2,39).pan).toBeGreaterThan(.3)
  expect(waveMix(0,39).pan).toBeLessThan(-.3)
  expect(waveMix(1,39).pan).toBe(0)
  for(const rate of [1,2]){
    const lead=waveMix(0,39/rate)
    expect(lead.start+lead.length).toBeCloseTo(4.24,2)
    expect(lead.length).toBeCloseTo(3.9/rate,2)
  }
})
test('two reports on top of one another do not truncate the voice or flicker the subtitle',()=>{
  const channel=new Radio()
  const line={code:'loss',area:0,tick:50,message:'서쪽'}
  expect(channel.accept(line,100)).toBe(true)
  expect(channel.accept({...line,area:2},300)).toBe(false)
  expect(channel.accept({...line,code:'fatigue'},800)).toBe(false)
  expect(channel.accept({...line,code:'call'},1600)).toBe(true)
  expect(channel.accept({...line,code:'reply'},3850)).toBe(true)
  expect(channel.accept({...line,code:'turn'},6600)).toBe(true)
  expect(channel.accept(line,14000)).toBe(true)
  expect(channel.accept(line,19000)).toBe(false)
  channel.clear()
  expect(channel.accept(line,0)).toBe(true)
})
test('the radio has space for both unaccelerated lines at double speed',()=>{
  expect(voice.call.length).toBeLessThanOrEqual(2)
  expect(voice.reply.length).toBeLessThanOrEqual(2.5)
  expect(voice.open.words).toContain('그날이요')
  expect(voice.rally.words).toContain('방패')
  expect(voice.advance.words).toContain('밀어')
  expect(voiceForRadio({code:'busDrive',tick:20,message:''})?.line).toBe('drive')
})

test('neighbouring warnings, the brace and the heave use different lines. Effects cannot steal the radio',()=>{
  const channel=new Radio(),cue=(code:string,area=0)=>({code,area,message:'',tick:60})
  expect(voiceForRadio(cue('approach',1))?.line).toBe('centerWarn')
  expect(voiceForRadio(cue('approach',0))?.line).toBe('westWarn')
  expect(voiceForRadio(cue('brace'))?.line).toMatch(/rally|hold|heave|advance/)
  expect(channel.accept(cue('impact'),0)).toBe(false)
  expect(channel.accept(cue('brace'),0)).toBe(true)
  expect(channel.accept(cue('counter'),650)).toBe(false)
  expect(channel.accept(cue('counter'),1500)).toBe(false)
  expect(channel.accept(cue('secure',1),2500)).toBe(true)
})

test('a command never shears off a warning or the narrative reply at either speed',()=>{
  for(const speed of [1,2]){
    const air=new Radio()
    expect(air.accept({code:'approach',area:0,message:'',tick:105},0,speed)).toBe(true)
    expect(air.accept({code:'brace',area:1,message:'',tick:107},200/speed,speed)).toBe(false)
    expect(air.accept({code:'brace',area:1,message:'',tick:160},2600,speed)).toBe(true)
    expect(air.accept({code:'fatigue',area:0,message:'',tick:2084},6000,speed)).toBe(false)
    expect(air.accept({code:'call',message:'',tick:2100},7600,speed)).toBe(true)
  }
})

test('the two opening counterattacks give different orders without retiming a recording',()=>{
  const command=(area:number,tick:number)=>voiceForRadio({code:'brace',area,tick,message:''})!.line
  expect(command(1,107)).not.toBe(command(0,240))
  expect(voice[command(1,107)].words).toContain('밀어')
})

test('a withdrawing central platoon is en route to C, never falsely defending C',()=>{
  const c=createSession(false)
  issue(c,{kind:'support',squad:3,area:1})
  play(c);update(c,13000)
  issue(c,{kind:'support',squad:1,area:2})
  update(c,100)
  const s=c.game.squads[1]
  expect(s.arrived).toBe(0)
  expect(squadStatus(s,c.game)).toBe('C  이동 0/54')
})
