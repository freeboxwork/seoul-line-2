import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../drive/data/network.json' with {type:'json'};
import short from '../drive/data/route.json' with {type:'json'};
import {Run,stamp} from '../drive/src/sim.js';
import {stopReading} from '../drive/src/evaluation.js';
import {seoulLight} from '../drive/src/daylight.js';
import {gameTimetable} from '../drive/src/timetable.js';
const routes=[short,...network.services.map(gameTimetable)];
function drive(route=short){
 const s=new Run(route,undefined,routes);s.realDwell=true;s.rate=4;return s
}
function until(s,condition,max=850){
 let i=0;
 while(!condition()&&i++<max){
   const clock=s.time;
   s.tick(.25);
   assert.ok(s.time>=clock);
   assert.ok(s.v>=0&&s.kph<85);
   assert.ok(s.idx<=s.finishIndex);
   assert.ok(!s.open||!s.v);
   assert.notEqual(s.state,'missed')
 }
 assert.ok(condition(),s.route.key+' #'+s.idx+' '+s.state+' '+s.s)
}
test('manual controller traverses every notch; independent release stops at neutral',()=>{
 const s=drive();s.assist=false;s.command(4);
 for(let n=3;n>=-7;n--){
    s.stepNotch(-1);assert.equal(s.request,n)
 }
 s.stepNotch(-1);assert.equal(s.request,-7);
 s.easeNotch(1);assert.equal(s.request,-7);
 for(let n=6;n>=0;n--){
    s.easeNotch(-1);assert.equal(s.request,n===0?0:-n)
 }
 s.easeNotch(-1);assert.equal(s.request,0);
 s.command(-7);
 for(let n=-6;n<=4;n++){
    s.stepNotch(1);assert.equal(s.request,n)
 }
 s.easeNotch(-1);assert.equal(s.request,4);
 for(let n=3;n>=0;n--){
    s.easeNotch(1);assert.equal(s.request,n)
 }
 s.easeNotch(1);assert.equal(s.request,0);
 s.command(-8);s.stepNotch(1);s.easeNotch(-1);assert.equal(s.request,-8);
 s.command(0);s.stepNotch(1);assert.equal(s.request,1)
});
test('the cab shows the signed measured error through closing and retains error before recovery',()=>{
 for(const [diff,num,dir] of [[-.154,'−15','미달'],[-.001,'0','정위치'],[0,'0','정위치'],[.505,'+51','초과']]){
   const s=drive();assert.equal(stopReading(s),null);
   s.assist=false;s.command(1);s.s=s.target.s+diff;s.command(0);s.tick(.02);
   for(const phase of ['aligned','opening','dwell','closing','ready']){
      assert.equal(s.state,phase);
      const a=stopReading(s);assert.equal(a.number,num);assert.equal(a.side,dir);assert.equal(a.unit,'cm');
      if(phase==='aligned'||phase==='dwell')s.door();
      else if(phase!=='ready')until(s,()=>s.state!==phase,10);
      if(s.state==='dwell')until(s,()=>s.timer>3,6)
   }
   s.command(1);assert.equal(stopReading(s),null)
 }
 const s=drive();s.assist=false;s.command(1);s.command(0);s.s=s.target.s-7.38;s.tick(.25);s.tick(.25);s.tick(.25);
 assert.equal(stopReading(s).number,'−7.38');
 s.s=s.target.s+5.14;s.tick(.02);assert.equal(s.state,'missed');s.door();
 assert.deepEqual(stopReading(s),{cm:514,unit:'m',number:'+5.14',side:'초과',caption:'복구 전 오차'})
});
test('nonstop skips intermediate stops only; no penalty, announcement or door commands at a pass',()=>{
 for(const r of routes){
   const s=drive(r);s.nonstop=true;
   let opened=0,calls=0;
   s.events=e=>{
     if(e==='open')opened++;
     if(e==='announce')calls++;
     if(e==='pass'){
       assert.ok(s.v>5);assert.equal(s.open,0);assert.equal(s.stopsMade.length,0);
       assert.equal(calls,0);assert.equal(opened,0)
       assert.match(s.callInfo(s.here).pass,/통과$/);
       if(s.idx<s.finishIndex)assert.equal(s.callInfo(s.target).pass,'무정차 통과')
     }
   };
   s.setAuto(true);until(s,()=>s.complete,4500);
   assert.equal(s.passed,r.stations.length-2);assert.equal(opened,1);assert.equal(calls,1);
   assert.equal(s.stopsMade.length,1);assert.ok(Math.abs(s.stopsMade[0].cm)<12)
 }
});
test('a manual through train retains speed and control; late changes wait for the next approach',()=>{
 const s=drive();s.nonstop=true;s.assist=false;s.command(2);s.s=s.target.s-2;s.v=12;
 s.tick(.01);s.nonstop=false;assert.equal(s.willPass,true);assert.equal(stopReading(s),null);
 s.door();s.tick(.1);assert.equal(s.idx,2);assert.equal(s.open,0);assert.equal(s.request,2);assert.equal(s.willPass,false);
 s.s=s.target.s-415;s.tick(.01);s.nonstop=true;assert.equal(s.willPass,false)
});
test('continuous service preserves the clock and hands off to the correct loop or return branch',()=>{
 for(const [from,to] of [[0,1],[1,1],[2,2],[3,4],[4,3],[5,6],[6,5]]){
   for(const nonstop of [false,true]){
     const r=routes[from],s=drive(r);s.reset(r.stations.length-2);
     s.continuous=true;s.nonstop=nonstop;
     const terminal=s.target.id,canPass=nonstop&&from<=2;
     let opens=0;
     s.events=e=>{if(e==='open')opens++;assert.notEqual(e,'complete')};
     s.setAuto(true);
     until(s,()=>s.connections===1,260);
     assert.equal(s.here.id,terminal);assert.equal(s.route,routes[to]);assert.equal(s.auto,true);
     assert.equal(s.state,'run');assert.equal(s.rate,4);assert.equal(opens,canPass?0:1);
     assert.ok(s.due>s.time);assert.ok(s.time>stamp(r.stations.at(-2).departure));
     assert.ok(canPass?s.v>10:s.v<1);assert.equal(s.stopsMade.length,0);
     if(!canPass){
        until(s,()=>s.waiting,nonstop?600:260);
        assert.equal(s.idx,nonstop?s.finishIndex:s.startIndex+1);
        assert.ok(Math.abs(s.stopsMade[0].cm)<=10)
     }
   }
 }
});
test('the door preview makes one requested stop and preserves the through service',()=>{
 for(const m of [1798.8,2798.8,3998.8]){
   const s=drive();s.nonstop=true;s.continuous=true;
   s.useRoute(short,m,false,true);
   assert.ok(!s.willPass&&s.auto);
   const station=s.idx;
   until(s,()=>s.state==='dwell');
   assert.equal(s.stopsMade.length,1);assert.equal(s.stopsMade[0].index,station);
   until(s,()=>s.idx!==station);
   assert.ok(s.willPass&&s.nonstop&&s.auto&&s.continuous)
 }
});
test('Korean daylight uses UTC+9 and shorter winter days independently of simulation time',()=>{
 const kst=(month,hour)=>seoulLight(Date.UTC(2026,month-1,21,hour-9));
 assert.equal(kst(12,0).hour,0);assert.equal(kst(6,12).hour,12);
 for(const month of [3,6,9,12]){
    assert.equal(kst(month,0).dayLight,0);assert.equal(kst(month,12).dayLight,1);
    assert.equal(kst(month,22).dayLight,0)
 }
 assert.ok(kst(6,19).dayLight>kst(12,19).dayLight);
 assert.ok(kst(3,6).twilight>0);
});
test('loop through midnight does not accumulate old stops or suspend the automatic driver',()=>{
 const s=drive(routes[2]);s.nonstop=s.continuous=true;
 s.time=stamp('23:57:00');s.setAuto(true);until(s,()=>s.connections===2,5500);
 assert.equal(s.passed,86);assert.equal(s.time>86400,true);assert.equal(s.route,routes[2]);
 assert.equal(s.passTimes.size,0);assert.equal(s.stopsMade.length,0);
 s.nonstop=false;s.continuous=false;
 until(s,()=>s.waiting,220);assert.equal(s.idx,1);assert.equal(s.stopsMade.length,1);
 assert.equal(s.stopsMade[0].due,s.due);
 assert.equal(s.callInfo(s.target).arrival.startsWith('0'),true)
});
test('manual continuous service still interlocks the doors and waits for the next departure',()=>{
 const s=drive();s.continuous=true;s.reset(3);s.assist=false;s.command(1);
 s.s=s.target.s;s.command(0);s.tick(.02);s.door();
 until(s,()=>s.state==='dwell'&&s.timer>=3,15);s.door();until(s,()=>s.state==='ready',8);
 assert.equal(s.route,routes[1]);assert.equal(s.here.id,218);assert.equal(s.target.id,219);
 assert.equal(s.v,0);assert.equal(s.open,0);s.stepNotch(1);assert.equal(s.state,'run')
});
