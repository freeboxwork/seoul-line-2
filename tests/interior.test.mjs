import test from 'node:test';
import assert from 'node:assert/strict';
import {vestibule,leaf,carEnds,firstCarDoors,leafPlane} from '../drive/src/saloon.js';
import {M} from '../drive/src/mesh.js';
const coach=vestibule({}),leaves=[-1,1].map(s=>leaf(s,{}));
const closed=[];
for(const side of [-1,1])for(const x of firstCarDoors)
   for(const leaf of leaves)closed.push([leaf,side,x,side*leafPlane]);
const shell=[[coach,1,0,0],...closed];

// Trace an entire cube from each eye position. Project each triangle
// onto each relevant cube face, filling all rays that hit either an
// opaque interior panel or one of the actual window panes. This detects
// uncovered holes including the ceiling, floor and corners when panning.
function enclosure(eye,side=115){
 const errors=[],eps=1e-7;
 for(let axis=0;axis<3;axis++)for(const dir of [-1,1]){
    const seen=new Uint8Array(side*side);
    for(const [b,sign,x,z] of shell){
       const clip=new Float64Array(3*b.n),index=[...b.idx.subarray(0,b.t),...b.clear];
       for(let i=0;i<b.n;i++){
          const p=[x+sign*b.f[8*i]-eye[0],b.f[8*i+1]-eye[1],z+sign*b.f[8*i+2]-eye[2]];
          clip[i*3]=p[(axis+1)%3];clip[i*3+1]=p[(axis+2)%3];clip[i*3+2]=p[axis]*dir
       }
       function fill(u,v,t){
          const ax=(1+u[0]/u[2])*side/2,ay=(1+u[1]/u[2])*side/2;
          const bx=(1+v[0]/v[2])*side/2,by=(1+v[1]/v[2])*side/2;
          const cx=(1+t[0]/t[2])*side/2,cy=(1+t[1]/t[2])*side/2;
          const A=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
          if(Math.abs(A)<eps)return;
          const loX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),hiX=Math.min(side,Math.ceil(Math.max(ax,bx,cx)));
          const loY=Math.max(0,Math.floor(Math.min(ay,by,cy))),hiY=Math.min(side,Math.ceil(Math.max(ay,by,cy)));
          for(let j=loY;j<hiY;j++)for(let k=loX;k<hiX;k++){
             if(seen[j*side+k])continue;
             const px=k+.5-ax,py=j+.5-ay;
             const u=((cy-ay)*px-(cx-ax)*py)/A,v=((bx-ax)*py-(by-ay)*px)/A;
             if(u>=-eps&&v>=-eps&&u+v<=1+eps)seen[j*side+k]=1
          }
       }
       const near=.103; // Camera near plane is .18 m, max axis component >= 1/sqrt(3)
       for(let j=0;j<index.length;j+=3){
          const a=3*index[j],b=3*index[j+1],c=3*index[j+2];
          if(Math.max(clip[a+2],clip[b+2],clip[c+2])<near)continue;
          if([0,1].some(k=>[1,-1].some(f=>clip[a+k]*f>clip[a+2]&&clip[b+k]*f>clip[b+2]&&clip[c+k]*f>clip[c+2])))continue;
          const tri=[a,b,c].map(o=>clip.subarray(o,o+3));
          const cut=[];
          for(let n=0;n<3;n++){
             const u=tri[n],v=tri[(n+1)%3];
             if(u[2]>=near)cut.push(u);
             if((u[2]>=near)!==(v[2]>=near)){
                const t=(near-u[2])/(v[2]-u[2]);
                cut.push([u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t,near])
             }
          }
          for(let i=2;i<cut.length;i++)fill(cut[0],cut[i-1],cut[i])
       }
    }
    for(let i=0;i<seen.length;i++)if(!seen[i])errors.push([axis,dir,((i%side+.5)*2/side-1).toFixed(4),((Math.floor(i/side)+.5)*2/side-1).toFixed(4)]);
 }
 return errors
}
test('one full first car with eight glazed windows and four pairs of sliding doors on each side',()=>{
   assert.equal(closed.length,16);
   assert.equal(coach.clear.length/6,8);
   assert.equal(leaves[0].clear.length/6,1);
   assert.equal(leaves[1].clear.length/6,1);
   assert.ok(carEnds[1]-carEnds[0]>17);
   for(const b of [coach,...leaves]){
      const materials=new Set();
      for(let i=0;i<b.n;i++){
         for(let j=0;j<6;j++)assert.ok(Number.isFinite(b.f[8*i+j]));
         materials.add(b.b[i*32+27])
      }
      assert.ok(materials.has(M.glass));
      assert.ok(materials.has(M.sign));
      if(b===coach)for(const mat of [M.chrome,M.vinyl,M.next,M.cushion,M.strap])assert.ok(materials.has(mat))
   }
});
test('every direction from the aisle and both door cameras hits a closed panel or window',()=>{
 for(const eye of [[-.09,1.495,0],[0,1.495,-.694],[0,1.495,.732]]){
    const gaps=enclosure(eye);
    assert.equal(gaps.length,0,JSON.stringify({eye,total:gaps.length,gaps:gaps.slice(0,12)}))
 }
});
