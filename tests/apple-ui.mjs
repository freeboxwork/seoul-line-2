// Run against a locally served Pages build. This exercises a real WebGL
// context and the public controls. The device identity is emulated.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const [url='http://127.0.0.1:4176/',channel='chrome',kind='ipad',loss='run']=process.argv.slice(2);
const out=fileURLToPath(new URL('../.work/apple/',import.meta.url));
mkdirSync(out,{recursive:true});
const label=channel+'-'+kind+'-'+loss;
const phone=kind==='iphone',mobile=phone||kind==='ipad';
const userAgent=phone?'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1':
 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const browser=channel==='webkit'?await webkit.launch():await chromium.launch({channel,args:['--enable-gpu']});
const page=await browser.newPage({userAgent,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',
 viewport:phone?{width:390,height:844}:{width:1194,height:834},deviceScaleFactor:phone?3:2});
const errors=[],assets=new Set();
let navigations=0;
let transfers=0;
page.setDefaultTimeout(60000);
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,220))});
page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,240))});
page.on('request',r=>{
 if(r.isNavigationRequest())navigations++;
 if(r.url().includes('drive/data/'))assets.add(new URL(r.url()).pathname.split('/').pop())
});
const tap=sel=>mobile?page.locator(sel).tap():page.locator(sel).click();
const shot=async name=>{
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
 return page.screenshot({path:out+label+'-'+name+'.jpg',quality:90,scale:'css'})
};
const ready=async()=>{
 await page.waitForFunction(()=>document.body.dataset.ready||document.body.dataset.error);
 const state=await page.evaluate(()=>({...document.body.dataset}));
 assert(!state.error,state.error);
 await page.waitForSelector('#loading[hidden]',{state:'attached'});
 assert.equal(navigations,1);
 const [w,h,glError,lost]=await page.evaluate(()=>{
    const c=document.querySelector('#world'),g=c.getContext('webgl2');
    return [c.width,c.height,g.getError(),g.isContextLost()]
 });
 assert.equal(glError,0);assert.equal(lost,false);
 if(mobile)assert(w*h<=1300000);
 assert(w*h>100000);
 console.log(label,'ready',w,h,Math.round((Date.now()-start)/100)/10+' s')
};
const start=Date.now();
async function run(){
 if(loss==='network'||loss==='offline'){
   await page.route('**/drive/data/mobile-sky.jpg*',route=>{
     transfers++;
     if(loss==='offline'||transfers===1)return route.abort('connectionreset');
     return route.continue()
   })
 }
 await page.addInitScript(({kind,loss})=>{
   Object.defineProperty(navigator,'platform',{get:()=>kind==='iphone'?'iPhone':'MacIntel'});
   Object.defineProperty(navigator,'maxTouchPoints',{get:()=>kind==='desktop'?0:5});
   if(loss==='restart')sessionStorage.setItem('seoul-line-2.starting','1');
   if(loss==='blocked'&&!sessionStorage.getItem('seoul-line-2.starting'))sessionStorage.setItem('seoul-line-2.starting','2');
   if(loss==='nobitmap')Object.defineProperty(window,'createImageBitmap',{value:undefined});
   if(loss==='nostorage')Object.defineProperty(window,'sessionStorage',{get(){throw new DOMException('Blocked','SecurityError')}});
   if(loss==='nogpu'){
     const get=HTMLCanvasElement.prototype.getContext;
     HTMLCanvasElement.prototype.getContext=function(type,...args){
       return type==='webgl2'?null:get.call(this,type,...args)
     }
   }
   window.loseGPU=()=>{
      window.restored=false;
      const c=document.querySelector('#world'),g=c.getContext('webgl2');
      const ext=g.getExtension('WEBGL_lose_context');
      if(!ext)throw Error('Missing WEBGL_lose_context');
      c.addEventListener('webglcontextlost',()=>{
         window.lostAt=document.querySelector('#remaining').textContent;
         if(loss!=='suspended')setTimeout(()=>ext.restoreContext(),450)
      },{once:true});
      c.addEventListener('webglcontextrestored',()=>window.restored=true,{once:true});
      ext.loseContext()
   };
   if(['boot','compile','suspended'].includes(loss)){
      const mo=new MutationObserver(()=>{
         if(Number(document.querySelector('#loadNumber')?.textContent)>=(loss==='compile'?44:53)){
            mo.disconnect();window.loseGPU()
         }
      });
      mo.observe(document,{childList:true,subtree:true})
   }
 },{kind,loss});
 await page.goto(url,{waitUntil:'domcontentloaded'});
 if(['offline','nogpu','suspended'].includes(loss)){
   const waiting=loss==='suspended';
   const button=page.locator(waiting?'#graphicsRecovery[open] #graphicsRetry':'#loading.error #loadMsg button');
   await button.waitFor();
   assert.equal(await button.innerText(),waiting?'낮은 화질로 다시 시작':'다시 시도');
   assert((await button.boundingBox()).height>=44);
   const text=await page.locator(waiting?'#graphicsRecovery':'#loadMsg').innerText();
   assert.match(text,waiting?/연결을 기다리고/:loss==='nogpu'?/WebGL 2/:/인터넷 연결/);
   if(loss==='offline')assert.equal(transfers,2);
   assert.equal(navigations,1);
   await shot('retry');
   assert.deepEqual(errors,[]);
   console.log('PASS',label,'visible manual retry without a reload')
   return
 }
 if(loss==='blocked'){
   await page.waitForSelector('#loading.error #loadMsg button');
   assert.equal(assets.size,0);assert.equal(navigations,1);
   navigations=0;await tap('#loadMsg button')
 }
 await ready();
 if(!url.startsWith('file:')){
   assert.equal(assets.has('mobile-sky.jpg'),mobile);
   assert.equal(assets.has('sky.jpg'),!mobile);
   assert.equal([...assets].filter(x=>x.startsWith('mobile-')).length,mobile?27:0)
 }
 if(loss==='boot'||loss==='compile')assert(await page.evaluate(()=>window.restored));
 if(loss==='network')assert.equal(transfers,2);
 if(loss==='restart'||loss==='blocked')assert(await page.evaluate(()=>{
   const canvas=document.querySelector('#world');return canvas.width*canvas.height<460000
 }));
 if(loss!=='nostorage')assert.equal(await page.evaluate(()=>sessionStorage.getItem('seoul-line-2.starting')),null);
 await tap('#newsDone');
 if(await page.locator('#endLesson').isVisible())await tap('#endLesson');
 await shot('cab');
 await tap('#auto');
 await page.waitForFunction(()=>+document.querySelector('#speed').textContent>3);
 if(loss==='run'||loss==='twice'){
   const playing=await page.locator('#miniPlay').getAttribute('aria-label');
   await page.evaluate(()=>window.loseGPU());
   await page.waitForFunction(()=>window.restored&&document.body.dataset.ready);
   await ready();
   const drift=await page.evaluate(()=>[window.lostAt,document.querySelector('#remaining').textContent].map(n=>parseFloat(n.replace(',',''))));
   assert(Math.abs(drift[0]-drift[1])<=8,JSON.stringify(drift));
   assert.equal(await page.locator('#auto').getAttribute('aria-pressed'),'true');
   if(playing==='음악 일시정지')await page.waitForSelector('#miniPlay[aria-label="음악 일시정지"]',{state:'attached'});
   assert(!await page.locator('#updates').isVisible());
   assert(!await page.locator('#graphicsRecovery').isVisible())
 }
 await page.waitForSelector('#arrivalTime:visible');
 await page.setViewportSize(phone?{width:844,height:390}:{width:834,height:1194});
 await tap('#quick [data-do=side]');
 await page.waitForSelector('#quick [data-do=side][aria-pressed=true]');
 await shot('saloon');
 await tap('#quick [data-do=side]');
 await page.setViewportSize({width:1194,height:834});
 await tap('#mapExpand');await page.waitForSelector('#mapDialog[open]');
 await tap('#mapClose');await page.waitForSelector('#mapDialog',{state:'hidden'});
 await tap('#quick [data-do=menu]');await page.locator('#service').selectOption('1');await tap('#launch');
 await page.waitForSelector('#menu',{state:'hidden'});
 await ready();await shot('circle');
 if(loss==='twice'){
   await page.evaluate(()=>window.loseGPU());
   await page.waitForSelector('#loading.error #loadMsg button');
   assert.match(await page.locator('#loadMsg').innerText(),/다시 끊겼어요/);
   await shot('retry');
   assert.equal(navigations,1)
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',label,'3D, controls, rotation, saloon, map, route change, no auto reload')
}
try{await run()}catch(e){await shot('failure').catch(()=>{});throw e}
finally{await browser.close()}
