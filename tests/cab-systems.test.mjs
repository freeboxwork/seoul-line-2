import test from 'node:test';
import assert from 'node:assert/strict';
import {Run} from '../drive/src/sim.js';
import {locked} from '../drive/src/lever.js';
import {carPitch} from '../drive/src/consist.js';
import route from '../drive/data/route.json' with {type:'json'};
import network from '../drive/data/network.json' with {type:'json'};

function train(random=.78,line=route){
 const events=[];
 const s=new Run(line,name=>events.push(name));
 s.cab.random=()=>random;
 return {s,cab:s.cab,events}
}
function tick(s,count){for(let n=0;n<count;n++)s.tick(.05)}

test('normal start is immediately drivable, with independent lighting and a momentary horn',()=>{
 const {s,cab,events}=train();
 assert.ok(cab.ready&&cab.lights&&!cab.horn);
 cab.toggleLights();assert.ok(!cab.lights&&cab.ready);
 cab.setHorn(true);cab.setHorn(true);tick(s,60);
 assert.ok(cab.horn);cab.setHorn(false);cab.setHorn(false);
 assert.deepEqual(events.slice(1),['headlights','hornOn','hornOff']);
 s.stepNotch(1);tick(s,40);assert.ok(s.v>0);
 cab.togglePower();assert.equal(events.at(-1),'powerLocked');
 assert.ok(cab.ready&&!cab.lights);assert.equal(s.request,1);
 s.reset();s.setAuto();assert.ok(s.auto&&s.state==='run')
});

test('manual boot is independent of rate and timetable, and cannot queue a departure',()=>{
 for(const rate of [1,2,4]){
   const {s,cab,events}=train();
   s.rate=rate;cab.configure(true);
   const check=()=>{
     assert.ok(!cab.ready&&!cab.lights&&!cab.horn&&locked(s));
     s.setAuto();s.command(2);s.stepNotch(1);s.depart();s.door();
     cab.toggleLights();cab.setHorn(true);
     assert.ok(!s.auto&&!s.request&&!s.v&&!s.open&&!cab.horn&&!cab.lights);
     assert.equal(s.state,'ready');assert.equal(s.time,s.startTime)
   };
   check();cab.togglePower();tick(s,16);check();
   assert.ok(Math.abs(cab.progress-.5)<.0001);
   s.paused=true;tick(s,120);cab.togglePower();s.paused=false;check();
   tick(s,15);check();tick(s,1);
   assert.ok(!locked(s)&&cab.lights&&cab.ready);
   assert.deepEqual(events,['reset','startup','powerOn']);
   assert.equal(s.state,'ready');assert.equal(s.elapsed,0);
   s.setAuto();tick(s,40);assert.ok(s.v>0);
   s.reset(1);assert.equal(cab.power,'off');s.startAt(636);
   assert.ok(cab.ready&&s.preview&&s.auto&&s.v>0);
   s.reset(2);assert.equal(cab.power,'off');cab.configure(false);
   assert.ok(cab.ready)
 }
});

test('power changes never interrupt braking, an active service or passenger boarding',()=>{
 const {s,cab,events}=train();
 for(const notch of [-1,-8]){
   s.command(notch);cab.togglePower();
   assert.equal(events.at(-1),'powerLocked');assert.equal(s.request,notch)
 }
 s.command(0);cab.setHorn(true);cab.togglePower();
 assert.deepEqual(events.slice(-2),['hornOff','powerOff']);
 assert.ok(!cab.horn&&!cab.lights&&!cab.ready);
 s.reset();s.command(1);s.command(0);cab.configure(true);
 assert.ok(cab.ready);cab.togglePower();assert.equal(events.at(-1),'powerLocked');
 s.s=s.target.s;s.arrive();s.door();tick(s,37);
 assert.equal(s.open,1);cab.togglePower();assert.ok(cab.ready);
 tick(s,320);assert.equal(s.state,'ready');cab.togglePower();assert.ok(!cab.ready)
});

test('at every speed the beam dips until the last car clears, even with greetings off',()=>{
 for(const rate of [1,2,4]){
   const {s,cab,events}=train(.1);
   assert.equal(cab.hornGreetings,false);assert.equal(cab.beam,'high');
   s.startAt(636);s.rate=rate;
   assert.equal(cab.beam,'auto');
   cab.setHorn(true);cab.setHorn(false);
   let alongside=false;
   for(let n=0;n<360&&s.otherDistance>=-10*carPitch;n++){
     assert.equal(cab.beam,'auto');assert.equal(cab.selectedBeam,'high');
     if(s.otherDistance<0)alongside=true;
     s.tick(.05)
   }
   assert.ok(alongside);assert.equal(cab.beam,'high');
   assert.ok(events.includes('hornOn')&&events.includes('hornOff'));
   assert.ok(!events.some(x=>/greeting/i.test(x)));assert.equal(cab.meeting,null)
 }
});

