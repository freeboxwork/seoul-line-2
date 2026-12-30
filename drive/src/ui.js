import {doorText,carCount,routeLabel,routeName,codeOf,windowStart,departureFor,connectingTrip} from './services.js';
import {clock,clamp,formatMetres,label} from './sim.js';
import {centimetres,preciseCm,onTimeSeconds,earlyLoss,lateLoss,stopReading} from './evaluation.js';
import {arrivalForecast} from './arrival.js';
import {signalReading} from './dispatch.js';
import {beamLabels} from './cab-systems.js';
import {leverDisplay} from './lever.js';
import {firstDrive} from './first-drive.js';
import {speedDial,rankFor,gradeGuide,medal} from './instruments.js';
export const $=id=>document.getElementById(id);
const put=(id,value)=>{
 const el=$(id),s=String(value);if(el.textContent!==s)el.textContent=s
};
// Native dialog 'close' is queued for a later frame. Restore input at
// the DOM change so a subsequent key cannot be eaten or unpause a new modal.
export function onDismiss(dialog,restore){
 const observer=new MutationObserver(()=>{if(!dialog.open)restore()});
 observer.observe(dialog,{attributes:true,attributeFilter:['open']})
}
export function routeImage(panel,route){
 const key=route.key||'inner';
 panel.dataset.scene=key;
 if(key==='inner')panel.style.removeProperty('--panorama');
 else panel.style.setProperty('--panorama','var(--scene-'+key+')')
}
const icons={
 radio:'M10 15a3 3 0 1 0 4 0M12 12v9M8 21h8M8.2 6.8a5 5 0 0 0 0 6.4m7.6 0a5 5 0 0 0 0-6.4M5.2 4a9 9 0 0 0 0 12m13.6 0a9 9 0 0 0 0-12M12 10h.01',
 idea:'M9 17h6c0-3.5 3.25-3.7 3.25-8a6.25 6.25 0 1 0-12.5 0C5.75 13.3 9 13.5 9 17ZM9.5 20h5M11 22h2M12 17v-5l-2-2m2 2 2-2',
 ignition:'M12 2v9M6.5 5.4a8.8 8.8 0 1 0 11 0',
 headlights:'M12 5c4.8 0 10 2 10 7s-5.2 7-10 7c-2.4-3.5-2.4-10.5 0-14ZM2 7h5M2 12h5M2 17h5',
 headlightsLow:'M12 5c4.8 0 10 2 10 7s-5.2 7-10 7c-2.4-3.5-2.4-10.5 0-14ZM2 10l5-3M2 15l5-3M2 20l5-3',
 headlightsOff:'M12 5c4.8 0 10 2 10 7 0 1.85-.68 3.29-1.86 4.36M16.4 18.34c-1.42.43-2.96.66-4.4.66a13 13 0 0 1-1.75-8M2 12h4M2 17h5M3 3l18 18',
 horn:'M3 10h4l9-5v14l-9-5H3zM7 10v4M6 14l1.5 5h3l-1.2-4M19 9a5 5 0 0 1 0 6M21 6a9 9 0 0 1 0 12',
 devices:'M11 19H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v1M8 16h1M15 9h5a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2M17 19h1',
 sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.45 1.45m11.3 11.3 1.45 1.45m0-14.2-1.45 1.45m-11.3 11.3L4.9 19.1',
 external:'M6 18 18 6M7 6h11v11',
 feedback:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7.5 9h9M7.5 13H13',
 search:'M17.25 10.25a7 7 0 11-14 0 7 7 0 0114 0M15.45 15.45l5.3 5.3',
 plus:'M4 12h16M12 4v16',
 minus:'M4 12h16',
 fold:'M6 15l6-6 6 6',
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
 route:'M6 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 1 0 0 5M8.5 4.5h8a3.75 3.75 0 0 1 0 7.5h-9a3.75 3.75 0 0 0 0 7.5h8M18 22a2.5 2.5 0 1 0 0-5 2.5 2.5 0 1 0 0 5',
 wave:'M2 12h4l3-8 5 16 3-8h5',
 book:'M4 5q4-2 8 0 4-2 8 0v15q-4-2-8 0-4-2-8 0zM12 5v15',
 streak:'M14 2 4 14h7l-1 8 10-12h-7z',
 flag:'M5 21V4q4-3 8 0t7 0v10q-3 3-7 0t-8 0',
 view:'M3 7.5h4L9 5h6l2 2.5h4a1 1 0 011 1V19a1 1 0 01-1 1H3a1 1 0 01-1-1V8.5a1 1 0 011-1 M16 13a4 4 0 11-8 0 4 4 0 118 0',
 saloon:'M2 11V6a3 3 0 013-3h14a3 3 0 013 3v5M8 3v3l-2 3h4L8 6m8-3v3l-2 3h4l-2-3M2 14v4h6m-6-4h4l2 4v3m14-7v4h-6m6-4h-4l-2 4v3M2 18v3m20-3v3',
 muted:'M11 5 6 9H3v6h3l5 4z M16 10l5 5m0-5-5 5',
 sound:'M11 5 6 9H3v6h3l5 4z M15 8a6 6 0 010 8 M18 5a10 10 0 010 14',
 full:'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
 small:'M9 4v5H4 M20 9h-5V4 M15 20v-5h5 M4 15h5v5',
 menu:'M3.5 5.5h17m-17 6.5h17m-17 6.5h17',
 mixer:'M4 6h5m4 0h7M4 12h10m4 0h2M4 18h2m4 0h10M9 4v4h4V4zM14 10v4h4v-4zM6 16v4h4v-4z',
 pause:'M6.5 5h3.2v14H6.5z M14.3 5h3.2v14h-3.2z',
 prev:'M5 5h2v14H5z M19 5v14L9 12z',
 next:'M17 5h2v14h-2z M5 5v14l10-7z',
 queue:'M3 5h13M3 11h8M3 17h5 M15 17a2.5 2.5 0 1 0 0 .1V9l6-1v7a2.5 2.5 0 1 0 0 .1',
 loop:'M3 11V9c0-2 2-3 4-3h12l-3-3m5 10v2c0 2-2 3-4 3H5l3 3M16 9l3-3M5 18l3-3',
 shuffle:'M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2.3 0 3.8-2 5-4 M14 9c1.4-1.7 2.2-3 5-3h2m-3-3 3 3-3 3',
 play:'M6.5 4.9Q6.5 3 8.3 4l11 6.9q1.5 1.1 0 2.2l-11 6.9q-1.8 1-1.8-.9z',
 auto:'M2 12a10 10 0 102-6 M3 3v5h5 M9 12l2 2 4-4',
 space:'M3 9v6h18V9',
 door:'M3 20V5a2 2 0 012-2h14a2 2 0 012 2v15 M2 21h20M12 3v18M8 11v3M16 11v3',
 center:'M8 4H4v4M16 4h4v4M20 16v4h-4M4 16v4h4M12 8a4 4 0 110 8 4 4 0 110-8',
 hud:'M3 5h18v14H3z M6 8h3M6 16h6M16 16h2',
 arrow:'M2 12h19m-7-7 7 7-7 7',
 close:'M5 5l14 14M19 5 5 19',
 bridge:'M2 13h20M2 16h20M6 20v-5M18 20v-5M2 12V6l5 6 5-7 5 7 5-6v6',
 tunnel:'M3 20v-8a9 9 0 0118 0v8M7 20l3-8M17 20l-3-8M8 17h8M9 14h6',
 station:'M6 4q6-2 12 0a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V6q0-2 2-2M4 11h16M12 4v7M7 14.5h1M16 14.5h1M8 18l-3 3M16 18l3 3',
 restart:'M4 11a8.3 8.3 0 118.3 9A8 8 0 015 16M4 5v6h6',
 alert:'M12 3L2 21h20L12 3M12 10v4M12 17h.02',
 check:'M4 13l5 5L20 6',
 clock:'M12 7v5l4 2 M21 12a9 9 0 11-18 0 9 9 0 1118 0'
};
export function icon(name){
 const filled=['play','pause','prev','next'].includes(name);
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(filled?'currentColor':'none')+
   '" stroke="currentColor" stroke-width="'+(filled?.7:1.9)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>'
}
export const glyph=(el,name)=>{
 if(el.dataset.shown!==name){el.dataset.shown=name;el.innerHTML=icon(name)}
};
export function initIcons(){for(const el of document.querySelectorAll('[data-icon]'))glyph(el,el.dataset.icon)}
const pressed=(el,on)=>{if(el.ariaPressed!==String(on))el.setAttribute('aria-pressed',on)};
const measure=m=>formatMetres(m)+' m';
const modes=['운전실','전면 풍경','계기판','객실'];
function diff(m){
 if(Math.abs(m)<=2.5)return position(centimetres(m));
 return measure(m)+(m>0?' 초과':' 전')
}
const position=cm=>cm===0?'정위치 0 cm':Math.abs(cm)+' cm '+(cm>0?'초과':'전');
const onTime=delta=>Math.abs(delta)<=onTimeSeconds;
const timing=delta=>delta===0?'정시':Math.abs(delta)+'초 '+(onTime(delta)?(delta<0?'빠름':'늦음'):delta<0?'조착':'지연');
const minutes=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
function forecastText({status,delta}){
 if(status==='pending')return '도착 예측 대기';
 // Keep the direction visible even inside the scoring tolerance.
 if(delta===0)return '정시 도착 예상';
 const n=Math.abs(delta);
 const difference=n<60?n+'초':Math.floor(n/60)+'분'+(n%60?' '+n%60+'초':'');
 if(delta<0)return difference+' 일찍 도착 예상';
 return difference+(status==='onTime'?' 늦게 도착 예상':' 지연 예상')
}
function cue(s){
 const {state,auto,assist,timer,target}=s;
 if(!s.cab.ready)return s.cab.power==='off'?
   ['ignition','열차 전원이 꺼져 있어요','전원 버튼이나 O 키를 눌러 주세요.']:
   ['ignition','운전 준비 중','계기판을 점검하고 있어요.','',s.cab.progress];
 const last=s.stopsMade.at(-1),guided=auto||assist;
 const manual=!guided;
 const report=last?(last.recovered?'복구 전 ':'')+position(last.cm).replace(/ 전$/,' 미달'):'';
 if(state==='ready'&&s.dispatch?.blocksDeparture)return ['radio','관제 · 출발 대기','신호가 바뀔 때까지 기다려 주세요.'];
 if(state==='ready'&&s.idx>1)return ['check',s.here.name+' 출발 준비','레버를 오른쪽 P1으로 옮겨 주세요.'];
 if(state==='missed')return ['alert','정지점을 지났습니다',target.name+'역에 다시 정차할 수 있습니다.','위치 복구',0,true];
 if(state==='aligned')return ['center',target.name+' 도착',report,manual?'문 열기':''];
 if(state==='opening')return ['door',doorText(target)+' 문이 열립니다',report,'',s.open];
 if(state==='dwell'){
    if(s.idx===s.finishIndex&&!s.continuing)return ['check',target.name+' 도착',report];
    let next=guided?Math.ceil(s.dwellGoal-timer):Math.ceil(3-timer);
    return ['door',target.name+' 정차 중',guided?'문 닫기까지 '+Math.max(1,next)+'초 · '+report:next>0?'승하차 중 · '+next+'초 후 문 닫기 가능':report+' · 문 닫기 가능',
        !auto&&timer>=3?'문 닫기':'',clamp(timer/(guided?s.dwellGoal:3))]
 }
 if(state==='closing')return ['door','문이 닫힙니다',s.dispatch?.blocksDeparture?'앞 열차와 간격을 확보하고 있어요.':auto?'자동으로 출발합니다.':'문이 닫히면 출발해 주세요.','',1-s.open];
 if(state!=='run')return;
 if(s.request===-8)return ['alert','비상 제동','레버에서 중립(N)을 눌러 해제하세요.','',0,true];
 if(s.dispatch?.protect&&s.dispatch.aspect==='stop'){
   if(s.dispatch.held)return ['radio','관제 · 정지 대기',auto?'신호가 바뀌면 자동으로 출발합니다.':'진행 지시가 오면 P1으로 출발하세요.'];
   return ['radio','정지 신호까지 '+Math.ceil(s.dispatch.remaining)+' m','신호 앞에서 정차하도록 제동을 돕습니다.','',0,true]
 }
 if(s.left< -2.5)return ['alert','정지점 통과','열차를 정지하고 있습니다.','',0,true];
 if(s.v<.013&&timer>2&&s.left>.29&&!auto)return ['arrow','앞으로 '+measure(s.left),'레버를 P1으로 옮겨 조금 더 이동하세요.'];
 if(s.overspeed&&s.kph>s.limit+2.8&&!auto)return ['alert','제한 속도 '+s.limit+' km/h','제동으로 속도를 줄여 주세요.','',0,true];
 if(s.willPass)return;
 if(s.left<24.9){
   const hint=s.assisting||auto?'정차 제어 중':s.left<2.5?'정차 범위 안입니다':'제동을 조금씩 조절하세요.';
   return ['center',target.name+' · '+diff(-s.left),hint,'',clamp(1-s.left/25),s.left<0]
 }
 if(!auto&&!s.assisting&&s.left<=s.stoppingDistance+15)return ['alert','제동 시점',assist?'정차 보조가 감속을 돕습니다.':'제동을 걸고 속도를 확인하세요.','',0,true];
 if(s.left<201&&s.idx>0)return ['station',target.name+'역 진입','내리실 문은 '+doorText(target)+'입니다.'];
}
export function interfaceFor(sim,opt,sound,routes){
 $('dial').innerHTML=speedDial();
 put('gradeGuide',gradeGuide);
 const guide=firstDrive(sim,opt),displayLever=leverDisplay();
 const forecast=arrivalForecast(),arrival=$('arrival');
 function updateRadio(){
   const d=sim.dispatch,bar=$('controlBar'),hud=$('hud');
   const active=!!d&&sim.cab.ready&&!sim.complete;
   if(bar.hidden===active){
     bar.hidden=!active;hud.classList.toggle('dispatched',active);
     if(!active)hud.classList.remove('receiving')
   }
   if(!active)return;
   const {label,detail}=signalReading(d);
   if(bar.dataset.aspect!==d.aspect)bar.dataset.aspect=d.aspect;
   put('signalName',label);put('signalDetail',detail);
   const show=!!d.current&&sim.time-d.current.at<Math.max(7,sim.rate*4);
   $('callout').hidden=!show;
   $('hud').classList.toggle('receiving',show);
   put('callText',show?d.current.text:'')
 }
 let shownForecast=null;
 function updateForecast(){
   const reading=forecast(sim);
   if(reading===shownForecast)return;
   shownForecast=reading;
   arrival.hidden=!reading;
   $('hud').classList.toggle('predicting',!!reading);
   if(!reading)return;
   arrival.dataset.status=reading.status;
   put('arrivalStatus',forecastText(reading));
   put('arrivalTime',reading.at===null?'':clock(reading.at));
   const inWindow=reading.status==='onTime'&&reading.delta!==0;
   put('arrivalHint',(inWindow?'정시 범위 · ':'')+reading.hint)
 }
 let lastSpeed=-1;
 let toastId=0,previous='',restoreTimer=0,clean=false;
 $('route').innerHTML='<div id="pathTrack"><div></div></div>'+'<div class="node"><span></span></div>'.repeat(5)+'<i id="marker"></i>';
 const service=()=>routes.indexOf(sim.route);
 const connection=()=>connectingTrip(routes,sim);
 const selector=$('service'),origin=$('origin');
 routes.forEach((r,i)=>selector.add(new Option(routeName(r),i)));
 function preview(){
    const index=+selector.value,r=routes[index],stops=r.stations;
    const first=stops[+origin.value],last=stops.at(-1);
    const base=windowStart(stops,+origin.value+1,stops.length-1,+origin.value);
    const isLoop=r.cars===10&&!first.s;
    const route=isLoop?'성수 출발 · 한 바퀴':first.name+' → '+last.name;
    put('driveLength',route+'  '+((last.s-first.s)/1000).toFixed(1)+' km');
    const n=stops.length-1-+origin.value;
    const through=sim.nonstop&&sim.continuous&&carCount(r)===10;
    const plan=through?'계속 통과':sim.nonstop?'종점만 정차':n+'회 정차';
    const hint=through?'본선에서는 계속 달립니다. 지선은 종점에 정차한 뒤 돌아옵니다.':
      sim.continuous?'점수창 없이 다음 구간으로 이어집니다. 자동 운전(A)을 켜면 계속 달립니다.':
      sim.nonstop?'중간역에서는 정차 보조와 출입문이 작동하지 않습니다.':'';
    const locked=sim.state==='run'&&sim.passLocked!==null;
    const timingHint=sim.freeDrive?'일찍 도착하거나 늦어도 감점이 없어요. 정차 위치와 승차감은 계속 평가해요.':
      sim.freeLeg&&!sim.complete?'현재 구간은 자유 운전으로 마치고 다음 구간부터 시간표를 적용해요.':'';
    put('modeHint',[timingHint,locked?sim.target.name+'역 '+(sim.willPass?'통과':'정차')+' 확정 · 무정차 변경은 다음 역부터 적용됩니다.':'',hint].filter(Boolean).join(' '));
    $('dwell').disabled=sim.freeDrive;
    $('dwell').checked=!sim.freeDrive&&sim.realDwell;
    put('dwellHint',sim.freeDrive?'자유 운전 중에는 승하차 후 바로 출발할 수 있습니다.':'끄면 문이 닫힐 때 남은 대기 시간을 건너뜁니다.');
    put('now',sim.freeDrive?'자유 운전':clock(sim.time));
    put('consist',plan+'  ·  '+carCount(r)+'량  ·  '+(r.train||2392)+' 열차');
    $('launch').dataset.start=first.s;$('launch').dataset.service=index;
    $('map').innerHTML=stops.slice(base,base+5).map((o,i)=>{
       const a=i+base;
       let when=o===first?o.departure:o.arrival;
       if(sim.freeDrive)when=o===first?'출발':a<+origin.value?'':o===last?'종점':'정차';
       if(sim.nonstop&&a>+origin.value)when=through||o!==last?'통과':'정차';
       return '<button '+(a===stops.length-1?'disabled':'data-start="'+o.s+'" data-service="'+index+'"')+
         (o===first?' class="current"':'')+'><span></span><span>'+codeOf(o)+'</span><b>'+o.name+'</b><small>'+o.level+'</small><time>'+when+'</time></button>'
    }).join('');
    put('courseHint',(stops.length>5?'출발역 목록에서 전 구간을 선택할 수 있습니다. ':'')+'역을 누르면 그 역에서 새로 출발합니다.')
 }
 function choose(index,station=0){
    selector.value=index;origin.replaceChildren();
    routes[index].stations.slice(0,-1).forEach((o,i)=>origin.add(new Option(codeOf(o)+'  '+o.name,i)));
    origin.value=Math.min(station,origin.length-1);preview()
 }
 selector.addEventListener('change',()=>choose(+selector.value));
 for(const mode of ['freeDrive','nonstop','continuous'])$(mode).addEventListener('input',e=>{
    sim[mode]=e.target.checked;preview()
 });
 origin.addEventListener('change',preview);
 choose(0);
 $('marks').innerHTML='<i></i>'.repeat(12);
 put('cmRule','±'+preciseCm+' cm');put('timeRule','±'+onTimeSeconds+'초');
 put('earlyRule',earlyLoss+'점');put('lateRule',lateLoss+'점');
 const nodes=Array.from(document.querySelectorAll('.node')),marks=Array.from($('marks').children);
 const quick=k=>document.querySelector('#quick [data-do='+k+']');
 function toast(text,len=1720){
   clearTimeout(toastId);put('toast',text);$('toast').classList.add('show');
   toastId=setTimeout(()=>$('toast').classList.remove('show'),len)
 }
 function showHandle(){
   if(!clean)return;
   clearTimeout(restoreTimer);$('restore').classList.add('show');
   restoreTimer=setTimeout(()=>$('restore').classList.remove('show'),2200)
 }
 function hide(on=!clean,still=false){
   clean=on;$('hud').hidden=clean;$('restore').hidden=!clean||still;
   if(on&&!still)showHandle()
 }
 function update(){
   if(clean)return;
   const s=sim,{auto,state,kph,waiting,idx,target,cab}=s;
   const hold=waiting||s.complete;
   const control=auto||s.assisting?s.notch:s.request;
   const base=s.firstDisplayed;
   const beam=cab.beam,invite=cab.meeting&&!cab.meeting.answered;
   const key=[service(),idx,state,auto,s.assist,s.rate,control,s.assisting,s.allowed,s.zone,sound.enabled,opt.view,!!document.fullscreenElement,!!s.overspeed,s.timer>=3,s.willPass,s.continuous,s.untimed,cab.power,beam,cab.horn,invite].join('/');
   if(key!==previous){
     previous=key;
     $('hud').classList.toggle('side-view',opt.view===3);
     put('code',codeOf(target));put('station',target.name);
     $('next').classList.toggle('long',target.name.length>5);
     $('routePick').hidden=state!=='ready';
     glyph($('timingIcon'),s.untimed?'station':'clock');
     $('timing').setAttribute('aria-label',s.untimed?'자유 운전':'도착 예정 시각과 시간표 차이');
     $('freeLabel').hidden=!s.untimed;
     $('scheduled').hidden=s.untimed;
     $('margin').hidden=s.untimed&&!s.willPass;
     put('nextKind',hold?'이번 역':s.willPass?'통과역':'다음 역');
     put('rate',s.rate+'×');quick('rate').dataset.fast=s.rate>1;
     put('limit',s.allowed);put('pilot',!cab.ready?cab.power==='off'?'전원 꺼짐':'준비 중':auto?'자동 운전':s.assisting?'자동 제동':s.assist?'정차 보조':'수동 운전');
     $('hud').dataset.supply=cab.power;
     pressed($('ignitionBtn'),cab.power!=='off');pressed($('lightsBtn'),cab.lights);
     const lamp=$('lightsBtn');
     lamp.dataset.beam=beam;
     put('beamLabel',beamLabels[beam]);
     lamp.setAttribute('aria-label',beam==='off'?beamLabels[beam]:'전조등 · '+beamLabels[beam]);
     lamp.title=beam==='auto'?'맞은편 열차가 지나면 상향등으로 돌아와요. 누르면 꺼져요. (I)':'전조등 (I) · 상향등 → 끔 → 하향등 → 상향등';
     glyph(lamp.firstElementChild,beam==='off'?'headlightsOff':beam==='high'?'headlights':'headlightsLow');
     $('ignitionBtn').disabled=cab.power==='starting'||s.complete;
     $('ignitionBtn').title=cab.ready?'열차 전원 끄기 (O) · 역에서 문을 닫고 중립일 때':'열차 전원 켜기 (O)';
     $('lightsBtn').disabled=$('hornBtn').disabled=$('doorBtn').disabled=!cab.ready||s.complete;
     $('hornBtn').classList.toggle('sounding',cab.horn);
     $('hornBtn').classList.toggle('invite',!!invite);
     put('area',(s.continuous?'∞ ':'')+s.zone);
     $('limitPointer').setAttribute('transform','rotate('+(s.allowed*2.4-120)+' 90 90)');
     displayLever(control,!cab.ready||hold||state==='missed',opt.view===3,cab.ready);
     put('gear',label(control));put('force',hold?'정차':control===-8?'비상':control===0?'중립':control>0?'가속':'제동');
     for(let j=0;j<12;j++){
        const t=j-7;
        marks[j].className=control===-8&&t<0?'emergency':t<0&&t>=control?'brake':t>0&&t<=control?'power':control===0&&t===0?'neutral':''
     }
     for(let i=0;i<nodes.length;i++){
        const n=i+base,name=s.stops[n].name;
        nodes[i].className='node '+(n<idx||n===idx&&hold?'done':n===idx?'active':'');
        nodes[i].firstChild.textContent=name;
        nodes[i].classList.toggle('long',name.length>5)
     }
     glyph(quick('audio'),sound.enabled?'sound':'muted');pressed(quick('audio'),sound.enabled);
     const inside=opt.view===3,side=quick('side');
     pressed(side,inside);
     side.ariaLabel=inside?'이전 시점으로 복귀':'객실 보기';
     side.title=side.ariaLabel+' (Q)';
     side.lastElementChild.textContent=inside?'복귀':'객실';
     glyph(quick('full'),document.fullscreenElement?'small':'full');
     glyph($('autoGlyph'),auto?'auto':'play');pressed($('auto'),auto);
     put('autoTxt',auto?'자동 운전 중':'자동 운전');
     put('powerTxt',state==='ready'?'출발':'가속');
     const validDoor=state==='missed'||state==='aligned'||state==='dwell'&&!auto&&s.timer>=3;
     $('doorBtn').classList.toggle('ready',validDoor);
     put('doorText',state==='aligned'?'문 열기':state==='dwell'?'문 닫기':state==='missed'?'복구':'출입문');
     $('doorBtn').title=inside?'출입문 조작':'출입문 조작 (D)';
     $('auto').title=inside?'자동 운전 전환':'자동 운전 전환 (A)';
     $('speedBox').classList.toggle('excess',s.overspeed)
   }
   const stop=hold?s.stopsMade.at(-1):null;
   const delta=s.untimed?null:stop?stop.late:Math.floor(s.time)-s.due;
   put('scheduled',s.untimed?'':clock(s.willPass?s.time:s.due));
   put('margin',s.willPass?'무정차 통과':s.untimed?'':stop?timing(delta):delta<0?minutes(-delta)+' 남음':delta===0?'도착 예정':delta+'초 경과');
   $('timing').classList.toggle('warn',!s.untimed&&!s.willPass&&(stop?!onTime(delta):delta>onTimeSeconds));
   updateForecast();updateRadio();
   const satisfaction=stop?.comfort??(state==='ready'?100:s.ride.satisfaction);
   const harsh=state==='run'&&s.ride.alertTime>0;
   put('satisfaction',satisfaction+'%');
   put('motion',harsh?(s.ride.harsh===0?'덜컹임':s.ride.harsh>0?'급가속':'급제동'):'');
   $('comfort').classList.toggle('warn',harsh||satisfaction<80);
   $('comfortFill').style.width=satisfaction+'%';
   const offset=stopReading(s),meter=$('stopOffset');
   meter.hidden=!offset;
   if(offset){
     meter.classList.toggle('sideGlance',Math.abs(opt.yaw)>42);
     put('offsetSide',offset.side);put('offsetNumber',offset.number);put('offsetUnit',offset.unit);
     put('offsetLabel',offset.caption);
     meter.classList.toggle('wide',Math.abs(offset.cm)>preciseCm);
     meter.style.setProperty('--pin',clamp(50+offset.cm/5,1,99)+'%')
   }
   const close=hold||!s.willPass&&Math.abs(s.left)<=2.5;
   const cm=centimetres(-s.left);
   const speed=Math.min(100,Math.round(kph*10)/10);
   if(speed!==lastSpeed){
     lastSpeed=speed;
     $('speedArc').setAttribute('stroke-dashoffset',100-speed);
     $('dialPin').setAttribute('transform','rotate('+(speed*2.4-120)+' 90 90)')
   }
   put('speed',Math.round(kph));put('unit',close?'cm':'m');
   put('remaining',close?(cm>0?'+':cm<0?'−':'')+Math.abs(cm):formatMetres(s.left));
   const progress=((idx-1-base+clamp(1-s.left/s.leg))*25).toFixed(3)+'%';
   $('marker').style.left=progress;$('pathTrack').firstElementChild.style.width=progress;
   $('straight').hidden=Math.abs(opt.yaw)<3&&Math.abs(opt.pitch)<3&&Math.abs(opt.zoom-1)<.08&&opt.view!==3;
   let note=cue(s);
   guide.update(note&&state!=='ready');
   if(state==='ready'&&!$('firstDrive').hidden)note=null;
   $('notice').hidden=!note;
   if(note){
     const [image,title,help,action,ratio=0,warn=false]=note;
     $('notice').dataset.phase=stop?'stopped':image==='center'?'approach':'';
     glyph($('noteIcon'),image);put('noteTitle',title);put('noteHelp',help);
     $('stopMark').hidden=!stop;
     if(stop){
       const streak=stop.streak>1?stop.streak+'연속  +'+stop.bonus+'점':stop.streak?'정밀 정차 성공':stop.auto?'자동 운전':stop.recovered?'위치 복구':'';
       put('stopMark',stop.points+'점'+(streak?'  ·  '+streak:''));
     }
     $('notice').classList.toggle('amber',warn);
     $('action').hidden=!action;if(action)put('action',action);
     $('progress').style.transform='scaleX('+clamp(ratio)+')'
   }
 }

 function tab(name){
   if(name==='result')summary();
   $('menu').classList.toggle('show-results',name==='result');
   for(let b of $('tabs').children)pressed(b,b.dataset.tab===name);
   for(let el of $('sheets').children)el.hidden=el.id!==name;
   $('sheets').scrollTop=0
 }
 function summary(){
   const stops=sim.stopsMade,n=stops.length;
   const timed=stops.filter(o=>o.punctuality!==null);
   const freeOnly=n?timed.length===0:sim.untimed;
   const mixed=timed.length>0&&timed.length<n;
   const standardRule='정차 정확도 40%, 승차감 30%, 정시성 30%로 역마다 100점 만점입니다.';
   const freeRule='자유 운전은 도착 시각과 관계없이 정차 정확도와 승차감을 4 대 3 비율로 평가해요. 역마다 100점 만점입니다.';
   const adjusted=stops.reduce((n,o)=>n+o.controlSeconds,0);
   put('scoreRule',(freeOnly?freeRule:mixed?standardRule+' '+freeRule:standardRule)+
       (adjusted?' 관제 지시로 늦어진 '+adjusted+'초는 정시성 평가에서 제외했어요.':''));
   $('timedRule').hidden=freeOnly;
   $('result').classList.toggle('untimed',freeOnly);
   $('result').classList.toggle('empty',!n);
   $('result').classList.toggle('extended',n>4);
   $('report').scrollTop=0;
   if(!n){
     $('runTitle').innerHTML='<div class="empty-log">'+icon('flag')+'<b>첫 정차를 기다리고 있습니다</b><span>역에 정차하면 운행 점수와 기록이 표시됩니다.</span></div>';
     for(const id of ['breakdown','report','reward'])put(id,'');
     return
   }
   const first=sim.stops[sim.startIndex],last=stops.at(-1);
   const length=(sim.stops[last.index].s-first.s)/1000;
   let mode=stops.every(o=>o.auto)?'자동 운전':stops.some(o=>o.auto)?'혼합 운전':'직접 운전';
   if(sim.preview)mode='장면 주행';
   const mean=(rows,key)=>Math.round(rows.reduce((sum,o)=>sum+o[key],0)/rows.length);
   const bonus=stops.reduce((sum,o)=>sum+o.bonus,0);
   const best=Math.max(...stops.map(o=>o.streak));
   const grade=rankFor(sim.scores);
   $('result').dataset.grade=grade;
   $('runTitle').innerHTML='<div class="journey"><b>'+(n===43?routeLabel(sim.route)+' 한 바퀴':first.name+icon('arrow')+last.name)+'</b>'+
     '<span>'+mode+'<i></i>'+n+'개 역 정차'+(sim.preview?'':'<i></i>'+length.toFixed(1)+' km')+'</span></div>'+
     '<div class="score">'+medal(grade,sim.scores)+'<div><span>누적 점수</span><strong>'+sim.total+'<em> 점</em></strong></div></div>';
   const categories=[['정밀 정차','precision','center'],['승차감','comfort','wave']];
   if(!freeOnly)categories.push(['정시 운행','punctuality','clock']);
   $('breakdown').innerHTML=categories.map(([label,key,symbol])=>{
     const value=mean(key==='punctuality'?timed:stops,key);
     return '<div>'+icon(symbol)+'<span>'+label+'</span><b>'+value+(key==='comfort'?'%':'점')+'</b><i><i style="width:'+value+'%"></i></i></div>'
   }).join('');
   $('report').innerHTML='<h3>'+icon('flag')+(freeOnly?'자유 운전 · ':'')+'역별 기록</h3>'+
     '<div class="columns"><span>도착역</span><span>정차 오차</span><span>승차감</span><span>'+(freeOnly?'주행 시간':'시간표')+'</span><span>점수</span></div>'+
     stops.map(o=>{
       const status=o.recovered?'복구 전':o.auto?'자동':o.assist?'보조':'수동';
       const cm=o.cm===0?'0 cm':(o.cm<0?'−':'+')+Math.abs(o.cm)+' cm';
       const extra=o.bonus?'<small class="good">+'+o.bonus+'점</small>':o.deductions&&!o.recovered?'<small class="off">−'+o.deductions+'점 반영</small>':'';
       const schedule=o.late===null?'<div>'+(freeOnly?minutes(Math.round(o.duration)):'자유 운전')+'</div>':
          '<div class="'+(onTime(o.late)?'good':'off')+'">'+(onTime(o.late)?'정시':timing(o.late))+'<small>'+clock(o.due)+'</small></div>';
       return '<div class="stop-row"><div><i>'+codeOf(sim.stops[o.index])+'</i><b>'+o.name+'</b>'+(o.late===null?'':'<small>'+clock(o.at)+' 도착</small>')+'</div>'+
         '<div class="'+(Math.abs(o.cm)<=preciseCm?'good':'')+'">'+cm+'<small>'+status+'</small></div>'+
         '<div>'+o.comfort+'%</div>'+schedule+
         '<div><b>'+o.points+' 점</b>'+extra+'</div></div>'
     }).join('');
   $('reward').innerHTML='<span>평균 <b>'+sim.scores+'점</b></span><span>최고 연속 <b>'+icon('streak')+best+'회</b></span><span>보너스 <b>+'+bonus+'점</b></span>';
 }
 function menu(done=false){
    const s=sim;
    if($('menu').open)return;
    s.paused=true;
    $('menu').classList.toggle('complete',done);
    const next=done&&connection();
    $('nextTrip').hidden=!next;$('planTrip').hidden=true;
    $('resume').className=done?'minor':'primary';
    $('rules').hidden=$('rules').open=false;
    if(done){
       $('resume').before($('rules'));
       if(next){
          const goal=next.from.id===next.to.id?'한 바퀴':next.to.name+'까지';
          put('nextGoal',goal);
          $('nextTrip').title=next.from.name+' 출발 · '+goal;
          $('nextTrip').ariaLabel='다음 운행 · '+$('nextTrip').title
       }
    }
    else $('result').append($('rules'));
    if(!done)sound.pause(true);
    put('menuTitle',done?'운행 완료':'운행 일시정지');
    put('place',s.waiting||done?s.target.name+' 정차':s.here.name+' → '+s.target.name+' · '+measure(s.left));
    put('serviceLabel',routeLabel(s.route));routeImage($('menu'),s.route);
    $('freeDrive').checked=s.freeDrive;$('nonstop').checked=s.nonstop;$('continuous').checked=s.continuous;
    choose(service(),s.waiting||done?s.idx:s.idx-1);
    $('tabs').hidden=done;$('dismiss').hidden=done;
    $('restart').hidden=done;
    $('resume').innerHTML=icon(done?'restart':'play')+(done?'다시 운전하기':'운행 계속');
    $('replayGuide').lastElementChild.textContent=s.waiting||s.state==='missed'?'다음 출발 때 첫 운전 가이드 보기':'첫 운전 가이드 다시 보기';
    tab(done?'result':'trip');
    $('assist').checked=s.assist;$('manualStart').checked=s.cab.manualStart;
    $('hornGreetings').checked=s.cab.hornGreetings;
    $('drops').checked=opt.rain;$('snow').checked=opt.snow;
    $('doorMonitor').checked=opt.doorMonitor;
    $('season').value=opt.season;$('koreaTime').checked=opt.koreaTime;
    $('autoLook').checked=opt.autoLook;$('minimap').checked=opt.minimap;
    $('framing').value=opt.framing;
    $('quality').value=opt.quality;$('camera').value=opt.view;$('shake').checked=opt.shake;
    $('speak').checked=sound.voice;
    $('menu').showModal();$('menu').scrollTop=0;
    $(next?'nextTrip':'resume').focus({preventScroll:true})
 }
 // L still opens the optional route planner. The main action departs directly.
 function planTrip(){
    if(!sim.complete||!$('menu').open)return;
    const planning=$('menu').classList.contains('complete');
    $('menu').classList.toggle('complete',!planning);
    $('rules').hidden=planning;$('rules').open=false;
    put('menuTitle',planning?'운행 구간 선택':'운행 완료');
    $('nextTrip').hidden=planning||!connection();$('planTrip').hidden=!planning;
    if(planning)choose(...(departureFor(routes,sim.route,sim.target)||[service(),0]));
    tab(planning?'trip':'result');
    $('menu').scrollTop=0;
    $(planning?'service':'nextTrip').focus({preventScroll:true})
 }
 $('planTrip').onclick=planTrip;
 $('rules').addEventListener('toggle',()=>{
   if($('rules').open)$('rules').scrollIntoView({block:'nearest'});
   else if($('menu').classList.contains('complete'))$('menu').scrollTop=0
 });
 function resume(){
    if($('menu').open)$('menu').close();
    sim.paused=false;sound.pause(false);previous='';update()
 }
 function camera(){
    if(opt.view===3)toast(matchMedia('(pointer:coarse)').matches?'객실 · 드래그로 둘러보기':'객실 · WASD 이동 · 드래그로 둘러보기 · Q 복귀',3600);
    else toast(modes[opt.view]);
    update()
 }
 function plan(index,station){
    // Map choices are proposals. Starting the new run is an explicit input.
    menu();choose(index,station);$('origin').focus()
 }
 return {guide,toast,hide,showHandle,update,menu,resume,tab,camera,service,plan,planTrip,connection}
}
