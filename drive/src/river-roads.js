// Road geometry and traffic share one metre frame along the Han.
import {up,unit,cross,sub,vadd,len} from './path.js';
import {M} from './mesh.js';
import {clamp} from './sim.js';

// Continue the deck to the banks. Use the same centreline for the asphalt,
// paint, guardrails and moving wheels, including along the station curve.
export function bridgeRamp(b,path,s,t){
 const {point}=path.road;
 const at=z=>{const pose=path.frame(z);return (x,h)=>point(pose,x,h)};
 const a=at(s),end=at(t);
 const slab=(x,w,h,depth,col,mat)=>{
    const ring=p=>[p(x,h-depth),p(x+w,h-depth),p(x+w,h),p(x,h)];
    b.shell(ring(a),ring(end),col,mat,false)
 };
 slab(-2.042,4.23,-.012,.63,0x99958a,M.concrete);
 const strip=(x,w,h,c,m)=>b.quad(a(x,h),a(x+w,h),end(x+w,h),end(x,h),c,m);
 strip(-2.042,4.23,0,0x48494a,M.road);
 for(const x of [-1.708,1.608])strip(x,.081,.016,0xe1ddd0,M.paint);
 for(const x of [-1.971,2.108]){
    slab(x-.12,.24,.29,.43,0xa8a295,M.concrete);
    for(const h of [.471,1.021,1.437])slab(x-.032,.064,h+.032,.064,0xadb3ae,M.galvanized);
    b.quad(a(x,.471),end(x,.471),end(x,1.4),a(x,1.4),0x777974,M.fence,[s*.95,0,t*.95,.927]);
    for(let z=s;z<t;z+=2){
       const p=at(z);b.beam(p(x,.28),p(x,1.45),.078,0x939b9c,M.galvanized)
    }
 }
 // Tie into the viaduct rather than planting piers in the roads below.
 if(s%18===0){
    const k=path.frame(s),x=path.road.dir===1?0:k.op;
    const bottom=a(0,-.72);
    b.beam(k.point(x,-1.66),bottom,1.12,0x99958a,M.concrete,.63)
 }
}

// Shift the phase seam past the ramps, preserving every car's position
// on the original span. Only recycle between the two off-deck ends.
export function bridgeTraffic(path,clock,eyeS,visit){
 const lane=path.road;
 if(!lane||eyeS+760<lane.min||eyeS-96>lane.max)return;
 const {dir,origin,min,max,point}=lane;
 const lead=dir>0?origin-min:max-origin;
 for(let i=0;i<40;i++){
    const d=(i*42.83+clock*14.55+lead)%1742-lead;
    const s=origin+dir*d;
    if(s<min+3||s>max-3||s<eyeS-96||s>eyeS+760)continue;
    const k=path.pose(s),p=point(k,0,.004);
    let f=dir>0?k.f:k.f.map(x=>-x);
    if(lane.approach(s)){
       f=unit(sub(point(path.pose(s+dir*1.46)),point(path.pose(s-dir*1.46))))
    }
    const r=unit(cross(up,f));
    visit(i%4,p,r,cross(f,r),f)
 }
}

// Gangbyeonbuk-ro. The slip roads descend to the lower street grid.
const level=(x,y)=>40+.375*x-y;
export const bankHeight=(x,y,raised)=>8.41+(raised?5.665*clamp((159-level(x,y))/63,0,1):0);
export const streetWidth=lanes=>Math.min(16,lanes*3.37+1.17);

// Join directed OSM ways before placing vehicles. A car must not vanish
// just because the lane count changes alongside the cab window.
export function* throughLanes(roads,through){
 const node=(xy,i)=>xy.at(i)+','+xy.at(i+1);
 const starts=new Map(),ends=new Set();
 for(const id of through){
    const [n,,xy]=roads[id];
    starts.set(node(xy,0),{n,xy});ends.add(node(xy,-2))
 }
 for(const [key,first] of starts){
    if(ends.has(key))continue;
    const parts=[];
    for(let part=first;part;part=starts.get(node(part.xy,-2)))parts.push(part);
    const count=Math.min(...parts.map(p=>p.n));
    for(let lane=0;lane<count;lane++){
       const points=[];
       for(const {n,xy} of parts)walk(xy,true,(p,q,at,l)=>{
          const offset=streetWidth(n)*(.5-(lane+.5)/n);
          const a=at(0,offset),z=at(l,offset);
          if(!points.length)points.push(a);
          else points[points.length-1]=vadd(a,sub(points.at(-1),a),.5);
          if(l>32)points.push(at(14,offset),at(l-14,offset));
          points.push(z)
       });
       for(const p of points)p[1]=bankHeight(p[0],-p[2],true)-.032;
       yield {points,lane}
    }
 }
}

