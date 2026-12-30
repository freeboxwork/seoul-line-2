import {leverInput} from './lever.js';
import {spawn,walkStep} from './walk.js';
import {passengerFlow} from './passengers.js';
import {doorText,doorSide} from './services.js';
import {$} from './ui.js';
import {clamp} from './sim.js';
import {saveScenery} from './daylight.js';

export function controls(sim,opt,sound,ui,wipe,refresh,switchRoute,switchAt){
 const canvas=$('world'),menu=$('menu');
 const cab=sim.cab,manualStart='seoul-line2.manual-start',hornGreetings='seoul-line2.horn-greetings';
 try{if(localStorage.getItem(manualStart)==='on')cab.configure(true)}catch{}
 try{cab.setHornGreetings(localStorage.getItem(hornGreetings)==='on')}catch{}
 const dispatchKey='seoul-line2.dispatch',voiceKey='seoul-line2.dispatch-voice';
 try{
   sound.radioEnabled=localStorage.getItem(voiceKey)!=='off';
   if(localStorage.getItem(dispatchKey)==='on')sim.setDispatch(true)
 }catch{}
 function dispatchSettings(){
   const enabled=!!sim.dispatch;
   $('dispatch').checked=enabled;
   $('dispatchVoice').checked=sound.radioEnabled;
   for(const el of document.querySelectorAll('.tryDispatch,#dispatchVoice,[for="dispatchVoice"]'))el.hidden=!enabled
 }
 dispatchSettings();
 const keys={
   KeyO:'ignition',KeyI:'lights',KeyK:'horn',
   KeyW:'power',ArrowUp:'power',KeyS:'brake',ArrowDown:'brake',Space:'neutral',KeyE:'emergency',
   KeyZ:'releaseBrake',KeyX:'reducePower',
   KeyA:'auto',KeyD:'door',KeyV:'view',KeyT:'rate',KeyR:'wiper',KeyB:'drops',
   KeyJ:'music',KeyN:'chart',KeyL:'routes',KeyC:'straight',KeyQ:'side',KeyG:'framing',KeyH:'hud',KeyM:'audio',KeyF:'full',Escape:'pause',KeyP:'pause'
 };
 let holdTimer=null,held=null,activeKey=null;
 const high=()=>document.fullscreenElement;
 const gesture=()=>{if(!sim.paused)sound.start()};
 const straighten=()=>{opt.yaw=0;opt.pitch=0;opt.zoom=1};
 function windshield(n){
    stopMoving();
    straighten();previous=null;opt.looking=false;opt.view=0;opt.framing=n;
    $('camera').value='0';$('framing').value=n;
    if(!menu.open)ui.toast('운전실 · '+$('framing').selectedOptions[0].textContent)
 }
 let previous=null;
 function sideView(on,automatic){
   if(on&&opt.view!==3){
      stopMoving();opt.walk=spawn();
      previous={view:opt.view,yaw:opt.yaw,pitch:opt.pitch,zoom:opt.zoom};
      straighten();opt.view=3;opt.looking=automatic
   }else if(!on&&opt.view===3){
      stopMoving();if(previous)Object.assign(opt,previous);else{opt.view=0;straighten()}
      previous=null;opt.looking=false
   }else return;
   if(!automatic)ui.camera()
 }
 function release(){
   cancelLever();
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
   stopMoving();ui.resume();ui.hide(false);
   switchRoute(service,s,short,board);
   straighten();previous=null;opt.looking=false;opt.view=0;opt.stroke=0;opt.rainAge=24;
   if(board){sim.rate=1;sideView(true,true)}
   if(depart){
     cab.reset(false);
     if(automatic)sim.setAuto(true);
     else sim.command(1)
   }
   sound.start();if(!board&&cab.ready)ui.music.begin();refresh();ui.update();
   if(cab.ready)ui.toast(board?sim.target.name+' · '+doorText(sim.target)+' 출입문':sim.preview?sim.zone+' · 자동 운전':sim.here.name+'에서 출발합니다.')
 }
 function pause(){
   stopMoving();
   if(sim.complete)return;
   if(menu.open){ui.resume();refresh()}
   else ui.menu()
 }
 function rain(on){
   opt.rain=on;opt.rainAge=24;
   if(on){opt.snow=false;$('snow').checked=false}
   saveScenery(opt);
   if(!menu.open)ui.toast(on?'빗방울 켜짐 · R 와이퍼':'빗방울 꺼짐')
 }
 const handles={
   power:()=>sim.stepNotch(1),brake:()=>sim.stepNotch(-1),
   releaseBrake:()=>sim.easeNotch(-1),reducePower:()=>sim.easeNotch(1)
 };
 const hornHolds=new Set();
 function hornDown(id){
   if(sim.paused||sim.complete)return;
   if(!cab.ready){powerHint();return}
   gesture();hornHolds.add(id);cab.setHorn(true);ui.update()
 }
 function hornUp(id){
   if(id===undefined)hornHolds.clear();
   else if(!hornHolds.delete(id))return;
   if(!hornHolds.size&&cab.horn){cab.setHorn(false);ui.update()}
 }
 function powerHint(){
   ui.toast(cab.power==='starting'?'운전 준비가 끝나면 출발할 수 있어요.':'먼저 전원 버튼을 눌러 주세요.')
 }
 function action(name){
   if(name==='menu')name='pause';
   if(name==='tryDispatch'){
     if(!menu.open||!sim.dispatch)return;
     begin(783);sim.dispatch.previewDelay();ui.update();refresh();
     ui.toast('관제 체험 · N 키로 앞 열차를 확인하세요.');return
   }
   if(name==='neutral'||name==='emergency'||name==='auto')release();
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
   if(!cab.ready&&(Object.hasOwn(handles,name)||['auto','neutral','emergency','door','lights','wiper'].includes(name))){
     release();powerHint();return
   }
   if(name!=='audio'&&name!=='pause'&&name!=='music')gesture();
   if(name==='auto'||name==='power')ui.music.begin();
   if(Object.hasOwn(handles,name))handles[name]();
   else switch(name){
     case 'ignition':
       if(cab.canShutDown){release();hornUp()}
       cab.togglePower();break;
     case 'lights':cab.toggleLights();break;
     case 'horn':hornDown('tap');hornUp('tap');break;
     case 'neutral':sim.command(0);break;
     case 'emergency':sim.command(-8);break;
     case 'door':sim.door();break;
     case 'auto':if(sim.request!==-8)sim.setAuto();break;
     case 'hud':ui.hide();break;
     case 'rate':
       sim.rate=sim.rate===4?1:sim.rate*2;
       ui.toast('주행 속도 '+sim.rate+'배');break;
     case 'audio':
       ui.music.toggleMute();
       ui.toast(sound.enabled?(sound.failed?'소리를 사용할 수 없습니다.':'소리 켜짐'):'소리 꺼짐');break;
     case 'view':
       stopMoving();straighten();previous=null;opt.looking=false;opt.view=opt.view===3?0:(opt.view+1)%3;ui.camera();break;
     case 'side':sideView(opt.view!==3,false);break;
     case 'doorCamera':
       if(!sim.auto&&sim.waiting&&opt.doorMonitor)sideView(true,true);
       break;
     case 'framing':windshield((opt.framing+1)%3);break;
     case 'straight':
       stopMoving();straighten();previous=null;opt.looking=false;if(opt.view===3)opt.view=0;break;
     case 'wiper':if(opt.view===0||opt.view===2)wipe();else ui.toast('운전실에서 와이퍼를 사용할 수 있습니다.');break;
     case 'drops':rain(!opt.rain);break;
     case 'full':toggleFull();break;
     case 'pause':pause();break;
     case 'music':stopMoving();ui.music.open();break;
     case 'chart':stopMoving();ui.openMap();break;
     case 'routes':pause();$('service').focus({preventScroll:true});break;
     case 'resume':if(sim.complete)begin(sim.stops[sim.startIndex].s,false,ui.service(),sim.shortTrip);else pause();break;
     case 'restart':begin(0,false,ui.service());break;
     case 'hide':ui.hide(true);pause();break
   }
   ui.update()
 }
 function startRepeat(button,dir,code){
   release();
   if(!cab.ready){powerHint();return}
   held=button;activeKey=code;
   held?.classList.add('press');
   action(dir);
   const repeat=()=>{
      if(!held||sim.paused||sim.waiting||sim.complete||sim.state==='missed'){release();return}
     const before=sim.request;
     handles[dir]();
     if(before===sim.request){release();return}
      holdTimer=setTimeout(repeat,161)
   };
   holdTimer=setTimeout(repeat,328)
 }
 const repeatable=key=>Object.hasOwn(handles,key);
 const cancelLever=leverInput(sim,release,n=>{
   gesture();
   if(n>0)ui.music.begin();
   sim.command(n);ui.update()
 });
 const walking=new Set(),directions=['KeyW','KeyA','KeyS','KeyD'];
 function stopMoving(){
   walking.clear();release();hornUp();drag=null
 }
 function walk(dt){
   if(!walking.size)return;
   if(opt.view!==3||sim.paused||document.hidden){walking.clear();return}
   const down=code=>walking.has(code)?1:0;
   opt.walk=walkStep(opt.walk,opt.yaw,down('KeyW')-down('KeyS'),down('KeyD')-down('KeyA'),dt,passengerFlow(sim,opt.walk))
 }
 function takeControl(){
   // Expand the door monitor without teleporting back to the aisle.
   if(opt.looking){
     const side=doorSide(sim.target);
     opt.walk={x:0,z:.019-.713*side};
     opt.looking=false;
     move(opt.yaw+90*side-180,opt.pitch-.58);
     if(drag){drag.yaw+=90*side-180;drag.pitch-=.58}
   }
 }
 const horn=$('hornBtn');
 function holdHorn(el,e){
   if(e.button!==0||sim.paused)return;
   e.preventDefault();el.setPointerCapture(e.pointerId);
   hornDown(e.pointerId)
 }
 horn.addEventListener('pointerdown',e=>holdHorn(horn,e));
 horn.addEventListener('contextmenu',e=>e.preventDefault());
 for(const el of [horn,canvas])for(const type of ['pointerup','pointercancel','lostpointercapture'])
   el.addEventListener(type,e=>{
     // On touch devices user activation can start on release instead of press.
     if(type==='pointerup'&&hornHolds.has(e.pointerId)&&sound.ctx?.state==='suspended')gesture();
     hornUp(e.pointerId)
   });
 document.addEventListener('click',e=>{
    let btn=e.target.closest('button');
    if(!btn||btn.disabled)return;
    const {do:key,tab,start}=btn.dataset;
    // Blur before opening a dialog. Otherwise closing it restores focus
    // to the tapped HUD button and the next Space activates it again.
    if(e.detail>0&&!btn.closest('dialog'))btn.blur();
    // A pointer already sounded the horn on press. Keep direct AT clicks.
    if(key==='horn'&&e.detail>0)return;
    if(key)action(key);
    else if(tab)ui.tab(tab);
    else if(start!==undefined)begin(+start,btn.hasAttribute('data-boarding'),+(btn.dataset.service||0));
 });
 document.addEventListener('keydown',e=>{
   if(e.metaKey||e.altKey||e.ctrlKey)return;
   if($('updates').open||$('mapDialog').open||$('musicDialog').open||e.defaultPrevented)return;
   if(menu.open){
     if(e.code==='KeyP'&&!sim.complete&&!e.repeat)pause();
     if(e.code==='KeyM'&&!e.repeat){e.preventDefault();ui.music.toggleMute()}
     if(e.code==='KeyL'&&sim.complete&&!e.repeat){e.preventDefault();ui.planTrip()}
     return
   }
   if(opt.view===3&&directions.includes(e.code)){
     e.preventDefault();
     if(!e.repeat&&!sim.paused){gesture();takeControl();walking.add(e.code)}
     return
   }
   const k=keys[e.code];
   if(!k)return;
   // Explicit keyboard navigation still activates buttons, except that
   // the emergency latch must always be releasable with Space.
   if(e.code==='Space'&&sim.request!==-8&&document.activeElement?.matches('button:focus-visible'))return;
   e.preventDefault();if(e.repeat)return;
   if(k==='horn')hornDown(e.code);
   else if(repeatable(k))startRepeat($('lever'),k,e.code);
   else{if(k==='neutral'||k==='emergency'||k==='auto')release();action(k)}
 });
 document.addEventListener('keyup',e=>{
    walking.delete(e.code);
    if(e.code==='KeyK')hornUp(e.code);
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
   dispatch:input=>{
     sim.setDispatch(input.checked);dispatchSettings();
     $('settings').querySelector('[for="dispatch"]').scrollIntoView({block:'nearest'});
     try{localStorage.setItem(dispatchKey,input.checked?'on':'off')}catch{}
   },
   dispatchVoice:input=>{
     sound.radioEnabled=input.checked;
     if(!input.checked)sound.radioStop();
     try{localStorage.setItem(voiceKey,input.checked?'on':'off')}catch{}
   },
   manualStart:input=>{
     cab.configure(input.checked);
     try{localStorage.setItem(manualStart,input.checked?'on':'off')}catch{}
   },
   hornGreetings:input=>{
     cab.setHornGreetings(input.checked);
     try{localStorage.setItem(hornGreetings,input.checked?'on':'off')}catch{}
   },
   assist:input=>sim.assist=input.checked,
   dwell:input=>sim.realDwell=input.checked,
   quality:input=>{opt.quality=+input.value;opt.scale=1;opt.adaptive=false},
   camera:input=>{stopMoving();straighten();previous=null;opt.looking=false;opt.view=+input.value;opt.walk=spawn()},
   framing:input=>windshield(+input.value),
   doorMonitor:input=>{opt.doorMonitor=input.checked},
   autoLook:input=>{opt.autoLook=input.checked;if(sim.auto&&!opt.autoLook&&opt.looking)sideView(false,true);$('camera').value=opt.view},
   drops:input=>rain(input.checked),
   season:input=>{
     opt.season=input.value;
     opt.snow=$('snow').checked=opt.season==='winter'&&!opt.rain;
     saveScenery(opt)
   },
   koreaTime:input=>{opt.koreaTime=input.checked;saveScenery(opt)},
   snow:input=>{
     opt.snow=input.checked;
     if(opt.snow){opt.rain=false;$('drops').checked=false;opt.season=$('season').value='winter'}
     saveScenery(opt)
   },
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
   const key=switchAt(e.clientX,e.clientY);
   if(key==='horn'){holdHorn(canvas,e);return}
   gesture();canvas.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:opt.yaw,pitch:opt.pitch,key}
 });
 canvas.addEventListener('pointermove',e=>{
   if(!drag&&e.pointerType==='mouse')canvas.style.cursor=switchAt(e.clientX,e.clientY)?'pointer':'';
   if(!drag||drag.id!==e.pointerId)return;
   const f=opt.zoom*96/Math.min(1260,Math.max(550,canvas.clientWidth));
   move(drag.yaw+(drag.x-e.clientX)*f*1.32,drag.pitch+(e.clientY-drag.y)*f*.92)
 });
 function end(e){
   if(!drag||drag.id!==e.pointerId)return;
   if(e.type==='pointerup'&&Math.abs(drag.x-e.clientX)+Math.abs(drag.y-e.clientY)<7){
     if(drag.key&&switchAt(e.clientX,e.clientY)===drag.key){
       action(drag.key);drag=null;return
     }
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
 window.addEventListener('blur',stopMoving);
 // Dialogs opened from the map, music player or toolbar also cancel held keys.
 document.addEventListener('focusin',e=>{if(e.target.closest('dialog[open]'))stopMoving()});
 document.addEventListener('visibilitychange',()=>{
    stopMoving();
    if($('mapDialog').open)return;
    if(document.hidden&&!menu.open&&!sim.paused&&sim.state!=='ready'&&!sim.complete)pause();
    else if(document.hidden)sound.pause(true);
    else if(!menu.open&&!sim.paused)sound.pause(false);
    refresh()
 });
 window.addEventListener('resize',refresh);
 document.addEventListener('fullscreenchange',refresh);
 return {release:stopMoving,begin,pause,sideView,walk}
}
