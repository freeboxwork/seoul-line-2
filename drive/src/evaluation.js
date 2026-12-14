// Calibration for this game, in metres, whole timetable seconds and points.
export const preciseCm=30, onTimeSeconds=3;
export const centimetres=m=>Math.sign(m)*Math.round(Math.abs(m)*100+1e-7)||0;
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
 const cm=centimetres(error),seconds=Math.abs(late);
 const precision=recovered?0:score(100-.4*Math.abs(cm));
 const punctuality=score(100-3*Math.max(0,seconds-onTimeSeconds));
 const streak=!auto&&!recovered&&Math.abs(cm)<=preciseCm?previous+1:0;
 const bonus=Math.max(0,streak-1)*(assist?1:2);
 const deductions=Math.round(penalty+(ebUsed?12:0));
 const points=score(.4*precision+.3*comfort+.3*punctuality-deductions);
 return {cm,precision,punctuality,streak,bonus,deductions,points:recovered?Math.min(30,points):points};
}
