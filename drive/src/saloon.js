import {wallTiles} from './wall-atlas.js';
import {Builder,M} from './mesh.js';
import {up,side,unit,sub,cross,vadd} from './path.js';
import {firstCarDoors,carEnds,benches} from './consist.js';
// A separate camera in the car is centred on a real moving set of paired
// meshes. Coordinates relative to the inside of the threshold in metres.
const gasket=0x10191a,aluminium=0xaaa9a2,enamel=0xe0e5e1,rim=0x424b4c;
const front=(b,x,h,w,y,z,col,m,uv=null)=>b.card([x,h,z],w,y,side,up,col,m,uv);
function arc(x,h,w,y,r,z){
 const loop=[];
 for(let s=0;s<4;s++){
   const dx=s===0||s===3?1:-1,dy=s<2?1:-1;
   for(let i=0;i<=9;i++){
     const theta=Math.PI*.5*(s+i/9);
     loop.push([x+dx*(w*.5-r)+Math.cos(theta)*r,h+dy*(y*.5-r)+Math.sin(theta)*r,z])
   }
 }
 return loop
}
function strip(b,a,d,col,m,ao=1){
 for(let j=0;j<a.length;j++){
   const k=(j+1)%a.length;
   b.quad(a[j],a[k],d[k],d[j],col,m,null,ao)
 }
}
function screw(b,x,y,z){
 b.pipe([x,y,z],[x,y,z-.004],.0064,0x8d8e86,3,13,true);
 front(b,x,y,.0078,.0013,z-.0046,0x393936,0);
 front(b,x,y,.0013,.0078,z-.0047,0x454942,0)
}
export function leaf(sign,tile){
 const b=new Builder();
 const x=.37*sign,h=1.409;
 const ring=(w,y,r,z)=>arc(x,h,w,y,r,z);
 const outside=ring(.741,1.116,.001,0);
 const a=ring(.613,1.004,.094,0),m=ring(.605,.996,.089,-.008);
 const q=ring(.583,.974,.084,-.012),r=ring(.567,.958,.076,-.006);
 const t=ring(.549,.94,.068,.023);
 strip(b,outside,a,aluminium,3);strip(b,a,m,rim,3);strip(b,m,q,0x171e21,0);
 strip(b,q,r,0x232829,0);strip(b,r,t,0x1a1d1e,0,.679);
 front(b,x,h,.568,.96,.024,0x4c6c70,M.glass);
 b.box([x,.434,.026],.74,.862,.052,aluminium,M.metal);
 b.box([x,2.043,.026],.74,.164,.052,aluminium,M.metal);
 b.box([.014*sign,1.064,.019],.027,2.122,.063,gasket);
 b.box([.031*sign,1.064,-.003],.008,2.116,.013,0x525856,3);
 b.box([.037*sign,1.064,.001],.005,2.117,.005,0xb8bdb9,3);
 b.box([x,.772,-.004],.634,.006,.011,0x878782,3);
 b.box([x,.766,-.003],.635,.003,.009,0xd9d8ca,3);
 b.box([x,.134,.0],.659,.172,.01,0x939389,3);
 for(const d of [-1,1]){
   screw(b,x+.291*d,.185,-.005);screw(b,x+.291*d,.08,-.005);
   screw(b,x+.327*d,1.914,-.001);screw(b,x+.327*d,.865,-.001)
 }
 const ax=.217*sign;
 front(b,ax,1.019,.215,.069,.022,0xffffff,M.sign,tile[sign===1?'pushR':'pushL']);
 front(b,x,1.959,.384,.052,-.003,0xffffff,M.sign,tile.caution);
 // Steel panel return as the doors pull back into their pockets.
 b.box([.009*sign,1.064,.045],.014,2.116,.045,0x262829);
 return b
}

