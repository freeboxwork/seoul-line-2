// Exercise the real release controls without depending on the debug build.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
import {closeUpdates,selectNotch} from './cab-actions.mjs';
const [url='http://127.0.0.1:4176/',channel='chrome']=process.argv.slice(2);
const touch=channel==='webkit'||process.argv.includes('--touch');
const browser=channel==='webkit'?await webkit.launch():await chromium.launch({channel,args:['--enable-gpu']});
try{
 const p=await browser.newPage({hasTouch:touch,isMobile:touch,reducedMotion:'reduce',
   viewport:touch?{width:390,height:844}:{width:1366,height:768}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(45000);
 const el=sel=>p.locator(sel),key=k=>p.keyboard.press(k);
 const hit=sel=>touch?el(sel).tap():el(sel).click();
 const pressed=async(sel,on)=>assert.equal(await el(sel).getAttribute('aria-pressed'),String(on),sel);
 const power=state=>el('#hud[data-supply="'+state+'"]').waitFor({timeout:10000});
 const beam=state=>el('#lightsBtn[data-beam="'+state+'"]').waitFor({timeout:25000});
 const menu=async()=>{await hit('[data-do=menu]');await el('#menu[open]').waitFor()};
 const ready=async()=>{
   await el('#loading').waitFor({state:'hidden'});
   await closeUpdates(p);
   assert.equal(await p.evaluate(()=>typeof window.game),'undefined')
 };
 // WebKit on Windows has no Web Audio. Still exercise user input and the
 // horn exchange there. Desktop and touch Chromium must create both reeds.
 await p.addInitScript(()=>{
   if(!window.AudioContext)return;
   window.reeds=0;
   window.rooms=[];
   const convolver=AudioContext.prototype.createConvolver;
   AudioContext.prototype.createConvolver=function(){
     const room=convolver.call(this);
     window.rooms.push(room);return room
   };
   const wave=OscillatorNode.prototype.setPeriodicWave;
   OscillatorNode.prototype.setPeriodicWave=function(...args){
     window.reeds++;return wave.apply(this,args)
   }
 });
 await p.goto(url);await ready();await power('on');
 await hit('#endLesson');await pressed('#lightsBtn',true);
 await beam('high');await hit('#lightsBtn');await beam('off');await pressed('#lightsBtn',false);
 await key('i');await beam('low');await pressed('#lightsBtn',true);
 await hit('#lightsBtn');await beam('high');
 const reeds=()=>p.evaluate(()=>window.reeds);
 const audio=await reeds()!==undefined;
 assert.ok(audio||channel==='webkit');
 const rooms=()=>p.evaluate(()=>window.rooms?.map(r=>r.buffer.duration));
 const initial=await rooms();
 let before=await reeds();await hit('#hornBtn');if(audio)assert.equal(await reeds(),before+2);
 const outside=await rooms();
 if(audio){
   assert.equal(outside.length,initial.length+1);
   assert.ok(outside.at(-1)>.65)
 }
 before=await reeds();await p.keyboard.down('k');await p.keyboard.down('k');
 await el('#hornBtn.sounding').waitFor();if(audio)assert.equal(await reeds(),before+2);
 await p.keyboard.up('k');assert.ok(!await el('#hornBtn.sounding').count());
 if(audio)assert.deepEqual(await rooms(),outside,'Repeated horns share the same reflections');
 await p.keyboard.down('k');await menu();await p.keyboard.up('k');
 assert.ok(!await el('#hornBtn.sounding').count());
 await hit('[data-tab=settings]');assert.equal(await el('#hornGreetings').isChecked(),false);
 await hit('#manualStart');await hit('#resume');await power('off');
 await pressed('#lightsBtn',false);
 assert.ok(await el('#auto').isDisabled()&&await el('#hornBtn').isDisabled());
 await selectNotch(p,4,touch);for(const k of ['w','a','i','k'])await key(k);
 assert.equal(await el('#gear').innerText(),'N');await pressed('#auto',false);await pressed('#lightsBtn',false);
 await p.reload();await ready();await power('off');
 await hit('#ignitionBtn');await power('starting');await key('w');await key('a');
 await power('on');await pressed('#lightsBtn',true);await pressed('#auto',false);
 assert.equal(await el('#gear').innerText(),'N');
 await key('o');await power('off');await key('o');await power('on');
 await key('w');assert.equal(await el('#gear').innerText(),'P1');
 await key('o');await power('on');
 await menu();await hit('[data-start="636"]');await power('on');await pressed('#auto',true);
 await beam('auto');assert.equal(await el('#beamLabel').innerText(),'자동 하향');
 assert.equal(await el('#hornBtn.invite').count(),0);
 before=await reeds();await hit('#hornBtn');await key('t');await key('t');await beam('high');
 if(audio)assert.equal(await reeds(),before+2);
 await menu();await hit('[data-tab=settings]');await hit('#hornGreetings');
 await hit('#resume');await p.reload();await ready();
 await menu();await hit('[data-tab=settings]');assert.ok(await el('#hornGreetings').isChecked());
 await hit('[data-tab=trip]');await hit('[data-start="636"]');await beam('auto');
 await el('#hornBtn.invite').waitFor({timeout:6000});
 before=await reeds();await hit('#hornBtn');
 await p.waitForFunction(()=>/답인사|인사를 나눴어요/.test(document.getElementById('toast').textContent),null,{timeout:9000});
 const message=await el('#toast').innerText();
 if(audio&&message.includes('답인사'))assert.equal(await reeds(),before+4);
 console.log(channel,'bridge',message);
 await menu();await hit('[data-start="2560"]');await hit('#hornBtn');
 if(audio){
   const underground=await rooms();
   assert.ok(underground.at(-1)>outside.at(-1),'Longer horn decay in tunnel');
   await hit('#hornBtn');assert.deepEqual(await rooms(),underground)
 }
 await menu();await hit('[data-tab=settings]');await hit('#manualStart');await hit('#hornGreetings');
 await hit('[data-tab=keys]');assert.match(await el('#keys').innerText(),/전조등/);
 await hit('#resume');await p.reload();await ready();await power('on');
 await menu();await hit('[data-tab=settings]');assert.equal(await el('#hornGreetings').isChecked(),false);
 await hit('#resume');await hit('#lightsBtn');await beam('off');
 for(const [width,height] of [[320,568],[390,844],[568,320],[640,360],[844,390],[768,1024],[1194,834],[1366,768]]){
   await p.setViewportSize({width,height});
   const clipped=await p.evaluate(()=>Array.from(document.querySelectorAll('#controls button')).filter(b=>{
     const r=b.getBoundingClientRect();
     const target=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
     return !b.contains(target)||r.top<0||r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||
       r.height<34||r.width<35||b.scrollWidth>b.clientWidth+2
   }).map(b=>b.id));
   assert.deepEqual(clipped,[],width+'×'+height)
 }
 assert.deepEqual(errors,[]);
 console.log(channel,touch?'touch':'mouse',audio?'Web Audio OK':'no Web Audio in test browser',
   '· controls, pause, startup, beam cycle, automatic dip and recovery, optional horn greetings, layout OK')
}finally{await browser.close()}
