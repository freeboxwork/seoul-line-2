// Small meshes over selected mapped building footprints. The local frame
// is the projected centre and long-edge bearing of the OSM outline, in
// metres. Heights and silhouettes are simplified for a cab at river level.
import {M,tint} from './mesh.js';
import {vadd,len,up} from './path.js';

function site(b,[x,y,angle],base=8.03){
 const c=Math.cos(angle),s=Math.sin(angle);
 const u=[c,0,-s],v=[-s,0,-c];
 const at=(a,z,h)=>[x+a*c-z*s,base+h,-y-a*s-z*c];
 function box(a,z,h,w,d,height,color,m=M.paint,ao=1){
    b.box(at(a,z,h),w,height,d,color,m,u,up,v,ao)
 }
 function segment(p,q,w,color,height=w){
    b.beam(at(...p),at(...q),w,color,M.paint,height)
 }
 return {at,box,segment,u,v}
}
function pane(b,A,B,C,D,bays,floors,color){
 b.quad(A,B,C,D,color,M.curtain,[0,0,bays,floors],[.68,.68,1,1])
}
function glazed(b,frame,ring,base,top,levels,color,bay=2.53){
 const {at}=frame,n=ring.length;
 const high=ring.map(([x,y],i)=>at(x,y,typeof top==='function'?top(x,y,i):top));
 for(let j=0;j<n;j++){
    const l=at(...ring[j],base),r=at(...ring[(j+1)%n],base);
    pane(b,l,r,high[(j+1)%n],high[j],Math.max(1,Math.round(len(l,r)/bay)),levels,color)
 }
 // All tower crowns here are convex.
 for(let j=1;j+1<n;j++)b.tri(high[0],high[j],high[j+1],0x6f767a);
 return high
}
const rect=(w,d,x=0,y=0)=>[[x-w/2,y-d/2],[x+w/2,y-d/2],[x+w/2,y+d/2],[x-w/2,y+d/2]];

function assembly(b,source){
 const {at,box}=site(b,source);
 const granite=0xe3ddc9,bronze=0x71817a;
 // Stone terrace, deeply recessed ribbon glazing, 24 independent columns.
 box(0,-5,2.71,168,127,5.49,0xc6bea8,M.limestone);
 for(const side of [-1,1]){
    for(let i=0;i<7;i++)box(0,-5+side*(70.6-i*1.15),i*.36+.39,52,2,i*.72+.78,0xd9cfb8);
    box(0,-5+side*61.6,5.32,163,3.4,1.54,granite);
    for(let j=-1;j<=1;j+=2)box(80.6*j,-5+side*27,4.1,17.7,52.4,5.2,0xb9b3a4)
 }
 box(0,-5,20.64,142,104,31.2,0x3a4247);
 for(let level=0;level<5;level++){
    const h=6.3+level*6.1;
    box(0,-5,h,143.7,105.26,2.09,0xb0a999);
    for(let j=-1;j<=1;j+=2){
       for(let i=-17;i<=17;i++)box(i*4,-5+j*52.22,h+3.33,.39,1.34,4.79,bronze);
       for(let i=-12;i<=12;i++)box(j*71.19,-5+i*4,h+3.33,1.36,.39,4.79,bronze)
    }
 }
 for(let j=0;j<6;j++)for(let i=0;i<8;i++)if(i===0||i===7||!j||j===5){
    const x=(i-3.5)*21.97,y=(j-2.5)*22.71-5;
    box(x,y,21.69,3.97,4.04,32.5,granite);
    box(x,y,36.57,4.47,4.48,2.74,0xd6cab1);
    box(x,y,6.44,4.49,4.48,1.97,0xe2dac7)
 }
 box(0,-5,37.81,162.9,121.1,2.82,0x998f7e);
 box(0,-5,39.19,165.7,124.1,1.68,granite);
 box(0,-5,40.42,163.8,122.1,.99,0xc7c1aa);
 box(0,-5,41.6,114.1,87.48,2.18,0xc0bcaa);
 // 64 m base, oxidised copper ribs, shallow lantern and stepped drum.
 const profile=[[33.54,42],[33.52,44.17],[32,44.72],[31.63,49.32],[30,53.82],
    [26.5,58.57],[21.45,62.49],[15.16,65.34],[8.2,66.99],[2.86,67.3],[2.75,69.19],[0,69.19]];
 const point=(p,i)=>at(Math.cos(Math.PI*i/24)*p[0],Math.sin(Math.PI*i/24)*p[0]-5,p[1]);
 for(let j=0;j+1<profile.length;j++)for(let i=0;i<48;i++){
    const p=point(profile[j],i),q=point(profile[j],i+1);
    const r=point(profile[j+1],i+1),s=point(profile[j+1],i);
    const color=j<2?0x687574:j>=9?0x55625f:tint(0x69a998,i%3===0?.94:1);
    if(j===profile.length-2)b.tri(p,q,r,color);
    else b.quad(p,q,r,s,color);
    if(i%2===0&&j>1&&j<9)b.beam(p,s,.394,0x3a7169)
 }
}

