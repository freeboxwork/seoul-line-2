// Full-service regressions. These use the very same splines, door meshes,
// atlas and physics model as the offline page.
import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../drive/data/network.json' with {type:'json'};
import streets from '../drive/data/streets.json' with {type:'json'};
import short from '../drive/data/route.json' with {type:'json'};
import {mapAlignment,mapPoint,miniFrame} from '../drive/src/line-map.js';
import {mapCalls} from '../drive/src/stop-search.js';
import {Run,stamp} from '../drive/src/sim.js';
import {alignment} from '../drive/src/path.js';
import {traceBlocks,consistSegments} from '../drive/src/map-detail.js';
import {openAir,doorSide,carCount,codeOf,guideDeparture,departureFor,connections,transferName} from '../drive/src/services.js';
import {interiorStyles,styleFor} from '../drive/src/architecture.js';
import {movingDoors,SECTION,Strip} from '../drive/src/rail.js';
import {platform} from '../drive/src/station.js';
import {Builder,M} from '../drive/src/mesh.js';
import {doorCentre,screenLeaf} from '../drive/src/consist.js';
import {signAtlas,boardDestination,viaStations} from '../drive/src/labels.js';
import {gameTimetable} from '../drive/src/timetable.js';
const services=network.services.map(gameTimetable);
const same=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b);
const stops=services.flatMap(r=>r.stations);

test('51 unique station numbers, reciprocal mileage and distinct architectural profiles',()=>{
  const codes=new Set(stops.map(codeOf));
  assert.equal(codes.size,51);
  assert.equal(interiorStyles.length,51);
  assert.equal(new Set(interiorStyles.map(o=>o.note)).size,51);
  assert.deepEqual(services.map(r=>[r.cars,r.stations.at(-1).s]),[[10,48800],[10,48800],[4,5400],[4,5400],[6,6000],[6,6000]]);
  for(const r of services){
    const reverse=services[services.indexOf(r)^1].stations.toReversed();
    for(const [i,s] of r.stations.entries()){
      assert.equal(s.id,styleFor(s).id);
      assert.equal(s.id,reverse[i].id);
      assert.equal(s.s+reverse[i].s,r.stations.at(-1).s);
      assert.ok(s.en&&s.name&&s.length>0);
      assert.ok(stamp(s.arrival)<=stamp(s.departure));
      if(i)assert.ok(stamp(s.arrival)>stamp(r.stations[i-1].departure));
      if(s.platform==='섬식'||s.id===234&&r.cars===10)assert.equal(doorSide(s),-1);
      if(s.platform==='상대식')assert.equal(doorSide(s),1);
    }
  }
});

test('map and station signs share transfer directions and the same names across junctions',()=>{
   const links=(r,id)=>connections(r.stations.find(st=>st.id===id),r).map(transferName);
   assert.deepEqual(links(short,216),['8호선']);
   assert.deepEqual(links(services[0],211),['성수지선']);
   assert.deepEqual(links(services[3],211),['2호선 본선']);
   assert.deepEqual(links(services[0],234),['1호선','신정지선']);
   assert.deepEqual(links(services[4],234),['1호선','2호선 본선']);
   assert.deepEqual(links(services[1],239),['경의중앙선','공항철도']);
   assert.deepEqual(links(services[0],208),['5호선','경의중앙선','수인분당선']);
   assert.deepEqual(links(services[2],2114),['1호선','우이신설선'])
});
test('platform signs show the next stop in the direction a passenger actually sees',()=>{
  for(const r of services){
    for(const [j,station] of r.stations.entries()){
       const fwd=boardDestination(r,j),back=boardDestination(r,j,true);
       const next=r.stations[j+1]||(r.cars===10?r.stations[1]:null);
       const prev=r.stations[j-1]||(r.cars===10?r.stations.at(-2):null);
       assert.equal(fwd.name,next?.name||'종착역');
       assert.equal(back.name,prev?.name||'종착역');
       assert.equal(fwd.arrow,!next?'':station.side>0?'←':'→');
       assert.equal(back.arrow,!prev?'':station.side>0?'←':'→')
    }
  }
});

test('platform LCDs list interchanges ahead and distinguish branch ends',()=>{
   assert.deepEqual(viaStations(short,0),['잠실','삼성','강남']);
   assert.deepEqual(viaStations(short,4,true),['잠실','건대입구','성수']);
   for(const r of services)for(let i=0;i<r.stations.length;i++){
      const back=services[services.indexOf(r)^1];
      const via=viaStations(r,i);
      const j=back.stations.length-1-i;
      assert.deepEqual(via,viaStations(back,j,true));
      if(r.cars===10){
          assert.equal(via.length,3);
          assert.ok(!via.includes(r.stations[i].name));
          assert.ok(via.every(v=>r.stations.some(o=>o.name===v&&o.transfer)))
      }else if(j===0)assert.equal(via.length,0);
      else assert.equal(via.at(-1),r.stations.at(-1).name)
   }
});

