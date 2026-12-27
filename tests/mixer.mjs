// Run against a compiled build, the Pages site, or the local inspection build.
import {closeUpdates,selectNotch} from './cab-actions.mjs';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const channel=process.env.CHANNEL||'chrome';
const url=process.argv[2]||'http://127.0.0.1:4176/';
const browser=await chromium.launch({channel,headless:true,args:['--enable-gpu']});
try{
 const p=await browser.newPage({hasTouch:true,viewport:{width:1440,height:810}});
 p.setDefaultTimeout(90000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
 const tap=s=>p.locator(s).tap(),key=k=>p.keyboard.press(k);
 const loaded=async()=>{await p.waitForSelector('#loading[hidden]',{state:'attached'});await closeUpdates(p)};
 const menu=async()=>{
   await tap('#quick [data-do=menu]');
   await p.waitForSelector('#menu[open] #trip');
   await tap('#tabs [data-tab=mixer]');
   await p.waitForSelector('#mixer:not([hidden])')
 };
 const assertLevels=async(a,b,c)=>{
   assert.deepEqual(await p.evaluate(()=>['volume','effectsLevel','musicLevel','albumLevel'].map(id=>{
      const el=document.getElementById(id);
      const output=document.querySelector('output[for="'+id+'"]');
      return [el.valueAsNumber,output.value,el.style.getPropertyValue('--pct'),el.getAttribute('aria-valuetext')];
   })),[a,b,c,c].map(n=>[n,n+'%',n+'%',n+'%']))
 };
 const set=async(id,n)=>p.locator('#'+id).evaluate((el,v)=>{
    el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))
 },n);
 await p.goto(url);await loaded();
 for(const width of [320,360,390,412,430,600,768,931,980,1111,1251,1366,1600,1920]){
    await p.setViewportSize({width,height:width<620?740:850});
    const room=await p.evaluate(()=>{
       const box=k=>document.querySelector(k).getBoundingClientRect();
       const right=Math.max(box('#next').right,...Array.from(document.querySelectorAll('#route .node span'),e=>e.getBoundingClientRect().right));
       return [box('#quick').left-right,innerWidth-box('[data-do=menu]').right,box('[data-do=menu]').width]
    });
    assert.ok(room.every(n=>n>2),width+' HUD spacing '+room)
 }
 await p.setViewportSize({width:360,height:740});
 await menu();await assertLevels(74,100,42);
 await set('effectsLevel',23);await set('musicLevel',61);await set('volume',80);
 await assertLevels(80,23,61);
 await tap('[data-mute=effectsLevel]');await assertLevels(80,0,61);
 await tap('[data-mute=effectsLevel]');await assertLevels(80,23,61);
 await tap('#resume');
 await p.setViewportSize({width:1440,height:810});
 await selectNotch(p,1,true);await p.waitForSelector('#nowPlaying.on');
 await key('j');await p.waitForSelector('#musicDialog[open]');
 await p.locator('#albumLevel').press('ArrowRight');
 await assertLevels(80,23,62);
 await set('albumLevel',0);await assertLevels(80,23,0);
 await key('m');await assertLevels(0,23,0);
 await key('m');await assertLevels(80,23,0);
 await key('Escape');await key('Escape');await p.waitForSelector('#menu[open]');
 await tap('#tabs [data-tab=mixer]');
 await tap('[data-mute=musicLevel]');await assertLevels(80,23,62);
 await tap('#speak');await tap('#resume');
 const inspect=await p.evaluate(()=>!!window.game);
 if(inspect){
    await p.waitForFunction(()=>game.sound.ctx?.state==='running'&&Math.abs(game.music.audio.volume-.8*.62*.8)<.005);
    await p.waitForFunction(()=>Math.abs(game.sound.effects.gain.value-.23)<.001);
    await menu();await set('effectsLevel',0);await tap('#resume');
    await p.waitForFunction(()=>game.sound.effects.gain.value<.001&&!game.music.audio.muted&&game.sound.master.gain.value>.79);
    await menu();await set('effectsLevel',23);await tap('#resume')
 }
 await p.reload();await loaded();await menu();await assertLevels(80,23,62);
 assert.equal(await p.locator('#speak').isChecked(),false);
 await tap('#resetLevels');await assertLevels(74,100,42);
 await key('Escape');await p.waitForSelector('#menu',{state:'hidden'});
 await key('m');await assertLevels(0,100,42);await key('m');await assertLevels(74,100,42);
 assert.deepEqual(errors,[]);
 console.log(channel,'menu, touch, keyboard, 14 viewports, music sync, mute, persistence, reset,',inspect?'Web Audio and music gain':'release','OK')
}finally{await browser.close()}
