import assert from 'node:assert/strict';
import test from 'node:test';
import network from '../drive/data/network.json' with {type:'json'};
import short from '../drive/data/route.json' with {type:'json'};
import streets from '../drive/data/streets.json' with {type:'json'};
import speech from '../assets/drive/speech/announcements.json' with {type:'json'};
import {Run,stamp} from '../drive/src/sim.js';
import {connectingTrip,connections} from '../drive/src/services.js';
import {mapAlignment} from '../drive/src/line-map.js';
import {mapCalls} from '../drive/src/stop-search.js';
import {noticeLength,stationCue} from '../drive/src/audio.js';

import {gameTimetable} from '../drive/src/timetable.js';
const routes=[short,...network.services.map(gameTimetable)];
const end=(run)=>{
  run.setAuto(true);
  for(let i=0;i<12000&&!run.complete;i++)run.tick(.25);
  assert.ok(run.complete);
  assert.equal(run.target,run.stops[run.finishIndex])
};
function continueAt(run){
  const next=connectingTrip(routes,run);
  assert.ok(next);
  assert.equal(next.from.id,run.target.id);
  run.useRoute(routes[next.service],next.from.s,next.short);
  assert.equal(run.here,next.from);
  assert.equal(run.stops[run.finishIndex],next.to);
  assert.equal(run.time,stamp(next.from.departure));
  assert.equal(run.stopsMade.length,0);
  assert.equal(run.total,0);
  assert.equal(run.open,0);
  assert.equal(run.state,'ready');
  return next
}

