// Exercise the public controls in the single-file build or on the local site.
// Run node tests/traffic-control-ui.mjs http://127.0.0.1:4261/
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {closeUpdates} from './cab-actions.mjs';
const site=process.argv[2]||'http://127.0.0.1:4176/';
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true,
   args:['--enable-gpu','--disable-background-timer-throttling']});
const output=process.env.CONTROL_SCREENSHOTS;
const p=await browser.newPage({viewport:{width:1512,height:885},hasTouch:true});
p.setDefaultTimeout(45000);
const errors=[],requests=[];
const el=selector=>p.locator(selector),hit=selector=>el(selector).click(),press=k=>p.keyboard.press(k);
const text=selector=>el(selector).textContent();
const shot=async name=>{if(output)await p.screenshot({path:output+'/'+name+'.png'})};
const openSettings=async()=>{await press('Escape');await hit('[data-tab=settings]');await el('#settings').waitFor()};
const loaded=async()=>{
  await el('#loading').waitFor({state:'hidden'});
  assert.ok(await p.evaluate(()=>document.body.dataset.ready&&!document.body.dataset.error&&!window.game));
  await closeUpdates(p);
  if(await el('#endLesson').isVisible())await hit('#endLesson')
};
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|OUT_OF_MEMORY/.test(m.text()))errors.push(m.text().slice(0,240))});
p.on('request',r=>{if(/\/radio\.mp3(\?|$)/.test(r.url()))requests.push(r.url())});
try{
 // Observe audio output without requiring game test hooks or changing volume.
 await p.addInitScript(()=>{
   const start=AudioBufferSourceNode.prototype.start;
   window.heard=[];
   AudioBufferSourceNode.prototype.start=function(...args){
     const result=start.apply(this,args);
     if(this.buffer&&Math.abs(this.buffer.duration-24)<.08&&args.length===3){
       window.heard.push({offset:args[1],duration:args[2],rate:this.playbackRate.value});
       window.activeTransmission=this;
       this.addEventListener('ended',()=>{if(window.activeTransmission===this)window.activeTransmission=null})
     }
     return result
   }
 });
 await p.goto(site);await loaded();
 assert.equal(await el('#controlBar').isVisible(),false);
 await press('n');await el('#lineChart').waitFor();
 assert.equal(await el('#mapModes').isVisible(),false);
 await press('n');await openSettings();
 assert.equal(await el('#dispatch').isChecked(),false);
 assert.equal(await el('#dispatchVoice').isVisible(),false);
 await hit('#dispatch');
 assert.ok(await el('#dispatchVoice').isChecked());
 await p.waitForTimeout(250);
 assert.ok(await p.evaluate(()=>document.querySelector('[for=dispatch]').getBoundingClientRect().top>=document.querySelector('#sheets').getBoundingClientRect().top-1));
 await shot('settings-live');
 await hit('#dispatchVoice');await hit('#resume');await el('#controlBar').waitFor();
 await hit('#controlBar');await el('#trafficBody').waitFor();
 assert.equal(await el('#mapPause').isVisible(),false);
 assert.match(await text('#controlStatus'),/일시정지/);
 await press('n');await press('w');await el('#callout').waitFor();
 assert.match(await text('#callText'),/정상 운행/);
 await press('n');await el('#trafficBody').waitFor();
 const time=await text('#controlClock');
 await p.waitForTimeout(1200);assert.equal(await text('#controlClock'),time);
 assert.equal(requests.length,0);
 assert.deepEqual(await p.evaluate(()=>window.heard),[]);
 console.log('off by default, manual pause and captions with voice disabled OK');
 await p.reload();await loaded();await openSettings();
 assert.ok(await el('#dispatch').isChecked());
 assert.ok(!await el('#dispatchVoice').isChecked());
 await hit('#dispatchVoice');await hit('#settings .tryDispatch');
 await p.waitForFunction(()=>window.heard.some(c=>c.offset===4));
 assert.equal(await text('#signalName'),'주의');
 assert.match(await text('#callText'),/감속/);
 await shot('caution-live');
 await press('n');await el('#trafficBody').waitFor();
 const now=await text('#controlClock');
 await p.waitForFunction(t=>document.getElementById('controlClock').textContent!==t,now);
 await hit('#mapPause');
 assert.equal(await el('#mapPause').getAttribute('aria-pressed'),'true');
 assert.equal(await el('.stationMark').count(),51);
 assert.ok(await el('.fleetMarker').count()>35);
 assert.equal(await el('.fleetMarker.mine').count(),1);
 assert.equal(await el('[data-train="inner/2392"]').count(),0);
 assert.equal(await el('.fleetMarker').count(),await el('#trainSelect option').count());
 await hit('#deskHeadway');
 assert.equal(await el('#trainSelect').inputValue(),'inner/2390');
 assert.match(await text('#trainJourney'),/잠실나루/);
 assert.match(await text('#trainSchedule'),/18:57:30 → 19:01:49/);
 await shot('leader-live');
 await hit('#myTrain');assert.equal(await el('#trainSelect').inputValue(),'me');
 await hit('#mapZoom');assert.ok(await p.evaluate(()=>trackScroll.scrollWidth>trackScroll.clientWidth));
 await hit('#mapZoom');
 await hit('#geoMode');await el('#lineChart').waitFor();
 await hit('#trafficMode');await el('#networkPanel').waitFor();
 assert.equal(await el('#mapPause').getAttribute('aria-pressed'),'true');
 for(const [width,height] of [[320,660],[390,844],[640,360],[844,390],[1024,768],[1512,885]]){
    await p.setViewportSize({width,height});
    await p.waitForTimeout(170);
    const info=await p.evaluate(()=>{
      const box=id=>document.getElementById(id).getBoundingClientRect();
      const r=box('trackScroll'),m=box('mapDialog');
      const outside=Array.from(document.querySelectorAll('.stationMark text')).filter(t=>{
        const b=t.getBoundingClientRect();
        return b.left<r.left-1||b.right>r.right+1||b.bottom>r.bottom+1||b.top<r.top-1
      }).map(t=>t.textContent);
      for(const id of ['mapZoom','mapPause','mapClose','trafficMode','geoMode']){
        const b=box(id);if(b.left<m.left||b.right>m.right+1)outside.push(id)
      }
      return outside
    });
    assert.deepEqual(info,[],'diagram '+width);
    if(width===390||width===844)await shot('live-'+width)
 }
 await press('n');await press('t');await press('t');
 assert.equal(await text('#rate'),'4×');
 await p.waitForFunction(()=>document.getElementById('signalName').textContent==='정지 신호');
 await shot('red-live');
 await p.waitForFunction(()=>document.getElementById('signalName').textContent==='정지 대기'&&window.heard.some(c=>c.offset===12));
 assert.equal(await text('#speed'),'0');
 await shot('hold-live');await press('n');await hit('#mapPause');
 assert.match(await text('#calls'),/출발 대기/);
 assert.equal(await text('#deskSignal'),'정지 대기');
 await shot('diagram-live');
 await hit('#mapPause');
 await p.waitForFunction(()=>window.heard.some(c=>c.offset===16));
 assert.match(await text('#calls li:first-child'),/출발 바랍니다/);
 await p.waitForFunction(()=>document.getElementById('speed').textContent!=='0');
 const heard=await p.evaluate(()=>window.heard);
 assert.deepEqual(heard.map(c=>c.offset),[4,8,12,16]);
 assert.ok(heard.every(c=>c.rate===1&&c.duration>2&&c.duration<=4));
 console.log('51 stations, 6 viewport sizes, train selection, map controls, red hold and radio playback at 4× OK');
 await press('n');await openSettings();await hit('#dispatch');await hit('#resume');
 await p.waitForFunction(()=>!window.activeTransmission);
 assert.ok(!await el('#controlBar').isVisible());
 assert.equal(requests.length,site.startsWith('http')?1:0);
 await press('n');await el('#lineChart').waitFor();
 assert.ok(!await el('#mapModes').isVisible());await press('n');
 await p.reload();await loaded();
 assert.ok(!await el('#controlBar').isVisible());
 assert.equal(await p.evaluate(()=>document.querySelector('#world').getContext('webgl2').getError()),0);
 assert.deepEqual(errors,[]);
 console.log('voice follows the stored setting, original map restored, no browser errors')
}catch(e){
 await shot('failure');
 console.error(errors);
 throw e
}finally{await browser.close()}
