import {lineLimit,routeZone,endOfTrip,windowStart} from './services.js';
import {approaching} from './traffic.js';
import {Ride,evaluateStop} from './evaluation.js';
// Continuous one-dimensional dynamics. Route values are metres, seconds, m/s.
// Acceleration, speed limits and braking profiles are game calibration values.
export const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
export const mix=(a,b,f)=>a+(b-a)*f;
export const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const stamp=h=>h.split(':').reduce((a,s)=>a*60+(+s),0);
export const clock=t=>[Math.floor(t/3600)%24,Math.floor(t/60)%60,Math.floor(t)%60].map(x=>('0'+x).slice(-2)).join(':');
export const label=n=>n>0?'P'+n:n===0?'N':n===-8?'EB':'B'+-n;
export const formatMetres=m=>Math.abs(m)<25?Math.abs(m).toFixed(1):Math.round(Math.abs(m)).toLocaleString('en-US');
const MAX_A=.918, RATES=[0,.16,.296,.411,.554,.706,.842,1.02,1.31];
const tps=1/90;
export class Run {
 constructor(route,events=()=>{}) {
   this.route=route;this.stops=route.stations;this.events=events;
   this.assist=true;this.rate=1;this.auto=false;this.realDwell=false;
   this.reset();
 }
 useRoute(route,metres=0,short=false){
   this.route=route;this.stops=route.stations;
   this.startAt(metres,short)
 }
 reset(index=0,short=false) {
   if(!Number.isInteger(index)||index<0||index>=this.stops.length-1)throw RangeError('출발역');
   const current=this.stops[index];
   this.startIndex=index;this.idx=index+1;this.stopsMade=[];
   this.shortTrip=short;this.finishIndex=endOfTrip(this.route,index,short);
   this.ride=new Ride();this.skippedWait=0;
   this.s=current.s;this.time=stamp(current.departure);this.startTime=this.time;
   this.v=this.accel=this.motor=this.brake=this.request=this.notch=0;
   this.clockCarry=0;this.aSmooth=0;this.elapsed=0;this.timer=0;this.auto=false;
   this.preview=false;this.assisting=false;this.overspeed=false;
   this.open=0;this.paused=false;this.state='ready';
   this.thisTrip=0;this.recordStart=this.time;this.announced=false;this.penalty=0;
   this.assistUsed=false;this.ebUsed=false;this.wasAuto=false;
   this.events('reset');
 }
 // Scenic starts are advanced using the same controller and grade as a normal
 // run. No points or completed stops are awarded for the omitted sections.
 startAt(metres,short=false){
   const index=this.stops.findLastIndex(o=>o.s<=metres);
   if(!Number.isFinite(metres)||index<0||index>=this.stops.length-1)throw RangeError('구간');
   this.reset(index,short);
   if(metres===this.s)return;
   const notify=this.events;
   this.events=()=>{};
   try{
     this.setAuto(true);this.preview=true;
     for(let i=0;i<90*180&&this.s<metres&&this.state==='run';i++)this.integrate(tps);
   }finally{this.events=notify}
   this.events('preview')
 }
 get firstDisplayed(){return windowStart(this.stops,this.idx,this.finishIndex,this.startIndex)}
 get here(){return this.stops[this.idx-1]}
 get target(){return this.stops[this.idx]}
 get leg(){return this.target.s-this.here.s}
 get left(){return this.target.s-this.s}
 get limit(){return lineLimit(this.route,this.s)}
 get kph(){return this.v*3.6}
 // SFX and rendering share one sample. Compressing a station dwell must
 // not make another train jump across the windscreen.
 get passing(){
   const t=this.time-this.skippedWait;
   const old=this.previousTraffic;
   if(old&&old.t===t&&old.route===this.route&&old.s===this.s)return old.trains;
   let trains;
   if(this.route.opposing)trains=approaching(this.route,this.s,t);
   else{
      // Keep the original staged encounter on the 5.2 km scenic run.
      const period=15.04*232,progress=t-stamp(this.stops[0].departure);
      const distance=((1570-this.s-15.04*progress+266)%period+period)%period-266;
      trains=[{distance,front:this.s+distance,speed:15.04,number:2373,label:'외선순환'}]
   }
   this.previousTraffic={t,route:this.route,s:this.s,trains};
   return trains
 }
 get otherDistance(){return this.passing[0]?.distance??1e4}
 get due(){return stamp(this.target.arrival)}
 get waiting(){return ['aligned','opening','dwell','closing'].includes(this.state)}
 get complete(){return this.state==='complete'}
 // The game accepts a generous 2.5 m manual stop window. Ease the door
 // camera to the platform pocket. Preserve the measured error in the log
 // and the monotonic physical coordinate for all integration and scoring.
 get doorwayS(){
   const stop=this.stopsMade.at(-1);
   if(!stop||stop.recovered)return this.s;
   const station=this.stops[stop.index].s;
   const factor=this.idx!==stop.index?1-smooth(0,26,Math.abs(this.s-station-stop.error)):
     this.state==='aligned'?smooth(0,.79,this.timer):
     this.state==='opening'?smooth(0,.79,this.timer+this.alignedFor):1;
   return this.s-stop.error*factor
 }
 get zone(){return routeZone(this.route,this.s,this.here,this.target)}
 get stoppingDistance(){
   return this.v*this.v/(2*.765)+this.v*(.58+Math.max(0,this.accel)*.77);
 }
 get grade(){
   const {path,ds,start}=this.route;
   const n=Math.round((this.s-start)/ds);
   return (path[n+2][2]-path[n-2][2])/(4*ds);
 }
 get scores(){return Math.round(this.stopsMade.reduce((sum,v)=>sum+v.points,0)/(this.stopsMade.length||1))}
 get total(){return this.stopsMade.reduce((sum,v)=>sum+v.points+v.bonus,0)}
 setAuto(on=!this.auto) {
   if(this.complete||this.paused)return;
   this.auto=on;
   if(on){
     this.request=0;
     if(this.state==='ready')this.depart();
     if(this.state==='missed')this.recover();
   }else{
     this.request=this.state==='run'?clamp(this.notch,-7,4):0;
   }
   this.events('mode')
 }
 depart(){
   if(this.state!=='ready'||this.open!==0)return;
   this.state='run';this.announced=false;this.ebUsed=false;
   this.ride.begin();
   this.penalty=0;this.thisTrip=0;this.timer=0;this.recordStart=this.time;
   this.assistUsed=false;this.wasAuto=this.auto;this.events('departure')
 }
 command(notch) {
   if(this.complete||this.paused||this.state==='missed')return;
   if(this.waiting){this.events('locked');return}
   if(this.auto)this.setAuto(false);
   this.request=clamp(Math.round(notch),-8,4);
   if(this.state==='ready'&&this.request>0)this.depart();
   if(this.state==='ready')this.notch=this.request;
   if(this.request===-8)this.ebUsed=true;
   this.events('notch')
 }
 stepNotch(dir){
   if(this.state==='ready'&&dir>0){this.command(1);return}
   const was=this.auto?this.notch:this.request;
   this.command(dir<0&&was>0?0:dir>0&&was<0?0:clamp(was+dir,-7,4));
 }
 door(){
   if(this.paused||this.complete)return;
   if(this.state==='missed'){this.recover();return}
   if(this.state==='aligned'){this.moveDoors(true);return}
   if(this.state==='dwell'&&this.timer>=3&&!this.auto){this.moveDoors(false);return}
   if(this.state==='ready'&&this.v===0&&this.open===0){
     this.events('ready');return
   }
   this.events('locked')
 }
 moveDoors(open){
   if(open)this.alignedFor=this.timer;
   this.state=open?'opening':'closing';this.timer=0;
   this.events(open?'open':'closing');
 }
 arrive(recovered=false,error=this.s-this.target.s){
   // Use the same whole seconds as the clock and saved service timetable.
   const stop={index:this.idx,name:this.target.name,id:this.target.id,
     error,late:Math.floor(this.time)-this.due,due:this.due,at:this.time,duration:this.thisTrip,
     assist:this.assistUsed,auto:this.wasAuto,recovered,comfort:this.ride.satisfaction,
     penalty:this.penalty,ebUsed:this.ebUsed};
   const rating=evaluateStop(stop,this.stopsMade.at(-1)?.streak);
   this.stopsMade.push({...stop,...rating});
   this.state='aligned';this.timer=0;this.assisting=false;this.overspeed=false;
   this.v=this.accel=this.aSmooth=this.notch=this.motor=this.brake=this.request=0;
   this.events('arrival');
 }
 recover(){
   if(this.state!=='missed')return;
   const error=this.s-this.target.s;
   this.s=this.target.s;this.arrive(true,error);this.events('recovered')
 }
 tick(dt){
   if(this.paused||this.complete||!Number.isFinite(dt)||dt<=0)return;
   this.clockCarry+=Math.min(dt,.25)*this.rate;
   while(this.clockCarry>=tps){
     this.clockCarry-=tps;
     this.integrate(tps);
     if(this.complete)break;
   }
 }
 integrate(dt){
   const state=this.state;
   if(state!=='run')this.ride.sample(0,dt,false);
   if(state==='ready'||state==='missed'){
     if(this.stopsMade.length||state==='missed')this.time+=dt;
     return
   }
   this.time+=dt;this.elapsed+=dt;this.timer+=dt;
   if(state==='aligned'){
     if(this.timer>=.79&&(this.auto||this.assist))this.moveDoors(true);
     return
   }
   if(state==='opening'){
     this.open=smooth(0,1.8,this.timer);
     if(this.timer>=1.8){this.state='dwell';this.open=1;this.timer=0;this.events('dwell')}
     return
   }
   if(state==='dwell'){
     if(this.idx===this.finishIndex&&this.timer>1.6){
       this.state='complete';this.events('complete');return
     }
     if((this.auto||this.assist)&&this.timer>=this.dwellGoal)this.moveDoors(false);
     return
   }
   if(state==='closing'){
     this.open=1-smooth(1.62,3.66,this.timer);
     if(this.timer>=4.12){
       // Fast boarding skips the remaining wait on the timetable too.
       if(!this.realDwell&&(this.assist||this.auto)){
         const skip=Math.max(0,stamp(this.target.departure)-this.time);
         this.skippedWait+=skip;this.time+=skip;
       }
       this.open=this.notch=this.request=0;this.idx++;
       this.timer=0;this.state='ready';this.events('closed');
       if(this.auto)this.depart();
     }
     return
   }
   const rem=this.left,v=this.v,limit=this.limit/3.6;
   this.thisTrip+=dt;
   // On the shortest approaches even 4× needs time to say the whole
   // station name twice and finish the door side before arrival.
   if(rem<=Math.min(475,this.leg*.64)&&!this.announced){this.announced=true;this.events('announce')}
   if(this.auto)this.wasAuto=true;
   const uphill=this.grade*9.80665;
   const resistance=.014+.00007*v*v+uphill;
   const maxT=MAX_A*Math.min(1,14.2/Math.max(1,v));
   let u=this.request>0?this.request*.25*maxT:-RATES[-this.request];
   let a=u-resistance;
   const manualEB=this.request===-8;
   const brakeGoal=.733; // feedback control follows a constant-deceleration envelope
   const envelope=Math.sqrt(Math.max(0,2*brakeGoal*(rem-.055)));
   const beforeBraking=Math.max(0,this.accel)*.73+.30;
   const anticipation=v*beforeBraking+v*v/(2*brakeGoal);
   const coach=this.auto||this.assist;
   this.overspeed=v>limit+.45;
   if(this.overspeed)this.penalty+=dt*.33;
   if(this.auto){
     const legTime=this.due-stamp(this.here.departure);
     const remainingTime=Math.max(1,legTime-this.thisTrip);
     // Solve a trapezoidal speed profile robust to mid-run manual takeover.
     let target=this.leg/legTime*1.2;
     for(let i=0;i<5;i++){
       const losses=Math.max(0,target-v)**2/1.72+target*target/1.48;
       target=clamp((rem+losses)/remainingTime,1.4,limit-.28)
     }
     if(!this.route.outside&&this.s<1380)target=Math.min(target,Math.sqrt((65/3.6-.35)**2+1.32*(1380-this.s)));
     if(!this.route.outside&&this.s>1780&&this.s<1835)target=Math.min(target,15.08);
     a=clamp((target-v)*.88,-.83,maxT-resistance);
   }
   this.assisting=false;
   if(coach&&!manualEB){
     if(!this.auto&&this.overspeed)a=Math.min(a,-.34);
     if(!this.auto&&v>limit-.12&&a>0)a=Math.min(a,(limit-v)*1.65);
     if((rem<=anticipation+1.8&&v>.6)||rem<3.45||rem<envelope){
       const profile=clamp((envelope-v)*1.33-.728,-1.02,maxT-resistance);
       const fine=rem<1.6?clamp(1.9*(rem-.035)-1.97*v,-1.01,.48):profile;
       if(this.auto||a>fine||rem<3.45&&this.request>=0){
         a=fine;
         this.assisting=true;
         if(!this.auto)this.assistUsed=true;
       }
     }
   }
   if(rem<-.45&&coach)a=-1.18;
   if(rem<-2.7)a=-1.34;
   if(v>23.3)a=Math.min(a,-.69);
   if(v<.011&&!this.auto&&this.request<=0)a=Math.min(0,a);
   u=a+resistance;
   if(this.auto||this.assisting){
     this.notch=Math.abs(u)<.042?0:u>0?clamp(Math.round(u/maxT*4),1,4):-clamp(Math.round(-u/.145),1,7)
   }else this.notch=this.request;
   this.motor=clamp(u/.91);this.brake=clamp(-u/1.085);
   const jerk=(manualEB||rem<.65||rem<-1)?2.98:1.42;
   this.accel+=clamp(a-this.accel,-jerk*dt,jerk*dt);
   this.aSmooth=mix(this.aSmooth,this.accel,dt*4.4);
   const vn=Math.max(0,v+dt*this.accel);
   this.ride.sample((vn-v)/dt,dt,v>0||vn>0);
   this.s+=.5*(vn+v)*dt;
   this.v=vn;
   if(vn<.017&&a<=0){this.v=0;this.accel=0}
   const movingToMark=coach&&(this.auto||this.request>0)&&this.left>0&&!manualEB;
   if(this.v<.062&&Math.abs(this.left)<=(movingToMark?.29:2.5)&&
      (this.v<.017||(coach&&Math.abs(this.left)<.18))){
      this.arrive()
   }else if(this.left< -2.5&&this.v===0){
      this.v=this.request=this.accel=this.motor=this.brake=this.notch=0;
      this.state='missed';this.auto=false;this.events('missed');
   }
 }
 get dwellGoal(){
   if(!this.realDwell)return 5;
   const arrival=this.stopsMade.at(-1)?.at??this.time;
   return Math.max(5,stamp(this.target.departure)-arrival-6.72)
 }
}
