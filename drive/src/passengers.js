import {firstCarDoors as doors,benches} from './consist.js';
import {seatStyles} from './rider-format.js';
import {doorSide} from './services.js';

// Local passenger decisions use the simulation clock, never the render
// frame. Cab, doorway inset and walking camera can sample the same instant
// in any order. All distances are metres relative to the front threshold.
const clamp=t=>Math.max(0,Math.min(1,t));
function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const fraction=x=>x-Math.floor(x);
const rand=(seed,n)=>fraction(Math.sin(seed*91.037+n*13.141)*43758.5453123);
const outfits=[0,4,14,10,6,2,5,13,9,7,1,3,12,11,8];
const older=id=>id>=9&&id<=11;
function pick(n,used,priority=false){
  const at=((n%15)+15)%15;
  for(let j=0;j<outfits.length;j++){
    const id=priority?9+((n%3+3+j)%3):outfits[(at+j)%15];
    if(used.has(id)||older(id)!==priority)continue;
    used.add(id);
    return id
  }
  throw Error('No available outfit for this doorway')
}
// Leave clearance for the partition poles at the ends of each bench.
// Approach every seat from the closest threshold, never across another
// door's queue. The last vestibule also serves the priority bench.
const spots=doors.map((door,bay)=>benches.flatMap(b=>b.seats.slice(1,-1).flatMap(x=>{
  if(Math.abs(x-door)>2.05)return [];
  return [-1,1].map(side=>({x,side,priority:b.priority,bay}))
})));
function destination(id,seed,bay,remaining,others,preferred){
  const senior=older(id),near=others.filter(p=>p.bay===bay);
  const free=spots[bay].filter(s=>s.priority===senior&&!others.some(p=>p.z*s.side>0&&Math.abs(p.x-s.x)<.765));
  const score=s=>{
    const dist=Math.abs(doors[bay]-s.x);
    const spread=near.some(p=>(p.x-doors[bay])*(s.x-doors[bay])>0)?1.1:0;
    const interest=preferred?(preferred[0]===s.side?0:2)+(preferred[1]===Math.sign(s.x-doors[bay])?0:2):0;
    return dist*.66+spread+interest
       +.57*rand(seed,s.x+s.side)
  };
  const spot=free.sort((a,b)=>score(a)-score(b))[0];
  const sit=senior||remaining>1||rand(seed,8)>.39||!!preferred;
  const z=spot.side*(sit?.723:.53);
  const yaw=-spot.side*Math.PI/2+(sit?0:.78*(rand(seed,1)-.5));
  // Prefer different silhouettes for neighbouring seats. Choose once,
  // rather than reshuffling passengers each time the next station changes.
  const styles=senior?[3,0]:[0,1,2,4,5];
  const first=preferred?others.length:Math.floor(rand(seed,21)*seatStyles.length);
  const rank=style=>{
    let score=(style+seatStyles.length-first)%seatStyles.length;
    for(const p of others)if(p.seat&&p.posture===style)
      score+=8+(Math.sign(p.z)===spot.side?32:12)/(1+Math.abs(p.x-spot.x));
    return score
  };
  const posture=styles.sort((a,b)=>rank(a)-rank(b))[0];
  return {id,seed,bay,remaining,x:spot.x,z,yaw,seat:sit?1:0,priority:spot.priority,posture,
    phase:rand(seed,2),pace:(senior?1.16:1.31)+.26*rand(seed,3)}
}
export function initialRiders(stop){
  const riders=[],used=new Set();
  const sign=doorSide(stop),group=stop.id-214;
  for(const [j,[bay,side,direction,stops]] of [
    [0,1,1,1],[1,-1,-1,1],[2,-1,1,1],[3,1,1,3],[1,1,1,3],[2,1,-1,2]
  ].entries()){
    const id=pick(group+[0,7,14,0,6,9][j],used,bay===3);
    riders.push(destination(id,stop.id*19+j,bay,stops,riders,[side*sign,direction]))
  }
  return riders
}

