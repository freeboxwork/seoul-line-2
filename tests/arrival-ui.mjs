// Exercise the game through its public controls only. Hold the
// frame clock between snapshots so viewport changes don't move the train.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {closeUpdates,selectNotch} from './cab-actions.mjs';
import {stamp} from '../drive/src/timetable.js';
import {onTimeSeconds} from '../drive/src/evaluation.js';

const url=process.argv[2]||'http://127.0.0.1:4176/';
const dir=fileURLToPath(new URL('../.work/arrival/',import.meta.url));
mkdirSync(dir,{recursive:true});
const channel=process.env.CHANNEL||'chrome';
const browser=await chromium.launch({channel,headless:true,args:['--enable-gpu']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
 page.setDefaultTimeout(25000);
 await page.addInitScript(()=>{
   const raf=requestAnimationFrame.bind(window);
   let t=1000,last=-1,remaining=0;
   window.requestAnimationFrame=cb=>raf(now=>{
     if(now!==last&&remaining){t+=250;remaining--;last=now}
     cb(t)
   });
   window.advanceFrames=n=>new Promise(resolve=>{
     remaining=n;
     function check(){if(remaining)raf(check);else raf(resolve)}
     raf(check)
   })
 });
 const el=id=>page.locator('#'+id),txt=id=>el(id).innerText(),key=k=>page.keyboard.press(k);
 const advance=n=>page.evaluate(n=>window.advanceFrames(n),n);
 const shot=async name=>{
   await page.waitForFunction(()=>!document.getElementById('toast').classList.contains('show'));
   const base=dir+channel+'-'+name;
   await page.screenshot({path:base+'.jpg',quality:96,animations:'disabled'});
   await el('timePanel').screenshot({path:base+'-time.png'})
 };
 const hidden=()=>el('arrival').waitFor({state:'hidden'});
 const verify=async status=>{
   await page.waitForSelector('#arrival[data-status="'+status+'"]:visible');
   const time=await txt('arrivalTime'),delta=stamp(time)-stamp(await txt('scheduled'));
   const message=await txt('arrivalStatus'),hint=await txt('arrivalHint');
   assert.match(time,/^\d\d:\d\d:\d\d$/);
   assert.equal(Math.abs(delta)<=onTimeSeconds?'onTime':delta<0?'early':'late',status);
   if(delta===0)assert.equal(message,'정시 도착 예상');
   else if(delta<0)assert.equal(message,-delta+'초 일찍 도착 예상');
   else if(status==='onTime')assert.equal(message,delta+'초 늦게 도착 예상');
   else assert.match(message,/지연 예상/);
   assert.equal(hint.includes('정시 범위'),status==='onTime'&&delta!==0);
   assert.ok(hint);
   console.log(await txt('speed'),time,message,hint);
   return delta
 };
 await page.goto(url);
 await page.waitForSelector('#loading[hidden]',{state:'attached'});
 assert.equal(await page.evaluate(()=>typeof window.game),'undefined');
 await closeUpdates(page);
 await el('endLesson').click();
 await hidden();
 await key('t');await key('t');await selectNotch(page,4,true);
 await advance(2);
 assert.equal(await txt('arrivalStatus'),'도착 예측 대기');
 assert.equal(await txt('arrivalTime'),'');
 await advance(13);await verify('late');await shot('late');
 await advance(6);assert.equal(await verify('onTime'),1);await shot('one-late');
 await advance(1);assert.equal(await verify('onTime'),-1);await shot('one-early');
 await advance(1);assert.equal(await verify('onTime'),-3);await shot('onTime');
 await advance(7);await verify('early');await key('Space');await shot('early');
 const before=await txt('arrivalTime');
 for(const [width,height] of [[1920,1080],[1366,768],[1024,768],[844,390],[768,1024],
     [640,360],[600,390],[568,320],[480,320],[390,844],[320,568],[1440,900]]){
   await page.setViewportSize({width,height});
   const bad=await page.evaluate(()=>{
     const el=id=>document.getElementById(id),box=id=>el(id).getBoundingClientRect();
     const a=box('arrival'),above=box('timing');
     const overlaps=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
     const list=['miniMap','nowPlaying','quick','controls','telemetry','notice','firstDrive'].filter(id=>overlaps(a,box(id)));
     if(Math.abs(a.top-above.bottom)>1||Math.abs(a.left-above.left)>1)list.push('alignment');
     if(a.width<100||a.right>innerWidth||a.bottom>innerHeight||el('arrival').scrollWidth>el('arrival').clientWidth+1)list.push('clipped');
     if(overlaps(box('miniMap'),box('telemetry')))list.push('map / speedometer');
     return list
   });
   assert.deepEqual(bad,[],width+'×'+height);
   if([390,568].includes(width))await shot('layout-'+width)
 }
 assert.equal(await txt('arrivalTime'),before);
 await key('q');await verify('early');await key('q');
 await key('e');await hidden();await key('Space');await key('a');await advance(2);
 await verify('onTime');
 await key('Escape');await page.waitForSelector('#menu[open] #trip');
 await el('freeDrive').check();await el('resume').click();await hidden();
 await key('Escape');await page.waitForSelector('#menu[open] #trip');
 await el('freeDrive').uncheck();await el('nonstop').check();await el('resume').click();
 await hidden();assert.equal(await txt('margin'),'무정차 통과');
 await key('Escape');await page.waitForSelector('#menu[open] #trip');
 await el('nonstop').uncheck();await el('resume').click();await verify('onTime');
 await advance(82);await verify('onTime');assert.doesNotMatch(await txt('arrivalHint'),/가속/);
 await advance(9);await hidden();assert.equal(await txt('nextKind'),'이번 역');
 assert.match(await txt('margin'),/정시|빠름|늦음/);
 await advance(14);assert.equal(await txt('station'),'잠실');await verify('onTime');
 assert.deepEqual(errors,[]);
 console.log('PASS',channel,'manual lever, timed and untimed modes, takeover, service stops and 12 HUD sizes')
}finally{await browser.close()}
