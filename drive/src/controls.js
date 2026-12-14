import {doorText} from './services.js';
import {$} from './ui.js';
import {clamp} from './sim.js';

export function controls(sim,opt,sound,ui,wipe,refresh,switchRoute){
 const canvas=$('world'),menu=$('menu');
 const keys={
   KeyW:'power',ArrowUp:'power',KeyS:'brake',ArrowDown:'brake',Space:'neutral',KeyE:'emergency',
   KeyA:'auto',KeyD:'door',KeyV:'view',KeyT:'rate',KeyR:'wiper',KeyB:'drops',
   KeyJ:'music',KeyN:'chart',KeyL:'routes',KeyC:'straight',KeyQ:'side',KeyG:'framing',KeyH:'hud',KeyM:'audio',KeyF:'full',Escape:'pause',KeyP:'pause'
 };
 let holdTimer=null,held=null,activeKey=null;
 const high=()=>document.fullscreenElement;
 const gesture=()=>{if(!sim.paused)sound.start()};
 const straighten=()=>{opt.yaw=0;opt.pitch=0;opt.zoom=1};
 function windshield(n){
    straighten();previous=null;opt.looking=false;opt.view=0;opt.framing=n;
    $('camera').value='0';$('framing').value=n;
    if(!menu.open)ui.toast('운전실 · '+$('framing').selectedOptions[0].textContent)
 }
 let previous=null;
 function sideView(on,automatic){
   if(on&&opt.view!==3){
      previous={view:opt.view,yaw:opt.yaw,pitch:opt.pitch,zoom:opt.zoom};
      straighten();opt.view=3;opt.looking=automatic
   }else if(!on&&opt.view===3){
      if(previous)Object.assign(opt,previous);else{opt.view=0;straighten()}
      previous=null;opt.looking=false
   }else return;
   if(!automatic)ui.camera()
 }
 function release(){
   if(held)held.classList.remove('press');
   held=null;activeKey=null;clearTimeout(holdTimer)
 }
 async function toggleFull(){
   try{
     if(high())await document.exitFullscreen();
     else await document.documentElement.requestFullscreen({navigationUI:'hide'});
   }catch{ui.toast('브라우저에서 전체 화면을 허용해 주세요.')}
 }
 function begin(s=0,board=false,service=0,short=false,depart=false){
   const automatic=sim.auto;
   release();ui.resume();ui.hide(false);
   switchRoute(service,s,short);
   straighten();previous=null;opt.looking=false;opt.view=0;opt.stroke=0;opt.rainAge=24;
   if(board){sim.rate=1;sideView(true,true)}
   if(depart){
     if(automatic)sim.setAuto(true);
     else sim.command(1)
   }
   sound.start();if(!board)ui.music.begin();refresh();ui.update();
   ui.toast(board?sim.target.name+' · '+doorText(sim.target)+' 출입문':sim.preview?sim.zone+' · 자동 운전':sim.here.name+'에서 출발합니다.')
 }
 function pause(){
   release();
   if(sim.complete)return;
   if(menu.open){ui.resume();refresh()}
   else ui.menu()
 }
 function rain(on){
   opt.rain=on;opt.rainAge=24;
   if(on){opt.snow=false;$('snow').checked=false}
   if(!menu.open)ui.toast(on?'빗방울 켜짐 · R 와이퍼':'빗방울 꺼짐')
 }
 function action(name){
   if(name==='menu')name='pause';
   if(name==='replayGuide'){
     if(!menu.open||sim.complete)return;
     if(opt.view===3)sideView(false,true);
     ui.guide.replay();ui.hide(false);pause();return
   }
   if(name==='skipGuide'){ui.guide.dismiss();return}
   if(name==='driveNow'||name==='rideNow'){
     if(sim.state!=='ready')return;
     name=name==='rideNow'?'auto':'power'
   }
   if(name==='continueTrip'){
     if(!sim.complete||!menu.open||!menu.classList.contains('complete'))return;
     const next=ui.connection();
     if(next)begin(next.from.s,false,next.service,next.short,true);
     return
   }
   if(sim.paused&&!['resume','restart','pause','hide','full'].includes(name))return;
   if(name!=='audio'&&name!=='pause'&&name!=='music')gesture();
   if(name==='auto'||name==='power')ui.music.begin();
   switch(name){
     case 'power':sim.stepNotch(1);break;
     case 'brake':sim.stepNotch(-1);break;
     case 'neutral':sim.command(0);break;
     case 'emergency':sim.command(-8);break;
     case 'door':sim.door();break;
     case 'auto':sim.setAuto();break;
     case 'hud':ui.hide();break;
     case 'rate':
       sim.rate=sim.rate===4?1:sim.rate*2;
       ui.toast('주행 속도 '+sim.rate+'배');break;
     case 'audio':
       ui.music.toggleMute();
       ui.toast(sound.enabled?(sound.failed?'소리를 사용할 수 없습니다.':'소리 켜짐'):'소리 꺼짐');break;
     case 'view':
       straighten();previous=null;opt.looking=false;opt.view=opt.view===3?0:(opt.view+1)%3;ui.camera();break;
     case 'side':sideView(opt.view!==3,false);break;
     case 'doorCamera':
       if(!sim.auto&&sim.waiting&&opt.doorMonitor)sideView(true,true);
       break;
     case 'framing':windshield((opt.framing+1)%3);break;
     case 'straight':
       straighten();previous=null;opt.looking=false;if(opt.view===3)opt.view=0;break;
     case 'wiper':if(opt.view===0||opt.view===2)wipe();else ui.toast('운전실에서 와이퍼를 사용할 수 있습니다.');break;
     case 'drops':rain(!opt.rain);break;
     case 'full':toggleFull();break;
     case 'pause':pause();break;
     case 'music':release();ui.music.open();break;
     case 'chart':release();ui.openMap();break;
     case 'routes':pause();$('service').focus({preventScroll:true});break;
     case 'resume':if(sim.complete)begin(sim.stops[sim.startIndex].s,false,ui.service(),sim.shortTrip);else pause();break;
     case 'restart':begin(0,false,ui.service());break;
     case 'hide':ui.hide(true);pause();break
   }
   ui.update()
 }
 function startRepeat(button,dir,code){
   release();
   held=button;activeKey=code;
   held?.classList.add('press');
   action(dir);
   const repeat=()=>{
      if(!held||sim.paused||sim.waiting||sim.complete||sim.state==='missed'){release();return}
      if(dir==='power'?sim.request<4:sim.request> -7)sim.stepNotch(dir==='power'?1:-1);
      holdTimer=setTimeout(repeat,161)
   };
   holdTimer=setTimeout(repeat,328)
 }
 const resolveButton=name=>document.querySelector('[data-do="'+name+'"]');
 const repeatable=key=>key==='power'||key==='brake';
 document.addEventListener('pointerdown',e=>{
    let btn=e.target.closest('button[data-do]');
    if(e.button!==0||!btn||btn.disabled)return;
    if(repeatable(btn.dataset.do)){
       btn.setPointerCapture(e.pointerId);
       startRepeat(btn,btn.dataset.do,e.pointerId)
    }
 });
 for(const id of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(id,e=>{
   if(e.pointerId===activeKey)release()
 });
 document.addEventListener('click',e=>{
    let btn=e.target.closest('button');
    if(!btn||btn.disabled)return;
    const {do:key,tab,start}=btn.dataset;
    if(key&&!(repeatable(key)&&e.detail>0))action(key);
    else if(tab)ui.tab(tab);
    else if(start!==undefined)begin(+start,btn.hasAttribute('data-boarding'),+(btn.dataset.service||0));
    if(e.detail>0&&!btn.closest('dialog'))btn.blur()
 });
 document.addEventListener('keydown',e=>{
   if(e.metaKey||e.altKey||e.ctrlKey)return;
   if($('mapDialog').open||$('musicDialog').open||e.defaultPrevented)return;
   if(menu.open){
     if(e.code==='KeyP'&&!sim.complete&&!e.repeat)pause();
     if(e.code==='KeyM'&&!e.repeat){e.preventDefault();ui.music.toggleMute()}
     if(e.code==='KeyL'&&sim.complete&&!e.repeat){e.preventDefault();ui.planTrip()}
     return
   }
   const k=keys[e.code];
   if(!k)return;
   if(e.code==='Space'&&document.activeElement?.matches('button:focus-visible'))return;
   e.preventDefault();if(e.repeat)return;
   if(repeatable(k))startRepeat(resolveButton(k),k,e.code);
   else action(k)
 });
 document.addEventListener('keyup',e=>{
    if(e.code===activeKey)release()
 });
 menu.addEventListener('cancel',e=>{
   e.preventDefault();
   if(!sim.complete)pause();
   else if(!menu.classList.contains('complete'))ui.planTrip()
 });
 menu.addEventListener('click',e=>{
   if(e.target!==menu||sim.complete)return;
   const a=menu.getBoundingClientRect();
   if(e.clientX<a.left||e.clientX>a.right||e.clientY<a.top||e.clientY>a.bottom)pause()
 });
 for(const [el,set] of Object.entries({
   assist:input=>sim.assist=input.checked,
   dwell:input=>sim.realDwell=input.checked,
   quality:input=>{opt.quality=+input.value;opt.scale=1;opt.adaptive=false},
   camera:input=>{straighten();previous=null;opt.looking=false;opt.view=+input.value},
   framing:input=>windshield(+input.value),
   doorMonitor:input=>{opt.doorMonitor=input.checked},
   autoLook:input=>{opt.autoLook=input.checked;if(sim.auto&&!opt.autoLook&&opt.looking)sideView(false,true);$('camera').value=opt.view},
   drops:input=>rain(input.checked),
   snow:input=>{opt.snow=input.checked;if(opt.snow){opt.rain=false;$('drops').checked=false}},
   minimap:input=>{opt.minimap=input.checked},
   shake:input=>opt.shake=input.checked
 }))$(el).addEventListener('input',e=>{set(e.target);refresh()});
 function move(y,p){
   opt.yaw=opt.view===3?y-360*Math.floor((y+180)/360):clamp(y,-102,102);
   opt.pitch=opt.view===3?clamp(p,-61,68):clamp(p,-28,20)
 }
 let drag=null,lastClick=0;
 canvas.addEventListener('pointerdown',e=>{
   if(e.button!==0||drag!==null||sim.paused)return;
   gesture();canvas.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:opt.yaw,pitch:opt.pitch}
 });
 canvas.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const f=opt.zoom*96/Math.min(1260,Math.max(550,canvas.clientWidth));
   move(drag.yaw+(drag.x-e.clientX)*f*1.32,drag.pitch+(e.clientY-drag.y)*f*.92)
 });
 function end(e){
   if(!drag||drag.id!==e.pointerId)return;
   if(e.type==='pointerup'&&Math.abs(drag.x-e.clientX)+Math.abs(drag.y-e.clientY)<7){
     const now=performance.now();
     if(now-lastClick<290)action('straight');else ui.showHandle();
     lastClick=now
   }
   drag=null
 }
 for(let e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,end);
 canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||sim.paused)return;
    e.preventDefault();
    opt.zoom=clamp(opt.zoom*(1+clamp(e.deltaY*.0012,-.17,.18)),.584,1.192)
 },{passive:false});
 window.addEventListener('blur',()=>{release();drag=null});
 document.addEventListener('visibilitychange',()=>{
    release();drag=null;
    if(document.hidden&&!menu.open&&!sim.paused&&sim.state!=='ready'&&!sim.complete)pause();
    else if(document.hidden)sound.pause(true);
    else if(!menu.open&&!sim.paused)sound.pause(false);
    refresh()
 });
 window.addEventListener('resize',refresh);
 document.addEventListener('fullscreenchange',refresh);
 return {release,begin,pause,sideView}
}
