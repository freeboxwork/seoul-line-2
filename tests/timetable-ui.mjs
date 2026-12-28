// Test only player-facing controls against the local build. Advance frame
// timestamps, leaving the simulation, rendered HUD and input paths intact.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {closeUpdates} from './cab-actions.mjs';
import {gameTimetable} from '../drive/src/timetable.js';
import network from '../drive/data/network.json' with {type:'json'};
const url=process.argv[2]||'http://127.0.0.1:4176/';
const dir=fileURLToPath(new URL('../.work/time-mode/',import.meta.url));
mkdirSync(dir,{recursive:true});
const channel=process.env.CHANNEL||'chrome';
const browser=await chromium.launch({channel,headless:true,args:['--enable-gpu']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|GL_OUT_OF_MEMORY/.test(m.text()))errors.push(m.text().slice(0,160))});
 page.setDefaultTimeout(45000);
 await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    let last=-1,t=0;
    window.requestAnimationFrame=fn=>raf(now=>{
      if(now!==last){t+=200;last=now}
      fn(t)
    })
 });
 const el=id=>page.locator('#'+id),txt=id=>el(id).textContent(),tap=id=>el(id).tap(),key=k=>page.keyboard.press(k);
 const tab=t=>page.locator('[data-tab='+t+']').tap();
 const shot=name=>page.screenshot({path:dir+channel+'-'+name+'.jpg',type:'jpeg',quality:91,animations:'disabled'});
 const menu=async()=>{await key('Escape');await page.waitForSelector('#menu[open] #trip')};
 const waitForText=(id,text)=>page.waitForFunction(([id,text])=>document.getElementById(id).textContent.includes(text),[id,text]);
 const noClock=async id=>assert.doesNotMatch(await el(id).innerText(),/\d+:\d+|조착|지연|초 경과|남음/);
 await page.goto(url+'#outer/229');
 await page.waitForSelector('#loading[hidden]',{state:'attached'});
 assert.equal(await page.evaluate(()=>typeof window.game),'undefined');
 await shot('news');
 await closeUpdates(page);
 if(await el('endLesson').isVisible())await tap('endLesson');
 assert.equal(await txt('station'),'서울대입구');
 assert.equal(await txt('margin'),'1:25 남음');
 const service=gameTimetable(network.services.find(r=>r.key==='outer'));
 const pos=service.stations.findIndex(s=>s.id===229);
 assert.equal(await txt('scheduled'),service.stations[pos+1].arrival);
 await menu();await tab('mixer');await el('autoMusic').uncheck();await tab('settings');
 assert.equal(await el('dwell').isChecked(),false);
 await tap('dwell');await tab('trip');
 assert.equal(await el('freeDrive').isChecked(),false);
 assert.equal(await page.locator('#map .current time').textContent(),service.stations[pos].departure);
 await tap('freeDrive');await noClock('map');await noClock('now');
 assert.equal(await el('nonstop').isChecked(),false);
 assert.equal(await el('continuous').isChecked(),false);
 await tab('settings');assert.ok(await el('dwell').isDisabled());assert.equal(await el('dwell').isChecked(),false);
 await tab('trip');await tap('freeDrive');await tab('settings');
 assert.equal(await el('dwell').isChecked(),true);
 await tap('dwell');await tab('trip');await tap('freeDrive');
 for(const [width,height] of [[1440,900],[1280,720],[768,1024],[736,390],[390,844],[320,660]]){
     await page.setViewportSize({width,height});
     const bad=await page.evaluate(()=>{
       const all=Array.from(document.querySelectorAll('.tripModes label'));
       const bbox=e=>e.getBoundingClientRect();
       const selector=document.querySelector('.tripModes');
       return all.filter(x=>{
          const b=bbox(x),sw=bbox(x.querySelector('input')),h=bbox(x.querySelector('b'));
          return b.left<0||b.right>innerWidth||x.scrollWidth>x.clientWidth+2||sw.left<h.right||sw.right>b.right+1||sw.top<b.top||sw.bottom>b.bottom+1||b.right>bbox(selector).right+1
       }).map(e=>e.innerText)
     });
     assert.deepEqual(bad,[],width+'px');
     await shot('menu-'+width);
 }
 await page.setViewportSize({width:1440,height:900});
 await el('service').selectOption('0');await tap('launch');
 await waitForText('station','잠실나루');
 assert.equal(await txt('freeLabel'),'자유 운전');assert.ok(await el('freeLabel').isVisible());
 assert.ok(await el('scheduled').isHidden());await noClock('timing');
 assert.ok(await page.locator('#timing a[data-feedback]').isVisible());
 await shot('hud');
 await key('n');await page.waitForSelector('#mapDialog[open]');await key('ArrowRight');
 await noClock('stationSchedule');assert.match(await txt('stationSchedule'),/정차 예정.*오른쪽 문/);
 await key('/');await page.waitForSelector('#stationLookup');await noClock('stationOptions');
 await key('Escape');await key('n');await page.waitForSelector('#mapDialog[open]',{state:'hidden'});
 await key('t');await key('t');await key('a');
 await waitForText('noteHelp','문 닫기까지');
 await noClock('timing');assert.match(await txt('noteHelp'),/문 닫기까지 [1-5]초/);
 await shot('stop');
 await page.waitForSelector('#menu[open].complete');
 assert.equal(await page.locator('.stop-row').count(),4);
 assert.doesNotMatch(await txt('report'),/시간표|정시|조착|지연|NaN|null/);
 assert.match(await txt('report'),/주행 시간/);
 assert.equal(await page.locator('#breakdown > div').count(),2);
 await shot('free-result');
 for(const [width,height,columns] of [[736,390,1],[768,1024,2],[390,844,2],[320,660,2],[1440,900,1]]){
    await page.setViewportSize({width,height});
    const metrics=await el('breakdown').evaluate(box=>({
       columns:getComputedStyle(box).gridTemplateColumns.split(' ').length,
       overflow:box.scrollWidth>box.clientWidth+2
    }));
    assert.deepEqual(metrics,{columns,overflow:false},width+'px free result');
    await shot('score-'+width)
 }
 await tap('nextTrip');await waitForText('station','삼성');await noClock('timing');
 await menu();assert.ok(await el('freeDrive').isChecked());await tap('freeDrive');
 assert.match(await txt('modeHint'),/다음 구간부터/);await tap('resume');await noClock('timing');
 await waitForText('station','선릉');assert.ok(await el('scheduled').isVisible());assert.ok(await el('freeLabel').isHidden());
 await waitForText('noteHelp','문 닫기까지');
 await menu();await tab('result');
 assert.match(await txt('report'),/자유 운전/);assert.match(await txt('report'),/정시/);
 assert.match(await txt('breakdown'),/정시 운행100점/);await shot('mixed');
 await tab('trip');await el('service').selectOption('0');await tap('freeDrive');await tap('nonstop');await tap('launch');
 assert.ok(await el('freeLabel').isVisible());assert.equal(await txt('margin'),'무정차 통과');
 await key('a');await page.waitForSelector('#menu[open].complete');
 assert.equal(await page.locator('.stop-row').count(),1);
 assert.match(await txt('report'),/종합운동장/);assert.doesNotMatch(await txt('breakdown'),/정시/);
 assert.deepEqual(errors,[]);console.log('PASS',channel,'timed, free, mixed, through, branch selection, clock visibility, settings and result panels')
}finally{await browser.close()}