// A journey lasts a number of served stops. Through running must neither
// empty the train nor subtract a stop from any passenger's journey.
const plans=new WeakMap();
export function exchange(sim){
  const {target,idx,finishIndex,continuing}=sim;
  const riders=sim.riders??initialRiders(sim.cabinOrigin);
  const terminal=idx===finishIndex&&!continuing;
  const cached=plans.get(riders);
  if(cached?.station===target&&cached.terminal===terminal)return cached;
  const edge=doorSide(target),used=new Set(riders.map(p=>p.id));
  const staying=[],outgoing=[],incoming=[];
  const result={terminal,station:target,edge,staying,outgoing,incoming,exits:[]};
  for(const rider of riders){
    if(!terminal&&rider.remaining>1)staying.push({...rider,remaining:rider.remaining-1});
    else outgoing.push(rider)
  }
  const next=staying.slice();
  for(const [bay,door] of doors.entries()){
    const leaving=outgoing.filter(p=>p.bay===bay).sort((a,b)=>
      (Math.abs(a.x-door)-a.z*edge*.45)-(Math.abs(b.x-door)-b.z*edge*.45));
    let clear=0;
    for(const p of leaving){
      // Each door has its own release time, including a second alighter.
      const trip=exitPath(p,edge,clear);
      result.exits.push(trip);
      clear=trip.cross
    }
    if(terminal)continue;
    const seed=target.id*29+bay*17;
    const near=next.filter(p=>p.bay===bay);
    // A one-stop rider may stay standing. Avoid tied destinations at a
    // doorway so a single file can leave even on the shortest manual stop.
    if(near.length>=2||near.length&&next.length>=6&&rand(seed,7)<.58)continue;
    const choices=[1,2,3].filter(n=>!near.some(p=>p.remaining===n));
    const n=choices[Math.floor(rand(seed,2)*choices.length)];
    // Only eligible riders enter the rear priority bay. Other passengers
    // always choose an ordinary seat, even if the violet bench is empty.
    const priority=bay===3&&!near.some(p=>p.priority);
    const id=pick(target.id-214+bay*7,used,priority);
    const rider=destination(id,seed,bay,n,next);
    next.push(rider);
    incoming.push(entryPath(rider,edge,clear))
  }
  result.next=next;
  plans.set(riders,result);
  return result
}

// The path is in a vestibule's local frame with the open platform at +z.
// Walk in the clear centre first, then turn between the safety partitions.
// Each queue reserves the threshold until the previous person's back has
// cleared the screen door. Longitudinal walking is on the outer platform.
function exitPath(p,side,previous){
  const {seed,pace,bay}=p,x=p.x-doors[bay],dir=Math.sign(x),z=p.z*side;
  const rise=p.seat*(older(p.id)?1.04:.86+.15*rand(seed,6));
  const reaction=.035+.254*rand(seed,4);
  const travel=Math.min(2.49,(Math.abs(x)+1.19-z*.22)/pace+.19);
  const cross=Math.max(previous+.87,Math.max(rise+travel,Math.min(3.52,reaction+rise+travel)));
  const start=cross-travel,turn=start+travel*.28;
  const lane=3.98+.30*rand(seed,9);
  // Outer lane speed has little variance. This lets a slower traveller
  // merge without overtaking someone who left through the next door.
  const speed=1.23+.09*rand(seed,10);
  const knots=[
    [start,x,z],[turn,x*.69,z*.31],
    [cross-travel*.37,dir*.24,.544],[cross,.038*dir,1.54],
    [cross+.67,.045,2.46],[cross+1.43,.28,3.414],
    [cross+2.09,.92,lane-.105],[cross+2.83,1.845,lane],
    [cross+3.83,1.845+speed,lane]
  ];
  return {rider:p,start,rise,cross,side,knots,speed}
}
function entryPath(p,side,clear){
  const {seed,bay,pace}=p,x=p.x-doors[bay],dir=Math.sign(x),z=p.z*side;
  const delay=.38+.14*rand(seed,5);
  const start=clear?clear+delay:1.04+.54*rand(seed,9);
  const cross=start+Math.min(1.49,2.01/pace);
  const finish=Math.min(7.58,cross+(Math.abs(x)+1.19+z*.08)/pace+.20);
  const sit=p.seat*(older(p.id)?1.1:.91+.13*rand(seed,2));
  const wait=-1.02-.14*rand(seed,1),line=2.79+.18*rand(seed,4);
  return {rider:p,start,cross,finish,side,sit,knots:[
    [start,wait,line],[start+(cross-start)*.53,-.408,2.40],
    [cross,-.043,1.54],[cross+(finish-cross)*.356,dir*.198,.527],
    [finish-(finish-cross)*.285,x*.708,z*.35],[finish,x,z]
  ]}
}

