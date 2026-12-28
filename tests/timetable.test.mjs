import test from 'node:test';
import assert from 'node:assert/strict';
import raw from '../drive/data/network.json' with {type:'json'};
import scenic from '../drive/data/route.json' with {type:'json'};
import {Run} from '../drive/src/sim.js';
import {gameTimetable,stamp,clock} from '../drive/src/timetable.js';
import {onTimeSeconds} from '../drive/src/evaluation.js';

const routes=[scenic,...raw.services.map(gameTimetable)];
const leg=(r,i)=>stamp(r.stations[i+1].arrival)-stamp(r.stations[i].departure);
const sum=values=>values.reduce((s,v)=>s+v,0);
const until=(s,done,n=35000)=>{
  for(let i=0;i<n&&!done();i++)s.tick(.25);
  assert.ok(done(),[s.route.key,s.idx,s.state].join('/'))
};

// Repeat the calibration, without using target times to choose the speed.
// Measure from rest at each marker so a previous stop cannot bias the run.
function referenceTimes(route){
 const sim=new Run(route);
 return route.stations.slice(1).map((_,i)=>{
   sim.reset(i);sim.command(3);
   for(let frame=0;frame<60*250&&!sim.waiting;frame++){
     if(!sim.assisting){
       const cap=Math.min(65,sim.limit);
       const notch=sim.kph>=cap-.55?0:sim.kph<cap-3?3:sim.request;
       if(notch!==sim.request)sim.command(notch)
     }
     sim.tick(1/60)
   }
   assert.ok(sim.waiting&&!sim.stopsMade[0].recovered);
   return sim.stopsMade[0].duration
 })
}

test('all service allocations follow measured P3 runs and keep the original dwells and opposing trains',()=>{
 assert.equal(gameTimetable(scenic),scenic);
 let onTime=0;
 for(const original of raw.services){
   const archived=JSON.stringify(original.stations);
   const route=gameTimetable(original);
   const expected={10:3900,4:420,6:450}[route.cars];
   const times=referenceTimes(original);
   const extra=(expected-sum(times))/times.length;
   const unrounded=times.map(t=>t+extra);
   const slots=unrounded.map(t=>Math.floor(t/5)*5);
   const ranking=unrounded.map((t,i)=>[i,t-slots[i]]).sort((a,b)=>b[1]-a[1]);
   for(const [index] of ranking.slice(0,(expected-sum(slots))/5))slots[index]+=5;
   assert.deepEqual(slots,route.stations.slice(1).map((_,i)=>leg(route,i)),route.key);
   assert.equal(JSON.stringify(original.stations),archived);
   assert.equal(route.opposing,original.opposing);
   assert.equal(route.stations[0].departure,original.stations[0].departure);
   assert.equal(stamp(route.stations.at(-1).arrival)-stamp(route.stations[0].departure),{10:5340,4:510,6:540}[route.cars]);
   for(const [i,stop] of route.stations.entries()){
     const old=original.stations[i];
     assert.equal(stop.id,old.id);
     assert.equal(stamp(stop.departure)-stamp(stop.arrival),stamp(old.departure)-stamp(old.arrival));
     if(i&&Math.abs(Math.floor(times[i-1])-leg(route,i-1))<=onTimeSeconds)onTime++;
   }
 }
 assert.ok(onTime>=99,'P3 calibration within the five-second window: '+onTime+'/102');
});

test('fast dwell and free driving complete all 106 calls at 1×, 2× and 4×',()=>{
 for(const free of [false,true])for(const route of routes){
   let baseline;
   for(const rate of [1,2,4]){
     const sim=new Run(route);
     assert.equal(sim.realDwell,false);
     sim.freeDrive=free;sim.realDwell=free;sim.rate=rate;
     let at=null,closed=0;
     sim.events=event=>{
       if(event==='arrival')at=sim.elapsed;
       if(event==='dwell')assert.equal(sim.dwellGoal,5);
       if(event==='closed'){
          closed++;
          assert.ok(sim.elapsed-at>11&&sim.elapsed-at<12);
          assert.equal(sim.open,0)
       }
     };
     sim.setAuto(true);until(sim,()=>sim.complete);
     assert.equal(closed,route.stations.length-2);
     assert.equal(sim.stopsMade.length,route.stations.length-1);
     for(const stop of sim.stopsMade){
       assert.equal(stop.late,free?null:0);
       assert.equal(stop.punctuality,free?null:100);
       assert.equal(stop.due,free?null:stamp(route.stations[stop.index].arrival));
       assert.equal(stop.penalty,0);
       assert.ok(!stop.recovered&&Math.abs(stop.cm)<=6)
     }
     if(free){
       assert.equal(sim.skippedWait,0);
       assert.ok(Math.abs(sim.time-sim.startTime-sim.elapsed)<.001);
     }else assert.ok(sim.skippedWait>40);
     if(baseline)assert.deepEqual(sim.stopsMade,baseline);
     baseline=sim.stopsMade
   }
 }
});

