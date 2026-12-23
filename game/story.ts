export type Voice={file:string,start:number,length:number,words:string}
const take=(file:string,start:number,end:number,words:string):Voice=>({file,start,length:end-start,words})
export const voice:Record<string,Voice>={
  open:take('memo',0,6.9,'그날, 제 앞에 얼굴이 몇백 개는 있었을 겁니다. 그런데 기억나는 건…'),
  all:take('memo',7.1,13.6,'노란 등 하나예요. 마지막 한 사람까지 다 지나갔죠.'),
  part:take('memo',14,20.9,'노란 등 하나예요. 교대할 때도 거기 사람들이 남아 있었죠.'),
  none:take('memo',21.6,28.3,'노란 등 하나예요. 돌아서는 건 봤는데, 나가는 건 못 봤어요.'),
  watch:take('memo',28.6,34.1,'시계를 자꾸 들여다보던 제 손이에요.'),
  may2:take('archive',0,14.45,'처음 예상한 인원은 300명이었다. 미국산 쇠고기 수입을 둘러싼 광우병 우려가 번진 그날 밤, 청계광장에 모인 사람은 1만여 명이었다.'),
  may29:take('archive',15,27.5,'서울광장에 모인 사람들 사이로 가족 단위 참가자들이 보였다. 집회가 끝나자, 행렬은 거리로 나갔다.'),
  june1:take('archive',28,40.5,'재협상을 요구하던 목소리에 정부 퇴진 구호가 섞였다. 행진 대열과 경찰이 맞부딪쳤고, 물대포가 등장했다.'),
  june10:take('archive',41,54.2,'6월 10일 새벽. 서울 한복판에 컨테이너가 쌓였다. 그날 저녁, 벽 앞에 모인 사람들은 노래를 불렀다.'),
  map:take('command',0,8.8,'지도를 보십시오. 이순신 장군 동상 아래, 여기 사거리 한 곳이 오늘 우리 담당입니다.'),
  sites:take('command',9,18.95,'서쪽은 계단, 중앙은 횡단보도, 동쪽은 지하철 입구입니다. 어디서든 옆 구역으로 사람이 넘어올 수 있습니다.'),
  reserve:take('command',19,27.65,'한 소대씩 맡기고 넷은 남겨 두십시오. 지원이 필요한 곳은 현장에서 판단합니다.'),
  objective:take('command',28,37,'교대는 밤 아홉 시. 그때 두 곳을 확보하십시오. 세 곳을 다 잃고 십 초가 지나면 작전은 종료됩니다.'),
  call:take('command',37.6,40,'셋, 수신됩니까?'),
  minute:take('command',40.6,43,'교대 1분 전.'),
  rally:take('orders',.48,2.45,'대열, 다시!'),
  advance:take('orders',2.96,5.06,'한 걸음씩, 전진!'),
  drive:take('orders',5.77,8.22,'지원 버스, 출발.'),
  callFast:take('orders',8.5,9.5,'셋, 수신됩니까?'),
  replyFast:take('orders',9.7,11.69,'수신 양호. …잠깐만요.'),
  one:take('one',0,2.05,'하나, 수신 양호.'),
  start:take('one',2.7,5.5,'넷, 어디로 갑니까?'),
  west:take('one',6.2,9,'서쪽, 지원 바랍니다.'),
  tired:take('one',9.7,12.7,'교대 가능합니까?'),
  two:take('two',0,2.05,'둘, 수신 양호.'),
  lostB:take('two',2.65,10.25,'둘입니다. 중앙 횡단보도 내줬습니다. 서쪽하고 동쪽은 아직 버팁니다.'),
  capture:take('two',10.7,13.5,'중앙, 수복했습니다.'),
  dense:take('two',14.15,17.5,'잠깐, 너무 빽빽합니다.'),
  reply:take('three',0,3.85,'수신 양호. …잠깐만요.'),
  out:take('three',4.3,7.9,'저 사람들, 나가려는 겁니다.'),
  first:take('three',8.4,11,'한 분 나갑니다.'),
  clear:take('three',11.7,16.25,'본부, 여기는 셋. 이상 없습니다.'),
  handover:take('three',16.7,20.95,'여기는 셋. 현장 인계합니다.'),
  collapsed:take('three',21.4,25.65,'셋입니다. 세 구역 모두 놓쳤습니다.'),
  east:take('three',26.3,29.2,'동쪽, 지원 바랍니다.')
}
export const signals:Record<string,string>={
  start:'start',turn:'out',minute:'minute',call:'call',reply:'reply',firstHome:'first',crowded:'dense',
  rally:'rally',fatigue:'tired',busDrive:'drive',advance:'advance'
}
export type Cue={at:number,to:number,art:string,voice:string,date:string,title:string,credit:string}
const cue=(at:number,to:number,art:string,voice:string,date:string,title:string,credit:string):Cue=>({at,to,art,voice,date,title,credit})
export const prologue=[
  cue(0,7,'memory','open','','','가상 회고  ·  화면 재구성'),
  cue(7,22,'cups','may2','2008. 05. 02.','청계광장에 켜진 첫 촛불','MBC 뉴스투데이 5.3  ·  화면 재구성'),
  cue(22,35,'avenue','may29','2008. 05. 29.','광장에서 거리로','MBC 뉴스데스크 5.29  ·  화면 재구성'),
  cue(35,48,'water','june1','2008. 06. 01.','새벽까지 이어진 대치','MBC 뉴스데스크 6.1  ·  화면 재구성'),
  cue(48,62,'crane','june10','2008. 06. 10.','세종로에 세워진 벽','MBC 뉴스데스크 6.10  ·  화면 재구성'),
  cue(62,64.2,'tv','one','','','가상 작전'),
  cue(64.2,66.4,'tv','two','','','가상 작전'),
  cue(66.4,69,'tv','call','','','가상 작전'),
  cue(69,75,'title','reply','','','')
]
export const brief=[
  cue(0,9,'map','map','18:30','세종로 사거리','가상 작전'),
  cue(9,19,'map','sites','18:30','세 곳을 확인한다','가상 작전'),
  cue(19,28,'map','reserve','18:30','4소대는 예비대','가상 작전'),
  cue(28,37,'map','objective','18:30','21시까지 두 곳 확보','가상 작전'),
  cue(37,45,'map','lostB','20:53:50','중앙 횡단보도 상실','현장 인계')
]
export function atTime(cues:Cue[],seconds:number){return cues.find(c=>seconds>=c.at&&seconds<c.to)}
export const sources=[
  ['05.03','MBC 뉴스투데이','1만여 명 촛불집회','nwtoday/article/2160998_30615'],
  ['05.29','MBC 뉴스데스크','촛불시위 현장 중계','nwdesk/article/2171362_30609'],
  ['06.01','MBC 뉴스데스크','반정부 구호 확산','nwdesk/article/2172180_30609'],
  ['06.10','MBC 뉴스데스크','꽉 막힌 도심','nwdesk/article/2175612_30609'],
  ['06.10','MBC 뉴스데스크','이 시각 촛불집회','nwdesk/article/2175626_30609'],
  ['06.11','MBC 뉴스데스크','6.10 촛불집회, 비폭력으로 끝났다','nwdesk/article/2176084_30609'],
  ['2015','주간경향','세종로 네거리 자료사진','https://weekly.khan.co.kr/article/201510281016571'],
  ['06.10','오마이뉴스','촛불대행진 현장 중계','https://www.ohmynews.com/NWS_Web/Mobile/at_pg.aspx?CNTN_CD=A0000923829']
].map(([date,outlet,title,url])=>({date,outlet,title,url:url.startsWith('https:')?url:'https://imnews.imbc.com/replay/2008/'+url+'.html'}))

import type {Game} from './world'
export type Reel='opening'|'brief'|'end'
export const lengths:Record<Reel,number>={opening:75,brief:45,end:30}
export const cut=(t:number)=>t<5?'freeze':t<16?'paper':t<23?'recall':t<30?'record':'log'
export const chapter=(reel:Reel)=>reel==='opening'?'brief':reel==='brief'?'plan':'log'
export function report(g:Game){
  const count=g.zones.filter(z=>z.held).length
  const result=g.end==='collapse'?'조기 종료':count>=2?'교대 완료':'임무 미완'
  return [result,count+'곳 확보',g.turned?'귀가 '+g.homes+' / 12명':'',
    g.injuries?'시민 구호 '+g.injuries+'건':'',g.broken.some(Boolean)?'시설 파손 '+g.broken.filter(Boolean).length+'곳':''].filter(Boolean).join('  ·  ')
}
export function speaker(line:string){
  const file=voice[line]?.file
  return file==='memo'?'회고 대원':file==='archive'?'기록자':file==='command'||file==='orders'?'지휘관':
    file==='one'?'하나':file==='two'?'둘':file==='three'?'셋':''
}
