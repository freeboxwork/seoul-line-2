import {coverDepth,inTunnel,portalsOf,riverSpan} from './services.js';
import {clamp, mix,smooth} from './sim.js';
export const vadd=(v,w,f=1)=>[v[0]+w[0]*f,v[1]+w[1]*f,v[2]+w[2]*f,v[3]];
export const sub=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const unit=v=>{let s=1/(Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2])||1);return [v[0]*s,v[1]*s,v[2]*s]};
export const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
export const up=[0,1,0],side=[1,0,0],forward=[0,0,-1];
export const deg=Math.PI/180;
export function rand(seed){
 let t=seed|0;
 return (a=0,b=1)=>{
    t=t+0x6D2B79F5|0;let z=t;
    z=Math.imul(z^z>>>15, z|1);z^=z+Math.imul(z^z>>>7,z|61);
    return a+(b-a)*((z^z>>>14)>>>0)/4294967296;
 }
}
const spline=(a,b,c,d,t)=>b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*b-a-3*c+d)));
// The surveyed span is shorter than the motor lane. Join the road on
// the same 6 m strip boundaries as the deck. Offsets are measured from
// the east track, irrespective of the direction the train is running.
function jamsilLane(data){
 const span=data.outside?data.bridges.find(b=>b.name==='잠실철교'):
   data.bridge&&{lo:data.bridge[0],hi:data.bridge[1],reverse:false};
 if(!span)return null;
 const {lo,hi,reverse}=span,dir=reverse?1:-1;
 const north=Math.ceil((reverse?hi:lo)/6)*6,south=Math.ceil((reverse?lo:hi)/6)*6;
 const min=Math.min(north+dir*180,south-dir*132),max=Math.max(north+dir*180,south-dir*132);
 function approach(s){
   if(s<min||s>max)return 0;
   return Math.max(0,(s-north)*dir,(south-s)*dir)
 }
 // Bend around Gangbyeon's 8 m wide platform before descending.
 function offset(s){
   return 4.492+6.65*smooth(0,78,(s-north)*dir)+1.92*smooth(0,84,(south-s)*dir)
 }
 function point(k,x=0,h=0){
   const s=k.p[3];
   const drop=6.3*smooth(56,194,(s-north)*dir)+6.8*smooth(0,138,(south-s)*dir);
   return k.point((reverse?0:k.op)+dir*(offset(s)+x),-.431-drop+h)
 }
 return {dir,origin:reverse?lo:hi,min,max,point,approach,offset}
}
export function alignment(data){
 const {path:q,ds,start,portal,stations}=data;
 const end=stations.at(-1).s;
 function at(s){
   let k=clamp((s-start)/ds,1,q.length-2.001),i=k|0,t=k-i;
   const a=q[i-1],b=q[i],c=q[i+1],d=q[i+2];
   return [spline(a[0],b[0],c[0],d[0],t),spline(a[2],b[2],c[2],d[2],t),-spline(a[1],b[1],c[1],d[1],t),s]
 }
 const width=s=>{
   let k=clamp((s-start)/ds,0,q.length-1.001),i=k|0;
   return mix(q[i][3],q[i+1][3],k-i);
 };
 function pose(s,span=1){
   const p=at(s),f=unit(sub(at(s+span),at(s-span))),r=unit(cross(f,up)),u=cross(r,f);
   return {p,f,r,u,op:-width(s),point(x,y,l=0){
     return [p[0]+r[0]*x+u[0]*y+f[0]*l,p[1]+u[1]*y+f[1]*l,p[2]+r[2]*x+u[2]*y+f[2]*l,s+l]
   }}
 }
 const cache=new Map();
 function frame(s){
   let k=cache.get(s);
   if(!k){
     k=pose(s);
     if(cache.size>32768)cache.clear();
     cache.set(s,k)
   }
   return k;
 }
 const point=(s,x=0,h=0)=>frame(s).point(x,h);
 const station=s=>{
   for(let j=0;j<stations.length;j++){
     const end=stations[j].s;
     if(s>=end-data.lead-stations[j].length/2&&s<=end-data.lead+stations[j].length/2)return j;
   }
   return -1
 };
 const fadeStation=s=>{
   let k=0;
   for(const o of stations){
      const h=o.length*.5;
      k=Math.max(k,smooth(h+17.5,h-11.5,Math.abs(s-o.s+data.lead)))
   }
   return k
 }
 const bridge=s=>data.outside?!!riverSpan(data,s):s>=data.bridge[0]-85&&s<data.bridge[1]+22;
 const under=s=>inTunnel(data,s),depth=s=>coverDepth(data,s);
 return {data,at,pose,frame,point,width,station,fadeStation,portal,bridge,under,depth,end,road:jamsilLane(data),portals:portalsOf(data)}
}