// Coordinates in metres from the first threshold. X runs from cab to rear,
// Z across the aisle to the right. Only the sliding leaves get separate
// transforms. Fixed fittings for both sides share a single batched mesh.
const steel=0xb9bfc0,pewter=0x848e90,white=0xe8ede7;
const floor=.046,lining=1.419,sill=1.51;
export {firstCarDoors,carEnds};
// Rotate an entire freshly-built subassembly around its local Y axis.
// Turn the normals too, preserving the packed material byte.
function fit(b,x,z,a,draw){
 const j=b.n,c=Math.cos(a),s=Math.sin(a);
 draw();
 for(let i=j;i<b.n;i++){
    const p=8*i,q=32*i+24;
    const u=b.f[p],w=b.f[p+2],nx=b.b[q]-127,nz=b.b[q+2]-127;
    b.f[p]=x+c*u+s*w;b.f[p+2]=z-s*u+c*w;
    b.b[q]=Math.round(127+c*nx+s*nz);
    b.b[q+2]=Math.round(127-s*nx+c*nz)
 }
}
const rod=(b,x,a,y,z,r=.015,col=steel,seg=12)=>b.pipe([x,y,z],[a,y,z],r,col,M.chrome,seg,true);
function panel(b,x0,x1,y0,y1,z,thick,col,m=M.lining){
 if(x1-x0>.0005)b.box([(x0+x1)*.5,(y0+y1)*.5,z+thick*.5],x1-x0,y1-y0,thick,col,m)
}
// Moulded corners of the fixed windows, with a reveal to the outer seal.
function glazing(b,x,w,h=1.426,size=.927,inner=lining){
 const ring=(gap,r,d)=>arc(x,h,w-2*gap,size-2*gap,r,inner+d);
 const mask=ring(0,.0001,0),a=ring(.004,.142,0);
 const outer=ring(.024,.136,.007),rim=ring(.035,.13,.019);
 const bead=ring(.056,.113,.024),end=ring(.073,.102,.067);
 strip(b,mask,a,enamel,M.lining);
 strip(b,a,outer,0xb0b8b5,M.chrome);strip(b,outer,rim,0x364545,0,.73);
 strip(b,rim,bead,gasket,0);strip(b,bead,end,0x283539,0,.59);
 front(b,x,h,w-.11,size-.11,inner+.068,0x617d84,M.glass)
}
function openings(b,tile,n){
 for(const sign of [-1,1]){
    const x=sign*.75;
    b.box([x,1.078,1.448],.048,2.087,.108,pewter,M.metal);
    b.box([x-sign*.019,1.069,1.458],.021,2.09,.14,gasket);
    b.box([x+sign*.01,1.067,1.389],.035,2.09,.024,steel,M.chrome);
    b.box([x-sign*.012,1.075,1.378],.012,2.052,.01,0x1d2b33);
    for(let i=0;i<17;i++)b.box([x+.003*sign,.105+i*.12,1.374],.009,.06,.006,i%2?0xeaea98:0x26292d);
    front(b,x+.077*sign,1.392,.085,.185,lining-.004,0xffffff,M.sign,tile.fingers);
    for(const y of [.164,1.942])screw(b,x+.011*sign,y,1.374)
 }
 // Thresholds are cut into the outer edge of the floor pan.
 b.box([0,floor-.025,1.531],1.515,.062,.239,pewter,M.metal);
 for(let j=0;j<10;j++)b.box([0,floor+.008,1.419+.017*j],1.433,.007,.009,steel,M.chrome);
 b.box([0,floor+.009,1.615],1.48,.009,.051,0xf2bf46);
 b.box([0,2.123,1.444],1.514,.098,.184,rim,M.metal);
 b.box([0,2.094,1.365],1.485,.028,.071,steel,M.chrome);
 // Angled information fascia follows the cove above the slider pocket.
 const upFace=[0,.902,-.432];
 const plate=(x,y,z,w,h,col,mat,t)=>b.card([x,y,z],w,h,side,upFace,col,mat,t);
 plate(0,2.121,1.194,1.537,.176,0x4c5a59,M.metal);
 plate(0,2.121,1.19,1.525,.161,0xffffff,M.sign,tile.carMap);
 for(let sign of [-1,1]){
    plate(.833*sign,2.085,1.212,.066,.038,0x34474a,M.metal);
    plate(.833*sign,2.085,1.21,.047,.026,0xf79d59,M.indicator);
    plate(.833*sign,2.157,1.173,.093,.056,0xffffff,M.sign,tile['gate'+n])
 }
 b.box([0,2.087,1.337],1.45,.012,.029,0xffffff,M.light)
}
// A swept continuous tube. Parallel transport keeps the rounded corners
// joined with no cracks on the seat partitions or hand straps.
function bent(b,points,r,col,m=M.chrome,axis=side,count=14,closed=false){
 const start=b.n;
 b.reserve(points.length*count,(points.length-(closed?0:1))*6*count);
 for(let i=0;i<points.length;i++){
    const p=points[i],back=points[i-1]||(closed?points.at(-1):p),next=points[i+1]||(closed?points[0]:p);
    const t=unit(sub(next,back)),u=unit(cross(t,axis)),v=cross(u,t);
    // Share radial normals around the sweep. Flat quads used to break
    // the reflected light into disconnected stripes at every bend.
    for(let j=0;j<count;j++){
       const a=2*Math.PI*j/count;
       const normal=vadd(u.map(x=>x*Math.cos(a)),v,Math.sin(a));
       b.vertex(vadd(p,normal,r),normal,0,0,col,m);
       if(i||closed){
          const prev=start+((i+points.length-1)%points.length)*count,cur=start+i*count,k=(j+1)%count;
          b.idx.set([prev+j,prev+k,cur+k,prev+j,cur+k,cur+j],b.t);
          b.t+=6
       }
    }
 }
}
function separator(b,x,dx){
 // The cut stainless partitions and the tubular grab rails follow the
 // same side profile. A shallow folded return catches the ceiling light.
 const pts=[[.224,1.407],[.216,1.045],[.25,.953],[.33,.897],[.474,.871],[.562,.871],[.591,.924],[.594,1.034],[.639,1.138],[.76,1.247],[.939,1.32],[.958,1.407]];
 const outer=pts.map(([y,z])=>[x,y,z]),inner=pts.map(([y,z])=>[x-dx*.026,y,z]);
 strip(b,outer,inner,steel,M.chrome);
 for(let i=0;i<pts.length-1;i++){
    const pivot=[x,.484,1.324],q=[x-dx*.026,.484,1.324];
    b.tri(pivot,outer[i],outer[i+1],steel,M.metal);
    b.tri(q,inner[i+1],inner[i],pewter,M.metal)
 }
 b.tri([x,.484,1.324],outer.at(-1),outer[0],steel,M.metal);
 b.tri([x-dx*.026,.484,1.324],inner[0],inner.at(-1),pewter,M.metal);
 const grab=[[.498,.888],[.698,.888],[.783,.902],[1.183,1.016],[1.345,1.062],[1.486,1.106],[1.702,1.132],[1.766,1.12],[1.803,1.08],[1.831,1.023],[1.851,.953],[1.885,.916],[1.928,.908],[1.981,.908]];
 bent(b,grab.map(([y,z])=>[x-.014*dx,y,z]),.017,steel);
 bent(b,[[x,.81,.909],[x,.842,.959],[x,.864,1.029],[x,.881,1.156],[x,.957,1.363],[x,.957,1.416]],.014,steel);
 for(const [y,z] of [[.56,.888],[1.946,.908]])b.pipe([x-.014*dx,y-.028,z],[x-.014*dx,y+.027,z],.023,pewter,M.chrome,12,true);
 for(let i=0;i<2;i++)b.pipe([x,.342,1.04+i*.284],[x+dx*.004,.342,1.04+i*.284],.008,pewter,M.chrome,10,true)
}
function bench(b,w,n,priority,pink){
 const width=(w-.095)/n;
 // Suspended under-seat box and the setback of the dark heating grille.
 b.box([0,.326,1.199],w-.055,.193,.392,pewter,M.metal);
 b.box([0,.302,1.003],w-.103,.113,.012,0x4b5356,M.perforated);
 b.box([0,.403,1.144],w-.038,.059,.499,steel,M.chrome);
 rod(b,-w*.49,w*.49,.416,.889,.016);
 b.box([0,.747,1.376],w-.055,.429,.069,pewter,M.metal);
 rod(b,-w*.495,w*.495,.952,1.335,.013);
 for(let i=0;i<n;i++){
   const x=-width*n*.5+(i+.5)*width;
   // Shaped bucket seats. The front rolls under, and the lumbar panel
   // curves forward. Inset seams leave a subtle highlight on the piping.
   const col=priority?0x755887:pink===i?0xc94b7f:i%2?0x276497:0x225c96;
   const slices=[];
   for(let a of [-1,-.982,-.928,-.817,-.42,0,.42,.817,.928,.982,1]){
      const edge=Math.abs(a),v=a*width*.495;
      const lift=edge*edge*.023-.041*edge**18;
      const line=[[.406,.921],[.423,.892],[.454,.884],[.48,.895],[.491,.923],[.492,1.023],[.478,1.147],[.474,1.218],[.486,1.246],[.519,1.26],[.605,1.272],[.661,1.269],[.733,1.274],[.83,1.305],[.897,1.333],[.929,1.345],[.943,1.366],[.935,1.39],[.719,1.401],[.424,1.383]];
      const curve=line.map(([y,z],j)=>[x+v,y+(j<10?lift:j>=13?-.041*edge**5:0),z-(j>6?lift:0)]);
      slices.push(curve);
      if(edge===1){
         for(let q=0;q<curve.length-1;q++)b.tri([x+v,.451,1.349],curve[q],curve[q+1],col,M.cushion,.62)
      }
   }
   const panels=slices.length-1,steps=slices[0].length-1;
   // Smooth normals along both axes of the fabric. A tiny dark parting
   // at each seat and the curved lumbar joint give a contact shadow.
   const normals=slices.map((row,k)=>row.map((v,j)=>{
      const dx=sub(slices[Math.min(k+1,panels)][j],slices[Math.max(k-1,0)][j]);
      const dz=sub(row[Math.min(j+1,steps)],row[Math.max(j-1,0)]);
      return unit(cross(dz,dx))
   }));
   for(let k=0;k<panels;k++){
      for(let q=0;q<steps;q++){
         const p=b.n;
         b.quad(slices[k][q],slices[k+1][q],slices[k+1][q+1],slices[k][q+1],q>16?pewter:col,q>16?M.metal:M.cushion);
         if(q>16)continue;
         for(let j=0;j<4;j++){
            const u=k+(j===1||j===2?1:0),d=q+(j>1?1:0),n=normals[u][d],offset=32*(p+j)+24;
            const ao=[.472,.795,.92,.964,1,1][Math.min(u,panels-u)]*(d===7||d===8?.58:d===9?.78:d===6?.894:1);
            b.b[offset+7]=Math.round(ao*255);
            for(let axis=0;axis<3;axis++)b.b[offset+axis]=Math.round(127+n[axis]*126)
         }
      }
   }
 }
 for(const s of [-1,1])separator(b,(w*.5-.01)*s,s);
 if(n>4){
    for(const dir of [-1,1]){
       const x=dir*width*1.5;
       bent(b,[[x,.883,1.337],[x,.957,1.302],[x,1.112,1.122],[x,1.162,1.07],[x,1.194,1.035],[x,1.271,1.015],[x,1.925,1.015]],.014,steel);
       b.pipe([x,1.895,1.015],[x,1.963,1.015],.021,steel,M.chrome,14,true)
    }
 }
}
function hanger(b,x,z,y,c){
 const strap=[[.025,.135],[.058,.079],[.069,.053],[.068,.034],[.058,.015],[.041,.006],[-.04,.006],[-.058,.015],[-.068,.034],[-.069,.052],[-.058,.079],[-.025,.135],[-.014,.144],[.014,.144]];
 bent(b,strap.map(([a,h])=>[x+a,y+h,z]),.012,c,M.strap,[0,0,1],8,true);
 b.box([x,(2.008+y+.144)*.5,z],.033,2.008-y-.144,.008,0xdeddd3,M.strap);
 b.box([x,y+.158,z],.046,.059,.024,0xd4d5cf,M.strap);
 rod(b,x-.024,x+.024,2.008,z,.024,0xcfd3c9,8);
 b.pipe([x,y+.167,z-.013],[x,y+.167,z+.013],.005,pewter,M.strap,8,true)
}
function sideBay(b,tile,w,priority,index){
 const hw=w*.5,x=hw-(priority?.205:.435);
 const inset=.958,top=1.894;
 panel(b,-hw,hw,0,inset,lining,.093,enamel);
 panel(b,-hw,hw,top,2.326,lining,.111,enamel);
 panel(b,-hw,-x,inset-.001,top+.001,lining,.115,enamel);
 panel(b,x,hw,inset-.001,top+.001,lining,.115,enamel);
 glazing(b,0,x*2,(inset+top)*.5,top-inset+.002);
 if(!priority){
    b.box([0,1.426,1.452],.0319,.862,.032,gasket);
    b.box([0,1.426,1.432],.017,.859,.026,pewter,M.chrome)
 }
 for(const sign of [-1,1]){
    const a=sign*(hw-.026);
    b.box([a,1.069,lining-.002],.007,1.989,.005,pewter,M.chrome);
    if(!priority){
       const x=sign*(hw-.211);
       front(b,x,1.704,.229,.284,lining-.002,0xffffff,M.sign,tile['local'+(index+(sign>0?1:0))]);
    }
 }
 b.box([0,.102,1.387],w,.114,.076,rim,M.metal);
 b.box([0,.164,1.389],w,.009,.067,steel,M.chrome);
 const count=priority?3:7;
 bench(b,w-.082,count,priority,index===0?0:-1);
 if(priority)front(b,0,1.764,.742,.134,1.416,white,M.sign,tile.priority);
 if(index===1)front(b,0,1.788,.722,.06,1.41,white,M.sign,tile.ride);
 // Overhead parcel shelves with alternating rods and curved supports.
 const span=hw-.057;
 for(let j=0;j<8;j++)rod(b,-span,span,1.967,.941+j*.061,j===0?.02:.008,j===0?steel:pewter,8);
 for(let j=0;j<=(priority?1:3);j++){
    const p=-span+.029+(span-.029)*2*j/(priority?1:3);
    bent(b,[[p,1.914,1.426],[p,1.914,1.351],[p,1.926,1.018],[p,1.938,.946],[p,1.953,.923],[p,1.978,.913],[p,2.025,.913],[p,2.16,.938],[p,2.232,.968]],.016,steel);
    b.box([p,1.939,1.157],.027,.024,.319,pewter,M.chrome)
 }
 b.card([0,2.121,1.193],priority?.884:1.202,priority?.157:.121,side,[0,.902,-.432],white,M.sign,priority?tile.priority:index===1?tile.carMap:tile.ride);
 for(let j=0;j<count;j++){
    const x=(j+.5-count*.5)*(priority?.446:.412);
    hanger(b,x,.752,j%3===0?1.576:1.659,priority?0x994355:0xd5dfd6)
 }
}
function endCap(b,tile,rear){
 const w=1.56,z=0;
 b.box([0,1.199,.068],2*w,2.435,.131,enamel,M.lining);
 b.box([0,.093,-.018],2*w,.13,.041,pewter,M.metal);
 b.box([0,2.173,-.057],2*w,.367,.127,white,M.lining);
 const x=rear?0:.214;
 b.box([x,1.024,-.037],.99,2.066,.124,rim,M.metal);
 b.box([x,1.016,-.092],.936,2.016,.039,0x95a1a3,M.metal);
 // Opaque safety partition with a deeply recessed, tinted inspection pane.
 const ring=(width,height,r,d)=>arc(x,1.401,width,height,r,d);
 const seal=ring(.655,.91,.082,-.128),inset=ring(.605,.861,.068,-.132);
 strip(b,ring(.726,.977,.11,-.11),seal,steel,M.chrome);
 strip(b,seal,inset,gasket,0);
 strip(b,inset,ring(.581,.827,.059,-.116),rim,0);
 const pane=ring(.584,.829,.06,-.118);
 for(let i=0;i<pane.length;i++)b.tri([x,1.401,-.118],pane[i],pane[(i+1)%pane.length],rear?0x345255:0x172531,M.chrome,.64);
 front(b,x,1.163,.494,.082,-.123,white,M.sign,tile.caution);
 b.box([x,.839,-.111],.913,.008,.009,rim,M.chrome);
 b.box([x,.172,-.109],.906,.225,.013,pewter,M.chrome);
 b.pipe([x+.398,.84,-.175],[x+.398,1.343,-.175],.013,steel,M.chrome,12,true);
 for(const y of [.854,1.328])b.pipe([x+.398,y,-.101],[x+.398,y,-.175],.02,steel,M.chrome,12,true);
 for(const d of [-1,1]){
   const a=(x+.52*d+d*1.405)/2,width=Math.abs(x+.52*d-d*1.405)-.117;
   b.box([a,1.377,-.002],width,.653,.019,pewter,M.metal);
   front(b,a,1.38,width-.036,.626,-.013,0xf2f7f4,M.sign,wallTiles[(d<0?'info':'map')+(rear?'Rear':'Cab')]);
   b.box([a,.641,-.012],width,.575,.032,0xb3bbba,M.lining);
   b.box([a,.64,-.03],width-.021,.553,.011,0xcdd5cf,M.lining);
   for(let j=0;j<8;j++)b.box([a,.531+j*.03,-.038],width*.59,.014,.009,rim,M.metal);
   b.pipe([1.036*d,.051,-.253],[1.036*d,2.224,-.253],.019,steel,M.chrome,16,true)
 }
 b.box([0,2.122,-.158],1.049,.218,.094,0x283336,M.metal);
 front(b,0,2.122,.994,.185,-.208,0xffffff,M.next)
}
function roof(b,a,z){
 const length=z-a,mid=(z+a)/2;
 b.box([mid,2.383,0],length,.122,3.068,0xe0e6e0,M.lining);
 b.box([mid,2.321,0],length,.045,.425,0x959f9a,M.metal);
 b.box([mid,2.299,0],length,.019,.313,0x3b494b,M.perforated);
 for(let i=0;i<10;i++)b.box([mid,2.288,(i-4.5)*.0295],length,.023,.011,pewter,M.metal);
 for(let s of [-1,1]){
    const roofEdge=[[.211,2.314],[.228,2.283],[.279,2.282],[.293,2.32],[.491,2.32],[.52,2.294],[.528,2.273],[.69,2.273],[.708,2.291],[.801,2.291],[1.163,2.212],[1.231,2.071],[1.276,1.988],[1.432,1.971]];
    for(let j=0;j<roofEdge.length-1;j++){
       const [u,h]=roofEdge[j],[v,g]=roofEdge[j+1];
       b.quad([a,h,s*u],[z,h,s*u],[z,g,s*v],[a,g,s*v],j<3?0x1e9364:j===6?pewter:j===11?enamel:white,j===6?M.metal:M.lining)
    }
    rod(b,a,z,2.009,s*.752,.018,steel,14);
    b.box([mid,2.031,s*1.239],length,.026,.026,0x148452);
    b.box([mid,2.224,s*.961],length,.037,.028,pewter,M.metal);
    for(let j=0;j<12;j++){
       const x=a+(.5+j)*length/12;
       b.box([x,2.267,s*.604],length/12-.037,.056,.142,pewter,M.chrome);
       b.box([x,2.243,s*.604],length/12-.067,.038,.116,0xf2fffa,M.light);
       b.box([x-length/24,2.283,s*.447],.015,.011,.462,0xc6ccc7,M.lining);
       if(!(j%2))b.pipe([x,2.008,s*.752],[x,2.305,s*.752],.012,pewter,M.chrome,12,true)
    }
 }
 for(let i=0;i<11;i++){
    const x=a+(.5+i)*length/11;
    b.box([x,2.281,0],.173,.031,.353,0xadb4a9,M.lining);
    b.pipe([x,2.268,0],[x,2.233,0],.072,pewter,M.chrome,18,true);
    b.pipe([x,2.234,0],[x,2.229,0],.064,0x505957,M.perforated,18,true)
 }
 for(const i of [1,2,3]){
    const x=firstCarDoors[i]-.331;
    for(let d of [-1,1])b.box([x,2.246,.431*d],.102,.134,.031,pewter,M.chrome);
    b.box([x,2.121,0],.131,.233,1.176,0xb8c0bd,M.lining);
    for(const dir of [-1,1]){
       fit(b,x+dir*.069,0,-dir*Math.PI/2,()=>{
          b.box([0,2.122,0],1.077,.224,.023,0x212e32,M.metal);
          front(b,0,2.121,1.026,.194,-.013,0xffffff,M.next)
       })
    }
 }
}
export function vestibule(tile){
 const b=new Builder(153000),[start,end]=carEnds,length=end-start;
 b.box([(end+start)/2,floor-.06,0],length+.13,.12,2.95,0x848f9e,M.vinyl);
 roof(b,start-.04,end+.04);
 fit(b,start,0,-Math.PI/2,()=>endCap(b,tile,false));
 fit(b,end,0,Math.PI/2,()=>endCap(b,tile,true));
 for(const s of [-1,1]){
    const rot=s>0?0:Math.PI;
    for(const [i,x] of firstCarDoors.entries()){
       fit(b,x,0,rot,()=>openings(b,tile,i));
       const {centre,length,priority}=benches[i];
       fit(b,centre,0,rot,()=>sideBay(b,tile,length,priority,i))
    }
    fit(b,(start-.739)/2,0,rot,()=>{
       const hw=(-.726-start)*.5;
       panel(b,-hw,hw,-.036,2.378,lining,.117,enamel);
       b.box([0,.127,1.393],hw*2,.177,.078,pewter,M.metal);
       b.pipe([0,.323,1.294],[0,1.906,1.294],.018,steel,M.chrome,16,true);
       for(let y of [.331,1.895])b.pipe([0,y,1.261],[0,y,1.425],.024,pewter,M.chrome,12,true)
    });
 }
 return b
}
export const leafPlane=sill;
export function saloon(g,tile){
 return {pocket:vestibule(tile).upload(g),leaves:[leaf(-1,tile).upload(g),leaf(1,tile).upload(g)]}
}
