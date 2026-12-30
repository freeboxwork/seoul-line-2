import test from 'node:test';
import assert from 'node:assert/strict';
import {Ride,centimetres,evaluateStop} from '../drive/src/evaluation.js';
import {Run,stamp} from '../drive/src/sim.js';
import route from '../drive/data/route.json' with {type:'json'};

const mark=(data={},prev=0)=>evaluateStop({error:0,late:0,comfort:100,penalty:0,...data},prev);

test('symmetric centimetres and a bonus only for consecutive player stops',()=>{
  assert.equal(centimetres(-.005),-1);
  assert.equal(centimetres(.005),1);
  assert.equal(centimetres(-.004),0);
  assert.equal(mark({error:-.3}).precision,mark({error:.3}).precision);
  assert.equal(mark({error:.304}).streak,1);
  assert.equal(mark({error:.305},3).streak,0);
  assert.equal(mark({error:-.3},1).bonus,2);
  assert.equal(mark({assist:true},2).bonus,2);
  for(const data of [{auto:true},{recovered:true},{error:1.1}]){
    assert.equal(mark(data,3).streak,0);
    assert.equal(mark(data,3).bonus,0);
  }
  assert.equal(mark({error:2.5}).precision,0);
});

test('only seconds outside the on-time window cost points, twice as many when early',()=>{
  for(const [late,points] of [[-22,0],[-21,4],[-18,22],[-10,70],[-6,94],[-5,100],
      [0,100],[5,100],[6,97],[10,85],[18,61],[38,1],[39,0]])
    assert.equal(mark({late}).punctuality,points,'arrival offset '+late);
  assert.equal(mark({late:-10}).points,91);
  assert.equal(mark({late:10}).points,96);
  assert.equal(mark({comfort:50}).points,85);
  assert.equal(mark({penalty:3,ebUsed:true}).points,85);
  assert.equal(mark({penalty:300}).points,0);
});
test('untimed arrivals redistribute the two scored components and retain safety penalties',()=>{
  assert.equal(mark({late:null}).punctuality,null);
  assert.equal(mark({late:null,comfort:30}).points,70);
  assert.equal(mark({late:null,error:1.75}).points,60);
  assert.equal(mark({late:null,penalty:3,ebUsed:true}).points,85);
  assert.ok(mark({late:null,recovered:true}).points<=30);
  assert.equal(mark({late:null},2).bonus,4);
});

test('real arrival chain, rollover to next leg, incident interruption and reset',()=>{
  const sim=new Run(route);sim.assist=false;sim.realDwell=true;
  const until=flag=>{for(let i=0;i<100&&!flag();i++)sim.tick(.2);assert.ok(flag())};
  for(let i=0;i<4;i++){
    sim.command(1);
    sim.s=sim.target.s+[.02,-.103,.24,.29][i];
    sim.time=stamp(sim.target.arrival)+[0,-8,0,9][i]+.1;
    sim.command(0);sim.tick(.05);
    const o=sim.stopsMade[i];
    assert.equal(o.cm,[2,-10,24,29][i]);
    assert.equal(o.late,[0,-8,0,9][i]);
    assert.equal(o.punctuality,[100,82,100,88][i]);
    assert.equal(o.streak,i+1);assert.equal(o.bonus,2*i);
    sim.door();until(()=>sim.state==='dwell');
    if(i<3){
      until(()=>sim.timer>3);sim.door();until(()=>sim.state==='ready');
      const before=sim.time;sim.tick(.25);assert.ok(sim.time>before);
    }
  }
  until(()=>sim.complete);
  assert.equal(sim.total,sim.stopsMade.reduce((sum,o)=>sum+o.points,12));
  sim.reset();assert.equal(sim.total,0);assert.equal(sim.stopsMade.length,0);
  assert.equal(sim.ride.satisfaction,100);
});

test('body and tote swing with opposite braking and acceleration responses, then settle',()=>{
  const soft=new Ride(),hard=new Ride();
  const sample=(r,a,n)=>{for(let i=0;i<n;i++)r.sample(a,1/90,a!==0)};
  sample(soft,.44,180);sample(hard,1.05,180);
  assert.ok(hard.lean<0&&hard.bag<0&&hard.satisfaction<soft.satisfaction);
  const mid=hard.satisfaction;
  sample(hard,-1.25,90);
  assert.ok(hard.lean>0&&hard.bag>0&&hard.satisfaction<mid);
  assert.ok(hard.harsh<0&&hard.alertTime>0);
  const end=hard.satisfaction;
  sample(hard,0,540);
  assert.ok(Math.abs(hard.lean)<.0001&&Math.abs(hard.bag)<.001);
  assert.equal(hard.satisfaction,end);
  hard.begin();assert.equal(hard.satisfaction,100);
});

function run(power,rate,realDwell){
  const s=new Run(route);s.rate=rate;s.realDwell=realDwell;
  if(!power)s.setAuto(true);
  for(let i=0;i<100000&&!s.complete;i++){
    if(s.state==='ready')s.command(power);
    s.tick(1/60);
  }
  assert.ok(s.complete);return s;
}
test('short stops skip waiting time without accumulating early arrival rewards or penalties',()=>{
  for(const rate of [1,2,4]){
    const fast=run(0,rate,false),full=run(0,rate,true);
    assert.ok(fast.elapsed<full.elapsed-40);
    assert.deepEqual(fast.stopsMade.map(o=>o.late),[0,0,0,0]);
    assert.equal(fast.total,full.total);assert.ok(fast.stopsMade.every(o=>!o.bonus&&!o.streak));
  }
});
test('power choice changes satisfaction and points with the same stop assistance',()=>{
  const soft=run(2,1,true),rough=run(4,1,true);
  assert.ok(soft.scores>rough.scores);
  assert.ok(soft.stopsMade[0].comfort>rough.stopsMade[0].comfort);
  assert.deepEqual(rough.stopsMade.map(o=>o.bonus),[0,1,2,3]);
  assert.equal(rough.stopsMade[0].late,-11);
});
