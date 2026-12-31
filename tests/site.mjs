// No debug flags or injected simulator state. Exercise the deployed controls.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import speech from '../assets/drive/speech/announcements.json' with {type:'json'};
const site=new URL(process.argv[2]||'http://127.0.0.1:4176/');
const channel=process.env.CHANNEL||'chrome';
const browser=await chromium.launch({channel,headless:true,args:['--enable-gpu']});
const out=process.env.CAPTURE_SITE;
if(out)mkdirSync(out,{recursive:true});
try{
 const p=await browser.newPage({viewport:{width:1920,height:1080}});
 const errors=[],urls=new Set(),pa=new Map(),chimes=[];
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
    const file=url.pathname.split('/').at(-1);
    urls.add(file);
    if(file.startsWith('pa')&&file.endsWith('.mp3'))pa.set(file.slice(2,-4),r);
    if(file==='chimes.mp3')chimes.push(r);
    if(!url.href.startsWith(site.href)||r.status()>=400)errors.push(r.status()+' '+url.href)
 });
 await p.goto(site.href,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>document.body.dataset.ready||document.body.dataset.error);
 const ready=await p.evaluate(()=>[document.body.dataset.ready,document.body.dataset.error,typeof window.game]);
 assert.deepEqual(ready,['true',undefined,'undefined'],JSON.stringify([ready,errors]));
 await p.waitForSelector('#loading[hidden]',{state:'attached'});
 assert.deepEqual([...urls].filter(f=>f.endsWith('.mp3')||f.endsWith('.mp4')),[]);
 console.log(channel,'ready',urls.size,'requests before first input');
 assert.ok(await p.locator('#updates[open]').isVisible());
 await shot('Line2-Update');
 await click('#newsDone');
 assert.equal(await p.locator('dialog[open]').count(),0);
 for(const where of ['hud','menu','updates']){
   const link=p.locator('[data-feedback='+where+']');
   assert.equal(await link.getAttribute('href'),'https://nullbytestudio.com/feedback/new?game=seoul-line-2');
   assert.equal(await link.getAttribute('target'),'_blank');
   assert.match(await link.getAttribute('rel'),/noopener/);
 }
 await click('#endLesson');
 await click('#quick [data-do=menu]');await click('[data-tab=mixer]');
 assert.match(await p.locator('label[for=speak]').innerText(),/한국어 · 영어 · 중국어 · 일본어/);
 assert.equal(await p.locator('#paLanguage').inputValue(),'standard');
 await shot('Line2-Audio');
 await p.locator('#paLanguage').selectOption('all');
 await click('[data-tab=about]');
 assert.match(await p.locator('#about').innerText(),/Fish Audio 하윤 · Supertonic 3 · MeloTTS \(AI 합성\)/);
 await p.locator('#about p').filter({hasText:'Supertonic 3'}).scrollIntoViewIfNeeded();
 await shot('Line2-Credits');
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
 assert.equal(await p.locator('#offsetLabel').textContent(),'정차 오차');
 assert.equal(await p.locator('#offsetUnit').textContent(),'cm');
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
 assert.equal(chimes.length,1,'both approaches share one downloaded chime bank');
 const chimeHash=createHash('sha256').update(await chimes[0].body()).digest('hex');
 assert.equal(new URL(chimes[0].url()).searchParams.get('v'),chimeHash.slice(0,12));
 for(const [id,response] of pa){
   const hash=speech.clips[id].sha256;
   assert.equal(new URL(response.url()).searchParams.get('v'),hash.slice(0,12),id);
   assert.equal(createHash('sha256').update(await response.body()).digest('hex'),hash,id);
 }
 assert.ok(!urls.has('trailer.mp4'));
 assert.deepEqual(errors,[]);
 console.log('Real drive, route map, interval jump, door, two tracks, on-demand PA, no external requests OK');
 await p.goto(new URL('trailer.html?v=firstsnow',site).href);
 await p.waitForSelector('video');
 const result=await p.evaluate(async()=>{
   const v=document.querySelector('video');v.muted=true;v.textTracks[0].mode='showing';
   await v.play();v.currentTime=40.56;
   await new Promise(resolve=>v.addEventListener('seeked',resolve,{once:true}));
   return [v.duration,v.videoWidth,v.videoHeight,v.paused]
 });
 assert.ok(Math.abs(result[0]-75)<.06);
 assert.deepEqual(result.slice(1),[1920,1080,false]);
 await p.waitForFunction(()=>document.querySelector('video').textTracks[0].cues?.length===16);
 await shot('Trailer-Playing');
 const timing=await p.locator('video').evaluate(async v=>{
    v.pause();
    const track=v.textTracks[0];
    const preview=[];
    for(const t of [40.49,44.69,47.38,50.55,60.03,68.5,74.24]){
       await new Promise((ok,fail)=>{
          v.addEventListener('seeked',ok,{once:true});
          v.addEventListener('error',fail,{once:true});
          v.currentTime=t
       });
       preview.push(Array.from(track.activeCues,c=>c.text).join(' '))
    }
    return [preview,track.language,v.currentSrc,new URL(v.poster).search]
 });
 assert.deepEqual(timing[0],['이번 역은 잠실, 잠실역입니다.','내리실 문은 오른쪽입니다.',
    '8호선으로 갈아타실 고객께서는','이번 역에서 내리시기 바랍니다.','출입문 닫습니다.','','']);
 assert.equal(timing[1],'ko');
 assert.ok(timing[2].endsWith('media/trailer.mp4?v=firstsnow'));
 assert.equal(timing[3],'?v=firstsnow');
 // Chapter links let visitors jump directly to the actual tunnel run-in.
 assert.equal(await p.locator('nav a').count(),5);
 for(const t of [35,47,63,21,0]){
    await click('nav a[href="#t='+t+'"]');
    await p.waitForFunction(start=>{
       const v=document.querySelector('video');
       return !v.paused && !v.seeking && v.currentTime>=start && v.currentTime<start+3
         && document.querySelector('nav [aria-current="time"]')?.hash==='#t='+start;
    },t);
    assert.ok(p.url().endsWith('#t='+t))
 }
 await p.goto(new URL('trailer.html?v=firstsnow#t=35',site).href);
 await p.waitForFunction(()=>{
   const v=document.querySelector('video');
   return !v.seeking && v.currentTime>=35 && v.currentTime<38;
 });
 assert.equal(await p.locator('nav [aria-current="time"]').getAttribute('href'),'#t=35');
 assert.equal(await p.locator('a.go').getAttribute('href'),'./');
 assert.equal(await p.locator('a[download]').evaluate(a=>a.href),timing[2]);
 assert.ok(urls.has('trailer.ko.vtt')&&urls.has('trailer.mp4'));
 await p.setViewportSize({width:360,height:740});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);
 console.log('Trailer playback, five chapters, seek, metadata, captions, mobile width OK',result.join(', '))
}finally{await browser.close()}
