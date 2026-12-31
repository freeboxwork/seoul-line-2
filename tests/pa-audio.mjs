// Observe the real Web Audio sources. Do not depend on the debug build.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {closeUpdates} from './cab-actions.mjs';
import cuts from '../drive/data/pa-cuts.json' with {type:'json'};

const url=process.argv[2]||'http://127.0.0.1:4176/';
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true,args:['--enable-gpu']});
try{
 const page=await browser.newPage({viewport:{width:1152,height:720}});
 page.setDefaultTimeout(45000);
 const errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('/chimes.mp3'))requests.push(r.url())});
 await page.addInitScript(()=>{
   const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
   const scheduled=new WeakMap();
   window.paLog=[];
   AudioBufferSourceNode.prototype.stop=function(when=0){
     stop.call(this,when);
     const row=scheduled.get(this);
     if(row&&Math.max(when,this.context.currentTime)<row.when){
       // A change of rate can replace an unheard voice source.
       window.paLog=window.paLog.filter(o=>o!==row)
     }
   };
   AudioBufferSourceNode.prototype.start=function(...args){
     start.apply(this,args);
     if(args.length!==3||args[2]<1.8||this.buffer.duration>23)return;
     const [when,offset,duration]=args;
     const row={when,offset,duration,speed:this.playbackRate.value,ended:null};
     window.paLog.push(row);scheduled.set(this,row);
     this.addEventListener('ended',()=>{row.ended=this.context.currentTime})
   }
 });
 const hit=selector=>page.locator(selector).click();
 const log=()=>page.evaluate(()=>window.paLog);
 const load=async()=>{
    await page.goto(url);
    await page.locator('#loading').waitFor({state:'hidden'});
    await closeUpdates(page);
    if(await page.locator('#endLesson').isVisible())await hit('#endLesson')
 };
 const menu=()=>hit('#quick [data-do=menu]');
 const tunnel=()=>hit('[data-start="2226"]');
 const changeVoice=async()=>{
    await menu();await hit('[data-tab=mixer]');await hit('#speak');
    await hit('[data-tab=trip]')
 };
 const pair=async n=>{
   await page.waitForFunction(n=>paLog.length>=n+2,n);
   const rows=await log();
   assert.equal(rows.length,n+2,JSON.stringify(rows));
   return rows.slice(n)
 };
 await load();await menu();await tunnel();
 const [music,voice]=await pair(0);
 assert.equal(music.offset,2);
 assert.ok(music.duration>17&&voice.duration>cuts[216].en);
 assert.ok(Math.abs(voice.when-music.when-5.22)<.002);
 // Speeding up during the lead-in fades the music and keeps the station
 // and door-side sentence intact, at the original pitch.
 await page.keyboard.press('t');await page.keyboard.press('t');
 await page.waitForFunction(()=>paLog[1].ended!==null);
 const [shortened,ko]=await log();
 assert.ok(shortened.ended>music.when+5&&shortened.ended<ko.ended);
 assert.ok(ko.when<voice.when);
 assert.ok(Math.abs(ko.ended-ko.when-cuts[216].short)<.3);
 await menu();await hit('[data-start="636"]');
 const [bell,ordinary]=await pair(2);
 assert.equal(bell.offset,0);assert.ok(bell.duration<2);
 assert.equal(ordinary.duration,cuts[215].short);
 assert.ok(Math.abs(ordinary.when-bell.when-.92)<.002);
 await page.waitForFunction(()=>paLog[3]?.ended!==null);
 await menu();await tunnel();
 const [fast,brief]=await pair(4);
 assert.equal(fast.offset,2);assert.ok(Math.abs(fast.duration-5.2)<.002);
 assert.ok(Math.abs(brief.when-fast.when-1.44)<.002);
 assert.equal(brief.duration,cuts[216].short);
 assert.ok((await log()).every(o=>o.speed===1));
 await page.waitForFunction(()=>paLog[5]?.ended!==null);
 await changeVoice();await tunnel();
 await page.waitForFunction(()=>paLog.every(row=>row.ended!==null));
 await page.waitForTimeout(750);
 assert.equal((await log()).length,6,'muting announcements includes their chimes');
 assert.equal(requests.length,url.startsWith('file:')?0:1);
 console.log('Both starts, 1x to 4x, phrase cuts, voice mute, shared cache OK');

 if(url.startsWith('http')){
   // A stalled file must not suppress the voice, or insert a late melody.
   let release;
   const held=new Promise(done=>{release=done});
   await page.route('**/chimes.mp3*',async route=>{await held;await route.continue()});
   await load();await changeVoice();await tunnel();
   await page.waitForFunction(()=>paLog.length>0);
   const result=(await log())[0];
   assert.ok(result.offset===0&&result.duration>cuts[216].en);
   const response=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/chimes.mp3'));
   release();await response;await page.waitForTimeout(500);
   assert.equal((await log()).length,1);
   console.log('Late bank: voice only, no stray cue OK')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
