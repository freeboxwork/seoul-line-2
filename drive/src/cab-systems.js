import {carPitch} from './consist.js';
import {carCount} from './services.js';

// Cab switches and signalling use seconds at the controls. The approach
// distance, including at fast forward, comes from the traffic simulation.
const bootTime=1.6,range=315;
export const beamLabels={high:'상향등',auto:'자동 하향',off:'전조등 끔',low:'하향등'};
export class CabSystems {
 constructor(run,random=Math.random){
   this.run=run;this.random=random;
   this.manualStart=false;this.hornGreetings=false
 }
 reset(manual=this.manualStart){
   this.power=manual?'off':'on';
   this.boot=0;this.selectedBeam=manual?'off':'high';this.horn=false;
   this.clearTraffic()
 }
 clearTraffic(){
   this.meeting=null;this.greeting=null;this.prompted=false
 }
 setHornGreetings(enabled){
   if(this.hornGreetings===enabled)return;
   this.hornGreetings=enabled;this.clearTraffic()
 }
 get lights(){return this.selectedBeam!=='off'}
 // Keep the driver's selection separate from the beam actually on the rails.
 // The opposing platform can be occupied even when the driver is stationary.
 get beam(){
   if(this.selectedBeam!=='high')return this.selectedBeam;
   const length=carCount(this.run.route)*carPitch;
   for(const t of this.run.passing){
     if(t.distance<=range&&t.distance>=-length)return 'auto'
   }
   return 'high'
 }
 get ready(){return this.power==='on'}
 get progress(){return this.ready?1:this.power==='off'?0:1-this.boot/bootTime}
 get canShutDown(){
   const s=this.run;
   return s.state==='ready'&&!s.auto&&!s.v&&!s.open&&!s.request&&!s.notch
 }
 configure(manual){
   this.manualStart=manual;
   // A changed preference applies at the origin, never to a train in service.
   const s=this.run;
   if(this.canShutDown&&!s.elapsed&&!s.connections&&!s.stopsMade.length)this.reset(manual)
 }
 togglePower(){
   const s=this.run;
   if(s.paused||s.complete||this.power==='starting')return;
   if(!this.canShutDown){s.events('powerLocked');return}
   if(this.ready){
     this.setHorn(false);this.reset(true);s.events('powerOff')
   }else{
     this.power='starting';this.boot=bootTime;s.events('startup')
   }
 }
 toggleLights(){
   if(!this.ready||this.run.paused||this.run.complete)return;
   this.selectedBeam=this.selectedBeam==='off'?'low':this.selectedBeam==='low'?'high':'off';
   this.run.events('headlights')
 }
 setHorn(on){
   const s=this.run;
   if(this.horn===on||on&&(!this.ready||s.paused||s.complete))return;
   this.horn=on;s.events(on?'hornOn':'hornOff');
   if(on&&this.hornGreetings)this.sayHello()
 }
 // Use the same leading car as the two marker lights. Never address a
 // departing tail, a parked train or the next train beyond a nearer one.
 approach(){
   const s=this.run;
   if(!this.hornGreetings||s.state!=='run')return null;
   let train=null;
   for(const t of s.passing){
     if(t.distance>0&&t.distance<=range&&(!train||t.distance<train.distance))train=t
   }
   if(!train||train.speed<.5)return null;
   if(this.meeting?.number!==train.number){
     this.meeting={number:train.number,answered:false,delay:null,
       lead:this.random()<.32?130+this.random()*52:0}
   }
   return train
 }
 sayHello(){
   const train=this.approach();
   if(!train)return;
   const m=this.meeting;
   if(m.answered||m.delay!==null)return;
   if(m.spoke){
     m.answered=true;this.run.events('returnedGreeting');return
   }
   // Make the first encounter easy to try on the Jamsil Bridge shortcut.
   m.answered=true;
   if(this.run.route.opposing&&this.random()>.85)return;
   const left=this.timeToMeet(train);
   if(left>.24)m.delay=Math.min(.58+this.random()*.36,left*.32)
 }
 timeToMeet(t){return t.distance/((t.speed+this.run.v)*this.run.rate)}
 signal(train,reply){
   const m=this.meeting;
   m.spoke=true;m.delay=null;
   if(this.timeToMeet(train)<.1)return;
   this.greeting={reply,number:m.number,age:0,distance:train.distance};
   this.run.events('greeting')
 }
 tick(dt){
   const s=this.run;
   if(this.power==='starting'){
     this.boot-=dt;
     if(this.boot<=1e-6){
       this.power='on';this.boot=0;this.selectedBeam='high';s.events('powerOn')
     }
     return
   }
   if(!this.ready||!this.hornGreetings)return;
   if(this.greeting){
     this.greeting.age+=dt;
     if(this.greeting.age>=.34)this.greeting=null
   }
   const train=this.approach();
   if(!train){
     this.greeting=null;
     // A platform stop can interrupt an encounter. Cancel a pending reply,
     // but don't greet the same driver twice when the train starts moving.
     const m=this.meeting;
     if(m&&(m.answered||m.spoke)&&s.passing.some(t=>t.number===m.number&&t.distance>0&&t.distance<=range)){
       m.answered=true;m.delay=null
     }else this.meeting=null;
     return
   }
   const m=this.meeting;
   if(this.greeting?.number!==m.number)this.greeting=null;
   if(m.spoke)return;
   if(this.horn&&!m.answered)this.sayHello();
   if(m.delay!==null){
     m.delay-=dt;
     if(m.delay<=0||this.timeToMeet(train)<.68)this.signal(train,true)
   }else if(!m.answered&&m.lead&&train.distance<=m.lead){
     this.signal(train,false)
   }else if(!m.answered&&!this.prompted&&train.distance<280){
     this.prompted=true;s.events('greetingHint')
   }
 }
}
