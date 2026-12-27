import model from '../data/consist.json' with {type:'json'};

// Metres. The vehicle model starts at the nose, the route at the cab eye.
// Keep the passenger doors in order from the driver's end of the train.
export const {cars,carPitch,eyeSetback}=model;
export const doorOffsets=Array.from({length:cars},(_,car)=>
   model.doorCentres.map(x=>car*carPitch+x-eyeSetback)).flat();
export const doorOffset=doorOffsets[0];
export const screenLeaf=.748;
// First-car coordinates in metres from the front door. The renderer,
// seating planner and walking limits all refer to the same bench modules.
export const firstCarDoors=doorOffsets.slice(0,4).map(d=>d-doorOffset);
export const carEnds=[-1.071,carPitch-doorOffsets[0]-eyeSetback-.163];
export const benches=firstCarDoors.map((door,i)=>{
  const priority=i===3,lo=door+.738,hi=priority?carEnds[1]+.018:firstCarDoors[i+1]-.738;
  const centre=(lo+hi)/2,length=hi-lo,count=priority?3:7;
  const pitch=(length-.082-.095)/count;
  const seats=Array.from({length:count},(_,j)=>centre+pitch*(j-(count-1)/2));
  return {centre,length,priority,seats}
});

export function doorCentre(stop,index,side,lead){
  const right=stop.s-doorOffsets[index];
  return side>0?right:2*(stop.s-lead)-right
}
