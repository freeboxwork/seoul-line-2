import test from 'node:test';
import assert from 'node:assert/strict';
import {appleTouchDevice,graphicsProfile,launchGuard,mobileFrameSize,mobileTextures,uploadImage} from '../drive/src/graphics.js';

const ipad={platform:'MacIntel',userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)',maxTouchPoints:5};
const mac={...ipad,maxTouchPoints:0};

test('Apple mobile detection includes desktop-mode iPadOS without changing conventional Macs or touch PCs',()=>{
 for(const userAgent of ['iPhone','iPod touch','iPad'])assert(appleTouchDevice({userAgent}));
 assert(appleTouchDevice(ipad));
 assert(!appleTouchDevice(mac));
 assert(!appleTouchDevice({platform:'Win32',maxTouchPoints:10}));
 assert(!appleTouchDevice({userAgent:'Android Mobile',maxTouchPoints:5}));
 assert(!graphicsProfile(mac,16384).mobile);
 assert(graphicsProfile(mac,4096).mobile);
 assert(graphicsProfile(mac,16384,'?graphics=mobile').mobile);
 assert(graphicsProfile(mac,16384,'?graphics=safe').safe);
 assert(graphicsProfile(ipad,16384,'',true).safe);
 assert(!graphicsProfile(ipad,16384).safe)
});

test('mobile sizes cap both orientations and all small textures fit a 2048 px GPU',()=>{
 for(const [w,h,dpr] of [[390,844,3],[844,390,3],[1366,1024,2],[1024,1366,2],[4800,700,2]]){
   for(const [mode,safe,limit] of [[1,false,1280000],[0,false,850000],[1,true,450000]]){
     const [x,y,q]=mobileFrameSize(w,h,dpr,2048,mode,1,safe);
     assert.equal(q,0);
     assert(x*y<=limit*1.005&&x<=2048&&y<=2048);
     assert(Math.abs(x/y-w/h)<.03);
     assert(mobileFrameSize(w,h,dpr,2048,mode,.676,safe)[0]<x)
   }
 }
 assert.equal(Object.keys(mobileTextures).length,27);
 for(const [w,h] of Object.values(mobileTextures))assert(w<=2048&&h<=2048);
 assert.deepEqual(mobileTextures.sky,[2048,1024]);
 assert.deepEqual(mobileTextures['instruments-night'],mobileTextures.instruments)
});

test('two interrupted starts stop before a third allocation, manual retry is safe, normal navigation clears',t=>{
 const events=new EventTarget(),values=new Map();
 globalThis.window=events;
 globalThis.sessionStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 t.after(()=>{delete globalThis.window;delete globalThis.sessionStorage});
 assert.equal(launchGuard().begin(),'start');
 assert.equal(launchGuard().begin(),'safe');
 const guard=launchGuard();
 assert.equal(guard.begin(),'stop');
 guard.retry();
 assert.equal(launchGuard().begin(),'safe');
 guard.clear();
 assert.equal(guard.begin(),'start');
 events.dispatchEvent(new Event('pagehide'));
 assert.equal(values.size,0);
 delete globalThis.sessionStorage;
 assert.equal(guard.begin(),'start');
 guard.retry();guard.clear()
});

test('decoded images are released on upload success and failure, safe mode halves both axes',async t=>{
 const released=[];
 globalThis.createImageBitmap=async(name,opts)=>({
   width:opts.resizeWidth,height:opts.resizeHeight,close:()=>released.push(name)
 });
 t.after(()=>{delete globalThis.createImageBitmap});
 const read=({width,height})=>[width,height];
 assert.deepEqual(await uploadImage('normal','sky',graphicsProfile(ipad,8192),read),[2048,1024]);
 const safe=graphicsProfile(ipad,8192,'',true);
 assert.deepEqual(await uploadImage('safe','sky',safe,read),[1024,512]);
 await assert.rejects(uploadImage('lost','map0',safe,()=>{throw Error('context lost')}),/context lost/);
 assert.deepEqual(released,['normal','safe','lost'])
});
