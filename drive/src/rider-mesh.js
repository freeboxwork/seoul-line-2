import {riderMagic,headerWords,motionCount,paletteOffset,sittingClip} from './rider-format.js';
import {attention} from './attention.js';
import {makeVAO} from './mesh.js';

// Layout shared with scripts/commuters/build.mjs. One skeleton per body,
// three interchangeable texture layers. No hierarchy walks in the draw loop.
const rows=65*12;
export function readRider(raw){
  const buf=raw.byteOffset%4?Uint8Array.from(raw):raw;
  const [magic,n,full,far,joints,...steps]=new Uint32Array(buf.buffer,buf.byteOffset,headerWords);
  const [stride,...durations]=new Float32Array(buf.buffer,buf.byteOffset+4*headerWords,1+motionCount);
  const count=steps.reduce((a,b)=>a+b,0);
  const offset=paletteOffset+count*rows*4,end=offset+n*40;
  if(magic!==riderMagic||joints!==65||end+2*(full+far)!==buf.byteLength)
    throw Error('승객 모델 형식을 확인해 주세요.');
  const palettes=new Float32Array(buf.buffer,buf.byteOffset+paletteOffset,count*rows);
  const faces=new Uint16Array(buf.buffer,buf.byteOffset+end,full+far);
  const clips=steps.map((length,i)=>({
    length,offset:steps.slice(0,i).reduce((s,x)=>s+x,0),seconds:durations[i]
  }));
  return {vertices:buf.subarray(offset,end),stride,clips,palettes,
    indices:[new Uint32Array(faces.subarray(0,full)),new Uint32Array(faces.subarray(full))]}
}

// Interpolate within a clip and blend at start/stop, never reset the arms
// mid-stride. Position-based foot phase also follows 2x and 4x operation.
export function samplePose(model,clip,phase,out,weight=1){
  const {palettes,clips}=model,{length,offset}=clips[clip];
  const u=clip>=3&&clip%2?Math.min(1,Math.max(0,phase))*(length-1):(phase-Math.floor(phase))*length,i=Math.floor(u),t=u-i;
  const a=(offset+i)*rows,b=(offset+(i+1)%length)*rows;
  for(let k=0;k<rows;k++){
    const v=palettes[a+k]*(1-t)+palettes[b+k]*t;
    out[k]=weight===1?v:out[k]+weight*(v-out[k])
  }
  return out
}

export function passengerModels(g,data){
  const models=Array.from({length:5},(_,i)=>{
    const {indices,vertices,...model}=readRider(data['rider'+i]);
    const lod=indices.map(idx=>makeVAO(g,vertices,idx,false,0,null,true));
    return {...model,lod}
  });
  // Reuse the same frame arrays in the colour, depth and reflection passes.
  const shared=Array.from({length:15},()=>new Float32Array(rows));
  const walking=[];
  let clock=0,next=0;
  return {
    begin(time){
      clock=time;next=0;
      for(let id=0;id<shared.length;id++){
        const model=models[Math.floor(id/3)];
        samplePose(model,0,time/model.clips[0].seconds+id*.618,shared[id])
      }
    },
    actor(id,far,t,at,person=null,lean=0,body=null){
      const model=models[Math.floor(id/3)];
      let pose=shared[id];
      if(person){
        const out=walking[next]??=new Float32Array(rows);next++;
        const transition=sittingClip(person.posture??0);
        const idle=person.seat>.5?transition+1:person.grip?2:0;
        const offset=person.phase??id*.618;
        pose=samplePose(model,idle,clock/model.clips[idle].seconds+offset,out);
        if(person.seat>0&&person.seat<1){
          const t=person.seat;
          samplePose(model,transition,t,pose,Math.min(1,t*9,(1-t)*9))
        }
        if(person.weight>0)samplePose(model,1,person.distance/model.stride,pose,person.weight)
      }
      const {blink,yaw,pitch}=attention(clock,person?.seed??(at+id*3),person?.weight,person?.look);
      // Seated bodies absorb sway at the hip. Don't rotate a planted foot
      // as far as the shoulders of a standing rider.
      const sway=lean*(1-.78*(person?.seat||0));
      return [model.lod[far?1:0],3,t,at,body||[id,1,0,1],person?0:null,[sway,blink,yaw,pitch],pose]
    }
  }
}
