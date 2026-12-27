import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import short from '../drive/data/route.json' with {type:'json'};
import network from '../drive/data/network.json' with {type:'json'};
import {Run} from '../drive/src/sim.js';
import {benches,firstCarDoors} from '../drive/src/consist.js';
import {passengerFlow,exchange} from '../drive/src/passengers.js';
import {readRider,samplePose} from '../drive/src/rider-mesh.js';
import {seatStyles,sittingClip,motionCount} from '../drive/src/rider-format.js';

test('first carriage starts with varied poses and a senior on the priority bench',()=>{
  const {riders}=new Run(short);
  assert.equal(new Set(riders.map(p=>p.posture)).size,seatStyles.length);
  assert.ok(riders.every(p=>p.seat===1));
  const priority=riders.filter(p=>p.priority);
  assert.equal(priority.length,1);
  assert.equal(priority[0].x,benches.find(b=>b.priority).seats[1]);
  assert.ok(priority[0].id>=9&&priority[0].id<=11);
});

test('passengers use the open doorway, yield to alighters and respect priority seating on all services',()=>{
  const seen=new Set();
  for(const route of [short,...network.services]){
    const run=new Run(route);
    for(let j=1;j<route.stations.length;j++){
      run.s=run.target.s;run.elapsed=0;run.exchangeAt=0;
      const plan=exchange(run);
      for(const person of run.riders){
        seen.add(person.id);
        assert.equal(person.priority,person.id>=9&&person.id<=11);
        assert.equal(person.priority,benches.some(b=>b.priority&&b.seats.includes(person.x)));
      }
      for(const a of plan.incoming)for(const b of plan.exits){
        if(a.rider.bay===b.rider.bay)assert.ok(a.cross>b.cross);
      }
      for(let i=0;i<90;i++){
        run.elapsed=i/10;
        const all=passengerFlow(run);
        for(const [k,p] of all.entries()){
          if(Math.abs(p.z)>1.22&&Math.abs(p.z)<2.1){
            assert.equal(Math.sign(p.z),plan.edge);
            assert.ok(Math.abs(p.x-firstCarDoors[p.bay])<.33);
          }
          for(let other=0;other<k;other++){
            const q=all[other];
            assert.ok(Math.hypot(q.x-p.x,q.z-p.z)>.46);
          }
        }
      }
      if(plan.terminal){assert.equal(plan.next.length,0);break}
      run.advance(false);
    }
  }
  assert.equal(seen.size,15);
});

test('all five packed rigs keep every joint continuous from sitting down to resting',()=>{
  for(let i=0;i<5;i++){
    const model=readRider(readFileSync(new URL('../drive/data/rider'+i+'.bin',import.meta.url)));
    assert.equal(model.clips.length,motionCount);
    assert.ok(model.clips.every(clip=>clip.length>1&&clip.seconds>0));
    assert.ok(model.palettes.every(Number.isFinite));
    for(const index of seatStyles.keys()){
      const clip=sittingClip(index);
      const last=samplePose(model,clip,1,new Float32Array(65*12));
      const first=samplePose(model,clip+1,0,new Float32Array(65*12));
      assert.deepEqual(last,first);
    }
  }
});
