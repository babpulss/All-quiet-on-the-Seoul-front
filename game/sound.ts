import {voice,signals} from './story'
import {broadcast,type Signal} from './world'
import type {Files} from '../art/units/sprites'
import {readMedia} from '../art/units/media'
import {X,Y,type Camera} from './projection'

export function voiceForRadio(e:Signal){
  const line=e.code==='secure'&&e.area===1?'capture':e.code==='loss'&&e.area===0?'west':
    e.code==='loss'&&e.area===2?'east':signals[e.code]
  if(!line)return null
  const priority=['turn','minute','reply','call'].includes(e.code)?4:
    ['secure','loss','firstHome'].includes(e.code)?3:['start','crowded'].includes(e.code)?2:1
  return {line,priority}
}
export function soundscape(cam:Camera){
  const horizontal=(X(broadcast.x)-cam.x)*cam.zoom/960
  const distance=Math.hypot(horizontal,(Y(broadcast.y)-cam.y)*cam.zoom/480)
  return {music:Math.max(.1,.7/(1+.5*distance)),pan:Math.max(-1,Math.min(1,horizontal*.59)),steps:.072+.078*(cam.zoom-1)}
}

export class Sound {
  private context?:AudioContext
  private buffers=new Map<string,Promise<AudioBuffer|null>>()
  private active=new Set<AudioBufferSourceNode>()
  private generation=0
  private speech=0
  private lastCall?:AudioBufferSourceNode
  private bed?:GainNode
  private master?:GainNode
  private steps?:GainNode
  private stage?:GainNode
  private target?:StereoPannerNode
  private camera:Camera={zoom:1,x:960,y:480}
  private priority=0
  private hold=false
  muted=false
  private files:Files
  constructor(files:Files){this.files=files}
  unlock(){
    if(!window.AudioContext)return
    if(!this.context){
      this.context=new AudioContext()
      this.master=this.context.createGain()
      this.master.gain.value=this.muted?0:.85
      this.master.connect(this.context.destination)
      this.bed=this.context.createGain()
      this.bed.connect(this.master)
    }
    if(!this.hold)void this.context.resume().catch(()=>{})
  }
  private decode(key:string){
    const ctx=this.context
    if(!ctx||!this.files[key])return Promise.resolve(null)
    const prior=this.buffers.get(key)
    if(prior)return prior
    const data=readMedia(this.files[key],async url=>{
      const response=await fetch(url)
      if(!response.ok)throw Error('audio '+response.status)
      return ctx.decodeAudioData(await response.arrayBuffer())
    }).catch(()=>{
      // Share in-flight work, but let the next cue retry a failed preload.
      this.buffers.delete(key)
      return null
    })
    this.buffers.set(key,data)
    return data
  }
  prepare(names:string[]){
    if(this.context)void Promise.all(names.map(n=>this.decode(n)))
  }
  listen(cam:Camera){
    this.camera=cam
    if(!this.context)return
    const mix=soundscape(cam)
    const now=this.context.currentTime
    this.steps?.gain.setTargetAtTime(mix.steps,now,.09)
    this.stage?.gain.setTargetAtTime(mix.music,now,.09)
    this.target?.pan.setTargetAtTime(mix.pan,now,.09)
  }
  mute(value:boolean){
    this.muted=value
    if(this.master&&this.context)this.master.gain.setTargetAtTime(value?0:.85,this.context.currentTime,.016)
  }
  suspend(value:boolean){
    this.hold=value
    if(!this.context)return
    void (value?this.context.suspend():this.context.resume()).catch(()=>{})
  }
  reset(){
    ++this.generation;++this.speech
    for(const node of this.active)node.stop()
    this.active.clear();this.lastCall=undefined;this.priority=0
    this.steps=undefined;this.stage=undefined;this.target=undefined
    if(this.context&&this.bed){this.bed.gain.cancelScheduledValues(this.context.currentTime);this.bed.gain.value=1}
    this.suspend(false)
  }
  async effect(key:string,volume:number,start=0,length=0,loop=false,call=0,rate=1){
    const ctx=this.context
    if(!ctx||!this.master||!this.bed)return
    const token=this.generation,buffer=await this.decode(key)
    if(!buffer||token!==this.generation||(call&&call!==this.speech))return
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=buffer;source.playbackRate.value=rate;source.loop=loop
    if(loop){source.loopStart=start;source.loopEnd=length?Math.min(start+length,buffer.duration):buffer.duration}
    const now=ctx.currentTime
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(volume,now+(loop?.45:.014))
    source.connect(gain)
    const positional=key==='stage'&&length===8
    const pan=positional?ctx.createStereoPanner():undefined
    if(pan){
      this.target=pan;this.stage=gain
      pan.pan.value=soundscape(this.camera).pan
      gain.connect(pan);pan.connect(this.bed)
    }else gain.connect(call?this.master:this.bed)
    if(key==='steps'&&loop)this.steps=gain
    this.active.add(source)
    if(call){
      this.lastCall?.stop()
      this.lastCall=source
      this.bed.gain.cancelScheduledValues(now)
      this.bed.gain.setTargetAtTime(.34,now,.045)
    }
    source.onended=()=>{
      this.active.delete(source)
      if(this.lastCall===source){
        this.priority=0;this.lastCall=undefined;this.bed?.gain.setTargetAtTime(1,ctx.currentTime,.20)
      }
      source.disconnect();gain.disconnect();pan?.disconnect()
    }
    if(!loop&&length){
      const end=now+length/rate
      gain.gain.setValueAtTime(volume,end-.042)
      gain.gain.linearRampToValueAtTime(0,end)
      source.start(now,start,length)
    }else source.start(now,start)
  }
  say(key:string,priority=1,rate=1){
    const line=voice[key]
    if(!line||!this.context||priority<this.priority&&this.lastCall)return
    this.priority=priority
    void this.effect(line.file,1,line.start,line.length,false,++this.speech,rate)
  }
  radio(e:Signal,speed:number){
    if(e.code==='busDrive')void this.effect('bus',.38)
    if(e.code==='wave')void this.effect('rally',.23,5,7.7)
    if(e.code==='music')void this.effect('stage',soundscape(this.camera).music,0,8)
    if(e.code==='advance'||e.code==='rally')void this.effect('steps',.23,1,3)
    const cue=voiceForRadio(e)
    if(!cue||cue.priority<this.priority&&this.lastCall)return
    void this.effect('squelch',.25,.50,.47)
    const rapid=speed===2&&(e.code==='reply'||e.code==='call')
    this.say(rapid?cue.line+'Fast':cue.line,cue.priority)
  }
}
