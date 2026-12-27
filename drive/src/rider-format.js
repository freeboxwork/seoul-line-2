// Each seat style has a one-shot transition and a looping rest pose.
// The transition runs backwards when the passenger gets up.
export const seatStyles=['','Reclined','Turned','Easy','Forward','Aside'];
export const riderMagic=0x344c5350;
export const motionCount=3+2*seatStyles.length;
export const headerWords=5+motionCount;
export const paletteOffset=4*(headerWords+1+motionCount);
export const sittingClip=style=>3+2*style;