// The mapped roads, riverbanks and parks can all cross underneath the
// elevated railway. Reserve the complete double-track footprint in plan,
// including both platform edges, bridge decks and the ramp's sound walls.
// A short capsule follows each bend. Index by world Z for cheap lookups
// while building the city, with no per-frame clipping or camera dependence.
// Jamsil vegetation is authored along the short run. A gallery link may
// start the camera on either branch, even though the shared city is
// built once for the entire session. Reserve both directions up front.
export function landscapePlan(short,network){
 const waterfront=alignment(short);
 const clearances=[railwayClearance(waterfront)];
 for(const route of network){
    if(route.outside?.length)clearances.push(railwayClearance(alignment(route)))
 }
 return {waterfront,clear:(p,r)=>clearances.every(fn=>fn(p,r))}
}
export function railwayClearance(path){
 const steps=prepareClearance(path);
 let piece;
 do{piece=steps.next()}while(!piece.done);
 return piece.value
}
export function* prepareClearance(path){
 const {stations,lead}=path.data;
 const first=stations[0].s-lead-stations[0].length*.5-48;
 const reserve=clearanceIndex();
 const sample=s=>{
    const k=path.pose(s);
    const p=k.point(k.op*.5,0);
    let width=path.station(s)>=0?8.4:path.bridge(s)?6.84:3.2;
    if(path.road?.approach(s))width=Math.max(width,path.road.offset(s)+2.36);
    return {x:p[0],z:p[2],radius:width-k.op*.5}
 };
 let a=sample(first),budget=0;
 for(let s=first+3;s<=(path.data.outside?path.end+208:path.portal+6);s+=3){
    if(path.depth(s)>54){a=null;continue}
    if(!a){a=sample(s);continue}
    if(++budget===315){budget=0;yield}
    const b=sample(s);
    const radius=Math.max(a.radius,b.radius)+.24;
    reserve.add(a.x,a.z,b.x,b.z,radius);
    a=b
 }
 return reserve.clear
}

// Union of horizontal capsules. The round ends also reserve the outside
// of a bend and the gaps between neighbouring segments of different widths.
export function clearanceIndex(){
 const rows=new Map(),row=z=>Math.floor(z/24);
 function add(x,z,ex,ez,radius){
    const dx=ex-x,dz=ez-z;
    const segment={x,z,dx,dz,inv:1/Math.max(.0001,dx*dx+dz*dz),radius};
    const end=row(Math.max(z,ez)+radius);
    for(let j=row(Math.min(z,ez)-radius);j<=end;j++){
       if(!rows.has(j))rows.set(j,[]);
       rows.get(j).push(segment)
    }
 }
 function clear(position,reach){
    const x=position[0],z=position[2],end=row(z+reach);
    for(let j=row(z-reach);j<=end;j++){
       const segments=rows.get(j);
       if(!segments)continue;
       for(const k of segments){
          const px=x-k.x,pz=z-k.z,r=k.radius+reach;
          if(Math.abs(px)>r+Math.abs(k.dx))continue;
          const t=clamp((px*k.dx+pz*k.dz)*k.inv,0,1);
          const u=px-t*k.dx,v=pz-t*k.dz;
          if(u*u+v*v<=r*r)return false
       }
    }
    return true
 }
 return {add,clear}
}
