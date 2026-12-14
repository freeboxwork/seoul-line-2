// No debug flags or injected simulator state. Exercise the deployed controls.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
const site=new URL(process.argv[2]||'http://127.0.0.1:4176/');
const channel=process.env.CHANNEL||'chrome';
const browser=await chromium.launch({channel,headless:true,args:['--enable-gpu']});
const out=process.env.CAPTURE_SITE;
if(out)mkdirSync(out,{recursive:true});
try{
 const p=await browser.newPage({viewport:{width:1920,height:1080}});
 const errors=[],urls=new Set();
 p.setDefaultTimeout(90000);
 const click=s=>p.locator(s).click();
 const shot=async name=>{
    if(!out)return;
    await p.mouse.move(2,2);
    await p.waitForTimeout(420);
    await p.screenshot({path:join(out,name+'.jpg'),quality:94,type:'jpeg'})
 };
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,215))});
 p.on('response',r=>{
    if(!r.url().startsWith('http'))return;
    const url=new URL(r.url());
    urls.add(url.pathname.split('/').at(-1));
    if(!url.href.startsWith(site.href)||r.status()>=400)errors.push(r.status()+' '+url.href)
 });
 await p.goto(site.href,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>document.body.dataset.ready||document.body.dataset.error);
 const ready=await p.evaluate(()=>[document.body.dataset.ready,document.body.dataset.error,typeof window.game]);
 assert.deepEqual(ready,['true',undefined,'undefined'],JSON.stringify([ready,errors]));
 await p.waitForSelector('#loading[hidden]',{state:'attached'});
 assert.deepEqual([...urls].filter(f=>f.endsWith('.mp3')||f.endsWith('.mp4')),[]);
 console.log(channel,'ready',urls.size,'requests before first input');
 await click('#endLesson');
 await click('#quick [data-do=menu]');await click('[data-tab=mixer]');
 await shot('Line2-Audio');
 await click('#resume');await click('#auto');
 await p.waitForSelector('#nowPlaying.on');
 await p.waitForFunction(()=>Number(document.getElementById('speed').textContent)>=3);
 await p.keyboard.press('j');
 await p.waitForSelector('#musicDialog[open]');
 // The selection changes immediately, while the first network request can
 // still be pending. Let the media clock advance before switching again.
 const playing=name=>p.waitForFunction(expected=>
   document.getElementById('songName').textContent===expected &&
   document.getElementById('musicDialog').classList.contains('on') &&
   document.getElementById('seekSong').valueAsNumber>2,name);
 await playing('Snowfall on Christmas Eve');
 await click('#nextSong');
 await playing('Snow on the Subway Glass');
 await click('#prevSong');
 await playing('Snowfall on Christmas Eve');
 await p.keyboard.press('Escape');
 await p.keyboard.press('n');await p.waitForSelector('#mapDialog[open]');
 await click('#mapTrain');await p.keyboard.press('Escape');
 await click('#quick [data-do=menu]');await click('[data-start="636"]');
 await p.waitForFunction(()=>Number(document.getElementById('speed').textContent)>35);
 await p.waitForTimeout(2450);await shot('Line2-Cab');
 await click('#quick [data-do=menu]');await click('[data-tab=boarding]');await click('[data-start="2798.8"]');
 await p.waitForFunction(()=>document.getElementById('station').textContent==='잠실'&&document.getElementById('speed').textContent==='0');
 await p.waitForTimeout(4300);
 await shot('Line2-Doors');
 await p.keyboard.press('q');await p.waitForSelector('#hud:not(.side-view)');
 await click('#quick [data-do=menu]');
 await click('[data-start="2226"]');
 await p.waitForFunction(()=>document.getElementById('station').textContent==='잠실');
 await p.waitForTimeout(1800);
 for(const path of ['song01.mp3','song02.mp3','pa215.mp3','pa216.mp3','paclose.mp3','park.webp','BlueHour.webp','Homeward.webp']){
   assert.ok(urls.has(path),path+' missing · '+JSON.stringify(errors))
 }
 assert.equal([...urls].filter(f=>f.startsWith('song')&&f.endsWith('.mp3')).length,2);
 assert.ok(!urls.has('trailer.mp4'));
 assert.deepEqual(errors,[]);
 console.log('Real drive, route map, interval jump, door, two tracks, on-demand PA, no external requests OK');
 await p.goto(new URL('trailer.html',site).href);
 await p.waitForSelector('video');
 const result=await p.evaluate(async()=>{
   const v=document.querySelector('video');v.muted=true;v.textTracks[0].mode='showing';
   await v.play();v.currentTime=21.75;
   await new Promise(resolve=>v.addEventListener('seeked',resolve,{once:true}));
   return [v.duration,v.videoWidth,v.videoHeight,v.paused]
 });
 assert.ok(Math.abs(result[0]-54.5)<.06);
 assert.deepEqual(result.slice(1),[1920,1080,false]);
 await p.waitForFunction(()=>document.querySelector('video').textTracks[0].cues?.length>=8);
 await shot('Trailer-Playing');
 await p.locator('video').evaluate(v=>v.pause());
 await p.setViewportSize({width:360,height:740});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);
 console.log('Trailer playback, seek, metadata, captions, mobile width OK',result.join(', '))
}finally{await browser.close()}