function parc(b,source,height,floors){
 const frame=site(b,source),{at,box,segment}=frame;
 const red=0xc52925,shade=0x761c20;
 glazed(b,frame,[[-25,-26],[25,-26],[25,17],[17,30],[-16,30],[-25,17]],1,height-4.9,floors,0x587993);
 box(0,0,7.1,55,60,14.2,0x596b75);
 box(0,0,height-3.4,48.7,51.9,3.7,0x788897);
 box(0,0,height-.91,37,39,2.48,0x93a5ac);
 box(0,0,height+1.29,30,19,1.4,0x526172);
 // Paired red supports carry the two-level perimeter braces.
 for(const i of [-1,1])for(const j of [-1,1]){
    const z=j<0?-23:15,q=j<0?-27.04:30.8;
    box(i*24.9,z,height*.5,3.69,4.9,height+1.8,red);
    box(i*18.1,q,height*.5,3.94,3.03,height+.62,red);
    box(i*24.9,z,height+.36,4.21,5.28,.63,0xe2735b);
    segment([i*24.9,z,height-3.9],[i*18.1,q,height-3.9],2.81,red);
    if(i===1)continue;
    for(const t of [.18,.43,.697,.938]){
       const h=height*t;
       const chain=[[-18.1,q],[18.1,q]],across=[[j*26.37,-23],[j*26.37,15]];
       for(const [a,z] of [chain,across]){
          const spot=(u,v)=>[a[0]+(z[0]-a[0])*u,a[1]+(z[1]-a[1])*u,h+v];
          for(const h of [-2.8,4.8])segment(spot(0,h),spot(1,h),1.42,shade);
          for(let k=0;k<4;k++)segment(spot(k/4,k%2?4.76:-2.79),spot((k+1)/4,k%2?-2.79:4.76),1.65,red)
       }
    }
 }
 for(let i=0;i<4;i++){
    const x=-11+i*7.4;
    b.beam(at(x,30.47,11),at(x,30.47,height-4.14),1.33,0x586575)
 }
}

function financial(b,source,ring,H,n,rise,ink){
 const frame=site(b,source);
 const crest=(x,y)=>H-rise*(.5+x/74+y/102);
 const top=glazed(b,frame,ring,0,crest,n,ink);
 for(let i=0;i<top.length;i++){
    const scene=top[(i+1)%top.length];
    b.beam(top[i],scene,1.46,0xb4c1c4);
    b.beam(frame.at(...ring[i],0),top[i],1.56,0x9caaad);
    for(const z of [7,11,14])b.beam(vadd(top[i],up,-z),vadd(scene,up,-z),.8,0x637782)
 }
}
function gold(b,source){
 const {at}=site(b,source);
 // Flared lower floors on the ochre-glass Yeouido high rise.
 const levels=[[0,21.88],[9,21.47],[25,18.19],[51,14.71],[81,13.81],[241,13.46],[249,12.96]];
 for(let i=0;i+1<levels.length;i++){
    const [l,a]=levels[i],[h,z]=levels[i+1],lo=rect(59,2*a),hi=rect(59,2*z);
    for(let j=0;j<4;j++){
       const k=(j+1)%4;
       pane(b,at(...lo[j],l),at(...lo[k],l),at(...hi[k],h),at(...hi[j],h),j%2?12:23,(h-l)/4.15,0xcf9a51);
       b.beam(at(...lo[j],l),at(...hi[j],h),1.1,0xe0b868)
    }
 }
}
// The two districts have independent draw lists. A high rise occupies one
// entry even when its outline crosses a mesh cell boundary.
const anchors=new Set([874639189,874639190,621752526,621752527,621752528,500362301]);
export function specialBlock(geo,verts,height){
 if(!geo.sites||height<121)return 0;
 const x=verts[0],y=verts[1];
 if(height===189&&Math.abs(x+100)<120&&Math.abs(y+190)<116)return 175320352;
 if(x<13420||x>13942||y< -6300||y> -5840)return 0;
 let u=0,v=0;
 for(let j=0;j<verts.length;j+=2){u+=verts[j];v+=verts[j+1]}
 u*=2/verts.length;v*=2/verts.length;
 for(const i of anchors){
    const p=geo.sites[i];
    if(p&&Math.hypot(p[0]-u,p[1]-v)<19)return i
 }
 return 0
}