test('four-stop sections continue through Gangnam, around Seongsu and back to Gangbyeon',()=>{
 const run=new Run(short);
 run.rate=4;run.realDwell=true;
 const visited=[];
 for(let trip=0;trip<11;trip++){
   const first=run.startIndex,final=run.finishIndex;
   const legs=run.stops.slice(first,final+1);
   assert.equal(run.firstDisplayed,Math.max(0,final-4));
   assert.equal(legs.length,5);
   if(trip===1){
     assert.deepEqual(legs.map(o=>o.name),['종합운동장','삼성','선릉','역삼','강남']);
     assert.equal(run.time,stamp('19:08:55'));
   }
   const model=mapAlignment(streets.axis,run.route);
   const course=model.fromStop(first,final);
   assert.deepEqual(course[0],model.locate(legs[0].s));
   assert.deepEqual(course.at(-1),model.locate(legs.at(-1).s));
   assert.deepEqual(new Set(mapCalls(run).keys()),new Set(legs.map(o=>o.id)));
   end(run);
   assert.deepEqual(run.stopsMade.map(o=>o.id),legs.slice(1).map(o=>o.id));
   assert.equal(run.firstDisplayed,first);
   visited.push(...run.stopsMade.map(o=>o.id));
   const next=continueAt(run);
   assert.equal(next.service,1);
   assert.equal(run.rate,4);
   assert.ok(next.short&&run.realDwell);
 }
 assert.equal(new Set(visited.slice(0,43)).size,43);
 assert.equal(visited[42],214);
 assert.equal(visited[43],215)
});
test('a staged lap finishes at the published terminus, and a replay retains its end',()=>{
 const run=new Run(routes[1]);
 run.rate=4;
 run.useRoute(routes[1],routes[1].stations[40].s,true);
 end(run);
 assert.equal(run.stopsMade.length,3);
 assert.equal(run.target.id,211);
 const leg=continueAt(run);
 assert.equal(run.startIndex,0);
 assert.equal(run.finishIndex,4);
 end(run);
 run.useRoute(routes[leg.service],leg.from.s,leg.short);
 assert.equal(run.finishIndex,4);
 assert.equal(run.startIndex,0);
 run.useRoute(routes[1]);
 assert.equal(run.finishIndex,43);
 assert.equal(run.shortTrip,false)
});
test('a loop retains direction and both branch returns use the connecting departure',()=>{
 const run=new Run(short);
 for(const [from,to] of [[1,1],[2,2],[3,4],[4,3],[5,6],[6,5]]){
   run.useRoute(routes[from],routes[from].stations.at(-2).s);
   run.rate=4;
   end(run);
   const leg=continueAt(run);
   assert.equal(leg.service,to);
   assert.equal(leg.short,false);
   assert.equal(run.finishIndex,routes[to].stations.length-1);
   assert.equal(run.startIndex,0);
   assert.equal(run.target,routes[to].stations[1])
 }
});
for(const freeDrive of [false,true])test((freeDrive?'free':'scheduled')+' drive: all 106 approaches finish the correct PA sentences at 1×, 2× and 4×',()=>{
 let count=0;
 const heard=new Set();
 for(const route of routes){
   const run=new Run(route);
   run.freeDrive=freeDrive;
   run.rate=4;
   let from=null;
   run.events=e=>{
     if(e==='announce')from=run.elapsed;
     if(e!=='arrival'&&e!=='dwell')return;
     const id=String(run.target.pa||run.target.id);
     assert.notEqual(from,null);
     if(e==='dwell'){heard.add(id);count++}
     assert.equal(speech.clips[id]?.station,run.target.name);
     assert.equal(speech.clips[id].side,run.target.side===-1?'왼쪽':'오른쪽');
     const clip=speech.clips[id];
     for(const rate of [1,2,4]){
       const cue=stationCue(run.target,run.route,rate);
       assert.equal(cue.offset,clip.transfer?2:0,id);
       assert.equal(!!clip.transfer,connections(run.target,run.route).length>0,id);
       assert.ok(cue.duration>cue.lead&&cue.offset+cue.duration<=(clip.transfer?20:2));
       for(const language of ['standard','all','ko','en']){
         const duration=noticeLength({duration:clip.seconds},id,rate,language);
         const full=language==='all'||language==='standard'&&clip.major;
         assert.equal(duration,rate===4?clip.cues.short:language==='ko'?clip.cues.ko:
           rate===1&&full?clip.seconds:clip.cues.en);
         const headroom=(run.elapsed-from)/rate-.011-cue.lead-duration;
         assert.ok(headroom>(e==='arrival'?.35:.85),route.key+' '+id+' '+e+' @ '+rate)
       }
     }
     if(e==='dwell')from=null
   };
   end(run)
 }
 assert.equal(count,106);
 assert.equal(heard.size,53);
 assert.equal([...heard].filter(id=>speech.clips[id].major).length,12);
 assert.deepEqual(speech.voices,{ko:'Hayoon',en:'F1',ja:'F2'});
 for(const id of heard){
   const call=speech.clips[id],c=call.cues;
   assert.match(call.english,call.side==='왼쪽'?/on your left/:/on your right/);
   assert.match(call.chinese,/^前方到站是/);
   assert.match(call.japanese,/駅です。$/);
   assert.ok(c.short<=c.ko&&c.ko<c.en&&c.en<c.zh&&c.zh<call.seconds)
 }
 assert.ok(speech.clips.close.seconds<1.55)
});

test('scene shortcuts replay only a just-missed approach and never a passed station',()=>{
 for(const [metres,nonstop,board,want] of [
    [636,false,false,[215]],[2226,false,false,[216]],[2560,false,false,[]],
    [2798.8,false,true,[]],[2226,true,false,[]],[636,true,false,[]]
 ]){
   const run=new Run(short),heard=[];
   run.nonstop=nonstop;
   run.events=e=>{if(e==='announce')heard.push(run.target.id)};
   run.startAt(metres,false,board);
   const idx=run.idx;
   for(let i=0;i<800&&run.state==='run'&&run.idx===idx;i++)run.tick(.25);
   assert.deepEqual(heard,want,[metres,nonstop,board].join(' '))
 }
});
