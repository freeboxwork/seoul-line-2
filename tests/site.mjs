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
}finally{await browser.close()}
