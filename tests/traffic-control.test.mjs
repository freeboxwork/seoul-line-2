import test from 'node:test';
import assert from 'node:assert/strict';
import short from '../drive/data/route.json' with {type:'json'};
import network from '../drive/data/network.json' with {type:'json'};
import {Run,stamp} from '../drive/src/sim.js';
import {gameTimetable} from '../drive/src/timetable.js';
import {sampleTrip,serviceLanes,signalPosts,signalReading,calls} from '../drive/src/dispatch.js';
import {atTime} from '../drive/src/traffic.js';
import {predictArrival} from '../drive/src/arrival.js';
import {carPitch,eyeSetback} from '../drive/src/consist.js';
import {diagramPoint,timetableLine} from '../drive/src/control-map.js';

const routes=[short,...network.services.map(gameTimetable)];
const lanes=serviceLanes(routes);
const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
function train(route=short){
 const s=new Run(route,undefined,routes);
 s.setDispatch(true);
 s.rate=4;return s
}
function advance(s,when,limit=330){
 while(!when()&&limit-->0){
   const time=s.time;
   s.tick(.25);
   assert.ok(s.time>=time&&s.v>=0);
   assert.ok(!s.dispatch||s.dispatch.rear-s.s>=75);
   assert.notEqual(s.state,'missed')
 }
 assert.ok(when(),s.state+' '+s.s+' / '+s.time)
}
function practice(){
 const s=train();s.startAt(783);s.dispatch.previewDelay();return s
}
test('control is opt-in, reversible and leaves the original bridge meet and timetable intact',()=>{
 const s=new Run(short,undefined,routes);
 const before=s.passing,deadline=s.due;
 assert.equal(s.dispatch,null);
 assert.equal(before[0].distance,1570);
 s.setDispatch(true);
 assert.equal(s.dispatch.lanes.length,6);
 assert.notEqual(before[0].distance,s.passing[0].distance);
 assert.ok(!s.dispatch.network().some(t=>t.number===short.train));
 s.setDispatch(false);
 assert.deepEqual(s.passing,before);
 assert.equal(s.allowed,s.limit);
 assert.equal(s.due,deadline);
 s.setAuto(true);s.tick(.25);
 assert.ok(predictArrival(s))
});
test('every public weekday call and both tracks use the same metres, clock and interstation movement',()=>{
 const stations=new Set();
 let trips=0,pins=0,shortTurns=0;
 for(const lane of lanes){
   const {route}=lane,st=route.stations;
   const peer=routes.find(r=>r.opposing?.includes(lane.trips[0].row));
   let last=-Infinity;
   for(const trip of lane.trips){
     const {row,start,end}=trip;
     assert.ok(last<=row[2]);last=row[2];
     assert.equal(sampleTrip(trip,row[2]-31),null);
     assert.equal(sampleTrip(trip,row.at(-1)+31),null);
     if(start>0||end!==st.length-1)shortTurns++;
     trips++;
     for(let i=start;i<=end;i++){
        const pin=2+2*(i-start);
        for(const at of [row[pin],row[pin+1]]){
          const t=sampleTrip(trip,at);
          near(t.s,st[i].s);near(t.speed,0);
          assert.equal(t.index,i);
          const [x,y,angle]=diagramPoint(route,i,t.s);
          assert.ok(x>0&&x<1160&&y>0&&y<662&&Number.isFinite(angle));
          stations.add(st[i].id)
        }
        if(i>start){
          const time=(row[pin-1]+row[pin])/2;
          const t=sampleTrip(trip,time),other=atTime(peer,row,time);
          assert.ok(t.s>st[i-1].s&&t.s<st[i].s);
          near(t.s+other.front+2*peer.lead+eyeSetback,st.at(-1).s);
          near(t.speed,other.speed);
          assert.equal(t.label,other.label)
        }
        pins++
     }
   }
 }
 assert.ok(shortTurns>0);
 assert.deepEqual([stations.size,trips,pins],[51,306,7516])
});
test('oncoming cabs visible at the Seongsu loop boundary remain on the diagram',()=>{
 for(const route of routes.slice(1,3)){
   const s=train(route),st=route.stations.at(-1);
   s.s=st.s;
   for(let t=stamp(st.arrival)-90;t<stamp(st.arrival)+60;t+=4){
     s.time=t;
     const active=s.dispatch.network();
     const keys=active.map(x=>x.route.key+'/'+x.number);
     assert.equal(new Set(keys).size,keys.length);
     for(const cab of s.passing){
       const t=active.find(t=>t.number===cab.number&&t.route!==route);
       assert.ok(t&&t.s>=0&&t.s<=st.s);near(t.speed,cab.speed)
     }
   }
 }
});
test('practice holds the real preceding service, protects the mast and compensates the controlled delay',()=>{
 const s=practice(),d=s.dispatch;
 assert.equal(d.leader.number,2390);
 near(d.leader.s-d.origin,1800);
 assert.equal(timetableLine(d.leader,d,true),'출발 시각 18:57:30 → 19:01:49');
 assert.equal(d.aspect,'caution');
 assert.equal(s.allowed,45);
 assert.equal(predictArrival(s),null);
 assert.ok(signalPosts(short).some(p=>p.s===d.mast&&p.stop===d.stopAt));
 advance(s,()=>d.aspect==='stop');
 assert.equal(d.current.kind,'stop');
 assert.ok(d.remaining<=230&&d.remaining>180);
 assert.ok(d.lights[0]<d.mast&&d.lights[1]>d.mast);
 advance(s,()=>d.held&&d.current.kind==='hold');
 assert.equal(s.v,0);assert.ok(s.s<d.mast&&s.s<=d.stopAt);
 assert.equal(signalReading(d).label,'정지 대기');
 const snapshot=[s.s,s.time,d.time,d.current,d.rear];
 s.paused=true;s.tick(.25);s.paused=false;
 assert.deepEqual([s.s,s.time,d.time,d.current,d.rear],snapshot);
 advance(s,()=>d.current.kind==='depart');
 assert.ok(!d.held&&d.aspect!=='stop');
 assert.ok(d.leader.s>d.origin+1800);
 assert.deepEqual(d.log.map(m=>m.kind),['depart','hold','stop','caution']);
 for(const m of d.log)assert.equal(m.text,calls[m.kind].text);
 advance(s,()=>s.waiting);
 const first=s.stopsMade[0];
 assert.ok(first.controlSeconds>50);
 assert.equal(first.late,0);
 assert.equal(first.due,stamp(s.target.arrival)+first.controlSeconds);
 assert.ok(Math.abs(first.error)<.2);
 advance(s,()=>d.current.kind==='clear');
 assert.ok(d.log.length<=6&&predictArrival(s))
});
test('manual driving stops at red with assist off, keeps EB and requires a fresh departure command',()=>{
 const s=practice(),d=s.dispatch;s.assist=false;s.command(4);
 advance(s,()=>d.held&&d.current.kind==='hold');
 assert.equal(s.request,0);
 const at=s.s;
 s.command(4);s.tick(.25);
 assert.equal(s.s,at);assert.equal(s.request,0);
 advance(s,()=>d.current.kind==='depart');
 const credit=s.controlDelay;
 for(let i=0;i<8;i++)s.tick(.25);
 near(s.s,at);near(s.controlDelay,credit);
 s.command(1);s.tick(.25);assert.ok(s.v>0);
 s.command(-8);s.tick(.25);assert.equal(s.request,-8);assert.equal(s.notch,-8);
 s.setDispatch(false);s.tick(.25);
 assert.equal(s.notch,-8);assert.equal(s.allowed,s.limit)
});
test('a station departure is interlocked until the next short block has cleared',()=>{
 const s=train(),d=s.dispatch;
 const trip=d.lane.trips.find(t=>t.number===2390);
 const i=d.route.stations.findIndex(st=>st.id===214);
 let t=trip.row[3+2*(i-trip.start)];
 while(sampleTrip(trip,t).s-d.origin<301)t+=.05;
 d.training={number:trip.number,release:s.time+17,departure:t};
 d.updateFleet(true);d.refresh();
 s.setAuto(true);
 assert.equal(s.state,'ready');assert.equal(d.current.kind,'hold');
 for(let i=0;i<18;i++)s.tick(.25);
 assert.equal(s.s,0);assert.equal(s.v,0);
 assert.equal(s.departureDelay,18);
 advance(s,()=>s.state==='run');
 assert.equal(d.current.kind,'depart');assert.notEqual(d.aspect,'stop');
 assert.equal(s.due,stamp(s.target.arrival)+s.departureDelay);
 advance(s,()=>s.waiting);
 assert.ok(s.stopsMade[0].controlSeconds>=s.departureDelay);
 assert.ok(s.stopsMade[0].late<=1)
});
test('delayed followers form a queue and cannot reappear ahead of a stationary driver',()=>{
 const s=train(),d=s.dispatch;
 const spacing=10*carPitch+75;
 for(let i=0;i<800;i++){
   s.time++;d.tick();
   let front=d.origin+s.s;
   for(const t of d.trains.filter(t=>d.behind.has(t.number)).sort((a,b)=>b.s-a.s)){
     assert.ok(front-t.s>=spacing-.0001);
     front=t.s
   }
 }
 assert.ok(d.delays.size>=3);
 assert.ok(d.leader&&!d.behind.has(d.leader.number))
});
test('free drive and turning off control during a hold never lock the driver in place',()=>{
 const s=practice();s.freeDrive=true;
 advance(s,()=>s.dispatch.held);
 assert.equal(s.due,null);
 s.setDispatch(false);s.tick(.25);
 assert.ok(s.v>0&&s.auto);
 advance(s,()=>s.waiting);
 assert.equal(s.stopsMade[0].late,null);
 assert.equal(s.stopsMade[0].controlSeconds,0)
});
test('fourfold-speed express leaves room for each spoken instruction through a full outer circle',()=>{
 const s=train(routes[2]);
 s.nonstop=true;
 let stops=0,holds=0,departures=0;
 s.events=kind=>{
   if(kind!=='radio')return;
   const [m,prev]=s.dispatch.log;
   if(prev)assert.ok((m.at-prev.at)/s.rate>=prev.duration,
       prev.kind+' / '+m.kind+' at '+m.at);
   if(m.kind==='stop')stops++;
   if(m.kind==='hold')holds++;
   if(m.kind==='depart'){
     departures++;
     assert.notEqual(s.dispatch.aspect,'stop')
   }
 };
 s.setAuto(true);
 advance(s,()=>s.complete,6000);
 assert.ok(stops>0&&holds>0&&departures>holds);
 assert.equal(s.passed,42)
});
test('each loop and branch can complete with traffic, and a continuous route keeps the dispatch clock',()=>{
 for(const route of routes){
   const s=train(route);
   s.setAuto(true);
   advance(s,()=>s.complete,6000);
   assert.equal(s.stopsMade.length,s.finishIndex);
   assert.ok(s.stopsMade.every(o=>Math.abs(o.late)<=2&&Math.abs(o.error)<.2));
   assert.ok(s.dispatch.log.length<=6)
 }
 const s=train(routes[3]);s.continuous=true;s.nonstop=true;s.setAuto(true);
 advance(s,()=>s.connections>0,630);
 assert.equal(s.dispatch.route.key,'sinseol');
 assert.equal(s.dispatch.time,s.time);
 assert.ok(s.auto&&s.passed>=3)
});
