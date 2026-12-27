import test from 'node:test';
import assert from 'node:assert/strict';
import route from '../drive/data/route.json' with {type:'json'};
import {Run} from '../drive/src/sim.js';
import {PlayClock,publicGame} from '../drive/src/usage.js';

const game='https://freeboxwork.github.io/seoul-line-2/';
test('only the official game can enable analytics',()=>{
  for(const url of [game,game+'index.html',game+'#inner/211'])assert(publicGame(new URL(url)));
  for(const url of [game+'?qa',game+'trailer.html',game+'copy/',game.replace('https:','http:'),
    game.replace('freeboxwork','fork'),game.replace('seoul-line-2','other'),'file:///SeoulLine2.html',
    'http://127.0.0.1:4176/'])assert(!publicGame(new URL(url)));
});

function session(){
  const sim=new Run(route),events=[];
  const clock=new PlayClock((name,params)=>events.push({name,...params}));
  const tick=(now,visible=true,event)=>clock.tick(sim,now,visible,event);
  return {sim,tick,events,all:name=>events.filter(e=>e.name===name)};
}

test('no idle or suspended time, distinct starts on mode changes, one trip until reset',()=>{
  const {sim,tick,events,all}=session();
  tick(0);tick(2000);assert.deepEqual(events,[]);
  sim.command(1);tick(3000);
  sim.paused=true;tick(4100);tick(4700);
  sim.paused=false;tick(4900);tick(5600,false);tick(7100,false);
  tick(8000);tick(18000);sim.setAuto(true);tick(19000);
  tick(20000);sim.reset();tick(20200,true,'reset');
  assert.deepEqual(all('play_time').map(e=>[e.play_mode,e.play_seconds]),
    [['driver',1.1],['driver',.7],['driver',1],['auto',1.2]]);
  assert.deepEqual(all('play_start').map(e=>[e.play_mode,e.play_count]),[['driver',1],['auto',1]]);
  assert.equal(all('trip_start').length,1);
  assert.equal(all('trip_complete').length,0);
  sim.setAuto(true);tick(21000);
  assert.equal(all('trip_start').length,2);
});

test('four-stop automatic run reports first stop and completion once at 4x',()=>{
  const {sim,tick,all}=session();
  let now=0;
  sim.events=name=>{if(['arrival','reset','complete'].includes(name))tick(now,true,name)};
  sim.rate=4;sim.setAuto(true);tick(0);
  while(!sim.complete&&now<600000){now+=50;sim.tick(.05);tick(now)}
  assert(sim.complete);
  assert.equal(sim.stopsMade.length,4);
  tick(now+1000);
  for(const name of ['trip_start','play_start','first_stop','trip_complete']){
    assert.deepEqual(all(name).map(e=>e.play_mode),['auto'],name);
  }
  const seconds=all('play_time').map(e=>e.play_seconds);
  assert.equal(seconds[0],60);
  assert.equal(seconds.reduce((a,b)=>a+b),now/1000);
});
