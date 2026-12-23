import {atTime,brief,prologue,cut,voice,lengths,report,speaker,type Reel} from './story'
import {node,sayText,visible,showPage} from './dom'
import {summary,clock} from './outcome'
import {clamp,type Game} from './world'
import type {Scene,Pictures} from './scene'
import type {Sound} from './sound'
import {fill} from './ground'

const filmNames={opening:'기록과 기억',brief:'상황 브리핑',end:'교대'}
const captions={opening:'브리핑으로',brief:'배치로',end:'작전일지로'}
const archive=['cups','avenue','water','crane']
export class Film {
  reel:Reel='opening'
  paused=false
  reduced=false
  private time=0
  private music=false
  private current=''
  private painted=''
  private result?:ReturnType<typeof summary>
  private canvas=node<HTMLCanvasElement>('field')
  private ctx=this.canvas.getContext('2d')!
  private progress=document.querySelector<HTMLElement>('#seek i')!
  constructor(private scene:Scene,private sound:Sound,private pictures:Pictures){}
  start(reel:Reel,g:Game){
    this.reel=reel;this.time=0;this.music=false;this.paused=false
    this.current='';this.painted='';this.result=undefined
    this.sound.reset()
    node('theatre').className=''
    node('theatre').dataset.film=reel
    showPage('theatre')
    visible('film',true)
    for(const id of ['paused','photoOverlay','slug','slate','record','subtitles'])visible(id,false)
    sayText('credit','');sayText('filmName',filmNames[reel]);sayText('skip',captions[reel])
    sayText('filmPause','일시정지')
    if(reel==='end'){
      const result=summary(g)
      this.result=result
      node('photoOverlay').append(node('paper'))
      node('imageSlot').replaceChildren(this.scene.photo(result.shot))
      sayText('headline',result.title)
      sayText('capture','촬영  '+clock(result.shot.tick))
      sayText('tally',report(g))
      const still=result.shot.tick===g.tick?node<HTMLCanvasElement>('imageSlot').firstChild as HTMLCanvasElement:this.scene.photo(g.shots.end!)
      this.ctx.drawImage(still,0,0)
      void this.sound.effect('gear',.68,11.05,1.55)
    }else if(reel==='opening'){
      void this.sound.effect('gear',.6,0,1.1)
    }else{
      void this.sound.effect('gear',.55,4.2,1.6)
      void this.sound.effect('evening',.25,1.6,28.8,true)
    }
    this.tick(0)
  }
  toggle(){
    this.paused=!this.paused
    this.sound.suspend(this.paused)
    sayText('filmPause',this.paused?'재개':'일시정지')
    visible('paused',this.paused)
  }
  resize(){this.painted=''}
  private image(art:string,opacity:number){
    // Keep the broadcast frame intact even in a narrow browser window.
    const c=this.ctx,screen=this.canvas
    const tag=art+opacity
    if(tag===this.painted)return
    this.painted=tag
    fill(c,0,0,1920,960,'#05090d')
    if(art==='title')return
    const idx=archive.indexOf(art),source=this.pictures[idx<0?art:'history']
    const w=source.width/(idx<0?1:2),h=source.height/(idx<0?1:2)
    const x=idx<0?0:idx%2*w,y=idx<0?0:Math.floor(idx/2)*h
    const ratio=screen.clientWidth/Math.max(1,screen.clientHeight)
    const scale=(w/h)/ratio
    const dw=1920*Math.min(1,scale),dh=960*Math.min(1,1/scale)
    c.save()
    c.globalAlpha=opacity
    c.imageSmoothingEnabled=true
    c.drawImage(source,x,y,w,h,(1920-dw)*.5,(960-dh)*.5,dw,dh)
    if(art==='tv'){
      for(let y=0;y<960;y+=4)fill(c,(1920-dw)/2,y,dw,1,'#100b2044')
    }
    c.restore()
  }
  private speak(line:string){
    visible('subtitles',!!line)
    if(!line)return
    sayText('words',voice[line].words)
    sayText('speaker',speaker(line))
    this.sound.say(line)
  }
  private ending(){
    const part=cut(this.time),result=this.result!
    if(part===this.current)return
    this.current=part
    visible('photoOverlay',part==='paper'||part==='recall')
    visible('record',part==='record')
    sayText('filmName',part==='freeze'?'현장 무전':part==='recall'?'가상 회고':'')
    if(part==='paper'){
      void this.sound.effect('gear',.53,4.2,1.6)
      void this.sound.effect('evening',.27,3,19.5)
    }
    this.speak(part==='freeze'?result.radio:part==='recall'?result.recall:'')
  }
  tick(ms:number){
    if(this.paused)return false
    this.time+=ms/1000
    const t=this.time,reel=this.reel
    this.progress.style.transform='scaleX('+Math.min(1,t/lengths[reel])+')'
    if(t>=lengths[reel])return true
    if(reel==='end'){this.ending();return false}
    const cue=atTime(reel==='opening'?prologue:brief,t)!
    if(cue.art==='map')this.scene.briefing(t,this.reduced)
    else this.image(cue.art,this.reduced||cue.art==='tv'?1:clamp((t-cue.at)*(t<7?1:4),0,1))
    if(t>=55&&t<62&&!this.music){
      this.music=true;void this.sound.effect('stage',.38,0,6.9)
    }
    if(cue.voice===this.current)return false
    this.current=cue.voice
    const {art,date,title,credit}=cue
    visible('slug',!!date);visible('slate',art==='title')
    sayText('archiveDate',date);sayText('archiveTitle',title)
    sayText('credit',art==='tv'?'이후의 인물과 작전은 가상입니다.':credit)
    this.speak(cue.voice)
    if(art==='tv'||art==='title'||cue.voice==='lostB')void this.sound.effect('squelch',.29,.50,.47)
    if(art==='cups')void this.sound.effect('plaza',.31,0,26)
    if(art==='avenue')void this.sound.effect('steps',.26,1,4)
    if(art==='water')void this.sound.effect('rally',.35,1.5,11)
    if(art==='crane')void this.sound.effect('bus',.25,1,4.3)
    return false
  }
}
