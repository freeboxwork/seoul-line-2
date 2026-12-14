import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../drive/data/network.json' with {type:'json'};
import {alignment,len,vadd} from '../drive/src/path.js';
import {passingConsist,destinationBoards} from '../drive/src/encounter.js';
import {carPitch,eyeSetback} from '../drive/src/consist.js';
import {atTime,approaching,curveSound,destination} from '../drive/src/traffic.js';
import {Run} from '../drive/src/sim.js';

const close=(x,y,tolerance=1e-6)=>assert.ok(Math.abs(x-y)<tolerance,x+' vs '+y);
const services=network.services;

test('opposing trains stop at all archived platforms, including short turns',()=>{
 let count=0,calls=0;
 for(const r of services){
   let last=-1;
   const tracks=new Set();
   for(const row of r.opposing){
     assert.ok(row[2]>=last);
     last=row[2];
     assert.ok(!tracks.has(row[0]));
     tracks.add(row[0]);
     assert.equal(row.length%2,0);
     assert.ok(row[1]+2-row.length/2>=0);
     const label=destination(r,row);
     if(r.cars!==10)assert.ok(label.endsWith('행'));
     count++;
     for(let i=2;i<row.length;i+=2){
       calls++;
       const stop=r.stations[row[1]+1-i/2];
       const target=stop.s-2*r.lead-eyeSetback;
       assert.ok(row[i+1]>=row[i]);
       for(const t of [row[i],(row[i]+row[i+1])/2,row[i+1]]){
         const a=atTime(r,row,t);
         close(a.front,target);close(a.speed,0);
         assert.equal(a.label,label);
         assert.equal(a.number,row[0])
       }
       if(i===2)continue;
       const dt=row[i]-row[i-1];
       assert.ok(dt>0);
       const prev=r.stations[row[1]+2-i/2];
       const mid=atTime(r,row,row[i]-dt*.5);
       close(mid.front,target+.5*(prev.s-stop.s));
       assert.ok(mid.speed>0&&mid.speed<=80/3.6);
       for(const f of [.01,.23,.5,.73,.98]){
          const t=row[i]-f*dt;
          const v=(atTime(r,row,t-.0002).front-atTime(r,row,t+.0002).front)/.0004;
          close(v,atTime(r,row,t).speed,.001)
       }
     }
   }
 }
 assert.equal(count,306);
 assert.equal(calls,7516)
});

test('a curved or graded section does not stretch the spacing of rigid coaches',()=>{
 for(const r of services){
   const path=alignment(r);
   for(let s=-160;s<path.end;s+=53.173){
     let previous;
     for(const car of passingConsist(path,s,r.cars)){
       const {j,r:right,nose,f,u}=car;
       for(const axis of [right,u,f])close(Math.hypot(...axis),1);
       assert.ok(u[1]>.96);
       if(j){
         assert.ok(previous.nose[3]<nose[3]);
         close(len(nose,previous.nose),carPitch,.065);
         // Allow the centres of the connecting bellows to move sideways
         // on reverse bends, but not enough to open a gap in the consist.
         assert.ok(len(vadd(previous.nose,previous.f,carPitch),nose)<.22)
       }
       previous=car
     }
     assert.equal(previous.j,r.cars-1);
     const squeal=curveSound(r,s);
     assert.ok(squeal>=0&&squeal<=1)
   }
 }
});

test('the player meets the right service and both sound and LED meshes share one sample',()=>{
 const cases=[
   [1,29162.7,71090.889,2421,'신도림행'],
   [1,770.5,68093.811,2367,'외선순환'],
   [2,562.9,68439.311,2344,'내선순환'],
   [3,1540,68696.756,1662,'성수행'],
   [4,2018,68475.156,1659,'신설동행'],
   [5,1603.5,68515.022,5657,'신도림행'],
   [6,1400,68802.156,5660,'까치산행']
 ];
 const tiles=new Proxy({},{get:()=>[0,1,1,0]});
 for(const [index,s,t,number,label] of cases){
   const r=services[index-1],sim=new Run(r);
   sim.s=s;sim.time=t;
   const train=sim.passing[0];
   assert.equal(train.number,number);
   assert.equal(train.label,label);
   assert.equal(train,sim.passing[0]);
   assert.equal(sim.otherDistance,train.distance);
   assert.ok(train.distance>0&&train.distance<=10);
   assert.deepEqual(train,approaching(r,s,t)[0]);
   assert.equal(destinationBoards(tiles,train).n,24);
   sim.skippedWait=18;sim.time+=18;
   assert.deepEqual(train,sim.passing[0]);
   sim.time+=3;
   assert.equal(sim.passing[0].number,number);
   if(train.speed>0)assert.ok(sim.passing[0].front<train.front);
   else close(sim.passing[0].front,train.front);
   sim.reset();assert.notEqual(sim.passing[0],train)
 }
});
