// Public controls only. Run against a single-file build or a served Pages copy.
import {leverPoint,selectNotch} from './cab-actions.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const site=process.argv[2]||'http://127.0.0.1:4176/';
const browser=await chromium.launch({headless:true,channel:process.env.CHANNEL||'chrome',args:['--enable-gpu']});
const errors=[];
try{
 const page=await browser.newPage({hasTouch:true,viewport:{width:1440,height:810}});
 page.setDefaultTimeout(45000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))});
 const el=selector=>page.locator(selector),tap=selector=>el(selector).tap();
 const ready=()=>page.waitForSelector('#loading[hidden]',{state:'attached'});
 const key=k=>page.keyboard.press(k);
 const gear=expected=>page.waitForFunction(n=>document.getElementById('gear').textContent===n,expected,{timeout:4000});
 const menu=async()=>{await tap('#quick [data-do=menu]');await page.waitForSelector('#menu[open] #trip')};
 await page.goto(site);await ready();
 assert.ok(await el('#updates[open]').isVisible());
 const feedback=el('#updates a[data-feedback]');
 assert.equal(await feedback.getAttribute('href'),'https://nullbytestudio.com/feedback/new?game=seoul-line-2');
 assert.equal(await feedback.getAttribute('target'),'_blank');
 await key('w');await gear('N');
 await tap('#skipUpdates');await tap('#newsDone');await tap('#endLesson');
 for(const width of [320,360,390,430,610,737,820,1024,1200,1440]){
   await page.setViewportSize({width,height:width<620?740:width<900?390:810});
   const bad=await page.evaluate(()=>{
     const rect=n=>n.getBoundingClientRect();
     const buttons=Array.from(document.querySelectorAll('#controls .auxiliary button'));
     const rail=rect(document.getElementById('leverRail'));
     if(buttons.length!==3||rail.left<0||rail.right>innerWidth+1||rail.width<Math.min(200,Math.max(12*14,innerWidth*.53))||rail.height<24||rail.bottom>innerHeight+1||rail.top<rect(buttons[0]).bottom)return ['lever',rail.toJSON()];
     return buttons.filter((n,i)=>{
        const a=rect(n);
        return a.x<0||a.width<30||a.right>innerWidth||a.bottom>innerHeight||i&&rect(buttons[i-1]).right>a.left+.2;
     }).map(n=>n.id||n.dataset.do)
   });
   assert.deepEqual(bad,[],'driving controls '+width);
   // Check that the narrowest layout keeps each detent independently tappable.
   if(width===320)for(let n=-7;n<=4;n++){
     await selectNotch(page,n,true);await gear(n<0?'B'+(-n):n?'P'+n:'N')
   }
   if(width===320){await selectNotch(page,0,true);await gear('N')}
 }
 await menu();await tap('[data-tab=settings]');await tap('#assist');
 await el('#season').selectOption('autumn');assert.equal(await el('#snow').isChecked(),false);
 await tap('#koreaTime');await tap('[data-tab=mixer]');
 await el('#paLanguage').selectOption('all');await tap('#speak');
 assert.ok(await el('#paLanguage').isDisabled());
 await tap('#speak');await tap('#resume');
 for(const [k,g] of [['w','P1'],['w','P2'],['w','P3'],['w','P4'],['s','P3'],['x','P2'],['ArrowDown','P1'],['s','N'],['s','B1'],['s','B2'],['s','B3'],['w','B2'],['z','B1'],['z','N'],['z','N']]){
    await key(k);await gear(g)
 }
 for(const n of [-3,-2,-4,-1,0,1,2,1]){
    await selectNotch(page,n,true);await gear(n<0?'B'+(-n):n?'P'+n:'N')
 }
 // A held drag catches at neutral. Starting a fresh gesture releases the catch.
 await page.mouse.move(...await leverPoint(page,-3));await page.mouse.down();await gear('B3');
 await page.mouse.move(...await leverPoint(page,-2));await gear('B2');
 await page.mouse.move(...await leverPoint(page,4));await gear('N');
 await page.mouse.up();await gear('N');
 await selectNotch(page,1);await gear('P1');
 await page.keyboard.down('w');await gear('P4');await page.keyboard.up('w');
 await page.keyboard.down('x');await gear('N');await page.waitForTimeout(460);await gear('N');await page.keyboard.up('x');
 await page.keyboard.down('s');await gear('B7');await page.keyboard.up('s');
 await page.keyboard.down('z');await gear('N');await page.waitForTimeout(460);await gear('N');await page.keyboard.up('z');
 await key('s');await gear('B1');await key('Space');await gear('N');
 assert.equal(await el('#menu').isVisible(),false);
 await key('e');await key('w');await gear('EB');
 await el('#quick [data-do=menu]').focus();await key('Space');await gear('N');
 assert.equal(await el('#menu').isVisible(),false);
 await page.reload();await ready();assert.equal(await el('#updates').isVisible(),false);
 await menu();await tap('[data-tab=about]');await tap('#newsAgain');
 assert.equal(await el('#skipUpdates').isChecked(),true);
 await tap('#newsDone');assert.ok(await el('#menu[open]').isVisible());
 await tap('[data-tab=settings]');
 assert.equal(await el('#season').inputValue(),'autumn');assert.equal(await el('#koreaTime').isChecked(),true);
 await tap('#snow');assert.equal(await el('#season').inputValue(),'winter');
 await tap('[data-tab=mixer]');assert.equal(await el('#paLanguage').inputValue(),'all');
 await tap('[data-tab=trip]');await tap('#nonstop');await tap('#continuous');
 assert.ok((await el('#consist').textContent()).includes('계속 통과'));
 await tap('#resume');await tap('#auto');await page.waitForSelector('#hud:not(.side-view)');
 assert.equal(await el('#nextKind').textContent(),'통과역');
 assert.equal(await el('#margin').textContent(),'무정차 통과');
 await key('n');await page.waitForSelector('#mapDialog[open]');
 assert.match(await el('#routeStep').textContent(),/통과/);await key('Escape');
 await menu();assert.ok(await el('#nonstop').isChecked());await tap('[data-tab=boarding]');
 await tap('[data-start="2798.8"]');await page.waitForSelector('#stopOffset:not([hidden])');
 await page.waitForFunction(()=>document.getElementById('offsetLabel').textContent==='정차 오차');
 const cm=Number((await el('#offsetNumber').textContent()).replace('−','-'));
 assert.ok(Math.abs(cm)<12);assert.equal(await el('#offsetSide').textContent(),cm>0?'초과':cm<0?'미달':'정위치');
 assert.deepEqual(errors,[]);
 console.log('Manual notches and holds, touch lever, neutral catch, bulletin, emergency, map, daylight, PA preferences and measured stop OK')
}finally{await browser.close()}
