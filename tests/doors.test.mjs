import test from 'node:test';
import assert from 'node:assert/strict';
import route from '../drive/data/route.json' with {type:'json'};
import {alignment} from '../drive/src/path.js';
import {Builder,M} from '../drive/src/mesh.js';
import {movingDoors,Strip,SECTION} from '../drive/src/rail.js';
import {platform} from '../drive/src/station.js';
import {doorOffset,doorOffsets,doorCentre,screenLeaf} from '../drive/src/consist.js';

const path=alignment(route);
const near=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,`${a} should match ${b}`);

test('each station has 40 pairs of moving leaves behind the cab, including at full travel',()=>{
  assert.equal(doorOffsets.length,40);
  near(doorOffset,1.935);
  for(const [id,stop] of route.stations.entries()){
    const mesh=movingDoors(path,{},id);
    assert.equal(mesh.n,40*2*4);
    assert.equal(mesh.clear.length,40*2*6);
    for(let i=0;i<40;i++){
      const centre=doorCentre(stop,i,1,route.lead);
      near(centre,stop.s-doorOffsets[i]);
      assert.ok(centre+2*screenLeaf<stop.s);
      assert.ok(centre-2*screenLeaf>stop.s-route.lead-stop.length/2);
      for(const sign of [-1,1]){
        const v=i*8+(sign>0?4:0);
        assert.equal(mesh.b[v*32+27],M.door);
        assert.equal(mesh.f[v*8+3],sign*2);
        near(mesh.f[v*8+5],centre+sign*screenLeaf/2,.0005);
      }
    }
  }
});

test('fixed glass fills both ends and every gap between doors across mesh sections',()=>{
  for(const [id,stop] of route.stations.entries()){
    const lo=stop.s-route.lead-stop.length/2,hi=lo+stop.length;
    const spans=[];
    const strip=new Strip(new Builder(),path,{});
    strip.wall=(a,b,x,y1,y2,col,mat,other)=>{
      if(mat===M.glass&&other===0&&Math.abs(x-1.842)<.001)spans.push([a,b]);
    };
    for(let from=Math.floor(lo/SECTION)*SECTION;from<hi;from+=SECTION){
      platform(strip,from,from+SECTION,lo,hi,id,true);
    }
    assert.ok(spans.some(([a,b])=>a<=stop.s&&b>stop.s));
    for(const offset of doorOffsets){
      const c=stop.s-offset;
      spans.push([c-screenLeaf,c+screenLeaf]);
    }
    let cursor=lo;
    for(const [a,b] of spans.sort((a,b)=>a[0]-b[0])){
      near(a,cursor);
      assert.ok(b>a);
      cursor=b;
    }
    near(cursor,hi);
  }
});