test('every map stop has a playable departure and a valid incoming gallery link',()=>{
  const routes=[short,...services];
  for(const current of routes)for(const st of stops){
    const [n,i]=departureFor(routes,current,st);
    const route=routes[n];
    assert.ok(i<route.stations.length-1);
    assert.equal(route.stations[i].id,st.id);
    if(current.stations.slice(0,-1).some(o=>o.id===st.id))assert.equal(route,current);
  }
  for(const route of services){
    for(const stop of route.stations.slice(0,-1)){
       const target=guideDeparture(routes,'#'+route.key+'/'+stop.id);
       assert.equal(target.first,stop);
       assert.equal(target.service,route)
    }
  }
  for(const bad of ['','#invalid/211','#outer/2114','#kkachi/234','#inner/../212','#inner/201?'])assert.equal(guideDeparture(routes,bad),null);
});

test('the six services and the original short run all track the exact consist centre on the map',()=>{
  const [lo,top,hi,bottom]=streets.bounds;
  const org=new Map();
  for(const r of [...services,short]){
    const m=mapAlignment(streets.axis,r);
    const path=alignment(r);
    for(const station of m.stops){
       const [x,y]=m.locate(station.s);
       assert.deepEqual(station.point,[x,y]);
       const prev=org.get(station.id);
       if(prev)assert.ok(Math.hypot(x-prev[0],y-prev[1])<60,station.name);
       else org.set(station.id,[x,y])
    }
    for(let s=0;s<=path.end;s+=14.7){
       const [x,y]=m.locate(s);
       assert.ok(lo<x&&x<hi&&top<y&&y<bottom);
       const [east,,south]=path.at(s-r.lead);
       const [a,b]=mapPoint(streets.axis,x,y);
       same(a,east);same(b,-south)
    }
    let prev=null;
    for(const [x,y] of m.points){
       if(prev)assert.ok(Math.hypot(x-prev[0],y-prev[1])<6);
       prev=[x,y]
    }
  }
  assert.equal(org.size,51)
});

test('street-scale outlines decode inside the map and only carry nearby numbered entrances',()=>{
   const {tiles,count,gates,size}=streets.detail;
   const [l,t,r,b]=streets.bounds;
   const ids=new Map(services.flatMap(v=>mapAlignment(streets.axis,v).stops.map(o=>[o.id,o.point])));
   let corners=0,total=0;
   const checked=(x,y)=>{
      assert.ok(Number.isInteger(x)&&Number.isInteger(y)&&x>=l&&x<=r&&y>=t&&y<=b);
      corners++
   };
   const sink={moveTo(x,y){assert.equal(corners,0);checked(x,y)},lineTo:checked,closePath(){assert.ok(corners>=3);corners=0}};
   for(const tile of tiles){
      assert.ok(tile[0]%size===0&&tile[1]%size===0);
      total+=traceBlocks(sink,tile)
   }
   assert.equal(count,total);
   assert.ok(total>34000);
   const keys=new Set();
   for(const [id,x,y,ref] of gates){
      const [u,v]=ids.get(id);
      assert.ok(Math.hypot(x-u,y-v)<520,ref+' at '+id);
      assert.match(ref,/^\d{1,2}(?:-\d)?$/);
      const key=id+'#'+ref;assert.ok(!keys.has(key));keys.add(key)
   }
   assert.equal(new Set(gates.map(g=>g[0])).size,51);
   for(let i=1;i<=4;i++)assert.ok(keys.has('214#'+i));
   assert.ok(keys.has('216#2-1')&&keys.has('205#14'))
});
test('street zoom shows each car in travel order and the arrow at the midpoint in both directions',()=>{
   for(const r of [short,...services]){
      const model=mapAlignment(streets.axis,r);
      const cars=carCount(r);
      for(const {s} of model.stops){
         const line=consistSegments(model,cars,s);
         assert.equal(line.length,cars);
         assert.deepEqual(line[0][0],model.locate(s+cars*10-.27));
         const [x,y]=model.locate(s);
         for(const [u,v] of [line[cars/2-1][1],line[cars/2][0]])assert.ok(Math.hypot(x-u,y-v)<.46);
         for(const [[a,b],[c,d]] of line)assert.ok(Math.hypot(a-c,b-d)>9)
      }
   }
});
test('the active map path and station list start at the chosen departure for all 106 launches',()=>{
 let count=0;
 for(const route of [short,...services]){
   const model=mapAlignment(streets.axis,route),run=new Run(route);
   const {stations}=route;
   for(let start=0;start<stations.length-1;start++){
      run.reset(start);
      const initial=stations[start],end=stations.at(-1);
      const path=model.fromStop(start);
      assert.deepEqual(path[0],model.locate(initial.s));
      assert.deepEqual(path.at(-1),model.locate(end.s));
      assert.ok(path.length>2);
      for(const [a,b] of [[path[0],path[1]],[path.at(-2),path.at(-1)]]){
        const gap=Math.hypot(b[0]-a[0],b[1]-a[1]);
        assert.ok(gap>0&&gap<8,'no jumps from the endpoint to the next sample')
      }
      const calls=mapCalls(run);
      assert.deepEqual(new Set(calls.keys()),new Set(stations.slice(start).map(s=>s.id)));
      assert.equal(calls.values().next().value,run.target);
      assert.equal(calls.get(initial.id),initial);
      if(start>1)assert.ok(!calls.has(stations[start-1].id));
      run.s+=10;
      assert.equal(mapCalls(run).get(end.id),end);
      count++
   }
 }
 assert.equal(count,106)
});

