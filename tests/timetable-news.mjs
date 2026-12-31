import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gameTimetable,stamp} from '../drive/src/timetable.js';
import {onTimeSeconds,earlyLoss,lateLoss} from '../drive/src/evaluation.js';
import network from '../drive/data/network.json' with {type:'json'};

const url=process.argv[2]||'http://127.0.0.1:4176/';
const storage='seoul-line-2.updates';
const sizes=[[1366,768],[1194,834],[834,1194],[736,390],[390,844],[320,568]];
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
      localStorage.setItem(key,'dispatch-2026-12-31');
   }
 },storage);
 const el=id=>page.locator('#'+id);
 const ready=()=>page.waitForSelector('#loading[hidden]',{state:'attached'});
 await page.goto(url);await ready();
 await el('updates').waitFor();
 assert.equal(await el('skipUpdates').isChecked(),false);
 const latest=page.locator('.newsBody > :first-child');
 assert.equal(await latest.locator('time').getAttribute('datetime'),'2027-01-01');
 assert.equal(await latest.locator('.newsCredit').textContent(),'옥자님의 아이디어');
 assert.equal(await latest.locator('h3').textContent(),'환승역에 다가가면 음악이 흘러요');
 const chimes=await latest.innerText();
 for(const phrase of ['일반역','알림음이 두 번','장구','피아노','가야금','음악이 잦아들어요','메뉴 → 소리 → 차내 안내방송','메뉴 → 운행 구간 → 장면 바로 가기 → 터널 진입','잠실역'])
   assert.ok(chimes.includes(phrase),phrase);
 assert.equal(await latest.locator('svg').count(),3);
 const dispatchNews=page.locator('.newsBody > [aria-labelledby=dispatchTitle]');
 assert.equal(await dispatchNews.locator('time').getAttribute('datetime'),'2026-12-31');
 assert.equal(await dispatchNews.locator('.newsCredit').textContent(),'사람님의 아이디어');
 assert.equal(await dispatchNews.locator('h3').textContent(),'실시간 노선도와 관제가 추가됐어요');
 const dispatch=await dispatchNews.innerText();
 for(const phrase of ['평일 시간표','가상 열차','관제 무전','감속·정지·출발','메뉴 → 설정','실시간 노선도 · 관제','처음에는 꺼져','N 키','왼쪽 위 신호 표시','관제 체험','새 자동 운행','잠실나루역'])
   assert.ok(dispatch.includes(phrase),phrase);
 assert.equal(await dispatchNews.locator('kbd').textContent(),'N');
 assert.equal(await dispatchNews.locator('svg').count(),5);
 const hornNews=page.locator('.newsBody > [aria-labelledby=hornTitle]');
 assert.match(await hornNews.innerText(),/K 키.*경적 버튼.*지상.*터널/);
 const samseong=page.locator('.newsBody > [aria-labelledby=samseongTitle]');
 assert.equal(await samseong.locator('time').getAttribute('datetime'),'2026-12-30');
 assert.match(await samseong.innerText(),/공사 중인 삼성역/);
 assert.equal(await samseong.locator('.newsCredit').textContent(),'귀요미님의 아이디어');
 const early=page.locator('.newsBody > [aria-labelledby=earlyTitle]');
 assert.equal(await early.locator('.newsCredit').textContent(),'flying_anchovy님의 피드백');
 const copy=await early.innerText();
 for(const phrase of ['전후 '+onTimeSeconds+'초까지는 정시','조착은 초당 '+earlyLoss+'점',
     '지연은 초당 '+lateLoss+'점','10초 일찍 도착하면 정시성은 70점','자유 운전에는 시간 감점이 없어요'])
   assert.ok(copy.includes(phrase),phrase);
 assert.equal(await el('earlyRule').textContent(),earlyLoss+'점');
 assert.equal(await el('lateRule').textContent(),lateLoss+'점');
 const issue=page.locator('.newsBody > [aria-labelledby=cabTitle]');
 assert.equal(await issue.locator('time').getAttribute('datetime'),'2026-12-29');
 assert.equal(await issue.locator('.newsCredit').textContent(),'오스트랄로 피테쿠스님의 아이디어');
 assert.equal(await issue.locator('.cabGuide dt svg').count(),3);
 assert.deepEqual(await issue.locator('.cabGuide kbd').allTextContents(),
    await page.locator('#controls .switches button').evaluateAll(buttons=>buttons.map(b=>b.getAttribute('aria-keyshortcuts'))));
 const [power,lights,horn]=await issue.locator('.cabGuide dd').allTextContents();
 assert.match(power,/문을 닫고.*중립.*메뉴 → 설정.*실제 운전 준비 절차/);
 assert.match(lights,/상향등 → 끔 → 하향등.*자동 하향.*마지막 칸.*상향등/);
 assert.match(horn,/메뉴 → 설정.*경적 인사.*금색.*짧게/);
 assert.match(await issue.locator('.cabTry').textContent(),/메뉴 → 운행 구간 → 장면 바로 가기 → 잠실철교/);
 const mobile=page.locator('.newsBody > [aria-labelledby=mobileTitle]');
 assert.equal(await mobile.locator('time').getAttribute('datetime'),'2026-12-28');
 assert.match(await mobile.locator('h3').innerText(),/아이폰·아이패드 로딩/);
 assert.match(await mobile.innerText(),/화면이 멈추거나 새로고침이 반복/);
 assert.equal(await mobile.locator('b').innerText(),await el('graphicsRetry').textContent());
 assert.equal(await mobile.locator('h3 svg').count(),1);
 const arrival=page.locator('.newsBody > [aria-labelledby=arrivalTitle]');
 assert.equal(await arrival.locator('h3').textContent(),'실시간 도착 예측 기능이 추가됐어요');
 const range='전후 '+onTimeSeconds+'초 이내';
 assert.equal(await arrival.locator('p').textContent(),
   '주행 중 왼쪽 위 시간표 아래에서 다음 역에 예정보다 얼마나 빠르거나 늦을지 확인할 수 있어요. 1초 차이부터 표시되며, 예정 시각 '+range+'는 정시로 인정돼요.');
 assert.deepEqual(await arrival.locator('p b').allTextContents(),['왼쪽 위 시간표 아래','1초 차이',range]);
 const timetable=page.locator('.newsBody > [aria-labelledby=timetableTitle]');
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
        heading:bounds('time').top>=bounds('.newsBody').top&&bounds('.newsCredit').bottom<=bounds('.newsBody').bottom,
        guide:bounds('[aria-labelledby=chimeTitle] .cabTry').bottom<=bounds('.newsBody').bottom+1,
        actions:bounds('#newsDone').bottom<=innerHeight&&bounds('#skipUpdates').bottom<=innerHeight}
   });
   await page.screenshot({path:out+'updated-notice-'+width+'.jpg',quality:93,animations:'disabled'});
   assert.deepEqual(layout,{fits:true,heading:true,guide:true,actions:true},width+'px');
 }
 // The shortcut opens the correct panel without opting the player in or
 // starting the practice trip. It also works when the menu is already open.
 const settings=async()=>{
   await el('newsSettings').tap();
   await el('settings').waitFor();
   assert.ok(!await el('updates').isVisible());
   assert.ok(await el('menu').isVisible());
   assert.ok(!await el('dispatch').isChecked());
   assert.ok(!await page.locator('#settings .tryDispatch').isVisible());
   assert.equal(await page.evaluate(()=>document.activeElement.id),'dispatch');
 };
 await settings();
 await page.locator('[data-tab=about]').click();await el('newsAgain').click();
 await el('skipUpdates').check();await el('newsDone').click();
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),storage),'chimes-2027-01-01');
 await page.setViewportSize({width:1280,height:800});
 await page.reload();await ready();assert.ok(await el('updates').isHidden());
 if(await el('endLesson').isVisible())await el('endLesson').click();
 await page.keyboard.press('Escape');
 await page.locator('[data-tab=about]').click();await el('newsAgain').click();
 assert.ok(await issue.isVisible());assert.ok(await el('skipUpdates').isChecked());
 assert.equal(await page.locator('.newsBody').evaluate(region=>region.scrollTop),0);
 await settings();
 await page.locator('[data-tab=about]').click();await el('newsAgain').click();
 await el('skipUpdates').uncheck();await el('newsClose').click();
 await page.reload();await ready();assert.ok(await el('updates').isVisible());
 assert.deepEqual(errors,[]);
 console.log('PASS transfer music, dispatch, opt-in shortcut, horn, Samseong, early deductions, cab guide, player credits, iOS, arrival forecast, timetable, comparison tab, six screens, prior dismissal, suppress, reopen, cancel and revisit');
}finally{await browser.close()}
