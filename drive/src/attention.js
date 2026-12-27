// A stable personal clock keeps pupils, head and eyelids in phase across
// all cameras. One unsynchronised blink per window, occasionally a pair.
const clamp=x=>Math.max(0,Math.min(1,x));
function ease(t){t=clamp(t);return t*t*(3-2*t)}
function noise(x){
  const v=Math.sin(x*127.17+31.512)*43758.5453;
  return v-Math.floor(v)
}
function close(t){
  return ease(t/.069)*(1-ease((t-.095)/.112))
}
export function attention(time,seed,weight=0,focus=0){
  const width=3.31+noise(seed+.6)*1.47;
  const age=time+width*noise(seed+1.19);
  const event=Math.floor(age/width),key=seed+event*1.776;
  const t=age-event*width-width*(.13+.56*noise(key+.17));
  const blink=Math.max(close(t),noise(key+2.68)>.88?close(t-.336):0);
  // Glances have a quick turn, a short fixation and a softer release.
  // Looking at the next turn takes priority over looking around the car.
  const span=4.3+2.17*noise(seed+9.19);
  const clock=time+span*noise(seed+2.32);
  const cycle=Math.floor(clock/span),u=clock-cycle*span;
  const v=seed+cycle*.9663;
  const glance=ease(u/.65)*(1-ease((u-1-1.7*noise(v+5.13))/.9));
  const free=(1-weight*.84)*(1-Math.min(1,Math.abs(focus)*1.82));
  const yaw=focus+free*((noise(v+.95)-.5)*1.04*glance+.068*Math.sin(.69*time+seed));
  const pitch=(.022+.054*noise(seed+12))*(1-weight)+.016*blink+
     free*((.255*noise(v+3.8)-.094)*glance+.022*Math.cos(.853*time+seed));
  return {blink,yaw,pitch}
}
