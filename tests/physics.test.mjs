import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,clock,label,stamp} from '../drive/src/sim.js';
import {alignment,len} from '../drive/src/path.js';
import route from '../drive/data/route.json' with {type:'json'};

function until(s,predicate,maxSeconds=680,dt=1/24){
 let ticks=Math.ceil(maxSeconds/(dt*s.rate));
 while(!predicate(s)&&ticks-->0){
    const p=s.s,time=s.time;
    s.tick(dt);
    assert.ok(s.s>=p&&s.s<=5450,'non-decreasing position inside the course');
    assert.ok(s.time>=time);
    assert.ok(s.v>=0&&s.kph<=85);
    assert.ok(s.open>=0&&s.open<=1);
    if(s.open>0)assert.equal(s.v,0);
 }
 assert.ok(predicate(s),'timeout at '+s.s+' m / '+s.state)
}
test('official stops, distances and one portal on the Jamsillaru–Jamsil leg',()=>{
 assert.deepEqual(route.stations.map(o=>o.id),[214,215,216,217,218]);
 assert.deepEqual(route.stations.map(o=>o.s),[0,1800,2800,4000,5200]);
 assert.ok(route.bridge[1]<1800&&route.bridge[1]>1100);
 assert.ok(route.portal>1800&&route.portal<2800);
 const path=alignment(route);
 for(const s of route.stations)assert.equal(path.station(s.s),s.id-214);
 for(let p=0;p<5200;p+=5){
    let k=path.pose(p),edge=len(k.p,path.at(p+5));
    assert.ok(edge>4.1&&edge<6.25,'geography: '+edge+' at '+p);
    assert.ok(k.op< -2.97&&k.op> -8,'track separation '+k.op);
    assert.ok(Math.abs(k.f[1])<.055,'grade at '+p)
 }
});
test('fixed-rate physics and schedule through every stop and door cycle',()=>{
 const records=[];
 for(const rate of [1,2,4]){
   const s=new Run(route);const events=[];
   s.events=id=>events.push([id,s.idx,s.time,s.open]);
   s.rate=rate;s.realDwell=true;s.setAuto(true);
   until(s,x=>x.complete);
   assert.equal(s.stopsMade.length,4);
   assert.equal(events.filter(e=>e[0]==='announce').length,4);
   for(let n=0;n<4;n++){
     const stop=s.stopsMade[n];
     assert.equal(stop.name,route.stations[n+1].name);
     assert.equal(clock(stop.at),route.stations[n+1].arrival);
     assert.ok(Math.abs(stop.error)<.1);
     assert.equal(stop.auto,true);assert.equal(stop.recovered,false);
     const transitions=events.filter(e=>e[1]===n+1).map(e=>e[0]);
     for(const e of ['departure','announce','arrival','open','dwell'])assert.ok(transitions.includes(e));
     assert.ok(transitions.includes(n===3?'complete':'closing'))
   }
   records.push(s.stopsMade);
   const t=s.time;s.tick(2);assert.equal(s.time,t);
   assert.equal(s.open,1);assert.equal(s.v,0)
 }
 assert.deepEqual(records[0],records[1]);assert.deepEqual(records[1],records[2])
});
test('controller notches, cancellation, time freeze and EB',()=>{
 const s=new Run(route);
 assert.equal(s.state,'ready');
 s.tick(1);assert.equal(s.time,stamp('19:00:00'));
 s.stepNotch(1);assert.equal(s.request,1);assert.equal(s.state,'run');
 for(let k=0;k<6;k++)s.stepNotch(1);
 assert.equal(label(s.request),'P4');
 until(s,x=>x.s>64);
 for(const n of [3,2,1,0,-1]){s.stepNotch(-1);assert.equal(s.request,n)}
 assert.equal(label(s.request),'B1');
 s.setAuto(true);assert.equal(s.auto,true);
 s.paused=true;
 const t=s.time,m=s.s;
 for(let k=0;k<120;k++)s.tick(.25);
 s.command(-8);s.door();s.setAuto(false);
 assert.equal(s.auto,true);assert.equal(s.time,t);assert.equal(s.s,m);
 s.paused=false;s.command(-8);
 assert.equal(s.auto,false);assert.equal(label(s.request),'EB');
 until(s,x=>x.v===0,33);
 assert.equal(s.state,'run');assert.equal(s.open,0);
 s.command(0);s.command(2);until(s,x=>x.kph>5,12)
});
test('manual start on all four legs, partial or full power, automatic stop and continued departure',()=>{
 for(let power=1;power<=4;power++){
   const s=new Run(route);s.rate=4;
   for(let i=1;i<5;i++){
      assert.equal(s.state,'ready');s.command(power);
      until(s,x=>x.state==='aligned',235);
      assert.ok(Math.abs(s.left)<.11);
      s.command(4);assert.equal(s.request,0);
      until(s,x=>x.state==='ready'||x.complete,30)
   }
   assert.ok(s.complete&&!s.auto)
 }
});
test('right-side door interlock and manual dwell',()=>{
 const s=new Run(route);s.assist=false;
 s.command(1);s.door();assert.equal(s.open,0);
 s.s=1799.05;s.command(-4);s.tick(.02);assert.equal(s.state,'aligned');
 s.tick(.24);s.stepNotch(1);assert.equal(s.request,0);
 s.door();until(s,x=>x.state==='dwell',3);
 assert.equal(s.doorwayS,1800);
 assert.equal(s.s,1799.05);
 assert.ok(Math.abs(s.stopsMade[0].error+.95)<1e-6);
 s.door();assert.equal(s.state,'dwell');
 until(s,x=>x.timer>=4,5);s.door();assert.equal(s.state,'closing');
 until(s,x=>x.state==='ready',6);assert.equal(s.open,0);assert.equal(s.idx,2)
 assert.equal(s.doorwayS,1800);
 s.command(4);until(s,x=>x.s>=1840,22);
 assert.equal(s.doorwayS,s.s);
});
test('passed but still within stopping tolerance, deliberate overshoot and recovery',()=>{
 for(let offset of [-2.4,-.35,1.97]){
   const s=new Run(route);s.command(1);s.s=s.target.s+offset;s.command(0);
   until(s,x=>x.waiting,1);assert.equal(s.stopsMade.length,1)
 }
 const s=new Run(route);s.assist=false;s.command(4);s.rate=4;
 until(s,x=>x.state==='missed',145);assert.equal(s.v,0);assert.equal(s.open,0);
 assert.equal(s.stopsMade.length,0);
 s.door();assert.equal(s.left,0);assert.equal(s.state,'aligned');
 const missed=s.stopsMade[0];
 assert.ok(missed.points>=0&&missed.points<=30);
 assert.equal(missed.recovered,true);assert.ok(missed.cm>250);
 assert.equal(missed.precision,0);assert.equal(missed.bonus,0);assert.equal(s.doorwayS,s.s);
 s.setAuto(true);until(s,x=>x.complete);assert.equal(s.stopsMade.length,4)
});
test('scenic start cannot claim a stop from the skipped part of the line',()=>{
 for(const d of [0,636,1800,2226,2560,2800,4000]){
    const s=new Run(route);s.startAt(d);
    const atStation=route.stations.some(o=>o.s===d);
    assert.equal(s.stopsMade.length,0);assert.equal(s.auto,!atStation);assert.equal(s.preview,!atStation);
    assert.ok(Math.abs(s.s-d)<.27);
    if(!s.auto)s.setAuto(true);
    until(s,x=>x.complete);
    assert.equal(s.stopsMade.length,route.stations.filter(o=>o.s>d).length)
 }
 const s=new Run(route);
 for(const d of [-1,5200,NaN,Infinity])assert.throws(()=>s.startAt(d),RangeError)
});
