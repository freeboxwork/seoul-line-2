import test from 'node:test';
import assert from 'node:assert/strict';
import scenic from '../drive/data/route.json' with {type:'json'};
import network from '../drive/data/network.json' with {type:'json'};
import {Run,brakeGoal} from '../drive/src/sim.js';
import {gameTimetable} from '../drive/src/timetable.js';
import {lineLimit} from '../drive/src/services.js';
import {onTimeSeconds} from '../drive/src/evaluation.js';
import {arrivalForecast,arrivalStatus,predictArrival} from '../drive/src/arrival.js';

const routes=[scenic,...network.services.map(gameTimetable)];
function coasting(kph=65,metres=600,seconds=40){
 const s=new Run(scenic);
 s.command(2);s.command(0);
 s.s=metres;s.v=kph/3.6;
 s.time+=seconds;s.thisTrip=seconds;
 return s
}

test('manual ETA uses the current speed, the stopping curve and the same whole seconds as scoring',()=>{
 const s=coasting(),v=s.v;
 const at=Math.floor(s.time+s.left/v+v/(2*brakeGoal));
 assert.equal(predictArrival(s).at,at);
 assert.ok(at>Math.floor(s.time+s.left/v)+10);
 for(const [speed,late,status,hint] of [
   [78,-9,'early',/천천히/],[65,-2,'onTime',/유지/],[52,12,'late',/가속/]
 ]){
   s.v=speed/3.6;
   const reading=predictArrival(s);
   assert.equal(reading.status,status);
   assert.equal(reading.delta,late);
   assert.equal(reading.at,s.due+late);
   assert.match(reading.hint,hint)
 }
 for(const sign of [-1,1]){
   assert.equal(arrivalStatus(sign*onTimeSeconds),'onTime');
   assert.equal(arrivalStatus(sign*(onTimeSeconds+1)),sign<0?'early':'late')
 }
 s.time+=.75;
 assert.equal(predictArrival(s).delta,13);
 s.scheduleOffset=13;
 assert.equal(predictArrival(s).status,'onTime')
});

test('limits ahead affect the estimate and override advice to accelerate',()=>{
 assert.deepEqual([1379,1380,1835,2610].map(x=>lineLimit(scenic,x)),[80,65,55,75]);
 const s=coasting(80);
 const limited=predictArrival(s);
 s.route={...scenic,outside:[],cars:10};
 assert.ok(limited.at>predictArrival(s).at);
 const drop=predictArrival(coasting(79,1300,90));
 assert.equal(drop.status,'late');assert.match(drop.hint,/65 km\/h/);
 for(const train of [coasting(80,600,75),coasting(72,1400,112),coasting(45,1710,117)]){
   assert.equal(predictArrival(train).status,'late');
   assert.doesNotMatch(predictArrival(train).hint,/가속/)
 }
 const braking=coasting(52);
 braking.command(-2);
 assert.match(predictArrival(braking).hint,/제동/);
 braking.command(-8);
 assert.equal(predictArrival(braking),null);
 assert.equal(predictArrival(coasting(79,1755,116)),null);
 assert.doesNotMatch(predictArrival(coasting(0,1790,112)).hint,/가속|km\/h/)
});

test('no stale estimate on departure, a pass, changing modes or a station stop',()=>{
 const s=new Run(scenic),read=arrivalForecast();
 assert.equal(read(s),null);
 s.command(3);
 assert.equal(read(s).status,'pending');
 assert.equal(read(s).at,null);
 while(s.kph<15&&s.thisTrip<30)s.tick(.25);
 const first=read(s);
 assert.ok(Number.isFinite(first.at));
 s.paused=true;s.tick(.25);assert.equal(read(s),first);s.paused=false;
 s.nonstop=true;assert.equal(read(s),null);
 s.passLocked=false;assert.ok(read(s));
 s.freeDrive=true;assert.equal(read(s),null);
 s.tick(.1);s.freeDrive=false;assert.equal(read(s),null);
 s.reset(s.stops.length-2);s.setAuto(true);
 assert.equal(s.willPass,false);
 assert.equal(read(s).status,'onTime');
 while(s.state==='run'&&s.thisTrip<220)s.tick(.25);
 assert.equal(read(s),null);
 s.reset();s.nonstop=false;s.setAuto(true);
 const auto=read(s);
 assert.equal(auto.status,'onTime');
 s.command(2);assert.equal(read(s).status,'pending');
 s.state='missed';assert.equal(read(s),null)
});

test('automatic ETA follows actual stops on all 106 legs without triggering events or changing a ride',()=>{
 let calls=0;
 for(const route of routes){
   const s=new Run(route);
   for(let i=0;i<route.stations.length-1;i++){
     s.reset(i);s.setAuto(true);
     const results=[];
     for(const fraction of [0,.52,.94]){
       while(s.state==='run'&&s.left>s.leg*(1-fraction)&&s.thisTrip<220)s.tick(.25);
       const before=[s.s,s.time,s.v,s.accel,s.ride.loss,s.penalty,s.stopsMade.length,s.announced];
       s.events=()=>assert.fail('A projection emitted a live train event');
       const reading=predictArrival(s);
       s.events=()=>{};
       assert.deepEqual([s.s,s.time,s.v,s.accel,s.ride.loss,s.penalty,s.stopsMade.length,s.announced],before);
       assert.equal(reading.status,'onTime');results.push(reading.at)
     }
     while(s.state==='run'&&s.thisTrip<220)s.tick(.25);
     assert.ok(s.waiting);
     for(const at of results)assert.ok(Math.abs(at-Math.floor(s.stopsMade[0].at))<=1,s.target.name);
     calls++
   }
 }
 assert.equal(calls,106)
});

test('an automatic takeover honours a real delay and uses the simulation clock at every rate',()=>{
 for(const rate of [1,2,4]){
   const s=coasting(42,600,81);s.rate=rate;s.setAuto(true);
   const estimate=predictArrival(s);
   assert.equal(estimate.status,'late');
   while(s.state==='run'&&s.thisTrip<250)s.tick(.25);
   assert.ok(Math.abs(s.stopsMade[0].late-estimate.delta)<=1)
 }
});