// The shared podium has the original outline. Only the slim Prime Center
// portion reaches the 39th floor. Draw the stack on the short trip as well.
export function primeCenter(b,mall){
 if(!mall)return;
 const frame=site(b,mall),{box,segment}=frame;
 const [x,y]=[-4,1];
 const ring=rect(39.6,53.7,x,y);
 glazed(b,frame,ring,0,185.9,39,0x65869e,2.12);
 const rim=0xbac1c2;
 for(const k of [-1,1]){
    for(const j of [-1,1]){
       box(x+19.7*j,y+k*26.77,96.87,2.073,2.91,185.92,rim);
       box(x+j*16.3,y+26.98*k,96.35,.833,.65,185.8,0x89989f);
       box(x+20.12*j,y+k*14.9,96,1.624,3.42,185.8,0x99a4a7)
    }
    for(let j=-2;j<=2;j++)box(x+6.11*j,y+k*26.98,98,.297,.52,174,0xa5b6ba);
    box(x+k*19.99,y,108.91,1.15,13.2,161.4,0x6a7f8e)
 }
 for(const h of [54.14,101.82,149.49,184.52,186.11]){
    box(x,y,h,41.14,55.74,1.14,rim);
    box(x,y,h-.87,40.74,55.35,.57,0x435261)
 }
 box(x,y,186.93,40.7,54,2.57,0x687b88);
 box(x,y,188.69,36.45,49.83,1.62,0xc7c8c0);
 box(x,y,190.76,23.21,21.36,2.79,0x7f8c91);
 segment([x,y,192],[x,y,197.3],.417,0x747b77)
}

// Northern channel, at the centre of the road pair between Bamseom and Mapo.
// Calibrated from the bridge centreline crossing the archived water polygon.
const arch=[12740.99,-7556.46,.615184];
export function openSpan(p){
 if(Math.abs(p[0]-arch[0])>93||Math.abs(p[2]+arch[1])>92)return false;
 const x=p[0]-arch[0],y=-p[2]-arch[1];
 return Math.abs(.817*x+.577*y)<73&&Math.abs(.817*y-.577*x)<26
}
function riverArch(b){
 const {box,segment}=site(b,arch,13.69);
 const red=0xc83626;
 for(const sign of [-1,1]){
    const dy=sign*10.93;
    const archPoint=x=>[x,dy*(1-.105*(1-(x/75)**2)),1.09+28.6*(1-(x/75)**2)];
    box(0,dy,-.34,150,1.37,1.99,red);
    for(let j=0;j<28;j++){
       const x=-75+j*150/28;
       segment(archPoint(x),archPoint(x+150/28),1.41,red,1.98);
       if(j)segment(archPoint(x),[x+(j%2?-4.96:4.96),dy,.04],.257,0x898480);
       if(sign===1&&j>=5&&j<=23&&j%2===0){
          const p=archPoint(x);
          segment(p,[p[0],-p[1],p[2]],.899,red)
       }
    }
    box(sign*75,0,-2.1,6.7,27.4,2.68,0x9a9184);
    for(let i of [-1,1])box(sign*75,i*6.3,-6.97,4.2,4.85,8.51,0xa9a9a0)
 }
}
export function* skyline(b,geo){
 const m=geo.sites;
 if(!m?.[270596342])return;
 assembly(b,m[270596342]);yield;
 parc(b,m[874639189],322,69);parc(b,m[874639190],256,53);yield;
 financial(b,m[621752526],[[17,-29],[17,15],[3,30],[-16,30],[-15,-26]],185,32,10,0x849eb5);
 financial(b,m[621752527],[[21,-6],[21,28],[1,28],[-19,11],[-19,-32],[-9,-32]],176,29,9,0x7794b0);
 financial(b,m[621752528],[[30,-20],[27,18],[-34,17],[-34,2],[-12,-20]],283,56,17,0x88a3b6);
 financial(b,m[500362301],[[25,-35],[25,36],[-24,36],[-27,-31],[-23,-35]],199,38,4,0x717e8c);
 gold(b,m[64989671]);riverArch(b)
}
