import route from '../data/route.json';
import {winterMix} from './music.js';
import {liveMap} from './line-map.js';
import {Run,clamp} from './sim.js';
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

const canvas=$('world');
const opt={view:0,framing:1,yaw:0,pitch:0,zoom:1,quality:1,scale:1,snow:true,snowTime:11,rain:false,stroke:0,rainAge:24,idle:0,exposure:1,
 season:'winter',koreaTime:false,shake:!matchMedia('(prefers-reduced-motion: reduce)').matches,minimap:true,adaptive:true,doorMonitor:true,autoLook:true,looking:false};
loadScenery(opt);
function fail(e){
 console.error(e);
 document.body.dataset.error=String(e);
 $('loading').hidden=false;$('loading').className='error';
 $('loadMsg').textContent=e.message||'주행 장면을 열 수 없습니다.';
 const b=document.createElement('button');
 b.textContent='다시 시도';b.className='primary';b.onclick=()=>location.reload();
 $('loadMsg').appendChild(document.createElement('br'));$('loadMsg').appendChild(b)
}
function status(text,p){
  const value=Math.round(p*100);
  if($('loadMsg').textContent!==text)$('loadMsg').textContent=text;
  $('loadTrack').setAttribute('aria-valuenow',value);
  $('loadNumber').textContent=value;
  $('loadPercent').style.width=value+'%'
}
const frame=()=>new Promise(r=>requestAnimationFrame(r));
async function start(){
 initIcons();
 status('2호선 운행 자료 불러오는 중',.05);
 await frame();
 const data=await loadAssets(p=>status('차량과 도시 불러오는 중',.06+p*.43));
 delete globalThis.SEOUL_ASSETS;
 status('운전실과 선로 준비 중',.52);await frame();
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
 const r=createRenderer(canvas,service,data,opt,route,monitor.frame);
 await r.warmup(sim.s,p=>status(sim.here.name+'역 선로 준비 중',.62+p*.33));
 let last=0,lastUI=0,dirty=true,doneAt=0,freeze=false,badFrames=0;
 let wiping=0,rateAccumulator=0,frameCount=0,fps=0;
 const wipe=()=>{
   if(wiping>0)return;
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
 });
 sim.events=(name)=>{
    if(name==='connection'){r.changeRoute(sim.route);monitor.clear()}
    sound.event(name,sim);
    if(name==='complete'){actions.release();doneAt=performance.now()+1270}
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
   try{step(t);requestAnimationFrame(loop)}
   catch(e){sound.pause(true);music.pause();fail(e)}
 }
 canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault();freeze=true;sound.pause(true);music.pause();
   fail(new Error('그래픽 연결이 끊겼습니다. 복구되면 다시 시도하세요.'))
 });
 status('운행 준비 완료',1);
 updateNotice(sim,refresh);
 ui.update();r.draw(sim);await frame();await frame();
 $('hud').hidden=false;chart.update();$('loading').classList.add('ready');
 setTimeout(()=>{$('loading').hidden=true},440);
 document.body.dataset.ready='true';
 requestAnimationFrame(loop);
 if(__TEST__){
    window.game={opt,sim,r,sound,actions,ui,routes,chart,music,fps:()=>fps,freeze:v=>{freeze=v;refresh()},
       show(s,n=0,more={}){
          freeze=true;ui.hide(true,true);$('loading').hidden=true;
          sim.s=s;sim.elapsed=n;Object.assign(opt,more);r.draw(sim);return r.stats()
       }}
 }
}
start().catch(fail)