test('switching mid-leg does not rewrite previous scores or carry a free delay into the next leg',()=>{
 const s=new Run(scenic);s.rate=4;s.setAuto(true);
 until(s,()=>s.idx===2&&s.state==='run');
 const [first]=s.stopsMade,score=first.points;
 s.freeDrive=true;s.time+=398;
 assert.deepEqual(s.callInfo(s.here),{status:'정차 완료'});
 until(s,()=>s.thisTrip>12);
 s.freeDrive=false;
 assert.equal(s.untimed,true);
 until(s,()=>s.state==='dwell');
 assert.equal(s.stopsMade[1].due,null);
 assert.equal(s.dwellGoal,5);
 until(s,()=>s.idx===3);
 assert.equal(s.untimed,false);
 assert.ok(Math.abs(s.due-s.time-leg(s.route,2))<2);
 assert.equal(s.callInfo(s.here).status,'정차 완료');
 assert.equal(s.callInfo(s.target).arrival,clock(s.due));
 until(s,()=>s.complete);
 assert.deepEqual(s.stopsMade.map(o=>o.late),[0,null,0,0]);
 assert.equal(s.stopsMade[0].points,score);
 assert.equal(s.callInfo(s.stops[1]).arrival,scenic.stations[1].arrival)
});

test('canceling a selection while paused leaves the leg timed, and manual fast boarding skips only unused time',()=>{
 const s=new Run(scenic);s.assist=false;s.command(1);
 const due=s.due;
 s.paused=true;s.freeDrive=true;
 assert.equal(s.due,null);
 s.freeDrive=false;s.paused=false;
 assert.equal(s.due,due);
 s.time=due-10;s.s=s.target.s;s.command(0);s.tick(.02);
 assert.equal(s.stopsMade[0].late,-10);
 s.door();until(s,()=>s.state==='dwell'&&s.timer>=3);
 s.door();until(s,()=>s.state==='ready');
 assert.ok(s.skippedWait>30);
 assert.equal(clock(s.time),s.here.departure);
 assert.equal(s.due,stamp(s.target.arrival));
});

test('free drive works with manual doors, stop recovery, service changes and through trains',()=>{
 const s=new Run(scenic,undefined,routes);
 s.freeDrive=true;s.rate=4;s.assist=false;
 s.command(4);until(s,()=>s.state==='missed');
 s.door();assert.equal(s.state,'aligned');
 assert.ok(s.stopsMade[0].points<=30&&s.stopsMade[0].late===null);
 s.door();until(s,()=>s.state==='dwell'&&s.timer>=18);
 assert.equal(s.open,1);
 s.door();until(s,()=>s.state==='ready');
 s.time+=430;
 s.freeDrive=false;
 assert.ok(Math.abs(s.due-s.time-leg(s.route,1))<1);
 s.freeDrive=true;s.nonstop=true;s.continuous=true;
 s.useRoute(routes[3]);s.setAuto(true);
 assert.ok(s.freeDrive&&s.untimed);
 until(s,()=>s.passed===1);
 assert.equal(s.callInfo(s.here).pass,'통과');
 until(s,()=>s.connections===1);
 assert.equal(s.route,routes[4]);assert.equal(s.passed,3);
 assert.ok(s.freeDrive&&s.continuous&&s.nonstop&&s.auto);
 assert.equal(s.skippedWait,0);
 s.continuous=false;until(s,()=>s.complete);
 assert.equal(s.stopsMade.length,1);assert.equal(s.stopsMade[0].late,null)
});
