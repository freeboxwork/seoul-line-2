import test from 'node:test';
import assert from 'node:assert/strict';
import {frameSize} from '../drive/src/gl.js';

test('4K uses the high shader tier and a separate sampling budget',()=>{
   const sizes=[[1398,787,0],[2048,1152,1],[2797,1573,2],[3840,2160,2]];
   for(const [preset,target] of sizes.entries())
      assert.deepEqual(frameSize(3840,2160,1,8192,preset),target);
   assert.deepEqual(frameSize(1920,1080,1,4096,3),[3840,2160,2]);
   assert.deepEqual(frameSize(1080,1920,2,4096,3),[2160,3840,2]);
   assert.deepEqual(frameSize(1920,1080,1,4096,2),[2554,1436,2]);
   assert.deepEqual(frameSize(1920,1080,1,4096,1),[1920,1080,1])
});
test('ultrawide, phone and adaptive canvases stay within the WebGL limits',()=>{
   assert.deepEqual(frameSize(7680,1080,1,4096,3),[4096,576,2]);
   assert.deepEqual(frameSize(390,844,3,4096,3),[780,1688,2]);
   assert.deepEqual(frameSize(0,0,1,4096,3),[12,12,2]);
   const [w,h]=frameSize(1920,1080,1,4096,0,.676);
   assert.ok(w<980&&h<550&&Math.abs(w/h-16/9)<.005);
   for(const [a,b] of [[2132,1300],[4096,4096],[6016,3384],[1260,2714]]){
      const [u,v]=frameSize(a,b,1.5,8192,3);
      assert.ok(u*v<3840*2160+4096&&Math.abs(u/v-a/b)<.002)
   }
});
