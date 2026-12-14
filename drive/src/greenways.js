// Local detail from the same OSM snapshot as the miniature street map.
import {M} from './mesh.js';
import {cross,vadd,up,unit,len,sub} from './path.js';

const widths=[1.12,1.654,2.07],tones=[0xb1aaa0,0x9e5543,0x66635e];
// The upper bank is 8.8 metres behind the mapped shoreline. A crown
// planted on the sloping apron looks suspended in mid-air. Reject the
// whole water polygon (including holes), the apron and path centre lines.
export function vergeCheck(geo){
 const rows=new Map(),index=y=>Math.floor(y/31);
 function outline(raw,scale,radius,bank){
    for(let i=2;i<raw.length;i+=2){
       const x=raw[i-2]*scale,y=raw[i-1]*scale,a=raw[i]*scale,b=raw[i+1]*scale;
       const dx=a-x,dy=b-y;
       const entry={x,y,b,dx,dy,low:Math.min(x,a)-radius,high:Math.max(x,a)+radius,
           q:1/Math.max(.001,dx*dx+dy*dy),r:radius*radius,bank};
       const top=index(Math.max(y,b)+radius);
       for(let k=index(Math.min(y,b)-radius);k<=top;k++){
          if(!rows.has(k))rows.set(k,[]);
          rows.get(k).push(entry)
       }
    }
 }
 for(const ring of geo.banks)outline(ring,1,9.1,true);
 for(const [kind,pts] of geo.paths)outline(pts,.5,widths[kind]+.55,false);
 for(const [,v] of geo.courts)outline([...v,...v.slice(0,2)],1,1.2,false);
 return (x,y)=>{
    const row=rows.get(index(y));
    if(!row)return true;
    let inside=false;
    for(const v of row){
       if(v.bank&&(y<v.y)!==(y<v.b)&&x<v.x+v.dx*(y-v.y)/v.dy)inside=!inside;
       if(x<v.low||x>v.high)continue;
       const a=x-v.x,b=y-v.y,t=Math.min(1,Math.max(0,(a*v.dx+b*v.dy)*v.q));
       if((a-v.dx*t)**2+(b-v.dy*t)**2<v.r)return false
    }
    if(inside)return false;
    for(const [,ring] of geo.courts){
       let onPitch=false;
       for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
          const u=ring[i],a=ring[i+1],v=ring[j],b=ring[j+1];
          if((a>y)!==(b>y)&&x<u+(v-u)*(y-a)/(b-a))onPitch=!onPitch
       }
       if(onPitch)return false
    }
    return true
 }
}
function pathStrip(b,kind,pts){
 const half=widths[kind];
 const height=8.176+.013*kind;
 let previous=null;
 for(let i=0;i<pts.length;i+=2){
    const p=[.5*pts[i],height,-.5*pts[i+1]];
    const f=i+2<pts.length?unit([.5*pts[i+2]-p[0],0,-.5*pts[i+3]-p[2]]):null;
    const axis=f&&Math.hypot(f[0],f[2])>.5?cross(f,up):previous?.axis;
    if(!axis)continue;
    const old=previous?.axis||axis;
    const r=unit(vadd(axis,old));
    const ratio=1/Math.max(.77,r[0]*axis[0]+r[2]*axis[2]);
    const at=(d,z=0)=>vadd(vadd(p,r,d*ratio),up,z);
    if(previous){
       const from=previous.at;
       const advance=len(previous.p,p);
       if(advance<.11)continue;
       const draw=(l,h,offset,col,m=M.paint)=>b.quad(from(l,offset),from(h,offset),at(h,offset),at(l,offset),col,m);
       draw(-half,half,0,tones[kind],M.road);
       if(kind===1){
          for(const s of [-1,1])draw(s*1.48,s*1.575,.011,0xe2dacf);
          draw(-.052,.052,.011,0xe3b964)
       }else if(!kind&&advance>8){
          for(const s of [-1,1])draw(s*.936,s*1.121,.008,0x958c7c)
       }
    }
    previous={at,p,axis}
 }
}
function pitch(b,kind,coords){
 const points=Array.from({length:4},(_,i)=>[coords[i*2],8.182,-coords[i*2+1]]);
 if(len(points[0],points[1])<len(points[1],points[2]))points.push(points.shift());
 const a=points[0],d=points[1],c=points[2],e=points[3],l=len(a,d),w=len(a,e);
 if(l<9||w<5)return;
 const f=unit(sub(d,a)),r=unit(sub(e,a));
 const at=(x,y,h=0)=>vadd(vadd(vadd(a,f,x*l),r,y*w),up,h);
 const white=0xe5e1ce,net=0x355f53,ink=kind===1?0x397d74:kind===2?0x697b88:0x5a8451;
 b.quad(a,d,c,e,kind===1?0x426650:kind===2?0x965445:0x4b7643);
 function rect(u,v,x,y,high=.012,col=white){
    b.quad(at(u,v,high),at(x,v,high),at(x,y,high),at(u,y,high),col)
 }
 const dx=.106/l,dy=.106/w;
 function stripe(u,v,x,y){
    rect(Math.min(u,x)-.5*dx,Math.min(v,y)-.5*dy,Math.max(x,u)+.5*dx,Math.max(v,y)+.5*dy,.027)
 }
 rect(.081,.11,.919,.89,.013,ink);
 for(const x of [.081,.5,.919])stripe(x,.11,x,.89);
 for(const y of [.11,.89])stripe(.081,y,.919,y);
 for(const i of [0,1,2,3]){
    const p=points[i],q=points[(i+1)%4],side=len(p,q),n=Math.ceil(side/5.327);
    b.quad(p,q,vadd(q,up,3.21),vadd(p,up,3.21),net,M.fence,[0,0,side,3.21]);
    for(let j=0;j<n;j++){
       const pos=vadd(p,sub(q,p),j/n);
       b.beam(pos,vadd(pos,up,3.365),.113,net)
    }
    b.beam(vadd(p,up,3.215),vadd(q,up,3.215),.09,net)
 }
 if(kind===1){
    for(let y of [.2,.8])stripe(.081,y,.919,y);
    for(let x of [.285,.715])stripe(x,.2,x,.8);
    stripe(.285,.5,.715,.5);
    b.quad(at(.5,.05),at(.5,.95),at(.5,.95,1),at(.5,.05,1),0x454641,M.fence,[0,0,13,1.5]);
    b.beam(at(.5,.05,1),at(.5,.95,1),.087,white)
 }else{
    for(let j=0;j<24;j++){
       const p=i=>at(.5+Math.cos(i*Math.PI/12)*w*.142/l,.5+Math.sin(i*Math.PI/12)*.142,.028);
       b.beam(p(j),p(j+1),.08,white,0,.017,up)
    }
    for(let sign of [-1,1]){
       const x=.5+sign*.419,t=x-sign*.143;
       stripe(t,.321,t,.679);for(let y of [.321,.679])stripe(t,y,x,y);
       if(kind===3){
          for(let y of [.412,.588])b.beam(at(x,y),at(x,y,2.174),.127,white);
          b.beam(at(x,.412,2.174),at(x,.588,2.174),.131,white)
       }else{
          b.beam(at(x,.5),at(x,.5,3.875),.172,net);
          b.box(at(x-sign*.031,.5,3.581),1.775,1.086,.136,white,0,r,up,f)
       }
    }
 }
}
export function* trails(b,geo){
 let i=0;
 for(const [kind,pts] of geo.paths){
    pathStrip(b,kind,pts);
    if(++i%17===0)yield
 }
 for(const [kind,pts] of geo.courts){pitch(b,kind,pts);yield}
}
