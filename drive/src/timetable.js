export const stamp=h=>h.split(':').reduce((a,s)=>a*60+(+s),0);
export const clock=t=>[Math.floor(t/3600)%24,Math.floor(t/60)%60,Math.floor(t)%60].map(x=>('0'+x).slice(-2)).join(':');

// Seconds between departure and the next stop, in service order. Measured
// with P3, coasting at 65 km/h and stop assist. The calibration test replays
// every leg and apportions the available running time in five-second steps.
const runningSeconds={
 inner:[95,120,75,130,75,95,95,85,100,100,65,95,70,125,115,125,80,80,90,130,90,90,
        115,95,80,95,135,85,100,80,75,75,80,65,70,60,85,80,80,70,90,90,70],
 outer:[75,85,75,75,75,80,85,60,70,65,95,70,80,65,95,90,145,80,80,95,130,90,
        90,120,90,85,85,110,120,125,65,95,80,90,100,85,95,95,90,130,80,115,95],
 seongsu:[160,85,80,95],
 sinseol:[95,80,85,160],
 sinjeong:[85,125,135,105],
 kkachi:[105,135,125,85]
};

// Keep the archived timetable, scenic service and opposing trains intact.
// Only the player's timetable changes, preserving the start and station dwells.
export function gameTimetable(route){
 const legs=runningSeconds[route.key];
 if(!legs)return route;
 if(legs.length!==route.stations.length-1)throw Error('운행 구간과 시간표가 맞지 않습니다.');
 let time=stamp(route.stations[0].departure);
 const stations=route.stations.map((stop,i)=>{
   if(!i)return stop;
   const arrival=clock(time+=legs[i-1]);
   time+=stamp(stop.departure)-stamp(stop.arrival);
   return {...stop,arrival,departure:clock(time)}
 });
 return {...route,stations}
}
