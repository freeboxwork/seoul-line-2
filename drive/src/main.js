import route from '../data/route.json';
import {winterMix} from './music.js';
import {liveMap} from './line-map.js';
import {Run,clamp} from './sim.js';
import {beamLabels} from './cab-systems.js';
import {gameTimetable} from './timetable.js';
import {createRenderer} from './render.js';
import {loadAssets} from './assets.js';
import {inTunnel,guideDeparture,routeLabel} from './services.js';
import {Sound} from './audio.js';
import {$,initIcons,interfaceFor,routeImage} from './ui.js';
import {doorCamera} from './door-camera.js';
import {controls} from './controls.js';
import {loadScenery} from './daylight.js';
import {updateNotice} from './updates.js';
import {graphicsProfile,launchGuard} from './graphics.js';

const canvas=$('world');
const opt={view:0,framing:1,yaw:0,pitch:0,zoom:1,quality:1,scale:1,snow:true,snowTime:11,rain:false,stroke:0,rainAge:24,idle:0,exposure:1,
 season:'winter',koreaTime:false,shake:!matchMedia('(prefers-reduced-motion: reduce)').matches,minimap:true,adaptive:true,doorMonitor:true,autoLook:true,looking:false};
loadScenery(opt);
const guard=launchGuard(),recovery=$('graphicsRecovery');
let fatal=false,lost=false,epoch=0,losses=0,warning,stopDraw,rebuild;
function setGraphics(profile){
 opt.graphics=profile;
 if(!profile.mobile)return;
 opt.quality=0;
 const quality=$('quality');
 for(const option of quality.options)if(+option.value>(profile.safe?0:1))option.disabled=option.hidden=true;
 quality.value='0';quality.disabled=profile.safe
}
function retry(safe){
 if(safe&&!guard.retry()){
    // Storage can be unavailable in a restricted browsing context.
    const url=new URL(location.href);
    url.searchParams.set('graphics','safe');
    location.replace(url);return
 }
 if(!safe)guard.clear();
 location.reload()
}
function retryButton(button,safe){
 button.textContent=safe?'낮은 화질로 다시 시작':'다시 시도';
 button.onclick=()=>retry(safe)
}
recovery.oncancel=e=>e.preventDefault();
function recoverMessage(title,message,button=false,safe=opt.graphics?.mobile){
 $('graphicsTitle').textContent=title;
 $('graphicsMessage').textContent=message;
 retryButton($('graphicsRetry'),safe);
 $('graphicsRetry').hidden=!button;
 if(!recovery.open)recovery.showModal()
}
function fail(e){
 if(fatal)return;
 fatal=true;clearTimeout(warning);stopDraw?.();
 console.error(e);
 document.body.dataset.error=String(e);
 delete document.body.dataset.ready;
 const safe=opt.graphics?.mobile&&e.name!=='NetworkError'&&e.name!=='NotSupportedError';
 if(recovery.open||document.querySelector('dialog[open]')){
   recoverMessage('화면을 불러오지 못했어요',e.message,true,safe);
   return
 }
 $('loading').hidden=false;$('loading').className='error';
 $('loadMsg').textContent=e.message||'주행 장면을 열 수 없습니다.';
 const b=document.createElement('button');
 b.className='primary';retryButton(b,safe);
 $('loadMsg').appendChild(document.createElement('br'));$('loadMsg').appendChild(b)
}
function status(text,p){
  if(fatal)return;
  const value=Math.round(p*100);
  if($('loadMsg').textContent!==text)$('loadMsg').textContent=text;
  $('loadTrack').setAttribute('aria-valuenow',value);
  $('loadNumber').textContent=value;
  $('loadPercent').style.width=value+'%'
}
const frame=()=>new Promise(r=>requestAnimationFrame(r));
function graphicsLost(){
 if(fatal||lost)return;
 lost=true;epoch++;losses++;
 delete document.body.dataset.ready;
 stopDraw?.();
 if(losses>1){
   fail(new Error('그래픽 연결이 다시 끊겼어요. 다른 앱이나 탭을 닫고 다시 시작해 주세요.'));
   return
 }
 recoverMessage('그래픽을 다시 연결하고 있어요','화면이 돌아올 때까지 운행을 잠시 멈췄어요.');
 warning=setTimeout(()=>recoverMessage('그래픽 연결을 기다리고 있어요','계속 연결되지 않으면 다른 앱이나 탭을 닫고 다시 시작해 주세요.',true),12000)
}
async function start(){
 initIcons();
 // Listen before the first allocation, including during asset loading.
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();graphicsLost()});
 canvas.addEventListener('webglcontextrestored',()=>{
    if(!lost||fatal)return;
    lost=false;clearTimeout(warning);
    recoverMessage('주행 화면을 복구하고 있어요','그래픽을 다시 준비한 뒤 같은 위치에서 이어 갑니다.');
    rebuild?.()
 });
 document.addEventListener('keydown',e=>{
    if(!document.body.dataset.ready)e.stopImmediatePropagation()
 },true);
 status('2호선 운행 자료 불러오는 중',.05);
 await frame();
 // Arm the marker on Apple devices before even asking for a GPU context.
 // On other devices the texture limit is known only after getContext.
 opt.graphics=graphicsProfile(navigator,Infinity,location.search);
 let mode=opt.graphics.mobile?guard.begin():null;
 const interrupted='화면을 준비하다가 두 번 중단됐어요. 다른 앱이나 탭을 닫고 낮은 화질로 시작해 주세요.';
 if(mode==='stop')throw Error(interrupted);
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,
   preserveDrawingBuffer:false,powerPreference:'high-performance',desynchronized:false});
 if(!gl)throw new DOMException('WebGL 2로 주행 화면을 열 수 없어요. 다른 탭을 닫고 브라우저를 업데이트한 뒤 다시 시도해 주세요.','NotSupportedError');
 const extent=gl.getParameter(gl.MAX_TEXTURE_SIZE);
 const profile=safe=>graphicsProfile(navigator,extent,location.search,safe);
 opt.graphics=profile(false);
 if(opt.graphics.mobile&&!mode)mode=guard.begin();
 if(mode==='stop')throw Error(interrupted);
 setGraphics(profile(mode==='safe'));
 const data=await loadAssets(p=>status('차량과 도시 불러오는 중',.06+p*.36),opt.graphics);
 delete globalThis.SEOUL_ASSETS;
 if(fatal)return;
 status('운전실과 선로 준비 중',.43);await frame();
 const routes=[route,...data.network.services.map(gameTimetable)];
 const startAt=guideDeparture(routes,location.hash);
 const service=startAt?.service||route;
 const sim=new Run(service,undefined,routes);
 if(startAt)sim.startAt(startAt.first.s);
 const loopTrip=service.cars===10&&sim.s===0;
 routeImage($('loading'),service);
 $('loadLine').textContent=routeLabel(service);
 $('loadFrom').textContent=loopTrip?'성수 출발':sim.here.name;
 $('loadTo').textContent=loopTrip?'한 바퀴':sim.stops.at(-1).name;
 $('loadArrow').hidden=$('loadTo').hidden=false;
 await frame();
 const sound=new Sound(data);
 const ui=interfaceFor(sim,opt,sound,routes);
 const monitor=doorCamera(sim,opt);
 let r,animation,started=false;
 let last=0,lastUI=0,dirty=true,doneAt=0,freeze=false,badFrames=0;
 let wiping=0,rateAccumulator=0,frameCount=0,fps=0;
 const wipe=()=>{
   if(!sim.cab.ready||wiping>0)return;
   wiping=.0001;sound.event('wiper',sim)
 };
 const refresh=()=>{dirty=true;last=0};
 const music=winterMix(data,sound,sim,refresh,ui);
 ui.music=music;
 const chart=liveMap(sim,opt,sound,routes,data.streets,refresh,ui.plan);
 ui.openMap=chart.open;
 const actions=controls(sim,opt,sound,ui,wipe,refresh,(index,s,short,board)=>{
    const selected=routes[index];
    if(!selected)throw Error('선택한 노선을 찾을 수 없습니다.');
    r.changeRoute(selected);
    sim.useRoute(selected,s,short,board);
    badFrames=rateAccumulator=frameCount=0
 },(x,y)=>r?.switchAt(x,y));
 sim.events=(name)=>{
    if(name==='connection'){r.changeRoute(sim.route);monitor.clear()}
    sound.event(name,sim);
    if(name==='powerLocked')ui.toast('역에서 문을 닫고 중립(N)일 때 끌 수 있어요.');
    if(name==='powerOn')ui.toast('운전 준비 완료 · '+beamLabels[sim.cab.beam]);
    if(name==='powerOff'){wiping=0;opt.stroke=0}
    if(name==='headlights')ui.toast(sim.cab.beam==='auto'?'자동 하향 · 열차가 지나면 상향등으로 돌아와요.':beamLabels[sim.cab.beam],1350);
    if(name==='greetingHint')ui.toast('경적으로 인사해 보세요.',2200);
    if(name==='greeting')ui.toast(sim.cab.greeting.reply?'맞은편 열차의 답인사 · 짧은 경적':'맞은편 열차가 경적으로 인사했어요.',2100);
    if(name==='returnedGreeting')ui.toast('맞은편 열차와 인사를 나눴어요.');
    if(name==='complete'){
       if($('mapDialog').open)$('mapDialog').close();
       actions.release();doneAt=performance.now()+1270
    }
    if(name==='arrival'||name==='mode'&&sim.waiting){
       if(sim.auto&&opt.autoLook)actions.sideView(true,true);
       else if(opt.looking)actions.sideView(false,true)
    }
    if(name==='closed'&&opt.looking)actions.sideView(false,true);
    if(name==='mode')ui.toast(sim.auto?'자동 운전 시작':'직접 운전');
    if(name==='ready')ui.toast('출입문이 닫혔습니다. 가속하면 출발합니다.');
    if(name==='locked')ui.toast(sim.state==='dwell'?'승하차 중입니다.':'정지 위치에서만 문을 열 수 있습니다.');
    if(name==='recovered')ui.toast('정차 위치를 복구했습니다.');
    if(name==='reset'){doneAt=0;wiping=0;monitor.clear()}
    dirty=true
 };
 const step=now=>{
    if(freeze)return;
    if(doneAt&&now>=doneAt){ui.menu(true);doneAt=0}
    if(sim.paused&&!dirty){last=0;return}
    const dt=last?Math.max(0,(now-last)/1000):0;
    if(!dirty&&sim.state==='ready'&&!wiping&&opt.view!==3&&dt<.028)return;
    last=now;
    if(!sim.paused){
      if(sim.state==='ready'||sim.state==='missed'||sim.complete)opt.idle+=dt;
      actions.walk(dt);
      sim.tick(dt);
      opt.rainAge+=dt;
      if(opt.snow)opt.snowTime+=Math.min(.12,dt);
      if(wiping>0){
         wiping+=dt/1.37;
         if(wiping>=1){wiping=0;opt.rainAge=0}
         else if(wiping>.5)opt.rainAge=0;
         opt.stroke=.5-.5*Math.cos(2*Math.PI*wiping)
      }
      if(!wiping&&opt.rain&&opt.rainAge>9&&sim.v>1&&!inTunnel(sim.route,sim.s)&&opt.view===0)wipe();
      if(sim.state==='run'&&dt>0&&dt<1.2){
         rateAccumulator+=dt;frameCount++;
         if(rateAccumulator>=1.05){
            fps=Math.round(frameCount/rateAccumulator);frameCount=rateAccumulator=0;
            if(opt.adaptive&&fps<26)badFrames++;
            else badFrames=Math.max(0,badFrames-1);
            if(badFrames>=3&&(opt.quality>0||opt.scale>.69)){
               opt.quality=0;opt.scale=opt.scale===1?.837:.676;badFrames=0;
               ui.toast('주행을 부드럽게 하기 위해 해상도를 조정했습니다.')
            }
         }
      }
    }
    if(dirty||now-lastUI>=42){ui.update();chart.update();lastUI=now}
    sound.update(sim,opt);
    r.draw(sim);dirty=false;
 };
 function loop(t){
   if(lost||fatal)return;
   try{step(t);animation=requestAnimationFrame(loop)}
   catch(e){if(gl.isContextLost())graphicsLost();else fail(e)}
 }
 stopDraw=()=>{
   cancelAnimationFrame(animation);
   actions.release();sound.pause(true);music.suspend(true);
   r=null;last=0
 };
 // Only rebuild GPU objects. Keep the train, route, controls and open
 // dialogs. An abandoned build must never draw over a restored context.
 rebuild=async()=>{
   const ticket=epoch;
   const check=()=>{
      if(ticket!==epoch||gl.isContextLost()||fatal)throw Error('그래픽 연결이 끊겼습니다.')
   };
   const report=(message,p)=>{
      check();status(message,p);
      if(recovery.open)$('graphicsMessage').textContent=message+' · '+Math.round(p*100)+'%'
   };
   try{
      if(losses){
         setGraphics(profile(true));opt.quality=0;opt.scale=1;
         $('quality').value='0'
      }
      const next=await createRenderer(gl,sim.route,data,opt,route,monitor.frame,
         p=>report('운전실과 도시 준비 중',.44+.31*p),check);
      check();
      await next.warmup(sim.s,p=>report(sim.here.name+'역 선로 준비 중',.75+p*.22));
      check();
      next.draw(sim);
      await frame();await frame();check();
      const error=gl.getError();
      if(error!==gl.NO_ERROR)throw Error('주행 화면을 준비하지 못했어요. 다른 탭을 닫고 다시 시도해 주세요. ('+error+')');
      r=next;
      if(recovery.open)recovery.close();
      if(!started){
         started=true;updateNotice(sim,refresh,ui);
         $('hud').hidden=false;
      }else ui.toast('주행 화면을 복구했습니다.');
      if(losses){sound.pause(sim.paused||document.hidden);music.suspend(false)}
      ui.update();chart.update();refresh();
      status('운행 준비 완료',1);$('loading').classList.add('ready');
      setTimeout(()=>{if(!fatal&&ticket===epoch)$('loading').hidden=true},440);
      document.body.dataset.ready='true';
      if(opt.graphics.mobile)guard.clear();
      animation=requestAnimationFrame(loop)
   }catch(e){
      if(ticket!==epoch||fatal)return;
      if(gl.isContextLost())graphicsLost();else fail(e)
   }
 };
 if(!lost&&!fatal)await rebuild();
 if(__TEST__){
    window.game={opt,sim,get r(){return r},sound,actions,ui,routes,chart,music,fps:()=>fps,freeze:v=>{freeze=v;refresh()},
       show(s,n=0,more={}){
          freeze=true;ui.hide(true,true);$('loading').hidden=true;
          sim.s=s;sim.elapsed=n;Object.assign(opt,more);r.draw(sim);return r.stats()
       }}
 }
}
start().catch(fail)