test('the small map frames the train and its destination with no mid-leg zoom',()=>{
   for(const r of [short,...services]){
      const m=mapAlignment(streets.axis,r);
      for(const [idx,b] of m.stops.entries()){
         if(!idx)continue;
         for(const [w,h] of [[123,64],[135,88],[154,99],[232,149],[304,200]]){
            let scale;
            for(let s=m.stops[idx-1].s;s<=b.s;s+=8.708){
               const at=m.locate(s);
               const {p,unit}=miniFrame(m,idx,at,w,h);
               scale??=unit;assert.equal(unit,scale);
               for(const [x,y] of [at,b.point]){
                  assert.ok(w*.5-Math.abs(x-p[0])*unit>34);
                  assert.ok(h*.5-Math.abs(y-p[1])*unit>17)
               }
            }
         }
      }
   }
});

test('no broken chainage, steep discontinuities or portal in the middle of a platform',()=>{
  let count=0;
  for(const r of services){
    const p=alignment(r);
    count+=p.portals.length;
    for(const {s,direction} of p.portals){
       assert.equal(p.under(s+direction*.2),true);
       assert.equal(p.under(s-direction*.2),false);
       same(p.depth(s+direction*2),2);
       same(p.depth(s-direction*2),-2)
    }
    for(const [i,o] of r.stations.entries()){
       const middle=o.s-r.lead;
       for(const offset of [-.49,0,.49]){
          const s=middle+o.length*offset;
          assert.equal(p.station(s),i);
          assert.equal(p.under(s),!openAir(o),o.name)
       }
    }
    for(let i=1;i<r.path.length;i++){
       const [x,y,z]=r.path[i],[u,v,w]=r.path[i-1];
       same(Math.hypot(x-u,y-v),r.ds,.5);
       assert.ok(Math.abs(z-w)/r.ds<.0333)
    }
  }
  assert.equal(count,14)
});

test('the 4, 6 and 10 car sets open exactly four pairs per car on the selected edge',()=>{
  for(const r of services){
    const p=alignment(r);
    for(const [i,stop] of r.stations.entries()){
       const m=movingDoors(p,{},i);
       assert.equal(m.n,carCount(r)*4*8);
       assert.equal(m.clear.length,carCount(r)*4*12);
       for(let j=0;j<m.n/8;j++){
          const s=doorCentre(stop,j,1,r.lead);
          assert.ok(Math.abs(s-stop.s+r.lead)+screenLeaf<stop.length/2,stop.name);
          for(const sign of [-1,1]){
             const k=8*(j*8+(sign===1?4:0)),at=s+sign*.5*screenLeaf;
             same(m.f[k+5],at,.0021);
             const frame=p.frame(at);
             const dx=m.f[k]-frame.p[0],dz=m.f[k+2]-frame.p[2];
             same(dx*frame.r[0]+dz*frame.r[2],doorSide(stop)*1.836,.0021);
          }
       }
    }
  }
});

