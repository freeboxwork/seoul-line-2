import assert from 'node:assert/strict';
import test from 'node:test';
import city from '../drive/data/city.json' with {type:'json'};
import short from '../drive/data/route.json' with {type:'json'};
import districts from '../drive/data/districts.json' with {type:'json'};
import network from '../drive/data/network.json' with {type:'json'};
import {alignment,landscapePlan} from '../drive/src/path.js';
import {openAir,doorSide} from '../drive/src/services.js';
import {metropolis,prepareDistrict,plantingClearance,districtTraffic} from '../drive/src/city.js';
import {M,Builder} from '../drive/src/mesh.js';
import {Run} from '../drive/src/sim.js';
import {bankHeight,throughLanes,bridgeRamp,bridgeTraffic} from '../drive/src/river-roads.js';
import {SECTION,Strip} from '../drive/src/rail.js';
import {platform} from '../drive/src/station.js';

test('wind-blown tree cards clear the full widths of all surveyed carriageways',t=>{
 const {waterfront,clear}=landscapePlan(short,network.services);
 const allow=plantingClearance(clear,city.roads,districts.areas);
 // Independent distance check of the geometry sent to WebGL, including
 // both crossed billboards. Use longitudinal slices to keep the audit small.
 const bands=new Map();
 for(const geo of [city,...districts.areas])for(const road of geo.roads){
    const n=road[0],p=road.at(-1);
    const r=(geo===city?Math.min(16,3.37*n+1.17):Math.min(19.6,3.28*n+.86))/2;
    for(let i=2;i<p.length;i+=2){
       const x=p[i-2],y=p[i-1],dx=p[i]-x,dy=p[i+1]-y;
       const segment={x,y,dx,dy,r,d2:dx*dx+dy*dy};
       const lo=Math.floor((Math.min(y,y+dy)-r-24)/40),hi=Math.floor((Math.max(y,y+dy)+r+24)/40);
       for(let j=lo;j<=hi;j++){
          if(!bands.has(j))bands.set(j,[]);
          bands.get(j).push(segment)
       }
    }
 }
 let count=0,right=0;
 function check(bytes){
    const f=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
    for(let j=0;j<f.length;j+=8){
       if(bytes[j*4+27]!==M.tree)continue;
       const x=(f[j]+f[j+8])/2,y=-(f[j+2]+f[j+10])/2;
       const reach=Math.hypot(f[j]-x,f[j+2]+y)+.12;
       assert.ok(reach>0&&reach<24);
       count++;
       if(x>20&&x<480&&Math.abs(y-.375*x)<116)right++;
       for(const a of bands.get(Math.floor(y/40))||[]){
          const u=x-a.x,v=y-a.y;
          const k=a.d2?Math.min(1,Math.max(0,(u*a.dx+v*a.dy)/a.d2)):0;
          const d2=(u-a.dx*k)**2+(v-a.dy*k)**2;
          if(d2<(reach+a.r+.38)**2)assert.fail('Tree at '+[x,y]+' reaches a road at '+[a.x,a.y])
       }
       j+=24
    }
 }
 const b=metropolis(waterfront,city,new Builder(1195000),districts.areas[0].sites,clear,allow);
 check(b.b.subarray(0,b.n*32));
 assert.ok(right>100,'Retain trees on the Gangbyeon verges');
 const gl={
    ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,createBuffer(){},createVertexArray(){},
    bindVertexArray(){},bindBuffer(){},vertexAttribPointer(){},enableVertexAttribArray(){},
    bufferData(target,data){if(target===1)check(data)}
 };
 for(const area of districts.areas){
    const before=count,step=prepareDistrict(gl,area,clear,allow);
    while(!step.next().done){}
    assert.ok(count>before+450)
 }
 t.diagnostic(count+' tree cards inspected, '+right+' in the right-window corridor')
});

test('Gangbyeon road surfaces fill the kerbs at the merge and carry both directions of traffic',()=>{
 const {express,local,through}=city.bankRoads;
 for(const {faces,edges} of [express,local]){
    let rim=0,area=0;
    for(const line of edges){
       assert.deepEqual(line.slice(0,2),line.slice(-2));
       for(let i=2;i<line.length;i+=2)rim+=line[i-2]*line[i+1]-line[i-1]*line[i]
    }
    for(let i=0;i<faces.length;i+=6){
       const [x,y,a,b,c,d]=faces.slice(i,i+6);
       const size=(a-x)*(d-y)-(c-x)*(b-y);
       assert.ok(size>0);area+=size
    }
    assert.ok(area>30000&&Math.abs(area-rim)<.25)
 }
 const lanes=[...throughLanes(city.roads,through)];
 assert.equal(lanes.length,6);
 for(const {points} of lanes){
    assert.ok(Math.min(...points.map(p=>p[0]))< -510&&Math.max(...points.map(p=>p[0]))>500);
    for(const [x,z,y] of points)assert.ok(Math.abs(z+.032-bankHeight(x,-y,true))<.001)
 }
 const traffic=districtTraffic(city.roads,false,city.bankRoads);
 for(const t of [0,7,64,590]){
    const directions=new Set();
    traffic(t,[0,22,19],(_,p,r,f)=>{
       if(p[0]<25||p[0]>220)return;
       directions.add(Math.sign(f[0]));
       assert.ok(Math.abs(r[0]*f[0]+r[2]*f[2])<1e-6);
       assert.ok(Math.abs(p[1]+.032-bankHeight(p[0],-p[2],true))<.025)
    });
    assert.equal(directions.size,2)
 }
});

