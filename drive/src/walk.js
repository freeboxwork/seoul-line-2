import {carEnds,firstCarDoors} from './saloon.js';
import {clamp} from './sim.js';

// Coordinates are local to the first car, in metres from its first door.
// +x runs towards the rear, +z towards the right-hand platform.

export const spawn=()=>({x:-.09,z:0});
export function constrain(x,z,riders=[]){
  x=clamp(x,carEnds[0]+.34,carEnds[1]-.34);
  let nearest=Infinity;
  for(const door of firstCarDoors)nearest=Math.min(nearest,Math.abs(x-door));
  // Funnel the vestibules towards the aisle before the seat partitions.
  // Leave a margin at the doors even with the leaves fully open.
  const edge=.54+.57*clamp((.69-nearest)/.29);
  let low=-edge,high=edge;
  for(const {x:px,z:pz} of riders){
    const dx=x-px;
    if(Math.abs(dx)>=.47)continue;
    const gap=Math.sqrt(.47**2-dx*dx);
    if(pz>0)high=Math.min(high,pz-gap);
    else low=Math.max(low,pz+gap)
  }
  return {x,z:clamp(z,low,high)}
}
export function walkStep(pos,yaw,forward,strafe,dt,riders=[]){
  const length=Math.hypot(forward,strafe);
  if(!length||dt<=0)return pos;
  const a=yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const d=1.46*Math.min(dt,.1)/length;
  return constrain(pos.x+(forward*c-strafe*s)*d,pos.z-(forward*s+strafe*c)*d,riders)
}
