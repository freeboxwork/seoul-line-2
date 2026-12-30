import {carPitch,eyeSetback} from './consist.js';
import {carCount,inTunnel,lineLimit} from './services.js';
import {movement,approaching} from './traffic.js';
import {stamp} from './timetable.js';

// All six directions were archived as opposing traffic for the reverse
// journey. Recover increasing chainage without duplicating the weekday CSV.
// A short turn does not start at index zero or necessarily finish at the hub.
const reverse={inner:'outer',outer:'inner',seongsu:'sinseol',sinseol:'seongsu',sinjeong:'kkachi',kkachi:'sinjeong'};
const catalogs=new WeakMap();
export function serviceLanes(routes){
 if(catalogs.has(routes))return catalogs.get(routes);
 const lanes=[];
 for(const route of routes){
   if(!route.key)continue;
   const peer=routes.find(r=>r.key===reverse[route.key]);
   if(!peer?.opposing)continue;
   const trips=peer.opposing.map(row=>{
     const start=route.stations.length-1-row[1],end=start+row.length/2-2;
     const label=route.cars===10&&end===route.stations.length-1?route.label:route.stations[end].name+'행';
     return {route,row,start,end,number:row[0],label}
   });
   lanes.push({route,trips})
 }
 catalogs.set(routes,lanes);
 return lanes
}

// s is the cab stop mark in the train's own direction. The same curve drives
// both the diagram and the track. No interpolation through a scheduled dwell.
export function sampleTrip(trip,time){
 const {row,route,start,end}=trip,st=route.stations;
 if(time<row[2]-30||time>row.at(-1)+30)return null;
 let lo=start,hi=end;
 while(lo<hi){
   const i=(lo+hi)>>1;
   if(time>row[3+2*(i-start)])lo=i+1;else hi=i
 }
 const i=2+2*(lo-start),to=st[lo];
 let s=to.s,speed=0;
 if(lo>start&&time<row[i]){
   const from=st[lo-1],length=to.s-from.s;
   const [d,v]=movement(length,row[i]-row[i-1],time-row[i-1]);
   s=from.s+d;speed=v
 }
 return {trip,number:trip.number,label:trip.label,route,index:lo,s,speed,delay:0}
}

// The lamps are part of the existing static scenery. Share their coordinates
// with the route builder so the cab always stops before the protecting mast.
export const outsideMast=(route,s,between)=>route.outside?between&&s%486===42:[42,576,1344,1860,2244].includes(s);
export const tunnelMast=s=>s%144===0;
export const platformMast=(route,st)=>st.s-route.lead+st.length*.5+3.85;
const posts=new WeakMap();
export function signalPosts(route){
 if(posts.has(route))return posts.get(route);
 const list=[],end=route.stations.at(-1).s;
 for(const st of route.stations){
   if(st.id===2344&&st.s>0)continue;
   list.push({s:platformMast(route,st),stop:st.s})
 }
 for(let s=0;s<end;s+=6){
   if(!tunnelMast(s)&&!outsideMast(route,s,true))continue;
   const between=!route.stations.some(st=>Math.abs(st.s-route.lead-s-3)<=st.length*.5);
   if(!inTunnel(route,s)&&outsideMast(route,s,between))list.push({s:s+1,stop:s-6});
   if(inTunnel(route,s+3)&&tunnelMast(s)&&between)list.push({s:s+2.75,stop:s-4.25})
 }
 list.sort((a,b)=>a.s-b.s);
 posts.set(route,list);
 return list
}

// Captions and audible cuts share a single cue sheet. Offsets and lengths in
// the radio bank are real seconds, even at 2× or 4× simulation speed.
export const calls={
 check:{offset:0,duration:3.2,text:'2호선 관제입니다. 정상 운행 바랍니다.'},
 caution:{offset:4,duration:3.72,text:'앞 열차와 간격이 좁습니다. 감속 바랍니다.'},
 stop:{offset:8,duration:3.28,text:'전방 정지 신호 확인 바랍니다.'},
 hold:{offset:12,duration:3.86,text:'열차 간격 조정으로 출발 대기 바랍니다.'},
 depart:{offset:16,duration:3.34,text:'진행 신호 확인 후 출발 바랍니다.'},
 clear:{offset:20,duration:2.15,text:'간격 확보됐습니다.'}
};
// One block can clear while the next is still occupied. Keep the caution
// advice until there is a clear margin, avoiding an immediate second call.
const amberRange=690,clearRange=785,redRange=230,clearance=75;
export const advisorySpeed=45;
const body=r=>carCount(r)*carPitch;

