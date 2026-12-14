import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import city from '../drive/data/city.json' with {type:'json'};
import route from '../drive/data/route.json' with {type:'json'};
import districts from '../drive/data/districts.json' with {type:'json'};
import network from '../drive/data/network.json' with {type:'json'};
import {alignment,landscapePlan} from '../drive/src/path.js';
import {specialBlock,primeCenter,skyline,openSpan} from '../drive/src/landmarks.js';
import {trails,vergeCheck} from '../drive/src/greenways.js';
import {M,Builder} from '../drive/src/mesh.js';
import {roofTriangles,districtTraffic} from '../drive/src/city.js';
import {prepareSection,scenery,Strip,SECTION} from '../drive/src/rail.js';
import {sleeper,steel,ties,routeField} from '../drive/src/track.js';

const path=alignment(route);
const close=(x,y,t=1e-5)=>assert.ok(Math.abs(x-y)<t, x+' vs '+y);
function good(mesh){
  assert.ok(mesh.n>0&&mesh.t>0&&mesh.t%3===0);
  for(let i=0;i<mesh.t;i++)if(mesh.idx[i]>=mesh.n)assert.fail('Invalid triangle index');
  for(let i=0;i<mesh.n;i++){
     for(let j=0;j<6;j++)if(!Number.isFinite(mesh.f[i*8+j]))assert.fail('Invalid position, UV or route distance');
  }
  return new Set(Array.from({length:mesh.n},(_,j)=>mesh.b[32*j+27]))
}
test('all mapped roofs triangulate inside the polygon, including the narrow portal footprint',()=>{
  const concave=[0,0,6,0,6,4,4,4,4,1,2,1,2,4,0,4];
  for(const ring of [concave,...city.buildings.map(b=>b[3])]){
     let area=0,triangles=0;
     for(let i=0;i<ring.length;i+=2){
        area+=ring[i]*ring[(i+3)%ring.length]-ring[i+1]*ring[(i+2)%ring.length];
     }
     assert.ok(area>0);
     for(const [a,b,c] of roofTriangles(ring)){
        const d=(ring[b]-ring[a])*(ring[c+1]-ring[a+1])-(ring[b+1]-ring[a+1])*(ring[c]-ring[a]);
        assert.ok(d>0);triangles+=d;
        const x=(ring[a]+ring[b]+ring[c])/3,y=(ring[a+1]+ring[b+1]+ring[c+1])/3;
        let inside=false;
        for(let j=0;j<ring.length;j+=2){
           const k=(j+2)%ring.length;
           if((ring[j+1]>y)!==(ring[k+1]>y)&&x<ring[j]+(y-ring[j+1])*(ring[k]-ring[j])/(ring[k+1]-ring[j+1]))inside=!inside;
        }
        assert.ok(inside);
     }
     close(triangles,area,.0001);
  }
});
test('tie LODs preserve the track gauge and the close-up has individual steel clips',()=>{
  const low=sleeper(0),mid=sleeper(1),high=sleeper(2);
  assert.ok(high.t>mid.t&&mid.t>low.t);
  assert.ok(good(low).has(M.tie));
  assert.ok(good(mid).has(M.clip));
  assert.ok(good(high).has(M.clip));
  for(const detail of [false,true]){
    const b=new Builder(),r=new Strip(b,path,{});
    for(const s of [-1,1])steel(r,600,606,s*.751,0,detail);
    const mats=good(b);
    assert.ok(mats.has(M.rail)&&mats.has(M.alloy));
    for(let i=0;i<b.n;i++)if(b.b[32*i+27]===M.rail){
       close(Math.abs(b.f[8*i]-b.f[8*i+3]),.751,.0001);
    }
  }
});
test('route field and both lines of instanced ties remain continuous on curves and across every LOD boundary',()=>{
  const draws=[];
  let offset=0,frames,tex;
  const noop=()=>{};
  const fake={
     createVertexArray:noop,createBuffer:noop,createTexture:noop,bindTexture:noop,activeTexture:noop,
     bindVertexArray:noop,bindBuffer:noop,enableVertexAttribArray:noop,vertexAttribDivisor:noop,
     texImage2D(...a){tex=a.at(-1)},texParameteri:noop,
     bufferData(k,data){if(data instanceof Float32Array)frames=data},
     vertexAttribPointer(loc,_n,_t,_norm,_stride,off){if(loc===4)offset=off/32},
     drawElementsInstanced(_type,_count,_bytes,_base,n){draws.push([offset,offset+n])}
  };
  routeField(fake,path);
  const draw=ties(fake,path);
  assert.ok(tex.every(Number.isFinite)&&frames.every(Number.isFinite));
  for(let k=0;k<2048;k+=7){
     const s=(k-100)*3;
     close(tex[k*4+3],-path.width(s));
     close(Math.hypot(...tex.slice(8192+4*k,8195+4*k)),1);
  }
  for(let i=0;i<frames.length;i+=16){
     close(frames[i+3],frames[i+11]);
     const width=Math.hypot(frames[i+8]-frames[i],frames[i+9]-frames[i+1],frames[i+10]-frames[i+2]);
     close(width,path.width(frames[i+3]),.0006)
  }
  for(const q of [0,1,2])for(const s of [0,47.99,1352,2359,2361,3132,5199.99]){
    draws.length=0;draw(s,q,false,true);
    assert.equal(draws.length,q?3:2);
    assert.ok(draws[0][0]>=0&&draws.at(-1)[1]*8<=frames.length);
    for(let i=1;i<draws.length;i++)assert.equal(draws[i-1][1],draws[i][0])
  }
});
test('staged streaming produces the same complete mesh on the bridge, underground and at platforms',()=>{
  for(const s of [600,1400,1680,2350,2460,2700,3880,5160]){
    const start=Math.floor(s/SECTION)*SECTION;
    const stream=prepareSection(path,{},start,true);
    for(let i=0;i<4;i++)assert.equal(stream.next().done,false);
    const {done,value}=stream.next(),direct=scenery(alignment(route),{},start,true);
    assert.ok(done);
    const kinds=good(value);
    assert.deepEqual(value.b.subarray(0,value.n*32),direct.b.subarray(0,direct.n*32));
    assert.equal(value.t,direct.t);
    assert.ok(kinds.has(M.rail));
    if(path.station(s)>=0){
       for(let m of [M.tactile,M.terrazzo,M.diffuser,M.brushed,M.glass])assert.ok(kinds.has(m))
    }
  }
});
test('road traffic keeps orthogonal vehicle axes and finite positions',()=>{
  const traffic=districtTraffic(city.roads);
  let count=0;
  for(let t of [0,31,405])traffic(t,[0,21,-1401],(car,xyz,x,z)=>{
     count++;assert.ok(car>=0&&car<=3&&xyz.slice(0,3).every(Number.isFinite));
     close(x[0]*z[0]+x[2]*z[2],0);
     close(Math.hypot(...x),1);close(Math.hypot(...z),1)
  });
  assert.ok(count>0)
});
test('all surface tracks and platforms are reserved even when the game starts on an underground branch',()=>{
  const plan=landscapePlan(route,[...network.services].reverse());
  assert.equal(plan.waterfront.data,route);
  assert.ok(plan.clear([90000,8,0],15));
  for(const trip of [route,...network.services]){
    const current=alignment(trip);
    for(let s=0;s<=current.end;s+=5){
       if(current.depth(s)>0)continue;
       const k=current.pose(s);
       const extent=current.station(s)>=0?7.9:2.9;
       for(const d of [0,k.op,extent,k.op-extent]){
          assert.equal(plan.clear(k.point(d,0),.5),false,trip.key+' '+s+' at '+d)
       }
    }
  }
});
test('mapped water, banks, walking paths and sports pitches are clear of grove centres',()=>{
  for(const geo of districts.areas){
    const free=vergeCheck(geo);
    const {water,paths,courts}=geo;
    assert.ok(paths.length>200&&courts.length>0&&water.length>500);
    for(let j=0;j<water.length;j+=6){
       const [x,y,a,b,u,v]=water.slice(j,j+6);
       assert.ok(!free((x+a+u)/3,(y+b+v)/3))
    }
    for(const [,r] of paths){
       for(let i=0;i+3<r.length;i+=2)assert.ok(!free((r[i]+r[i+2])/4,(r[i+1]+r[i+3])/4))
    }
    for(const [,[x,y,a,b,u,v,p,q]] of courts)assert.ok(!free((x+a+u+p)/4,(y+b+v+q)/4));
    assert.ok(free(-99999,-99999));
    const b=new Builder();
    for(const _ of trails(b,geo)){}
    const kinds=good(b);
    assert.ok(kinds.has(M.road)&&kinds.has(M.fence))
  }
});
test('custom skyline geometry supplants the corresponding map extrusions exactly once',()=>{
  const [east,west]=districts.areas;
  const found=districts.areas.flatMap(geo=>geo.buildings.map(([,,h,ring])=>specialBlock(geo,ring,h))).filter(Boolean);
  assert.deepEqual(found.sort(),[175320352,500362301,621752526,621752527,621752528,874639189,874639190]);
  const hub=new Builder(),river=new Builder();
  primeCenter(hub,east.sites[175320352]);
  for(const _ of skyline(river,west)){}
  for(const mesh of [hub,river])assert.ok(good(mesh).has(M.curtain));
  assert.equal(openSpan([12741,15,7556]),true);
  assert.equal(openSpan([12905,15,7556]),false);
  assert.equal(openSpan([12741,15,-7556]),false);
});
test('wind and indirect lighting assets have valid dimensions and nonconstant source data',()=>{
  const read=name=>readFileSync(new URL('../drive/data/'+name+'.bin',import.meta.url));
  const waves=read('waves'),light=read('irradiance');
  assert.equal(waves.byteLength,384*384*4);
  assert.equal(light.byteLength,640*288*4);
  for(let c=0;c<4;c++){
     let s=0,d=0;
     for(let i=c;i<waves.length;i+=4){s+=waves[i];d+=(waves[i]-127.5)**2}
     close(s*4/waves.length,127.5,.27);
     assert.ok(d*4/waves.length>100)
  }
  const block=640*96*4;
  for(let i=0;i<3;i++){
     const data=light.subarray(block*i,block*(i+1));
     assert.ok(data.some((x,j)=>j%4===0&&x>62));
     assert.ok(!data.equals(light.subarray((i+1)%3*block,((i+1)%3+1)*block)))
  }
});