// Break long runs at both changes of grade like the baked asphalt triangles.
// Keep a continuous distance along each ring for dash and lighting spacing.
function walk(xy,raised,visit){
 let distance=0;
 const point=i=>[xy[i],bankHeight(xy[i],xy[i+1],raised),-xy[i+1]];
 for(let i=2;i<xy.length;i+=2){
    let p=point(i-2);
    const q=point(i),a=level(p[0],-p[2]),b=level(q[0],-q[2]);
    const step=t=>{
       const l=len(p,t);
       if(l<.005)return;
       const f=unit(sub(t,p)),left=unit(cross(up,f));
       const at=(d=0,x=0,h=0)=>vadd(vadd(vadd(p,f,d),left,x),up,h);
       visit(p,t,at,l,distance,f,left);
       distance+=l;p=t
    };
    if(raised)for(const d of a<b?[96,159]:[159,96]){
       if(d<=Math.min(a,b)||d>=Math.max(a,b))continue;
       const t=vadd(p,sub(q,p),(d-level(p[0],-p[2]))/(b-level(p[0],-p[2])));
       t[1]=bankHeight(t[0],-t[2],true);
       step(t)
    }
    step(q)
 }
}

export function riverRoads(b,bank,clear){
 for(const section of [bank.express,bank.local]){
    const {faces,edges,lines}=section,raised=section===bank.express;
    const at=i=>[faces[i],bankHeight(faces[i],faces[i+1],raised),-faces[i+1]];
    for(let i=0;i<faces.length;i+=6)b.tri(at(i),at(i+2),at(i+4),0x5e6061,M.road);
    for(const xy of edges)walk(xy,raised,(p,q,pt,l,start,f,left)=>{
       // The union's winding keeps the asphalt to the left, including
       // islands. No parapet can run through the middle of a merge.
       const floor=t=>[t[0],5.48,t[2]];
       b.quad(floor(p),floor(q),q,p,0x97958f,M.concrete,null,[.57,.57,.92,.92]);
       const span=(x,y,w,h,col,m)=>b.beam(pt(0,x,y),pt(l,x,y),w,col,m,h,up,1,false);
       span(0,raised?.289:.065,raised?.34:.244,raised?.654:.16,0xaaa89f,M.concrete);
       if(!raised)return;
       span(0,-.271,.465,.553,0xb3b1a8,M.concrete);
       span(0,.646,.307,.079,0xccc8b9,M.concrete);
       if(l>2)span(.518,.033,.132,.012,0xe0b75e,M.paint);
       for(let d=18-start%36;d<l;d+=36){
          if(d<0||!clear(pt(d),3.2)||Math.abs(pt(d)[0])>590)continue;
          b.pipe(pt(d,0,.612),pt(d,0,7.33),.087,0x717879,M.metal,7);
          b.beam(pt(d,0,7.27),pt(d,1.62,7.805),.098,0x8c9291,M.galvanized);
          b.box(pt(d,1.918,7.753),.876,.15,.324,0x69706f,M.metal,left,up,f);
          b.box(pt(d,1.919,7.669),.769,.048,.26,0xffdfaa,M.diffuser,left,up,f)
       }
    });
    for(const xy of lines)walk(xy,raised,(p,q,pt,l,start)=>{
       // Work in surface distance, preserving the phase on both sides
       // of every joint, even on very short pieces cut at a junction.
       for(let d=-(start%10);d<l;d+=10){
          const a=Math.max(d,0),z=Math.min(l,d+4.25);
          if(z-a<.04)continue;
          b.quad(pt(a,-.079,.042),pt(z,-.079,.042),pt(z,.079,.042),pt(a,.079,.042),0xe4e1d9,M.paint)
       }
    })
 }
}