test('full sign sheets pack without shared pixels or missing stop art',()=>{
  const ctx=new Proxy({},{get(t,k){return k==='canvas'?t:()=>ctx}});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try{
    for(const r of [short,...services]){
      const {tiles}=signAtlas(r);
      for(const tag of ['ssPillar','ssReturn','ssSleeve','ssWorks','ssPanel','ssCctv'])
        assert.equal(!!tiles[tag],r.stations.some(o=>o.id===219),tag);
      for(let i=0;i<r.stations.length;i++)for(const prefix of ['name','other','local','exit','carNext','green','clock','returnClock'])assert.ok(tiles[prefix+i]);
      const used=[];
      for(const [l,b,r,t] of new Set(Object.values(tiles))){
         assert.ok(l>0&&t>0&&r<1&&b<1&&l<r&&t<b);
         assert.ok(!used.some(([x,y,w,h])=>r>x&&l<w&&t<y&&b>h));
         used.push([l,b,r,t])
      }
    }
  }finally{delete globalThis.document}
});

test('Samseong work bays clear both passenger lanes and end monitors stay behind the screens',()=>{
  // Only the construction sleeves, hoardings and monitor status panel use
  // these test UVs. Inspect the actual generated vertices at both LODs.
  const tiles={ssSleeve:[.1,.12,.2,.06],ssWorks:[.3,.12,.4,.06],ssPanel:[.5,.12,.6,.06]};
  for(const r of services.slice(0,2))for(const detail of [false,true]){
    const path=alignment(r);
    for(const id of [219,216]){
      const i=r.stations.findIndex(o=>o.id===id),stop=r.stations[i];
      const lo=stop.s-r.lead-stop.length/2,hi=lo+stop.length;
      const counts=[0,0,0];
      for(let start=Math.floor(lo/SECTION)*SECTION;start<hi;start+=SECTION){
        const mesh=new Builder();
        platform(new Strip(mesh,path,tiles),start,start+SECTION,lo,hi,i,detail);
        for(let j=0;j<mesh.n;j++){
          const mat=mesh.b[j*32+27],k=j*8;
          if(mat!==M.sign&&mat!==M.display)continue;
          const u=mesh.f[k+3],v=mesh.f[k+4];
          if(v<.05||v>.13||u<.05||u>.65)continue;
          const group=Math.floor((u-.05)/.2),s=mesh.f[k+5],f=path.frame(s);
          const x=(mesh.f[k]-f.p[0])*f.r[0]+(mesh.f[k+2]-f.p[2])*f.r[2];
          assert.ok(s>lo&&s<hi);
          if(group<2)assert.ok(Math.min(-x,x-f.op)>5,'keep the passenger path open');
          else assert.ok(x<-1.91&&s>stop.s,'monitor must not penetrate the glass');
          counts[group]++;
        }
      }
      if(id===219){
        assert.ok(counts[0]>0&&counts[1]>0,'striped uprights and signs');
        assert.equal(counts[2],4,'one monitor stack per driving direction')
      }else assert.deepEqual(counts,[0,0,0])
    }
  }
});

test('automatic service completes all 102 stops with stationary door cycles and no skipped timetable calls',()=>{
  let total=0;
  for(const r of services){
     const arrivals=[],doors=[],announcements=[];
     const train=new Run(r);
     train.events=name=>{
        if(name==='arrival')arrivals.push(train.target.id);
        if(name==='announce')announcements.push(train.target.id);
        if(name==='open')doors.push(train.target.id);
        if(['open','closing','closed','arrival'].includes(name))assert.equal(train.v,0);
        assert.ok(!['missed','recovered'].includes(name))
     };
     train.realDwell=true;train.setAuto();
     for(let i=0;i<62000&&!train.complete;i++){
        const before=train.s;
        train.tick(.125);
        assert.ok(train.s>=before-1e-5&&train.s-before<3.1,r.key);
        if(train.open>0)assert.equal(train.v,0)
     }
     assert.ok(train.complete,r.key);
     const ids=r.stations.slice(1).map(o=>o.id);
     assert.deepEqual(arrivals,ids);
     assert.deepEqual(announcements,ids);
     assert.deepEqual(doors,ids);
     assert.deepEqual(train.stopsMade.map(s=>s.id),ids);
     for(const stop of train.stopsMade){
        assert.ok(Math.abs(stop.cm)<=6,stop.name+' precision '+stop.cm);
        assert.equal(stop.late,0,stop.name+' timing '+stop.late)
     }
     total+=arrivals.length;
     for(const [i,o] of r.stations.slice(0,-1).entries()){
        train.useRoute(r,o.s);
        assert.equal(train.startIndex,i);
        assert.equal(train.stopsMade.length,0);
        assert.equal(train.here,o);
        assert.equal(train.target,r.stations[i+1]);
        assert.equal(train.time,stamp(o.departure))
     }
  }
  assert.equal(total,102)
});