export function signalReading(d){
 const s=d.run;
 const gap=Math.max(0,d.rear-s.s-eyeSetback);
 const distance=gap<1000?Math.round(gap)+' m':(gap/1000).toFixed(1)+' km';
 const headway=d.leader?'앞 열차 '+d.leader.number+' · '+distance:'앞 구간 비어 있음';
 const pause=d.held||d.blocksDeparture&&s.state!=='run';
 const label=pause?'정지 대기':d.aspect==='stop'?'정지 신호':d.active?'주의':'진행';
 const detail=pause?'신호 변경 대기':d.aspect==='stop'?(d.protect?'정지까지 '+Math.ceil(d.remaining)+' m':'역 정차 후 대기'):
    d.active?'제한 '+s.allowed+' km/h':d.leader?'앞 열차 '+distance:'간격 양호';
 const order=pause?'진행 지시까지 대기':d.aspect==='stop'?detail:
    d.active?advisorySpeed+' km/h 이하로 운행':'정상 운행';
 return {label,detail,headway,order}
}

export class Dispatch {
 constructor(run){
   this.run=run;this.lanes=serviceLanes(run.routes);
   this.reset()
 }
 reset(){
   const s=this.run;
   this.lane=this.lanes.find(x=>x.route.key===(s.route.key||'inner'));
   this.route=this.lane?.route||s.route;
   this.peer=this.lanes.find(x=>x.route.key===reverse[this.route.key]);
   this.origin=this.route.stations.find(st=>st.id===s.stops[0].id).s;
   this.posts=signalPosts(s.route);
   // Enabling control mid-service rejoins the published timetable, including
   // time skipped by quick boarding before the control option was enabled.
   this.offset=s.time<25*3600?0:s.trafficOffset;
   this.seen=new Set();this.behind=new Set();this.delays=new Map();
   this.checkInAgain();this.training=null;this.waiting=false;this.restartUntil=0;
   this.aspect='go';this.intervening=false;this.leader=null;this.stopAt=Infinity;
   this.updateFleet(true);this.refresh()
 }
 get time(){return this.run.time-this.offset}
 get remaining(){return Math.max(0,this.stopAt-this.run.s)}
 get held(){
   const s=this.run;
   return this.protect&&s.state==='run'&&s.v<.08&&
     (this.remaining<.25||(!s.auto||this.wasHeld)&&s.v<.01&&this.remaining<=3)
 }
 get blocksDeparture(){return this.aspect==='stop'&&this.remaining<3}
 get active(){return this.aspect!=='go'}
 checkInAgain(){
   this.log=[];this.current=null;this.indication=null;this.wasHeld=false;this.clearSince=null
 }
 // A clearly labelled, optional scene. Hold the actual preceding service at
 // Jamsillaru, then resume the original trip from its published departure.
 previewDelay(){
   const i=this.route.stations.findIndex(st=>st.id===215),s=this.run;
   const previous=this.lane.trips.filter(t=>t.start<i&&t.end>i&&t.number!==s.route.train&&
     t.row[3+2*(i-t.start)]<this.time).sort((a,b)=>b.row[3+2*(i-b.start)]-a.row[3+2*(i-a.start)])[0];
   if(!previous)return;
   const departure=previous.row[3+2*(i-previous.start)];
   this.checkInAgain();
   s.passLocked=false;
   this.training={number:previous.number,release:this.time+57,departure};
   this.behind.delete(previous.number);
   this.updateFleet(true);this.refresh()
 }
 tripDelay(number,time){
   return number===this.training?.number?Math.min(time,this.training.release)-this.training.departure:
     this.delays.get(number)||0
 }
 protectingPost(rear){
   if(rear-clearance>this.run.stops.at(-1).s+100)return null;
   return this.posts.findLast(p=>p.s<=rear-clearance)
 }
 // At 4× a brief stop can be shorter than a single transmission. Look
 // ahead in the timetable before repeating the stop instruction. Never
 // delay the train or change its signal to make room for the recording.
 longHold(){
   const time=this.time+(calls.hold.duration+.24)*this.run.rate;
   const train=sampleTrip(this.leader.trip,time-this.tripDelay(this.leader.number,time));
   if(!train)return false;
   const rear=train.s-this.origin-body(this.run.route)+eyeSetback;
   const post=this.protectingPost(rear);
   return !!post&&post.stop-this.run.s<=redRange
 }
 updateFleet(initial=false){
   const r=this.run,t=this.time,here=r.s+this.origin;
   if(!initial&&t>=this.sampled&&t-this.sampled<.033&&Math.abs(here-this.samplePos)<2)return;
   this.sampled=t;this.samplePos=here;
   const trainLength=body(r.route),lane=[],queue=[];
   for(const trip of this.lane?.trips||[]){
     const {number,row}=trip;
     if(number===r.route.train)continue;
     if(row[2]>t+30)break;
     const dt=this.tripDelay(number,t);
     const train=sampleTrip(trip,t-dt);
     if(!train)continue;
     train.delay=dt;
     // Never materialize a train inside the braking distance when activating
     // from a moving cab. A later service must queue, even during a long stop.
     if(!this.seen.has(number)){
       this.seen.add(number);
       if(train.s<=here+trainLength+clearance+r.stoppingDistance+24)this.behind.add(number)
     }
     if(this.behind.has(number))queue.push(train);else lane.push(train)
   }
   lane.sort((a,b)=>a.s-b.s);
   this.leader=lane[0]||null;
   // Preserve order behind the player. Hold back the *clock* of each blocked
   // trip so it cannot jump ahead or vanish while waiting at a red light.
   let boundary=here-trainLength-clearance;
   for(const train of queue.sort((a,b)=>b.s-a.s)){
     if(train.s>boundary){
       if(initial||train.s-boundary>5){
         const {trip}=train;
         if(this.route.stations[trip.start].s>boundary)continue;
         let a=trip.row[2],b=t-train.delay;
         for(let n=0;n<18;n++){
            const mid=(a+b)*.5;
            if(sampleTrip(trip,mid).s>boundary)b=mid;else a=mid
         }
         train.delay=t-a
       }else train.delay+=Math.max(0,t-this.lastFleetTime);
       this.delays.set(train.number,train.delay);
       train.s=boundary;train.speed=0
     }
     lane.push(train);boundary=train.s-trainLength-clearance
   }
   this.lastFleetTime=t;this.trains=lane;
   this.rear=this.leader?this.leader.s-this.origin-trainLength+eyeSetback:Infinity;
   // No signal at the end of the short route can protect a block which
   // the preceding train has already left beyond the playable track.
   const post=this.protectingPost(this.rear);
   const braking=r.stoppingDistance+12;
   // Avoid giving a proceed instruction just to stop again one short block
   // later. Keep the occupied stop line red until departure is practical.
   if((this.waiting||this.wasHeld)&&this.remaining<=3&&post&&post.stop-r.s<=redRange)return;
   const atPlatform=post&&r.v<.1&&Math.abs(post.stop-r.s)<2.5;
   if(post&&(post.stop>=r.s+braking||post.stop===this.stopAt||atPlatform)){
     this.stopAt=post.stop;this.mast=post.s
   }else{
     this.stopAt=this.rear-clearance;this.mast=this.stopAt+7
   }
 }
 // All six lanes use one simulation clock. Avoid building the whole diagram
 // on every physics tick when it is not visible.
 network(){
   const list=[...this.trains],time=this.time;
   for(const lane of this.lanes){
     if(lane===this.lane)continue;
     for(const trip of lane.trips){
       if(trip.row[2]>time+30)break;
       const train=sampleTrip(trip,time);
       if(train)list.push(train)
     }
   }
   // The 3D scene follows a through train over the Seongsu timetable seam
   // while it is still in view. Wrap the same cab on the opposite loop, too.
   if(this.peer?.route.cars===10){
     const {route,trips}=this.peer,length=route.stations.at(-1).s;
     for(const other of this.run.passing){
       if(list.some(t=>t.number===other.number&&t.route===route))continue;
       const trip=trips.find(t=>t.number===other.number);
       if(!trip)continue;
       const fromEnd=other.front+this.origin+this.route.lead*2+eyeSetback;
       const s=(length*2-fromEnd)%length;
       const index=route.stations.findIndex(st=>st.s>=s);
       list.push({trip,number:other.number,label:other.label,route,index,s,speed:other.speed,delay:0})
     }
   }
   return list
 }
 opposing(){
   return approaching(this.route,this.run.s+this.origin,this.time).map(tr=>({...tr,front:tr.front-this.origin}))
 }
 refresh(){
   const d=this.remaining,s=this.run;
   const beforeStop=s.willPass||this.stopAt<s.target.s-2.5;
   const atStop=Math.abs(this.stopAt-s.target.s)<=2.5;
   this.aspect=d<=redRange&&(beforeStop||atStop)?'stop':d<=(this.active?clearRange:amberRange)?'caution':'go';
   this.speed=this.active?Math.min(advisorySpeed,Math.floor(Math.sqrt(1.36*d)*3.6)):Infinity;
   // A signal at the end of the arrival platform governs departure, not
   // accuracy at the station marker. Station braking retains the last metre.
   this.protect=this.active&&beforeStop;
   if(!this.protect)this.speed=this.active?advisorySpeed:Infinity
 }
 // First stop lamp, last protected lamp, approach boundary. -1 means the
 // feature is off. With no train in range, every lamp is green.
 get lights(){
   return this.leader?[this.mast-.8,this.rear+body(this.run.route),this.mast-(this.active?clearRange:amberRange)]:[1e6,1e6,1e6]
 }
 radio(kind){
   const s=this.run;
   const message={kind,...calls[kind],at:s.time,number:this.leader?.number};
   this.log.unshift(message);if(this.log.length>6)this.log.length=6;
   this.current=message;
   s.events('radio')
 }
 tick(){
   const s=this.run;
   this.updateFleet();this.refresh();
   if(s.state!=='run')this.restartUntil=0;
   if(!s.cab.ready||!['run','ready'].includes(s.state))return;
   if(s.state==='ready'&&this.blocksDeparture){
     if(!this.waiting&&this.longHold())this.radio('hold');
     this.waiting=true;
     return
   }
   if(this.waiting){
      this.waiting=false;this.radio('depart');this.indication=this.aspect;
      if(s.auto)s.depart();
      return
   }
   if(s.state!=='run')return;
   if(this.held){
      if(!this.wasHeld&&this.longHold())this.radio('hold');
      this.wasHeld=true;this.restartUntil=s.time+19;
      this.indication='stop';return
   }
   // A red lamp beyond the station does not ask a driver to stop twice.
   const next=this.aspect==='stop'&&!this.protect?'caution':this.aspect;
   const prev=this.indication;
   if(next!=='go')this.clearSince=null;
   if(this.wasHeld){
     this.wasHeld=false;
     this.radio('depart');this.indication=next;
     return
   }
   if(prev===next)return;
   if(next==='stop'){
     if(this.current?.kind==='depart'&&s.time-this.current.at<(calls.depart.duration+.16)*s.rate&&this.remaining>s.stoppingDistance+30)return;
     this.radio('stop')
   }
   else if(this.current&&s.time-this.current.at<4*s.rate)return;
   else if(next==='go'&&prev&&s.time-(this.clearSince??=s.time)<4)return;
   else if(next==='go')this.radio(prev?'clear':'check');
   else if(prev!=='stop')this.radio('caution');
   this.indication=next
 }
 // A continuous braking envelope guards the fixed stop line in either
 // driving mode. A stronger driver request, including EB, always wins.
 protectMotion(a,dt){
   const s=this.run;
   this.intervening=false;
   if(s.kph>=advisorySpeed-.15||s.request<0)this.restartUntil=0;
   const restart=s.time<this.restartUntil;
   if(restart&&s.auto)a=Math.min(a,.71);
   if(!this.active&&!restart)return a;
   const d=this.remaining;
   const vmax=advisorySpeed/3.6;
   let demand=this.active?(vmax-s.v)*1.27:Infinity;
   if(this.protect){
     const curve=Math.sqrt(2*.685*Math.max(0,d-.065));
     demand=Math.min(demand,d<1.9?1.68*(d-.045)-1.85*s.v:(curve-s.v)*1.32-.685)
   }
   const stopped=this.held;
   const allowed=stopped?0:Math.max(-.79,demand);
   this.intervening=a>allowed+.001||stopped;
   // Capture only time lost to an enforced restriction, never a voluntary
   // pause. The final credit is also bounded by the actual late arrival.
   const recovery=restart&&(s.auto||s.request>0);
   if(!s.untimed&&!s.willPass&&s.request!==-8&&(this.intervening||recovery||s.v>0&&this.protect&&s.v>=this.speed/3.6-.9)){
     const pace=Math.min(lineLimit(s.route,s.s)/3.6,s.leg/Math.max(1,stamp(s.target.arrival)-stamp(s.here.departure)-19));
     s.controlDelay+=dt*Math.max(0,1-s.v/pace)
   }
   return Math.min(a,allowed)
 }
}
