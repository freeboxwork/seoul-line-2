// Calibration for this game, in metres, whole timetable seconds and points.
export const preciseCm=30, onTimeSeconds=5;
export const earlyLoss=6, lateLoss=3; // Punctuality points per second outside the grace period.
export const centimetres=m=>Math.sign(m)*Math.round(Math.abs(m)*100+1e-7)||0;
// One sign convention for the approach, original stop and recovered stop.
export function stopReading(s){
 const previous=s.stopsMade.at(-1);
 const logged=s.waiting||s.complete||s.state==='ready'&&previous?.index===s.idx-1;
 if(!logged&&s.state!=='missed'&&!(s.state==='run'&&!s.willPass&&
   (s.left<=2.5||s.left<=100&&s.v===0&&s.timer>2)))return null;
 const cm=logged?previous.cm:centimetres(-s.left);
 const metres=Math.abs(cm)>250;
 return {cm,unit:metres?'m':'cm',number:(cm>0?'+':cm<0?'−':'')+
    (metres?(Math.abs(cm)/100).toFixed(2):Math.abs(cm)),
    side:cm===0?'정위치':cm>0?'초과':s.v>0?'남음':'미달',
    caption:logged&&previous.recovered?'복구 전 오차':s.v>0?'정지점까지':'정차 오차'};
}
const score=x=>Math.max(0,Math.min(100,Math.round(x)));

// Two damped responses at the physics tick rate. The body leans against the
// train's acceleration. A suspended bag lags behind and swings past neutral.
export class Ride {
 constructor(){
   this.lean=this.leanSpeed=this.bag=this.bagSpeed=0;
   this.begin();
 }
 begin(){
   this.loss=this.filtered=this.alertTime=this.harsh=0;
 }
 get satisfaction(){return score(100-this.loss)}
 sample(a,dt,moving){
   this.leanSpeed+=dt*(-6.6*a-69*this.lean-9.6*this.leanSpeed);
   this.lean+=dt*this.leanSpeed;
   this.bagSpeed+=dt*(-4.2*a-26*this.bag-2.65*this.bagSpeed);
   this.bag+=dt*this.bagSpeed;
   this.alertTime=Math.max(0,this.alertTime-dt);
   if(!moving)return;
   // Integrate force exposure and sudden changes separately. The filtered
   // difference avoids spikes from dividing the last few cm/s by one tick.
   this.filtered+=(a-this.filtered)*dt/.42;
   const change=a-this.filtered;
   const load=Math.max(0,Math.abs(a)-.8);
   const jolt=Math.max(0,Math.abs(change)-.32);
   this.loss+=dt*(6*load+58*jolt*jolt);
   if(load>.06||jolt>.12){
     this.harsh=load>.06?Math.sign(a):0;
     this.alertTime=1.35;
   }
 }
}

export function evaluateStop({error,late,comfort,auto,assist,recovered,penalty,ebUsed},previous=0){
 const cm=centimetres(error);
 const precision=recovered?0:score(100-.4*Math.abs(cm));
 const rate=late<0?earlyLoss:lateLoss;
 const punctuality=late===null?null:score(100-rate*Math.max(0,Math.abs(late)-onTimeSeconds));
 const streak=!auto&&!recovered&&Math.abs(cm)<=preciseCm?previous+1:0;
 const bonus=Math.max(0,streak-1)*(assist?1:2);
 const deductions=Math.round(penalty+(ebUsed?12:0));
 // Untimed stops have no clock component. Keep the other two weights in
 // their original ratio, with the same deductions and recovery cap.
 const base=punctuality===null?(4*precision+3*comfort)/7:.4*precision+.3*comfort+.3*punctuality;
 const points=score(base-deductions);
 return {cm,precision,punctuality,streak,bonus,deductions,points:recovered?Math.min(30,points):points};
}
