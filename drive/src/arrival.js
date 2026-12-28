import {Run,brakeGoal} from './sim.js';
import {lineLimit,speedZones} from './services.js';
import {onTimeSeconds} from './evaluation.js';

// Hold the measured speed, slowing for lower limits and for the stop.
// Work backwards from rest so a braking curve can span a zone boundary.
// Distances are metres and speeds are m/s throughout the calculation.
function cruiseTime(s){
 const zones=speedZones(s.route),speed=Math.min(s.v,s.limit/3.6);
 let end=s.target.s,exit=0,seconds=0;
 for(let i=zones.length-1;i>=0&&end>s.s;i--){
   const start=Math.max(s.s,i?zones[i-1].end:0);
   if(start>=end)continue;
   const distance=end-start;
   const cap=Math.min(speed,zones[i].kph/3.6);
   exit=Math.min(exit,cap);
   const entry=Math.min(cap,Math.sqrt(exit*exit+2*brakeGoal*distance));
   const braking=(entry*entry-exit*exit)/(2*brakeGoal);
   seconds+=(distance-braking)/entry+(entry-exit)/brakeGoal;
   end=start;exit=entry
 }
 // Already inside the normal braking curve. Use the actual approach
 // speed instead of pretending the train has slowed instantaneously.
 if(s.v*s.v>2*brakeGoal*s.left)return 2*s.left/s.v;
 return seconds
}

// A powered automatic departure cannot be extrapolated at its initial
// speed. Run the same driver against a separate train, with no event
// listeners, no shared trip history and no writes to the player's train.
function automaticTime(s){
 const probe=new Run(s.route);
 Object.assign(probe,{state:'run',auto:true,passLocked:false,idx:s.idx,
   s:s.s,v:s.v,accel:s.accel,thisTrip:s.thisTrip,time:s.time,scheduleOffset:s.scheduleOffset});
 // The longest scheduled leg takes 160 seconds. Bound the look-ahead
 // even if a future route or a failed stop never reaches the marker.
 while(probe.state==='run'&&probe.time-s.time<240){
   probe.integrate(probe.left<5?.04:.125)
 }
 return probe.waiting?probe.time-s.time:null
}

export function arrivalStatus(delta){
 return Math.abs(delta)<=onTimeSeconds?'onTime':delta<0?'early':'late'
}

function guidance(s,status){
 if(s.auto)return s.assisting?'자동 제동 중':'자동 운전 중';
 if(s.kph>=s.limit+.5)return '제한 속도까지 감속';
 if(s.assisting)return '정차 보조 작동 중';
 if(s.left<=Math.max(25,s.stoppingDistance+15))return '정차 위치 확인';
 if(s.request<0)return '제동 중';
 const next=speedZones(s.route).find(z=>z.end>s.s);
 if(next.end<s.target.s){
   const limit=lineLimit(s.route,next.end);
   const braking=Math.max(0,s.v*s.v-(limit/3.6)**2)/(2*brakeGoal);
   if(limit<s.limit&&next.end-s.s<=braking+3*s.v&&s.kph>=limit-2)
     return '앞 구간 '+limit+' km/h 제한'
 }
 if(status==='early')return '조금 더 천천히';
 if(status==='onTime'||s.kph>=s.limit-2)return '현재 속도 유지';
 return '제한 속도 안에서 가속'
}

// At less than half the normal stopping distance even the far end
// of the 2.5 m stop window is out of reach under normal braking.
// Let the existing braking / recovery warning take priority.
const eligible=s=>s.state==='run'&&!s.untimed&&!s.willPass&&s.request!==-8&&
   s.left>0&&s.left+2.5>=s.stoppingDistance*.5;
export function predictArrival(s){
 if(!eligible(s))return null;
 if(!s.auto){
   if(s.left>25&&s.kph<12)
     return {status:'pending',at:null,hint:s.v||s.request>0?'12 km/h부터 표시':'다시 출발하면 표시'};
   if(!s.v||s.v<.25&&s.left>2.5)
     return {status:'pending',at:null,hint:'정차 위치 확인'}
 }
 const seconds=s.auto?automaticTime(s):cruiseTime(s);
 if(!Number.isFinite(seconds))return null;
 // Arrival scoring uses the whole second shown on the service clock.
 const at=Math.floor(s.time+seconds),delta=at-s.due,status=arrivalStatus(delta);
 return {at,delta,status,hint:guidance(s,status)}
}

// Keep simulation time authoritative at all playback speeds. Manual
// driving needs faster updates than a deterministic automatic leg.
export function arrivalForecast(){
 let target,auto,request,assisting,due,time,reading;
 return s=>{
   if(!eligible(s)){
     target=null;return null
   }
   if(s.target!==target||s.auto!==auto||s.request!==request||s.assisting!==assisting||s.due!==due||
      s.time<time||s.time-time>=(s.auto?1:.25)){
     target=s.target;auto=s.auto;request=s.request;assisting=s.assisting;due=s.due;time=s.time;
     reading=predictArrival(s)
   }
   return reading
 }
}