test('dipping follows each consist length, overlapping traffic and driver choices',()=>{
 for(const line of network.services){
   const {s,cab}=train(.1,line);
   const traffic=[{number:1,distance:316,speed:0}];
   Object.defineProperty(s,'passing',{get:()=>traffic});
   const lead=traffic[0],tail=-line.cars*carPitch;
   assert.equal(cab.beam,'high');
   lead.distance=315;assert.equal(cab.beam,'auto');
   lead.distance=tail+.01;assert.equal(cab.beam,'auto');
   lead.distance=tail-.01;assert.equal(cab.beam,'high');
   lead.distance=-2;traffic.push({number:2,distance:200,speed:16});
   lead.distance=tail-1;assert.equal(cab.beam,'auto');
   cab.toggleLights();assert.equal(cab.beam,'off');
   traffic.pop();assert.equal(cab.beam,'off');
   cab.toggleLights();assert.equal(cab.beam,'low');
   lead.distance=12;assert.equal(cab.beam,'low');
   lead.distance=tail-2;assert.equal(cab.beam,'low');
   cab.toggleLights();assert.equal(cab.beam,'high')
 }
});

test('an opted-in driver gets only one answer from repeated horn presses at any speed',()=>{
 for(const rate of [1,2,4]){
   const {s,cab,events}=train();cab.setHornGreetings(true);s.startAt(636);s.rate=rate;
   cab.setHorn(true);cab.setHorn(false);cab.setHorn(true);cab.setHorn(false);
   for(let n=0;n<40&&!cab.greeting;n++)s.tick(.05);
   assert.ok(cab.greeting.reply);assert.equal(cab.greeting.number,2373);
   assert.equal(cab.beam,'auto');tick(s,174);
   assert.equal(events.filter(x=>x==='greeting').length,1);
   assert.ok(!cab.greeting&&!cab.horn)
 }
});

test('an approaching driver can greet first, receive a reply and avoid a reply loop',()=>{
 const {s,cab,events}=train(.1);cab.setHornGreetings(true);s.startAt(636);
 for(let n=0;n<100&&!cab.greeting;n++)s.tick(.05);
 assert.equal(cab.greeting.reply,false);
 cab.setHorn(true);cab.setHorn(false);cab.setHorn(true);cab.setHorn(false);
 tick(s,120);
 assert.equal(events.filter(x=>x==='returnedGreeting').length,1);
 assert.equal(events.filter(x=>x==='greeting').length,1);
 assert.equal(cab.meeting,null)
});

test('stopping and restarting the same approaching train does not repeat a greeting',()=>{
 const {s,cab,events}=train(.1);cab.setHornGreetings(true);s.startAt(636);
 const t={number:2373,distance:100,speed:13};
 Object.defineProperty(s,'passing',{get:()=>[t]});
 cab.tick(.05);assert.ok(cab.greeting);
 t.speed=0;cab.tick(.05);assert.equal(cab.greeting,null);
 t.speed=10;cab.tick(.05);cab.setHorn(true);cab.setHorn(false);
 assert.equal(events.filter(e=>e==='greeting').length,1);
 t.distance=-1;cab.tick(.05);assert.equal(cab.meeting,null);
 t.distance=100;cab.tick(.05);
 assert.equal(events.filter(e=>e==='greeting').length,2)
});

test('light changes never send or acknowledge a greeting and cannot force high beams near another train',()=>{
 const {s,cab,events}=train(.6);cab.setHornGreetings(true);s.startAt(636);
 for(const expected of ['off','low','auto','off','low','auto']){
   cab.toggleLights();tick(s,3);assert.equal(cab.beam,expected)
 }
 tick(s,30);assert.ok(!cab.meeting.answered);
 assert.ok(!events.includes('greeting')&&!events.includes('returnedGreeting'));
 cab.random=()=>.1;s.startAt(636);
 for(let n=0;n<100&&!cab.greeting;n++)s.tick(.05);
 assert.ok(cab.meeting.spoke);
 cab.toggleLights();cab.toggleLights();cab.toggleLights();tick(s,3);
 assert.ok(!cab.meeting.answered&&!events.includes('returnedGreeting'))
});

test('disabling greetings cancels pending replies, pause holds them, and reset clears them',()=>{
 const {s,cab,events}=train(.46);
 s.startAt(636);cab.setHornGreetings(true);
 cab.setHorn(true);cab.setHorn(false);tick(s,3);assert.ok(cab.meeting.delay>0);
 cab.setHornGreetings(false);tick(s,25);
 assert.ok(!cab.meeting&&!events.includes('greeting'));
 assert.equal(cab.beam,'auto');
 cab.setHornGreetings(true);cab.setHorn(true);cab.setHorn(false);s.paused=true;
 tick(s,80);assert.equal(events.includes('greeting'),false);
 s.paused=false;tick(s,16);assert.ok(cab.greeting.reply);
 s.reset();assert.ok(!cab.meeting&&!cab.greeting);
 s.startAt(636);cab.setHorn(true);s.reset();tick(s,28);
 assert.equal(events.filter(e=>e==='greeting').length,1);
 assert.ok(!cab.horn)
});

test('live mainline traffic only answers when a moving cab is actually approaching',()=>{
 const {s,cab,events}=train(.4,network.services[0]);
 cab.setHornGreetings(true);
 s.command(1);s.s=660;s.time=68093.811;
 const t=s.passing[0];assert.equal(t.number,2367);assert.ok(t.speed>.5);
 cab.setHorn(true);cab.setHorn(false);tick(s,17);
 assert.equal(cab.greeting.number,t.number);assert.ok(cab.greeting.reply);
 s.s=t.front+100;tick(s,3);assert.equal(cab.meeting,null);
 cab.setHorn(true);tick(s,20);assert.equal(events.filter(e=>e==='greeting').length,1)
});
