import model from '../data/consist.json' with {type:'json'};

// Metres. The vehicle model starts at the nose, the route at the cab eye.
// Keep the passenger doors in order from the driver's end of the train.
export const {cars,carPitch,eyeSetback}=model;
export const doorOffsets=Array.from({length:cars},(_,car)=>
   model.doorCentres.map(x=>car*carPitch+x-eyeSetback)).flat();
export const doorOffset=doorOffsets[0];
export const screenLeaf=.748;

export function doorCentre(stop,index,side,lead){
  const right=stop.s-doorOffsets[index];
  return side>0?right:2*(stop.s-lead)-right
}
