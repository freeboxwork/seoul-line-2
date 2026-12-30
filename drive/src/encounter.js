import {side,up,vadd,sub,len,unit,cross} from './path.js';
import {Builder,M} from './mesh.js';
import {carPitch} from './consist.js';

// Track distances in the simulator are published interval metres. Their
// relation to the length of the projected track varies between stations.
// Work in physical metres here so the gap between cars stays constant.
function parallel(path,s,own){
 const k=path.pose(s);
 return k.point(own?0:k.op,0)
}
function advance(path,origin,offset,own){
 const s=origin[3];
 let t=offset,end=parallel(path,s+t,own);
 for(let j=0;j<3;j++){
    const d=len(origin,end);
    if(d<.05||Math.abs(d-offset)<.001)break;
    t*=offset/d;
    end=parallel(path,s+t,own)
 }
 return end
}
export function* passingConsist(path,from,cars,through=Infinity,own=false){
 let p=parallel(path,from,own);
 for(let j=0;j<cars&&p[3]<through;j++){
    // Match the wheel centres in the Blender source rather than pointing
    // every vehicle down the tangent of the player's track.
    const a=advance(path,p,2.74,own),b=advance(path,p,16.55,own);
    const f=unit(sub(b,a)),r=unit(cross(f,up)),u=cross(r,f);
    const nose=vadd(a,f,-2.74);nose[3]=p[3];
    yield {j,nose,r,f,u};
    p=advance(path,p,carPitch,own)
 }
}

// LED subpanels sit inside the cab glass and on the right-hand flank.
// Atlas letters and single digits are shared by all timetable entries.
export function destinationBoards(tiles,train){
 const out=new Builder(28);
 const route=tiles['led'+train.label];
 if(!route)throw Error('Missing destination board '+train.label);
 const z=[0,0,1],y=[0,1,0];
 out.card([-.236,.24,3.081],.872,.198,side,z,0xffffff,M.led,route);
 const number=String(train.number).padStart(4,'0');
 for(let i=0;i<4;i++)out.card([.336+i*.098,.24,3.081],.098,.198,side,z,0xffffff,M.led,tiles['ledDigit'+number[i]]);
 out.card([1.597,9.36,3.165],1.016,.214,y,z,0xffffff,M.led,route);
 return out
}