// Hermite paths have continuous velocity at corners. The gait uses actual
// distance, so waiting longer at a door doesn't make the feet run in place.
function follow(knots,t,from,to,runout=0){
  const last=knots.length-1,first=knots[0],end=knots[last],finish=end[0];
  const length=j=>Math.hypot(knots[j+1][1]-knots[j][1],knots[j+1][2]-knots[j][2]);
  if(t<=first[0])return {x:first[1],z:first[2],yaw:from,weight:0,distance:0};
  let i=0,distance=0;
  while(i<last&&knots[i+1][0]<=t)distance+=length(i++);
  if(i===last){
    const walk=(t-finish)*runout;
    return {x:end[1]+walk,z:end[2],yaw:to,weight:runout?1:0,distance:distance+walk}
  }
  const a=knots[i],b=knots[i+1],span=b[0]-a[0],u=(t-a[0])/span;
  const slope=(j,k)=>j===0?0:j===last?(k===1?runout:0):
    (knots[j+1][k]-knots[j-1][k])/(knots[j+1][0]-knots[j-1][0]);
  const sample=(k,v)=>{
    const d=b[k]-a[k],m=span*slope(i,k),n=span*slope(i+1,k);
    const q=3*d-2*m-n,r=m+n-2*d;
    return v?(m+u*(2*q+3*u*r))/span:a[k]+u*(m+u*(q+u*r))
  };
  const x=sample(1),z=sample(2),vx=sample(1,true),vz=sample(2,true);
  const fadeIn=smooth(first[0],first[0]+.57,t),fadeOut=runout?0:smooth(finish-.821,finish-.018,t);
  const yaw=angle(angle(from,Math.atan2(vz,vx),fadeIn),to,fadeOut);
  const weight=smooth(first[0],first[0]+.27,t)*(runout?1:1-smooth(finish-.304,finish,t));
  return {x,z,yaw,weight,distance:distance+Math.hypot(x-a[1],z-a[2])}
}
// The feet follow the floor curve. A person's torso turns more slowly
// and the head leads it into the next bend. Cache the unwrapped headings
// once per path so low frame rates and time compression stay deterministic.
const headings=new WeakMap(),walkways=new WeakMap();
function directions(trip,exiting,t){
  const {knots,side,rider,speed,start}=trip;
  const hz=30,span=knots.at(-1)[0]-start;
  let values=headings.get(trip);
  if(!values){
    const size=Math.ceil(span*hz),raw=new Float32Array(size+1);
    const from=exiting?rider.yaw*side:-1.023,to=exiting?0:rider.yaw*side;
    raw[0]=from;
    const walk=[];
    for(let i=1;i<=size;i++){
      const pose=follow(knots,start+i/hz,from,to,speed);
      raw[i]=angle(raw[i-1],pose.yaw,1);
      if(pose.z<1.94)walk.push(pose)
    }
    // Limit angular velocity before filtering. Reserve the end orientation
    // so even a short turn into the seat arrives square to the aisle.
    const max=3.42/hz;
    for(let i=1;i<size;i++)raw[i]=Math.max(raw[i-1]-max,Math.min(raw[i-1]+max,raw[i]));
    for(let i=size-1;i>0;i--)raw[i]=Math.max(raw[i+1]-max,Math.min(raw[i+1]+max,raw[i]));
    values=new Float32Array(size+1);
    for(let i=0;i<=size;i++){
      const r=Math.min(7,i,size-i);
      let sum=0;
      for(let j=-r;j<=r;j++)sum+=raw[i+j];
      values[i]=sum/(2*r+1)
    }
    headings.set(trip,values);
    walkways.set(trip,walk)
  }
  const at=dt=>{
    const u=clamp((t-start+dt)/span)*(values.length-1);
    const i=Math.floor(u);
    return values[i]+(u-i)*(values[Math.ceil(u)]-values[i])
  };
  return {now:at(0),ahead:at(.292)}
}
// Pick the free side of the player's position before reaching them, not
// just when bodies overlap. Return smoothly to the reserved doorway/seat.
// The path is clipped by the actual partition and by the two door posts.
function giveWay(trip,p,viewer){
  if(!viewer||p.weight<=0||p.z>2.13)return;
  const x=viewer.x-doors[trip.rider.bay],z=viewer.z*trip.side;
  if(Math.abs(x-p.x)>1.89||Math.abs(z-p.z)>1.89)return;
  const path=walkways.get(trip);
  let best=.54*.54,j=-1;
  for(let i=0;i<path.length;i++){
    const d=(x-path[i].x)**2+(z-path[i].z)**2;
    if(d<best){best=d;j=i}
  }
  if(j<0)return;
  const a=path[Math.max(0,j-4)],b=path[Math.min(path.length-1,j+4)];
  const scale=1/Math.max(.01,Math.hypot(a.x-b.x,a.z-b.z));
  const nx=(b.z-a.z)*scale,nz=(a.x-b.x)*scale;
  const c=path[j],dot=(c.x-x)*nx+(c.z-z)*nz;
  const offset=(Math.sign(dot)||1)*(.54-Math.sqrt(best))*
    (1-smooth(.06,1.23,Math.abs(c.distance-p.distance)))*p.weight*(1-smooth(1.45,2.13,p.z));
  const dx=p.x+nx*offset,dz=p.z+nz*offset;
  const reach=.38+.145*(1-smooth(.59,1.34,Math.abs(dz)));
  // Project diagonally out of the blocked corner. Snapping to either
  // wall when the nearer side changes makes the passenger jump sideways.
  const clip=Math.max(0,Math.min(Math.abs(dx)-reach,Math.abs(dz)-.50))*
    (1-smooth(1.035,1.36,Math.abs(p.x)));
  p.x=dx-Math.sign(dx)*clip;
  p.z=dz-Math.sign(dz)*clip;
}
function step(trip,t,exiting,viewer){
  const {rider,knots,side,start,cross,speed,finish,rise,sit}=trip;
  const turn=rider.yaw*side;
  const pose=exiting?follow(knots,t,turn,0,speed):follow(knots,t,-1.023,turn);
  const heading=directions(trip,exiting,t);
  pose.yaw=heading.now;
  giveWay(trip,pose,viewer);
  const seat=exiting?(rise?clamp((start-t)/rise):0):(sit?clamp((t-finish)/sit):0);
  const role=exiting?(t<=start-(rise||0)?'car':t<cross+.89?'exit':'outside'):
    (t<=start?'queue':t>=finish+sit?'car':'enter');
  const placement=smooth(1.54,2.65,pose.z);
  const ahead=heading.ahead-heading.now;
  const waiting=smooth(start-.96,start-.3,t)*(1-smooth(start,start+.5,t));
  const glance=exiting?Math.sign(rider.x-doors[rider.bay])*Math.sign(rider.z)*-.48:-side*.28;
  const look=Math.max(-.58,Math.min(.58,side*ahead*.53+waiting*glance));
  return {...rider,...pose,role,seat,placement,x:doors[rider.bay]+pose.x,z:side*pose.z,yaw:side*pose.yaw,look}
}
function onboard(p,station){
  return {...p,station,placement:0,role:'car',weight:0,distance:0}
}
export function passengerFlow(sim,viewer=null){
  const {target,exchangeAt,departed,elapsed}=sim,now=exchangeAt==null?0:elapsed-exchangeAt;
  const flow=exchange(sim),list=flow.staying.map(p=>onboard(p,target));
  function out(trip,t,stop){
    const p=step(trip,t,true,viewer);
    if(p.x<39)list.push({...p,station:stop})
  }
  for(const trip of flow.exits)out(trip,now,target);
  if(sim.left<245){
    for(const trip of flow.incoming)list.push({...step(trip,now,false,viewer),station:target})
  }
  if(departed&&Math.abs(sim.s-departed.at.s)<64){
    for(const trip of departed.exits)out(trip,elapsed+departed.wait-departed.opened,departed.at)
  }
  return list
}
