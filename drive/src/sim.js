import {lineLimit,routeZone,endOfTrip,windowStart,departureFor,carCount} from './services.js';
import {initialRiders,exchange} from './passengers.js';
import {approaching} from './traffic.js';
import {Ride,evaluateStop} from './evaluation.js';
import {stamp,clock} from './timetable.js';
import {CabSystems} from './cab-systems.js';
import {Dispatch} from './dispatch.js';
export {stamp,clock};
// Continuous one-dimensional dynamics. Route values are metres, seconds, m/s.
// Acceleration, speed limits and braking profiles are game calibration values.
export const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
export const mix=(a,b,f)=>a+(b-a)*f;
export const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const label=n=>n>0?'P'+n:n===0?'N':n===-8?'EB':'B'+-n;
export const formatMetres=m=>Math.abs(m)<25?Math.abs(m).toFixed(1):Math.round(Math.abs(m)).toLocaleString('en-US');
const MAX_A=.918, RATES=[0,.16,.296,.411,.554,.706,.842,1.02,1.31];
export const brakeGoal=.733; // service braking envelope, m/s²
const tps=1/90;
export class Run {
 constructor(route,events=()=>{},routes=[route]) {
   this.route=route;this.stops=route.stations;this.events=events;
   this.routes=routes;this.nonstop=false;this.continuous=false;this._freeDrive=false;
   this.assist=true;this.rate=1;this.auto=false;this.realDwell=false;
   this.dispatch=null;
   this.cab=new CabSystems(this);
   this.reset();
 }
 useRoute(route,metres=0,short=false,board=false){
   this.route=route;this.stops=route.stations;
   this.startAt(metres,short,board)
 }
 reset(index=0,short=false) {
   if(!Number.isInteger(index)||index<0||index>=this.stops.length-1)throw RangeError('출발역');
   const current=this.stops[index];
   this.startIndex=index;this.idx=index+1;this.stopsMade=[];
   this.cabinOrigin=current;this.riders=initialRiders(current);this.departed=null;this.exchangeAt=null;
   this.shortTrip=short;this.finishIndex=endOfTrip(this.route,index,short);
   this.scheduleOffset=this.trafficOffset=this.connections=this.passed=0;
   this.controlBaseline=null;
   this.controlDelay=this.departureDelay=0;
   this.freeLeg=false;
   this.passTimes=new Map();
   this.connecting=this.nextService();this.passLocked=null;
   this.ride=new Ride();this.skippedWait=0;
   this.s=current.s;this.time=stamp(current.departure);this.startTime=this.time;
   this.v=this.accel=this.motor=this.brake=this.request=this.notch=0;
   this.clockCarry=0;this.aSmooth=0;this.elapsed=0;this.timer=0;this.auto=false;
   this.preview=false;this.assisting=false;this.overspeed=false;
   this.open=0;this.paused=false;this.state='ready';
   this.thisTrip=0;this.recordStart=this.time;this.announced=false;this.penalty=0;
   this.assistUsed=false;this.ebUsed=false;this.wasAuto=false;
   this.cab.reset();
   this.dispatch?.reset();
   this.events('reset');
 }
 setDispatch(on){
   if(!!this.dispatch===on)return;
   this.dispatch=on?new Dispatch(this):null;
   this.previousTraffic=null;this.cab.clearTraffic();
   if(!on){
     this.events('dispatchOff');
     if(this.auto&&this.state==='ready')this.depart()
   }
 }
 // Scenic starts are advanced using the same controller and grade as a normal
 // run. No points or completed stops are awarded for the omitted sections.
 startAt(metres,short=false,board=false){
   const index=this.stops.findLastIndex(o=>o.s<=metres);
   if(!Number.isFinite(metres)||index<0||index>=this.stops.length-1)throw RangeError('구간');
   this.reset(index,short);
   if(metres===this.s)return;
   this.cab.reset(false);
   // A door preview requests a single stop, even during express operation.
   if(board)this.passLocked=false;
   const notify=this.events;
   let callAt=-Infinity;
   this.events=name=>{if(name==='announce')callAt=this.elapsed};
   try{
     this.setAuto(true);this.preview=true;
     for(let i=0;i<90*180&&this.s<metres&&this.state==='run';i++)this.integrate(tps);
   }finally{this.events=notify}
   // Tunnel entry starts a few seconds into the suppressed PA. Cue it once
   // on the first live tick, but never at the platform or in a door preview.
   if(!board&&this.state==='run'&&this.elapsed-callAt<4)this.announced=false;
   this.dispatch?.checkInAgain();
   this.events('preview')
 }
 get firstDisplayed(){return windowStart(this.stops,this.idx,this.finishIndex,this.startIndex)}
 get here(){return this.stops[this.idx-1]}
 get target(){return this.stops[this.idx]}
 get leg(){return this.target.s-this.here.s}
 get left(){return this.target.s-this.s}
 get limit(){return lineLimit(this.route,this.s)}
 get allowed(){return Math.min(this.limit,this.dispatch?.speed??Infinity)}
 get kph(){return this.v*3.6}
 nextService(){
   const next=departureFor(this.routes,this.route,this.stops[this.finishIndex]);
   return next&&this.routes[next[0]]?{route:this.routes[next[0]],index:next[1]}:null
 }
 get continuing(){return this.continuous&&!!this.connecting}
 get freeDrive(){return this._freeDrive}
 set freeDrive(on){
   if(on===this._freeDrive)return;
   // No deadline from the previous ride should survive a wait in free drive.
   if(!on&&this.state==='ready')this.scheduleOffset=Math.floor(this.time)-stamp(this.here.departure);
   this._freeDrive=on
 }
 get untimed(){return this.freeDrive||this.freeLeg}
 get willPass(){
   if(this.state!=='run'&&this.state!=='ready')return false;
   return this.passLocked??this.plannedPass(this.idx)
 }
 plannedPass(index){
   return this.nonstop&&(index<this.finishIndex||this.continuing&&carCount(this.route)===10)
 }
 // The map and station finder share the current service's adjusted clock.
 callInfo(stop){
   const index=this.stops.indexOf(stop);
   if(index===this.startIndex)return this.untimed?{status:'출발역'}:{departure:clock(this.startTime)};
   if(this.passTimes.has(index)){
     const at=this.passTimes.get(index);
     return {pass:this.untimed||at===null?'통과':clock(at)+' 통과'}
   }
   if(index===this.idx?this.willPass:index>this.idx&&this.plannedPass(index))return {pass:'무정차 통과'};
   const recorded=this.stopsMade.find(s=>s.index===index);
   if(!recorded&&index>this.idx&&this.willPass)return {pass:'종점 정차'};
   if(this.untimed||recorded?.due===null)return {status:recorded?'정차 완료':index===this.finishIndex?'종점':'정차 예정'};
   const delta=recorded?recorded.due-stamp(stop.arrival):this.scheduleOffset+Math.floor(this.controlDelay);
   return {arrival:clock(stamp(stop.arrival)+delta),
     departure:index===this.finishIndex?null:clock(stamp(stop.departure)+delta)}
 }
 // Rebase onto the next service without resetting the game clock, camera,
 // automatic driver, or (on a through movement) momentum and suspension.
 advance(through){
   const final=this.idx===this.finishIndex;
   if(!through){
     const plan=exchange(this);
     this.departed={at:this.target,opened:this.exchangeAt,exits:plan.exits,wait:0};
     this.riders=plan.next;
     this.cabinOrigin=this.target;this.exchangeAt=null
   }
   if(final){
     const {route,index}=this.connecting;
     const distance=through?this.s-this.target.s:0;
     this.route=route;this.stops=route.stations;this.startIndex=index;this.idx=index+1;
     this.s=this.here.s+distance;this.shortTrip=false;
     if(!through)this.departed.at=this.here;
     this.finishIndex=route.stations.length-1;this.connecting=this.nextService();
     this.stopsMade=[];this.passTimes.clear();this.startTime=this.time;this.connections++;
     // Keep the control clock continuous at a route change. Once the last
     // archived departure has passed, rebase at the next service boundary.
     if(!this.dispatch||this.dispatch.time>=25*3600)
       this.trafficOffset=this.time-(this.dispatch?0:this.skippedWait)-stamp(this.here.departure)
   }else{
     if(through)this.passTimes.set(this.idx,this.untimed?null:this.time);
     this.idx++
   }
   if(through||final||this.untimed)this.scheduleOffset=Math.floor(this.time)-stamp(this.here.departure);
   this.freeLeg=through&&this.freeDrive;
   this.timer=0;this.announced=false;this.passLocked=null;
   this.controlDelay=this.departureDelay=0;this.controlBaseline=null;
   if(through){
     this.thisTrip=0;this.passed++;this.state='run'
   }else{
     this.open=this.notch=this.request=0;this.state='ready'
   }
   if(final){this.cab.clearTraffic();this.dispatch?.reset();this.events('connection')}
   else this.dispatch?.refresh();
   this.events(through?'pass':'closed');
   if(!through&&this.auto)this.depart()
 }
 // SFX and rendering share one sample. Compressing a station dwell must
 // not make another train jump across the windscreen.
 get passing(){
   const t=this.dispatch?.time??this.time-this.skippedWait-this.trafficOffset;
   const old=this.previousTraffic;
   if(old&&old.t===t&&old.route===this.route&&old.s===this.s)return old.trains;
   let trains;
   if(this.dispatch&&this.dispatch.route.opposing)trains=this.dispatch.opposing();
   else if(this.route.opposing)trains=approaching(this.route,this.s,t);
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
 get due(){return this.untimed?null:stamp(this.target.arrival)+this.scheduleOffset+Math.floor(this.controlDelay)}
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
   if(this.complete||this.paused||!this.cab.ready)return;
   this.auto=on;
   if(on){
     this.request=0;
     if(this.state==='ready')this.depart();
     if(this.state==='missed')this.recover();
   }else{
     this.controlBaseline=null;
     this.request=this.state==='run'?clamp(this.notch,-7,4):0;
   }
   this.events('mode')
 }
 depart(){
   if(!this.cab.ready||this.state!=='ready'||this.open!==0)return;
   if(this.dispatch?.blocksDeparture){
     this.notch=this.request=0;
     this.dispatch.tick();
     return
   }
   this.state='run';this.announced=false;this.ebUsed=false;
   this.freeLeg=this.freeDrive;
   this.ride.begin();
   this.penalty=0;this.thisTrip=0;this.timer=0;this.recordStart=this.time;
   this.assistUsed=false;this.wasAuto=this.auto;this.events('departure')
 }
 command(notch) {
   if(!this.cab.ready||this.complete||this.paused||this.state==='missed')return;
   if(this.waiting){this.events('locked');return}
   if(this.auto)this.setAuto(false);
   this.assisting=false;
   this.request=clamp(Math.round(notch),-8,4);
   if(this.state==='ready'&&this.request>0)this.depart();
   if(this.state==='ready')this.notch=this.request;
   if(this.request===-8)this.ebUsed=true;
   this.events('notch')
 }
 stepNotch(dir){
   if(this.request===-8||!dir)return;
   const was=this.auto||this.assisting?this.notch:this.request;
   this.command(clamp(was+Math.sign(dir),-7,4));
 }
 // Dedicated release buttons can be held without ever crossing neutral.
 easeNotch(side){
   const was=this.auto||this.assisting?this.notch:this.request;
   if(was*side>0)this.stepNotch(-side);
 }
 door(){
   if(!this.cab.ready||this.paused||this.complete)return;
   if(this.state==='missed'){this.recover();return}
   if(this.state==='aligned'){this.moveDoors(true);return}
   if(this.state==='dwell'&&this.timer>=3&&!this.auto&&(this.idx!==this.finishIndex||this.continuing)){this.moveDoors(false);return}
   if(this.state==='ready'&&this.v===0&&this.open===0){
     this.events('ready');return
   }
   this.events('locked')
 }
 moveDoors(open){
   if(open){this.alignedFor=this.timer;this.exchangeAt=this.elapsed}
   this.state=open?'opening':'closing';this.timer=0;
   this.events(open?'open':'closing');
 }
 arrive(recovered=false,error=this.s-this.target.s){
   // Use the same whole seconds as the clock and saved service timetable.
   if(this.auto&&this.controlBaseline!==null&&!recovered){
     this.controlDelay=Math.max(0,Math.floor(this.time)-this.controlBaseline)
   }
   const credit=this.untimed?0:Math.min(Math.floor(this.controlDelay),
     Math.max(0,Math.floor(this.time)-stamp(this.target.arrival)-this.scheduleOffset));
   this.controlDelay=0;this.scheduleOffset+=credit;
   const due=this.due;
   const stop={index:this.idx,name:this.target.name,id:this.target.id,
     error,late:due===null?null:Math.floor(this.time)-due,due,at:this.time,duration:this.thisTrip,
     assist:this.assistUsed,auto:this.wasAuto,recovered,comfort:this.ride.satisfaction,
     penalty:this.penalty,ebUsed:this.ebUsed,controlSeconds:credit+this.departureDelay};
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
   dt=Math.min(dt,.25);
   this.clockCarry+=dt*this.rate;
   while(this.clockCarry>=tps){
     this.clockCarry-=tps;
     this.integrate(tps);
     if(this.complete)break;
   }
   this.cab.tick(dt)
 }
 integrate(dt){
   this.dispatch?.tick();
   const state=this.state;
   // Finish a leg that actually ran without a timetable before reinstating
   // deadlines. Toggling twice while paused has no effect on scoring.
   if(this.freeDrive&&(state==='run'||state==='missed'))this.freeLeg=true;
   if(state!=='run')this.ride.sample(0,dt,false);
   if(state==='ready'||state==='missed'){
     const held=state==='ready'&&this.dispatch?.blocksDeparture;
     const before=Math.floor(this.time);
     if(held||this.stopsMade.length||this.connections||state==='missed')this.time+=dt;
     if(held&&!this.untimed&&before<Math.floor(this.time)&&before>=stamp(this.here.departure)+this.scheduleOffset){
       this.departureDelay++;this.scheduleOffset++
     }
     if(this.departed)this.departed.wait+=dt;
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
     // Short boarding compresses the wait, not the distance to the train
     // ahead. Spread the skipped timetable seconds over the open-door dwell
     // so both tracks and the diagram keep moving without a jump at closure.
     if(this.dispatch&&!this.untimed&&!this.realDwell&&(this.assist||this.auto)&&
        this.timer<=5&&(this.idx!==this.finishIndex||this.continuing)){
       const remaining=5-this.timer;
       const spare=stamp(this.target.departure)+this.scheduleOffset-this.time-4.12-remaining;
       this.time+=Math.max(0,spare)*dt/(remaining+dt)
     }
     if(this.idx===this.finishIndex&&!this.continuing&&this.timer>3.65){
       this.state='complete';this.events('complete');return
     }
     if((this.auto||this.assist)&&this.timer>=this.dwellGoal)this.moveDoors(false);
     return
   }
   if(state==='closing'){
     this.open=1-smooth(1.62,3.66,this.timer);
     if(this.timer>=4.12){
       // Fast boarding skips the remaining wait on the timetable too.
       if(!this.untimed&&!this.realDwell){
         const skip=Math.max(0,stamp(this.target.departure)+this.scheduleOffset-this.time);
         this.skippedWait+=skip;this.time+=skip;
       }
       this.advance(false);
     }
     return
   }
   const rem=this.left,v=this.v,limit=this.limit/3.6;
   this.thisTrip+=dt;
   // A change after the station call or the last safe braking point is for
   // the following station. Never demand a sudden stop under a moving train.
   const through=this.willPass;
   if(through&&rem<=this.stoppingDistance+36)this.passLocked=true;
   // Let the three-line transfer finish even when the timetable runs at 2×.
   const longTransfer=/·.*·/.test(this.target.transfer||'');
   const announceAt=longTransfer?Math.min(680,this.leg*.85):Math.min(610,this.leg*.78);
   if(!through&&!this.announced&&rem<=announceAt){
      this.passLocked=false;this.announced=true;this.events('announce')
   }
   if(this.auto)this.wasAuto=true;
   const uphill=this.grade*9.80665;
   const resistance=.014+.00007*v*v+uphill;
   const maxT=MAX_A*Math.min(1,14.2/Math.max(1,v));
   let u=this.request>0?this.request*.25*maxT:-RATES[-this.request];
   let a=u-resistance;
   const manualEB=this.request===-8;
   const envelope=Math.sqrt(Math.max(0,2*brakeGoal*(rem-.055)));
   const beforeBraking=Math.max(0,this.accel)*.73+.30;
   const anticipation=v*beforeBraking+v*v/(2*brakeGoal);
   const coach=this.auto||this.assist;
   this.overspeed=v>limit+.45;
   if(this.overspeed)this.penalty+=dt*.33;
   if(this.auto){
     let target=limit-.55;
     if(!through&&this.untimed)target=Math.min(target,65/3.6);
     if(!through&&!this.untimed){
       const legTime=stamp(this.target.arrival)-stamp(this.here.departure);
       const remainingTime=Math.max(1,legTime+this.controlDelay-this.thisTrip);
       // Solve a trapezoidal speed profile robust to mid-run manual takeover.
       target=this.leg/legTime*1.2;
       for(let i=0;i<5;i++){
         const losses=Math.max(0,target-v)**2/1.72+target*target/1.48;
         target=clamp((rem+losses)/remainingTime,1.4,limit-.28)
       }
     }
     if(!this.route.outside&&this.s<1380)target=Math.min(target,Math.sqrt((65/3.6-.35)**2+1.32*(1380-this.s)));
     if(!this.route.outside&&this.s>1780&&this.s<1835)target=Math.min(target,15.08);
     a=clamp((target-v)*.88,-.83,maxT-resistance);
   }
   this.assisting=false;
   if(coach&&!manualEB){
     if(!this.auto&&this.overspeed)a=Math.min(a,-.34);
     if(!this.auto&&v>limit-.12&&a>0)a=Math.min(a,(limit-v)*1.65);
     if(!through&&((rem<=anticipation+1.8&&v>.6)||rem<3.45||rem<envelope)){
       const profile=clamp((envelope-v)*1.33-.728,-1.02,maxT-resistance);
       const fine=rem<1.6?clamp(1.9*(rem-.035)-1.97*v,-1.01,.48):profile;
       if(this.auto||a>fine||rem<3.45&&this.request>=0){
         a=fine;
         this.assisting=true;
         if(!this.auto)this.assistUsed=true;
       }
     }
   }
   if(!through&&rem<-.45&&coach)a=-1.18;
   if(!through&&rem<-2.7)a=-1.34;
   if(v>23.3)a=Math.min(a,-.69);
   if(this.dispatch){
     a=this.dispatch.protectMotion(a,dt);
     // Compare an uninterrupted automatic leg with its own projected arrival.
     // This includes the loss from accelerating again after a red signal.
     if(this.dispatch.intervening&&this.auto&&this.controlBaseline===null&&!through&&!this.untimed){
       const prediction=automaticTime(this);
       if(prediction!==null)this.controlBaseline=Math.floor(this.time+prediction)-Math.floor(this.controlDelay)
     }
     if(this.dispatch.intervening&&!manualEB)this.assisting=true
   }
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
   if(this.dispatch?.protect&&this.s>=this.dispatch.stopAt-.01){
     this.s=Math.max(this.s-.5*(vn+v)*dt,this.dispatch.stopAt-.01);
     this.v=this.accel=0
   }
   if(this.dispatch?.held&&!this.auto&&this.request>0)this.request=0;
   if(vn<.017&&a<=0){this.v=0;this.accel=0}
   if(through){
      if(this.left<=0)this.advance(true);
      return
   }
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
   if(this.untimed||!this.realDwell)return 5;
   const arrival=this.stopsMade.at(-1)?.at??this.time;
   return Math.max(5,stamp(this.target.departure)+this.scheduleOffset-arrival-6.72)
 }
}

// One isolated driver is shared by forecasts and signal-delay compensation.
// It has no traffic controller, UI callbacks or references to ride history.
export function automaticTime(s){
 const probe=new Run(s.route);
 Object.assign(probe,{state:'run',auto:true,passLocked:false,idx:s.idx,
   s:s.s,v:s.v,accel:s.accel,thisTrip:s.thisTrip,time:s.time,scheduleOffset:s.scheduleOffset,
   controlDelay:s.controlDelay});
 while(probe.state==='run'&&probe.time-s.time<240){
   probe.integrate(probe.left<5?.04:.125)
 }
 return probe.waiting?probe.time-s.time:null
}