test('the car at the old 86.58 m cutoff passes the cab without a missing frame',()=>{
 const path=alignment(short),sim=new Run(short);
 sim.setAuto(true);
 let first,last,prev;
 for(let i=0;i<15*90;i++){
    sim.tick(1/90);
    if(sim.elapsed<10.7)continue;
    const expected=short.bridge[1]-25*42.83-sim.elapsed*14.55;
    const found=[];
    bridgeTraffic(path,sim.elapsed,sim.s,(car,p)=>{
       if(car===1&&Math.abs(p[3]-expected)<.01)found.push(p)
    });
    assert.equal(found.length,1,'car at '+expected+' m relative to '+sim.s+' m');
    const [p]=found;
    if(prev)assert.ok(Math.hypot(...prev.slice(0,3).map((x,j)=>x-p[j]))<.18);
    prev=p;first??=p[3]-sim.s;last=p[3]-sim.s
 }
 assert.ok(first>50&&last< -40)
});

test('Jamsil bridge traffic follows the ramps on the east side in both directions',()=>{
 for(const data of [short,...network.services]){
   const path=alignment(data),lane=path.road;
   if(!lane){assert.ok(!data.bridges.some(b=>b.name==='잠실철교'));continue}
   const span=data.bridges?.find(b=>b.name==='잠실철교')||{lo:data.bridge[0],hi:data.bridge[1]};
   for(const end of [span.lo,span.hi]){
     for(let i=-63;i<=63;i++){
       const s=end+i,t=(1742+(s-lane.origin)*lane.dir)/14.55;
       let seen=false;
       bridgeTraffic(path,t,end,(car,p,r,u,f)=>{
          if(Math.abs(p[3]-s)>.001)return;
          assert.equal(car,0);seen=true;
          const k=path.pose(s),dot=(a,b)=>b.reduce((v,x,j)=>v+x*a[j],0);
          assert.ok(f[2]>.95&&u[1]>.98);
          assert.ok(Math.abs(dot(f,r))<1e-6);
          const side=dot(p.map((v,j)=>v-k.p[j]),k.r);
          assert.ok((lane.dir===1?side:k.op-side)>4.48)
       });
       assert.ok(seen,'missing car at '+s)
     }
   }
   for(let s=lane.min;s<lane.max;s+=6){
     if(!lane.approach(s+3))continue;
     const b=new Builder();bridgeRamp(b,path,s,s+6);
     const edge=[];
     for(let i=0;i<b.n;i++)if(b.b[i*32+27]===M.road)edge.push(b.f.slice(i*8,i*8+3));
     assert.equal(edge.length,4);
     const mid=lane.point(path.frame(s+3));
     assert.ok(Math.hypot(...edge[0].map((_,j)=>edge.reduce((a,p)=>a+p[j]/4,0)-mid[j]))<.16);
     if(path.station(s+3)>=0)assert.ok(lane.offset(s+3)-2.1>8.1)
   }
 }
});

// Project actual face triangles into the local frame of the entrance.
// This also catches missing caps on the opposite platform in a curve.
function endFaces(b,k){
 const points=[];
 for(let j=0;j<b.n;j++){
    if(b.b[j*32+27]!==M.concrete)continue;
    const dot=a=>a.reduce((v,d,i)=>v+d*(b.f[j*8+i]-k.p[i]),0);
    if(Math.abs(dot(k.f))<.008)points[j]=[dot(k.r),dot(k.u)]
 }
 const triangles=[];
 for(let i=0;i<b.t;i+=3){
    const a=points[b.idx[i]],c=points[b.idx[i+1]],d=points[b.idx[i+2]];
    if(a&&c&&d)triangles.push([a,c,d])
 }
 return (x,y)=>triangles.some(tri=>{
    const signs=tri.map(([u,v],i)=>{
       const [s,t]=tri[(i+1)%3];
       return (x-u)*(t-v)-(y-v)*(s-u)
    });
    return signs.every(n=>n>=-1e-5)||signs.every(n=>n<=1e-5)
 })
}
test('each side platform has full-width concrete end faces and a guard in both detail levels',t=>{
 let inspected=0;
 for(const data of [short,...network.services]){
    const path=alignment(data);
    for(const [id,stop] of data.stations.entries()){
       if(!openAir(stop)||doorSide(stop)<0)continue;
       const lo=stop.s-data.lead-stop.length/2,hi=lo+stop.length;
       for(const s of [lo,hi])for(const detail of [false,true]){
          const start=Math.floor(s/SECTION)*SECTION,k=path.frame(s),b=new Builder();
          platform(new Strip(b,path,{}),start,start+SECTION,lo,hi,id,detail);
          const covered=endFaces(b,k);
          for(const q of [-1,1]){
             const origin=q<0?k.op:0;
             for(const x of [2.136,2.86,4.5,6.44,7.1,7.941])for(const y of [-.57,-.22,.1,.66,1.137]){
                if(!covered(origin+x*q,y))assert.fail([data.key,stop.id,s,detail,q,x,y].join(' '))
             }
             assert.ok(covered(origin+q*6.5,-1.14));
             let posts=0;
             for(let j=0;j<b.n;j++)if(b.b[j*32+27]===M.fence&&Math.abs(b.f[j*8+5]-s)<.18){
                const x=k.r.reduce((v,d,i)=>v+d*(b.f[j*8+i]-k.p[i]),-origin);
                if(x*q>2.4&&x*q<7.64)posts++
             }
             assert.ok(posts>=4);inspected++
          }
       }
    }
 }
 t.diagnostic(inspected+' end faces including LOD transitions')
});
