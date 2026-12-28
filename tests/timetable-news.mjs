import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gameTimetable,stamp} from '../drive/src/timetable.js';
import {onTimeSeconds} from '../drive/src/evaluation.js';
import network from '../drive/data/network.json' with {type:'json'};

const url=process.argv[2]||'http://127.0.0.1:4176/';
const storage='seoul-line-2.updates';
const sizes=[[1366,768],[736,390],[390,844],[320,568]];
const out=fileURLToPath(new URL('../.work/time-mode/',import.meta.url));
mkdirSync(out,{recursive:true});
let total=0,changed=0;
for(const base of network.services){
 const updated=gameTimetable(base);
 const seconds=(r,i)=>stamp(r.stations[i].arrival)-stamp(r.stations[i-1].departure);
 for(let i=1;i<base.stations.length;i++){
   total++;
   if(seconds(base,i)!==seconds(updated,i))changed++
 }
}
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true,args:['--enable-gpu']});
try{
 const page=await browser.newPage({hasTouch:true,reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(45000);
 await page.addInitScript(key=>{
   if(!sessionStorage.getItem('oldNoticeTest')){
      sessionStorage.setItem('oldNoticeTest','1');
      localStorage.setItem(key,'timetable-2026-12-28');
   }
 },storage);
 const el=id=>page.locator('#'+id);
 const ready=()=>page.waitForSelector('#loading[hidden]',{state:'attached'});
 await page.goto(url);await ready();
 await el('updates').waitFor();
 assert.equal(await el('skipUpdates').isChecked(),false);
 const issue=page.locator('.newsBody > :first-child');
 assert.equal(await issue.locator('time').getAttribute('datetime'),'2026-12-28');
 assert.match(await issue.locator('h3').innerText(),/실시간 도착 예측/);
 const notice=await issue.innerText();
 assert.match(notice,/왼쪽 위 시간표 아래.*일찍.*늦게/);
 assert.ok(notice.includes('1초 차이')&&notice.includes('전후 '+onTimeSeconds+'초'));
 const timetable=page.locator('.newsBody > :nth-child(2)');
 assert.match(await timetable.innerText(),new RegExp(total+'개 구간 중 '+changed+'개'));
 assert.ok((await timetable.innerText()).includes('전후 3초에서 '+onTimeSeconds+'초로'));
 assert.equal(await el('updates').locator('h3').filter({hasText:'시간표'}).count(),1);
 const sheet='https://docs.google.com/spreadsheets/d/1-qm78lr4AXrQIMNTNE8ZNLW-LuCxFtHTyXocqWsqZlI';
 const compare=timetable.getByRole('link',{name:'구간별 시간표 비교하기 (새 창)'});
 assert.equal(await compare.getAttribute('href'),sheet);
 assert.equal(await compare.getAttribute('target'),'_blank');
 assert.equal(await compare.getAttribute('rel'),'noopener noreferrer');
 // Exercise a real new tab without contacting Drive during the local UI test.
 await page.context().route(sheet,route=>route.fulfill({contentType:'text/html',body:'<title>Timetable</title>'}));
 const [opened]=await Promise.all([page.waitForEvent('popup'),compare.click()]);
 await opened.waitForURL(sheet);
 assert.equal(await opened.evaluate(()=>window.opener),null);
 await opened.close();
 assert.ok(await el('updates').isVisible());
 for(const [width,height] of sizes){
   await page.setViewportSize({width,height});
   await page.locator('.newsBody').evaluate(region=>region.scrollTop=0);
   const layout=await el('updates').evaluate(dialog=>{
      const bounds=x=>dialog.querySelector(x).getBoundingClientRect();
      const region=dialog.querySelector('.newsBody');
      return {fits:dialog.scrollWidth<=dialog.clientWidth+1&&region.scrollWidth<=region.clientWidth+1,
        heading:bounds('time').top>=bounds('.newsBody').top&&bounds('#arrivalTitle').bottom<=bounds('.newsBody').bottom,
        actions:bounds('#newsDone').bottom<=innerHeight&&bounds('#skipUpdates').bottom<=innerHeight}
   });
   assert.deepEqual(layout,{fits:true,heading:true,actions:true},width+'px');
   await page.screenshot({path:out+'updated-notice-'+width+'.jpg',quality:93,animations:'disabled'});
 }
 await el('skipUpdates').check();await el('newsDone').click();
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),storage),'arrival-2026-12-28');
 await page.setViewportSize({width:1280,height:800});
 await page.reload();await ready();assert.ok(await el('updates').isHidden());
 if(await el('endLesson').isVisible())await el('endLesson').click();
 await page.keyboard.press('Escape');
 await page.locator('[data-tab=about]').click();await el('newsAgain').click();
 assert.ok(await issue.isVisible());assert.ok(await el('skipUpdates').isChecked());
 await el('skipUpdates').uncheck();await el('newsClose').click();
 await page.reload();await ready();assert.ok(await el('updates').isVisible());
 assert.deepEqual(errors,[]);
 console.log('PASS arrival forecast first, time allocations, separate comparison tab, 4 screens, prior dismissal, suppress, reopen, cancel and revisit');
}finally{await browser.close()}
