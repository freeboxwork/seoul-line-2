import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RunningGear} from '../drive/src/running-gear.js';
import {Run} from '../drive/src/sim.js';
import route from '../drive/data/route.json' with {type:'json'};

function rig(){
 const gear=new RunningGear(),hits=[];
 const step=(t,sim,cabin=false)=>gear.update({v:9,s:5,brake:0,request:0,rate:1,...sim},
     t,0,cabin,(kind,level,pan,pitch)=>hits.push({kind,level,pan,pitch}));
 return {step,hits}
}

test('each bogie follows the same rail joint at different speeds and frame rates',()=>{
 for(const [v,fps] of [[3,30],[20,24],[22,60]]){
    const {step,hits}=rig();
    for(let i=0;i<=Math.floor(21*fps/v);i++)step(i/fps,{v,s:22+i*v/fps});
    assert.deepEqual(hits.map(h=>h.kind),Array(4).fill('joint'));
    assert.ok(hits[0].level>hits[2].level&&hits[1].level>hits[3].level);
    assert.equal(Math.sign(hits[0].pan),-Math.sign(hits[1].pan))
 }
});
test('no bursts after a jump, unmute during a stop, or a motionless frame',()=>{
 const {step,hits}=rig();
 for(let i=0;i<6;i++)step(i,{brake:.55,s:i===0?378:2500});
 assert.deepEqual(hits,[])
});
test('valve follows brake application, release and emergency, ignoring notch chatter',()=>{
 const {step,hits}=rig();
 step(0,{});step(.1,{brake:.15});step(.4,{brake:.08});step(1,{brake:.2});
 assert.equal(hits.length,1);
 step(1.2,{});step(1.32,{brake:.15});step(1.43,{});
 assert.equal(hits.length,2);
 step(2,{brake:.82});step(2.1,{brake:1,request:-8});step(2.2,{brake:1,request:-8});
 assert.equal(hits.length,4);
 assert.ok(hits.every(h=>h.kind==='vent'));
 assert.ok(hits[3].level>hits[2].level&&hits[2].level>hits[0].level)
});
test('manual brake held and station controller resetting the brake both settle exactly once',()=>{
 for(const auto of [true,false]){
   const sim=new Run(route),gear=new RunningGear(),atRest=[];
   if(auto){sim.startAt(1740);sim.rate=4}
   else sim.command(4);
   for(let i=0;i<405;i++){
     if(!auto&&i===150)sim.command(-7);
     sim.tick(1/30);
     gear.update(sim,i/30,0,false,kind=>{if(!sim.v)atRest.push(kind)});
     if(sim.open>0)break
   }
   assert.equal(sim.v,0);
   assert.equal(sim.brake===0,auto);
   assert.deepEqual(atRest,['joint','vent'])
 }
});
