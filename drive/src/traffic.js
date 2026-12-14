// A compact row is [train number, first stop index, arrival, departure, ...].
// Indices decrease toward the player. The station sequence, including short
// turns, comes from the same archived weekday CSV used for the driving clock.
import {carPitch,eyeSetback} from './consist.js';
import {carCount} from './services.js';

export function destination(route,trip){
 const first=trip[1],last=first+2-trip.length/2;
 if(route.cars===10&&last===0)return route.key==='inner'?'외선순환':'내선순환';
 return route.stations[last].name+'행'
}

// The archived times are only accurate at a platform. Fit a continuous
// accelerate/coast/brake profile between those pins in the game geometry.
// Very short rounded intervals require shorter ramps to hit both timestamps.
export function movement(length,duration,dt){
 const v=length/duration;
 const portion=Math.max(.08,Math.min(.48,1-v/22.22,
      .5*(1-Math.sqrt(Math.max(0,1-4*v/(.84*duration))))));
 const peak=v/(1-portion),ramp=duration*portion;
 const d=Math.min(dt,duration-dt);
 if(d<ramp){
    const speed=peak*d/ramp;
    return [dt<ramp?.5*d*speed:length-.5*d*speed,speed]
 }
 return [(dt-.5*ramp)*peak,peak]
}
function beyond(t){
 const speed=Math.min(14,t*.73);
 return [(t*.5+Math.max(0,t-14/.73)*.5)*speed,speed]
}
export function atTime(route,row,time){
 const n=row.length,st=route.stations,loop=route.cars===10;
 const tail=row[1]+2-n/2;
 const offset=2*route.lead+eyeSetback;
 let front=st[row[1]].s-offset,speed=0;
 if(time<row[2]){
    // Bring a through train up to its first published stop from the far
    // side of the loop. Branch turnbacks wait at their own terminus.
    if(loop&&row[1]===st.length-1){
       const [d,v]=beyond(Math.max(0,row[2]-time-30));
       front+=d;speed=v
    }
 }else if(time>row[n-1]){
    front=st[tail].s-offset;
    if(loop&&tail===0){
       const [d,v]=beyond(Math.max(0,time-row[n-1]-30));
       front-=d;speed=v
    }
 }else{
    let lo=0,hi=n/2-2;
    while(lo<hi){
       const mid=(lo+hi)>>1;
       if(time>row[2*mid+3])lo=mid+1;else hi=mid
    }
    const i=2*lo+2,j=row[1]-lo;
    front=st[j].s-offset;
    if(time<row[i]){
       const length=st[j+1].s-st[j].s;
       const [distance,v]=movement(length,row[i]-row[i-1],row[i]-time);
       front+=distance;speed=v
    }
 }
 return {number:row[0],label:destination(route,row),front,speed}
}
export function approaching(route,position,time){
 const rows=route.opposing;
 const length=carCount(route)*carPitch;
 const list=[];
 for(const row of rows){
    const upstream=route.cars===10&&row[1]===route.stations.length-1;
    const downstream=route.cars===10&&row[1]+2===row.length/2;
    if(row[2]>time+175)break;
    if(row[2]>time+(upstream?175:30)||row.at(-1)<time-(downstream?75:30))continue;
    const train=atTime(route,row,time),d=train.front-position;
    if(d>1700||d+length< -76)continue;
    // The parallel track is masked off at the Kkachisan single-track end.
    if(route.key==='sinjeong'&&train.front+length>route.stations.at(-1).s-151)continue;
    if(route.key==='kkachi'&&train.front<40)continue;
    train.distance=d;
    list.push(train)
 }
 list.sort((a,b)=>Math.abs(a.distance+.5*length)-Math.abs(b.distance+.5*length));
 return list
}
// Angle change over about 40 m of surveyed alignment. Normalising by chord
// length makes the sound independent of small public-distance discrepancies.
export function curveSound(route,s){
 const {path,start,ds}=route;
 const stride=Math.round(20/ds),x=(s-start)/ds,at=Math.floor(x);
 const sample=i=>{
    const p=path[i-stride],q=path[i],r=path[i+stride];
    if(!p||!q||!r)return 0;
    const a=q[0]-p[0],b=q[1]-p[1],c=r[0]-q[0],d=r[1]-q[1];
    return Math.abs(a*d-b*c)/Math.max(1,Math.hypot(a,b)*Math.hypot(c,d))
 };
 const t=x-at;
 return Math.min(1,Math.max(0,((1-t)*sample(at)+t*sample(at+1)-.018)/.058))
}
