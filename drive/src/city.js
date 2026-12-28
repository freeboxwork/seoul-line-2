import {trails,vergeCheck} from './greenways.js';
import {riverRoads,throughLanes,streetWidth} from './river-roads.js';
import {skyline,openSpan,specialBlock,primeCenter} from './landmarks.js';
import {Builder,M,tint} from './mesh.js';
import {vadd,sub,side,up,cross,len,unit,rand,railwayClearance,clearanceIndex} from './path.js';
import {mix,smooth,clamp} from './sim.js';
const v=(x,d,h)=>[x,h,-d],white=0xffffff;
const palette=[[0xd5d0c4,0xccc3b6,0xc4c3bd,0xc3bbad,0xe3ded0,0xb5b5af,0xc9c1b6],
               [0x9da9ac,0x839699,0x98a8ab,0x8595a1,0xaab3b2,0xbac2c4],
               [0x9e9284,0xc4b5a3,0xb1a99c,0xb7b5a9,0xbdb9ae,0xbdbab0,0x9f948c]];
// Ear clipping keeps the roof inside even very narrow concave footprints.
// OSM cuts are in the X, distance plane. Require a positive winding and
// stop on invalid rings instead of closing a self-intersection with a fan.
export function roofTriangles(vertices){
 const next=Array.from({length:vertices.length/2},(_,i)=>2*i);
 const area=(a,b,c)=>(vertices[b]-vertices[a])*(vertices[c+1]-vertices[a+1])
      -(vertices[b+1]-vertices[a+1])*(vertices[c]-vertices[a]);
 const out=[];
 let slot=0,stalled=0;
 while(next.length>=3&&stalled<next.length){
    const n=next.length;
    slot%=n;
    const a=next[(slot+n-1)%n],b=next[slot],c=next[(slot+1)%n],turn=area(a,b,c);
    let ear=turn>=-1e-8;
    if(turn>1e-8)for(const k of next){
      if(k===a||k===b||k===c)continue;
      if(area(a,b,k)>=-1e-8&&area(b,c,k)>=-1e-8&&area(c,a,k)>=-1e-8){ear=false;break}
    }
    if(ear){
       if(turn>1e-8)out.push([a,b,c]);
       next.splice(slot,1);stalled=0
    }else{slot++;stalled++}
 }
 return out
}
// A mean of boundary vertices can fall outside an L-shaped building.
// Choose among the mean and triangle incentres, preferring roof clearance.
function plantRoom(ring,tris,x,y){
 let best=0,centre=[x,y,0];
 function consider(p,q){
   let inside=false,min=Infinity;
   for(let i=0;i<ring.length;i+=2){
     const j=(i+2)%ring.length;
     const dx=ring[j]-ring[i],dy=ring[j+1]-ring[i+1];
     const ux=p-ring[i],uy=q-ring[i+1];
     const a=clamp((ux*dx+uy*dy)/(dx*dx+dy*dy||1),0,1);
     min=Math.min(min,(ux-a*dx)**2+(uy-a*dy)**2);
     if((ring[i+1]>q)!==(ring[j+1]>q)&&ux<uy*dx/dy)inside=!inside
   }
   if(inside&&min>best){best=min;centre=[p,q,Math.sqrt(min)]}
 }
 consider(x,y);
 if(best<76){
    const length=(a,b)=>Math.hypot(ring[a]-ring[b],ring[a+1]-ring[b+1]);
    for(const [i,j,k] of tris){
       const a=length(j,k),b=length(k,i),c=length(i,j);
       const weighted=d=>(a*ring[i+d]+b*ring[j+d]+c*ring[k+d])/(a+b+c);
       consider(weighted(0),weighted(1))
    }
 }
 return centre
}
// Detail is procedurally dressed on the survey polygons. Keep its random
// stream independent from the mapped building heights and neighbours.
function envelope(b,a,z,edge,n,H,count,kind,blank,color,seed,distance){
 const p=(t,h,out)=>vadd(vadd(vadd(a,z,t),up,h),n,out);
 const tangent=unit(z),apartment=kind===0,near=distance<260;
 const facade=(s,h,w,r,d,o,c,mat=0,ao=1)=>{
   b.box(p(s,h,o),w,r,d,c,mat,tangent,up,n,ao)
 };
 const step=H/count,course=edge/(apartment?3:5);
 const dark=0x56606a,rim=tint(color,1.046),con=tint(color,.87);
 const accent=[0x8b979e,0x96897a,0x828e96,0x797e84,0xa29b8c,0x747c84][seed%6];
 facade(.5,H+.21,edge+.08,.55,.26,.025,rim);
 facade(.5,H-.36,edge,.22,.23,.073,dark);
 if(edge<6||H<13)return;
 if(blank){
    facade(.13,H*.51,.112*edge,H*.93,.19,.07,accent);
    facade(.917,H*.475,.033*edge,H*.927,.18,.045,con);
    if(near)for(let i=3;i<count;i+=5)facade(.5,i*step,edge,.073,.18,.064,con);
    return
 }
 if(edge<8.5)return;
 const bays=Math.max(1,Math.round(course/(apartment?2.87:1.77)));
 const w=edge/bays;
 const depth=apartment?.43:.19;
 // Recessed glass, projecting slab lips and vertical blade walls cast
 // actual shadows, including on the opposite faces of stepped footprints.
 for(let i=0;i<=bays;i++){
   const big=apartment&&i>0&&i<bays&&((i+seed)%3===0);
   const unit=big?w*.174:apartment?.377:.225;
   const h=big?H+1.37:H-.06,ext=big?depth+.69:depth;
   facade(i/bays,h*.5,unit,h,ext,ext*.5-.02,big?accent:rim);
   if(big){
     facade(i/bays,h,.202*w,.34,ext+.17,ext*.5,rim);
     facade(i/bays,h*.513,unit*.452,h*.91,.071,ext,dark);
   }
 }
 if(distance>470&&(!apartment||edge<16))return;
 const stagger=(seed%4)===0;
 if(apartment||near){
    const interval=apartment?1:seed%3+2;
    for(let level=1;level<count;level+=interval){
       const band=level*step,heavy=!apartment||level%6===0;
       const d=heavy?depth+.09:depth*.66;
       if(near){
          facade(.5,band,edge,heavy?.224:.143,d,d*.49,heavy?con:rim);
          if(apartment)facade(.5,band-.149,edge,.119,.05,.051,dark,0,.63)
       }else{
          b.quad(p(0,band-.07,d),p(1,band-.07,d),p(1,band+.073,d),p(0,band+.073,d),rim);
       }
    }
 }
 if(!near)return;
 for(let i=0;i<bays;i++){
   const t=(i+.5)/bays;
   if(apartment&&w>4.5&&(i+seed)%3!==1){
     const dw=w*.74,off=.615+(stagger?.19:0);
     for(let k=1;k<count;k++){
       const y=k*step;
       facade(t,y+.034,dw,.136,off,off*.5,rim);
       facade(t,y+.748,dw,.047,.047,off,0x62676a,3);
       const a=t-.5*dw/edge,bay=t+.5*dw/edge;
       if(distance<194){
          // Side returns and smoked glass parapets between slab and handrail.
          b.quad(p(a,y+.117,off-.039),p(bay,y+.117,off-.039),
             p(bay,y+.713,off-.039),p(a,y+.713,off-.039),0x576a75,M.wind,null,[.46,.46,.86,.86]);
          if((seed*7+3*i+11*k)%7<2){
             let mid=bay-.476/edge;
             facade(mid,y+.456,.856,.657,.25,off+.073,0xbdbbb1);
             facade(mid,y+.472,.713,.496,.025,off+.216,0x494a47,M.vent);
          }
       }
       if(distance<130){
          for(let j=-1;j<=1;j++)facade(t+j*dw*.477/edge,y+.416,.039,.696,.042,off,0x62676a,3)
       }
     }
   }else if(!apartment){
     facade(t,H*.5,.144,H,.25,.123,dark,3);
     if(seed%2)facade(t+.062/bays,H*.5,.11,H,.41,.21,con,3)
   }
 }
 if(!apartment&&H>15)facade(.5,step*1.35,edge,.38,1.25,.56,accent,3)
}
function* cityBuildings(b,trim,geo){
 const rng=rand(703);
 let budget=0;
 for(const entry of geo.buildings){
    let [type,levels,height,verts,alt,range]=entry;
    const anchor=specialBlock(geo,verts,height);
    if(anchor===175320352){type=2;levels=11;height=50.94}
    else if(anchor)continue;
    if(++budget===22){budget=0;yield}
    const base=alt??((verts[1]<1250?8.3:13.4)+rng(-.8,1.1));
    const top=base+height;
    const shade=palette[type];
    const color=tint(shade[rng(0,shade.length)|0],rng(.92,1.021));
    const ox=verts[0],oy=verts[1],detail=range!=null?range<230:oy<2800&&Math.abs(ox)<1720;
    let x0=0,y0=0,span=0,dir;
    const windowStep=type===0?rng(2.52,3.22):type===1?rng(1.48,2.036):rng(2,3.145);
    const floor=Math.min(levels,70);
    const seed=rng(2,65)|0;
    const distance=range!=null?range*6:Math.hypot(ox-clamp(oy-1930,0,392)*.785,Math.max(0,1000-oy,oy-2250));
    // Mobile keeps the footprints, roofs and window shaders. Individual
    // window frames and rooftop equipment are only in the detail batch.
    const dressed=!!trim&&(range!=null?height>12&&range<(height>27?87:46):distance<645&&height>10);
    const roof=verts.length<=20||detail;
    const n=verts.length;
    for(let j=0;j<n;j+=2){
       const x=verts[j],y=verts[j+1],p=verts[(j+2)%n],q=verts[(j+3)%n];
       let l=Math.hypot(p-x,q-y);x0+=x;y0+=y;
       if(l<.051)continue;
       if(l>span){span=l;dir=unit([p-x,0,y-q])}
       // Texture domain uses whole bays. Neighbouring footprints never share a seed.
       const nx=Math.max(1,Math.round(l/windowStep));
       let blank=type===0&&(l<4||l<10&&nx>=2&&rng()<.77);
       const u=seed*128+((j*13)%57);
       b.quad(v(x,y,base),v(p,q,base),v(p,q,top),v(x,y,top),blank?tint(color,.895):color,
          blank?M.endWall:type===1?M.office:type===2?M.shop:M.flat,[u,0,nx+u,floor],[.59,.59,1,1]);
       if(dressed&&l>2.3){
         envelope(trim,v(x,y,base),[p-x,0,y-q],l,unit([q-y,0,p-x]),height,floor,type,blank,color,seed,distance);
       }else if(trim&&detail&&height>=42&&l>14){
         b.beam(v(x,y,top-.74),v(p,q,top-.74),.61,0xbdbab0,0,.687,null,.93,false);
       }
    }
    x0*=2/n;y0*=2/n;
    const tris=roof||height>33?roofTriangles(verts):[];
    const at=i=>v(verts[i],verts[i+1],top);
    for(let [i,j,k] of tris)b.tri(at(i),at(j),at(k),0x9a968d);
    if(trim&&range!=null&&range<175&&height<=33&&tris.length&&span>5&&dir){
       const [x,y,radius]=plantRoom(verts,tris,x0,y0);
       const side=cross(up,dir),w=Math.min(4.34,radius*.98);
       if(w>1.36){
          const h=seed%4===1?2.681:1.243;
          const base=v(x,y,top);
          trim.box(vadd(base,up,h*.5),w,h,w*.714,0xa6a194,M.concrete,dir,up,side);
          trim.box(vadd(base,up,h+.07),w+.184,.192,w*.714+.15,0x7d827a,M.metal,dir,up,side);
          for(const s of [-1,1])trim.box(vadd(vadd(base,up,h*.41),dir,s*w*.676),w*.256,.529,w*.524,0xa5acaf,M.metal,dir,up,side)
       }
    }
    if(height>33&&span>6&&dir){
       const [px,py,radius]=plantRoom(verts,tris,x0,y0);
       x0=px;y0=py;
       let wt=Math.min(span*.51,11,1.42*radius),lift=rng(2.9,5.8);
       const antenna=detail&&rng()<.55;
       if(wt<.91)continue;
       b.box(v(x0,y0,top+lift*.48),wt,lift,wt*.65,tint(color,.888),0,dir,up,cross(up,dir));
       if(dressed){
         const perp=cross(up,dir),roofPt=v(x0,y0,top);
         const unit=(x,y,w,h,d,c)=>trim.box(vadd(vadd(roofPt,dir,x),up,y),w,h,d,c,0,dir,up,perp);
         unit(0,lift,wt+.62,.41,wt*.65+.63,0x92918e);
         unit(0,lift-.46,wt+.06,.321,wt*.65+.09,0x676d6d);
         for(let sign of [-1,1]){
           unit(sign*wt*.64,1.12,wt*.236,2.24,wt*.46,0x9b9b96);
           unit(sign*wt*.64,1.69,wt*.244,.696,wt*.49,0x4c565c)
         }
         if(seed%4===1)unit(0,lift+1.014,wt*.62,1.84,wt*.407,0xb1b4ad)
       }
       if(antenna){
          b.box(v(x0,y0,top+lift+1.9),.122,4.3,.108,0x626565,3);
          if(height>80)b.box(v(x0,y0,top+lift+4.219),.268,.24,.313,0xe64730,6)
       }
    }
 }
}
function landmark(b,tower){
 const [x,y,h]=tower,base=13.62;
 // A taper from rounded square to rounded diamond. The crown splits
 // into two curved spires around its north and south seams.
 const point=(t,r,u=0)=>{
   let d=t**1.19,rad=(43.39-25.42*d-1.82*d*d+Math.sin(t*3.14)*3.8)+u;
   const squash=1.97+2.8*(1-t);
   let a=r*Math.PI*2-2.147;
   const A=Math.cos(a),B=Math.sin(a),delta=Math.pow(Math.abs(A)**squash+Math.abs(B)**squash,-1/squash);
   const P=rad*delta*A,Q=rad*delta*B;
   const ht=base+h*t-22.8*Math.pow(Math.abs(Math.cos(r*2*Math.PI)),3.83)*smooth(.877,1,t);
   return v(x+P*.7744-Q*.6327,y+Q*.7744+P*.6327,ht)
 };
 for(let row=0;row<60;row++){
   let j=row/60,k=(row+1)/60;
   for(let dir=0;dir<2;dir++){
     const gap=t=>.0026+.0063*t+.048*smooth(.809,1,t);
     const theta=(f,t)=>dir*.5+gap(t)+(0.5-2*gap(t))*f;
     const p=(f,t,d)=>point(t,theta(f,t),d);
     for(let i=0;i<40;i++){
       const r=i/40,z=(i+1)/40;
       const shade=dir===0?0x9fb3bd:0xaabcc0;
       b.quad(p(r,j),p(z,j),p(z,k),p(r,k),shade,M.tower,
          [r*60,j*124,z*60,k*124],[.72+.28*j,.72+.28*j,.72+.28*k,.72+.28*k]);
       if(i===0||i===39){
          const edge=i===0?r:z;
          b.beam(p(edge,j,.37),p(edge,k,.37),1.091,0xc7c2b5,M.metal,1.103,null,1,false);
          b.beam(p(edge,j,.95),p(edge,k,.95),.116,0xfaf2c7,M.light,.117,null,1,false);
       }
       if(row===59)b.beam(p(r,1,.15),p(z,1,.15),.663,0xd6c9a7,3);
     }
     if(j<.955)b.quad(point(j,dir*.5-gap(j),-.98),point(j,dir*.5+gap(j),-.98),
        point(k,dir*.5+gap(k),-.98),point(k,dir*.5-gap(k),-.98),0x243845,3);
   }
 }
}
function ridges(b,[w,h,x0,y0,dx,dy,z],step=1){
 const p=(j,k)=>v(x0+dx*j,y0+dy*k,z[k*w+j]-1.2);
 const rng=rand(27);
 for(let j=0;j<w-1;j+=step){
   for(let k=0;k<h-1;k+=step){
     const a=Math.min(w-1,j+step),c=Math.min(h-1,k+step);
     if(z[k*w+j]<14&&z[c*w+j]<14)continue;
     const shade=tint(0x475346,rng(.89,1));
     b.quad(p(j,k),p(a,k),p(a,c),p(j,c),shade,M.grass)
   }
 }
}
function han(b,geo,tree,clear){
 const banks=geo.banks,grid=rand(54),reeds=rand(23309),verge=rand(97213);
 for(let j=1;j<banks.length;j++){
   const [x,n,s]=banks[j-1],[x1,n1,s1]=banks[j];
   if(x1-x>64)continue;
   b.quad(v(x,n,3.35),v(x1,n1,3.35),v(x1,s1,3.35),v(x,s,3.35),0x73929e,M.river);
   for(let sign of [-1,1]){
      const sy=sign===1?s:n,ez=sign===1?s1:n1;
      const span=(a,k,h,g,col,m)=>b.quad(v(x,sy+a*sign,h),v(x1,ez+a*sign,h),v(x1,ez+k*sign,g),v(x,sy+k*sign,g),col,m);
      span(0,3,3.315,3.86,0x86796e,M.dirt);
      span(3,6.34,3.86,4.95,0x776b60,M.dirt);
      span(6.34,7.64,4.95,5.29,0xaca08c,M.concrete);
      span(7.64,21,5.29,5.73,0x737148,M.grass);
      span(21,22,5.73,5.756,0xd4cbb0,M.concrete);
      span(22,25.2,5.756,5.84,0xb09d81,M.road);
      span(25.2,29.83,5.84,5.941,0x895747,M.road);
      span(29.83,30,5.941,5.951,0xddddc3,M.concrete);
      if(sign<0){
         span(30,128,5.951,8.078,0x72704b,M.grass);
         span(128,481,8.078,8.02,0x666744,M.grass)
      }else{
         span(30,128,5.951,8.37,0x72704b,M.grass);
         span(128,183,8.37,13.78,0x445037,M.grass);
         span(183,481,13.78,13.75,0x746e5c,M.grass)
      }
      const bank=(t,inland,h)=>v(mix(x,x1,t),mix(sy,ez,t)+inland*sign,h);
      if(Math.abs(x)<1150){
        // Riprap, alternating patches of scrub and a raised coping along
        // the surveyed waterline. The floodplain slopes up to the path.
        const strip=(n,y,w,d,tint,tag)=>b.beam(bank(0,n,y),bank(1,n,y),w,tint,tag,d,up,1,false);
        strip(7.37,5.22,.91,.42,0x948f83,M.concrete);
        strip(7.37,5.47,.975,.099,0xcbbca4,M.concrete);
        strip(27.44,5.928,.136,.019,0xc4a467,M.paint);
        const density=.42+.34*Math.sin(.031*x)+.219*Math.sin(x*.068);
        for(let i=0;i<16;i++){
           const t=reeds(),d=reeds(-.25,4.);
           const pt=bank(t,d,3.38+.184*d),far=Math.abs(x)>440;
           const width=reeds(.56,2.31);
           const ps=bank(t+.071,d+reeds(-.45,.46),pt[1]+reeds(.19,.58));
           if(!far||i%3===0)b.beam(pt,ps,width,tint(0x726e67,reeds(.68,1.26)),M.dirt,width*.61);
           if(reeds()>density)continue;
           const g=reeds(8.1,18.91),p=bank(t,g,5.21);
           tree(p[0],-p[2],p[1],reeds(1.32,4.28),reeds,true)
        }
        for(let j=0;j<5;j++){
           const d=reeds(34,91),pt=bank(reeds(),d,5.87+(d-30)*(sign<0?.0217:.025));
           tree(pt[0],-pt[2],pt[1],reeds(5.43,15.09),reeds)
        }
        if(sign<0&&Math.abs(x)<530){
           // Plant the median and the inland verge in groups, keeping
           // roots on the bank slope. The same clearance test filters
           // narrower pieces of land where the slip roads converge.
           const border=x< -60||x>420?99:116;
           for(const d of [35,61,66,71,94,border]){
              const t=verge(.14,.86),base=d+verge(-2.2,2.2);
              const height=d===35?verge(3,6):d<85?verge(5.2,10.5):verge(8.2,15.54);
              const plantAt=(t,z,h,shrub)=>{
                 const p=bank(t,z,5.817+(z-30)*.0217);
                 tree(p[0],-p[2],p[1],h,verge,shrub)
              };
              plantAt(t,base,height,false);
              for(let i=0;i<3;i++)plantAt(verge(),base+verge(-1.94,2.56),verge(1.21,3.78),true)
           }
        }
        if(j%2===0&&clear(bank(.16,20.31,5.621),2.18)){
           const post=bank(.16,20.31,5.621);
           b.beam(post,vadd(post,up,6.29),.127,0x484a47,M.metal);
           b.beam(vadd(post,up,6.08),bank(.16,21.71,12.23),.117,0x515456,M.metal);
           b.box(bank(.16,21.862,12.15),.295,.18,1.12,0xf4d296,M.light)
        }
      }
      const count=grid(2,8);
      for(let t=0;t<count;t++){
         let at=grid(.02,.98);
         const px=mix(x,x1,at);
         if(sign<0||Math.abs(px)<7)continue;
         const depth=grid(35,179);
         tree(px,mix(sy,ez,at)+depth,5.95+(depth-30)*.024+Math.max(0,depth-128)*.071,grid(7,19)*(.89+.162*Math.cos(x*.0063)),grid)
      }
   }
 }
 // Use only the surface around the open approach, keeping the cutout over the tracks.
 b.quad(v(-4000,1400,13.01),v(4000,1400,13.01),v(4000,1914,13.4),v(-4000,1914,13.4),0x656452,13);
 for(const [l,r] of [[-5000,-20],[360,5000]])
    b.quad(v(l,1914,13.42),v(r,1914,13.42),v(r,5300,13.12),v(l,5300,13.12),0x5d6048,13);
}
function plant(b,clear,x,y,z,h,rng,bush=false){
 const i=Math.floor(rng(0,4)),p=v(x,y,z+h*.5);
 const a=rng(-.6,.6),c=[Math.cos(a),0,Math.sin(a)];
 const tintIndex=Math.abs(Math.floor(x*.723+y*.336))%6;
 const uv=[(i+.003)/4,bush?.83:1,(i+.997)/4,0],shade=tint([0xe3f7d7,0xffe5ad,0xeafaff,0xffced6,0xf6f9e1,white][tintIndex],rng(.74,1.17));
 const width=h*(bush?1.71:1.09);
 // Test both crossed cards as one crown, including maximum wind sway.
 // Consume the tree's random draws first to keep every other tree fixed.
 if(!clear(p,width*.5+.12))return;
 b.card(p,width,h,c,up,shade,M.tree,uv);
 if(Math.abs(x)<760&&y<2360||y< -380)b.card(p,width*.965,h*.988,cross(c,up),up,shade,M.tree,uv)
}

const streetAlt=mode=>mode===2?18.86:mode?14.86:13.64;
const districtWidth=lanes=>Math.min(19.6,lanes*3.28+.86);
const onMap=(mode,xy)=>mode!==0||Math.abs(xy[0])<=780;
const visibleRoad=(x,y,ex,ey)=>Math.max(Math.abs(x),Math.abs(ex))>=16&&Math.min(y,ey)<=1920;

// Only vegetation needs the extra road exclusion. Keep lamps, viaducts
// and their supports on the road, and share the index across streamed areas.
export function plantingClearance(clear,streets,areas){
 const reserve=clearanceIndex();
 function add(roads,district){
    for(const road of roads){
       const lanes=road[0],xy=road.at(-1);
       const radius=(district?districtWidth(lanes):streetWidth(lanes))*.5+.55;
       for(let i=2;i<xy.length;i+=2){
          const x=xy[i-2],y=xy[i-1],ex=xy[i],ey=xy[i+1];
          reserve.add(x,-y,ex,-ey,radius)
       }
    }
 }
 add(streets,false);
 for(const area of areas)add(area.roads,true);
 return (p,r)=>clear(p,r)&&reserve.clear(p,r)
}
function roads(b,list,tree,clear,bank){
 const cover=rand(245406);
 const joined=new Set([...bank.express.ways,...bank.local.ways]);
 riverRoads(b,bank,clear);
 for(const [idx,[lanes,mode,xy]] of list.entries()){
   if(joined.has(idx))continue;
   if(!onMap(mode,xy))continue;
   const width=streetWidth(lanes);
   const h=streetAlt(mode);
   for(let i=2;i<xy.length;i+=2){
     const x1=xy[i-2],x2=xy[i],s1=xy[i-1],s2=xy[i+1];
     if(!visibleRoad(x1,s1,x2,s2))continue;
     const p=v(x1,s1,h),q=v(x2,s2,h),r=unit(cross(sub(q,p),up)),l=len(p,q);
     if(l<.1)continue;
     b.beam(p,q,width,0x696868,M.road,.87);
     for(let k of [-1,1]){
        const edge=pos=>vadd(vadd(pos,r,width*.48*k),up,.746);
        b.beam(edge(p),edge(q),.379,0xb4b0a1,M.concrete,.832);
     }
     if(l>5&&Math.min(Math.abs(x1),Math.abs(x2))<446&&Math.min(s1,s2)<1862&&Math.max(s1,s2)>1063){
        const tangent=unit(sub(q,p));
        const point=(d,x,y)=>vadd(vadd(vadd(p,tangent,d),r,x),up,y);
        for(let a=1;a<lanes;a++){
           const d=width*(a/lanes-.5);
           for(let i=.21;i<l;i+=8.18){
              b.beam(point(i,d,.452),point(Math.min(l,i+3.44),d,.452),.136,0xe3dad0,M.paint,.012,null,1,false)
           }
        }
        for(const k of [-1,1]){
           const edge=k*width*.424;
           b.beam(point(0,edge,.451),point(l,edge,.451),.121,0xc99742,M.paint,.012,null,1,false);
           for(let d=7;d<l;d+=26.2){
              const x=width*.479*k,centre=point(d,x,7.92);
              if(Math.abs(centre[0])<16||!clear(centre,2.24))continue;
              b.pipe(point(d,x,.72),centre,.089,0x636965,M.metal,6);
              b.beam(centre,point(d,x-1.46*k,8.4),.083,0x888d89,M.metal);
              b.box(point(d,x-1.737*k,8.367),.857,.152,.291,0x646967,M.metal,r,up,tangent);
              b.box(point(d,x-1.737*k,8.28),.731,.046,.237,0xffd897,M.light,r,up,tangent);
           }
           if(!mode)for(let d=3;d<l;d+=cover(5.37,11.22)){
              if(Math.abs(point(d,k*(width*.536+1.47),.043)[0])<22)continue;
              const height=cover(5.98,11.4),pos=point(d,k*(width*.5+height*.545+1),.043);
              tree(pos[0],-pos[2],pos[1],height,cover)
           }
        }
     }
     if(mode===2&&l>20)for(let j=0;j<l;j+=40){
        const k=vadd(p,sub(q,p),j/l);
        b.box(vadd(k,up,-8.68),3.14,16.81,3.22,0xa8a394,M.concrete);
        b.box(vadd(k,up,-1.58),width,2.09,3.92,0x65665a,M.concrete,r,up,cross(up,r));
        const pole=vadd(k,r,width*.45);
        b.beam(pole,vadd(pole,up,8),.172,0x5e6567,3)
     }
   }
 }
}

// Existing road polylines are also the lane centre references. Walk arc
// length along each polyline, keeping tyre bottoms just above its surface.
export function districtTraffic(roads,extended=false,bank=null){
 const rng=rand(50617),flows=[];
 for(const street of roads){
    const [lanes,mode,bridge,range]=street,pts=street.at(-1);
    const z=extended?roadLevel(mode,bridge,range)+.01:streetAlt(mode)+.416;
    if(lanes<2||(extended?range>310:mode===2))continue;
    const legs=[];
    let length=0;
    for(let j=2;j<pts.length;j+=2){
       const x=pts[j-2],y=pts[j-1];
       const p=v(x,y,z),q=v(pts[j],pts[j+1],p[1]),s=len(p,q);
       if(s<.1||!extended&&!visibleRoad(x,y,pts[j],pts[j+1]))continue;
       const f=unit(sub(q,p)),r=unit(cross(f,up));
       length+=s;
       legs.push({p,f,r,s,until:length})
    }
    if(length<94||!extended&&!legs.some(k=>Math.abs(k.p[0])<334&&k.p[2]<-1105&&k.p[2]>-1799))continue;
    const lane=(extended?districtWidth(lanes):streetWidth(lanes))*.5/lanes;
    for(const side of [-1,1]){
       const n=Math.ceil(length/rng(32,58)),speed=rng(7.35,13.84);
       for(let j=0;j<n;j++)flows.push({legs,side,lane,length,speed,phase:length*(j+rng(.046,.88))/n,car:rng(0,4)|0})
    }
 }
 if(bank)for(const {points,lane} of throughLanes(roads,bank.through)){
    const legs=[];
    let length=0;
    for(let i=1;i<points.length;i++){
       const p=points[i-1],q=points[i],s=len(p,q);
       if(s<.1)continue;
       const f=unit(sub(q,p)),r=unit(cross(f,up));
       length+=s;
       legs.push({p,f,r,s,until:length})
    }
    const n=Math.ceil(length/rng(46,67)),speed=16.36-lane*1.8;
    for(let j=0;j<n;j++)flows.push({legs,length,speed,side:1,lane:0,bank:true,
        phase:length*(j+rng(.176,.83))/n,car:rng(0,4)|0})
 }
 return (clock,eye,visit)=>{
   for(const a of flows){
      const dist=(a.phase+a.speed*clock)%a.length;
      const t=a.side>0?dist:a.length-dist;
      let i=0;
      while(i<a.legs.length-1&&a.legs[i].until<t)i++;
      const {p,r,f,s,until}=a.legs[i];
      const at=vadd(vadd(p,f,t-until+s),r,a.side*a.lane);
      if(t<2.45||t>a.length-2.45||Math.abs(at[0]-eye[0])>(a.bank?580:241)||Math.abs(at[2]-eye[2])>(a.bank?383:201))continue;
      visit(a.car,at,r.map(v=>-a.side*v),f.map(v=>a.side*v))
   }
 }
}
export function metropolis(path,geo,trim=null,sites=null,clear=railwayClearance(path),canPlant=plantingClearance(clear,geo.roads,[]),mobile=false){
 const b=new Builder(mobile?600000:trim?721000:1900000);
 const tree=plant.bind(null,b,canPlant);
 ridges(b,geo.terrain,mobile?2:1);han(b,geo,tree,clear);roads(b,geo.roads,tree,clear,geo.bankRoads);
 const stages=cityBuildings(b,mobile?null:trim||b,geo);
 while(!stages.next().done){}
 landmark(b,geo.tower);
 primeCenter(b,sites?.[175320352]);
 const random=rand(337);
 for(let a of geo.parks){
    if(a.length<6)continue;
    for(let j=2;j<a.length;j+=2){
       let x=a[j],y=a[j+1];if(y<1220||y>3200||Math.abs(x)>1600)continue;
       if(x>0&&x<355&&y>1800&&y<2300)continue;
       let l=Math.hypot(a[j]-a[j-2],a[j+1]-a[j-1]);
       for(let h=0;h<Math.min(98,l);h+=random(5,16)){
          const t=h/Math.max(.01,l);
          tree(mix(x,a[j-2],t),mix(y,a[j-1],t),y<1350?8:13.63,random(6.9,19.4),random);
       }
    }
 }
 for(let s=1298;s<path.portal;s+=random(3.5,8)){
   const k=path.pose(s);
   for(let dir of [-1,1]){
     const offset=dir<0?k.op:0;
     let lateral=offset+dir*random(14.42,28.2);
     const p=k.point(lateral,0);
     tree(p[0],-p[2],s<1430?11.33:13.1,random(7,18.6),random);
     // Flowering shrubs along the sound wall, utility verge and ramp.
     const t=k.point(offset+dir*random(9.3,14),0);tree(t[0],-t[2],s<1430?9:13,random(4,8.1),random)
   }
 }
 // Plant lower groups in the gaps between road and viaduct, without
 // altering the positions of the existing tall tree line.
 const grove=rand(611);
 for(let s=1397;s<1853;s+=grove(3.41,9.79)){
    const k=path.pose(s);
    for(let sign of [-1,1]){
       const center=sign*grove(18,38)+(sign<0?k.op:0);
       const point=k.point(center,0);
       tree(point[0],-point[2],13.09,grove(6.3,14.57),grove);
       for(let j=0;j<4;j++){
          const n=k.point(center+grove(-6.1,7.38),.0,grove(-3.81,3.864));
          tree(n[0],-n[2],13.31,grove(2.842,6.786),grove,true)
       }
    }
 }
 return b
}

// The larger runs use two supplementary urban areas. Projected survey data
// stays in metres. Only street furniture and facade trim need a short LOD.
function* yardScenery(b,lines,clear){
 let budget=0;
 // Short depot views across the branch use pooled low-detail static coaches.
 // The through trains have their own moving consist and stop logic.
 for(const [code,a] of lines){
    if(++budget===3){budget=0;yield}
    let travelled=0,head=14;
    for(let j=2;j<a.length;j+=2){
       const p=v(a[j-2],a[j-1],8.342),q=v(a[j],a[j+1],8.342);
       const l=len(p,q);if(l<.07)continue;
       const f=unit(sub(q,p)),r=unit(cross(f,up));
       const pt=(d,x,z)=>vadd(vadd(vadd(p,f,d),r,x),up,z);
       const block=(d,x,z,L,w,h,col,m=M.metal)=>b.box(pt(d,x,z),w,h,L,col,m,r,up,f);
       b.quad(pt(0,-1.85,0),pt(0,1.85,0),pt(l,1.85,0),pt(l,-1.85,0),0x565557,M.dirt);
       for(let sign of [-1,1]){
          block(l*.5,.75*sign,.174,l,.112,.18,0x715747);
          if(l>10)block(l*.5,.75*sign,.29,l,.087,.027,0xbebfb9)
       }
       for(let t=.75-travelled%.75;t<l;t+=.75){
          b.quad(pt(t,-1.21,.112),pt(t,1.21,.112),pt(t+.212,1.21,.112),pt(t+.212,-1.21,.112),0x9e9c93,M.concrete)
       }
       for(let t=34-travelled%34;t<l;t+=34){
          let pole=pt(t,2.19,0);
          if(!clear(pole,2.72))continue;
          block(t,2.19,3.34,.142,.151,6.67,0x868a83);
          block(t,.938,6.11,.078,2.58,.119,0x5d6260);
          b.beam(pt(t,2.19,5.21),pt(t,.39,6.07),.065,0x838788,M.metal)
       }
       b.beam(pt(0,0,5.93),pt(l,0,5.93),.032,0x463f37,M.metal,.049,up,1,false);
       if(code===1)while(head<l){
          if(head>=0&&head+19.6<l&&clear(pt(head+9.77,0,0),13.67)){
             let d=head+9.77;
             block(d,0,2.63,19.242,3.08,2.78,0xbbbdb9);
             block(d,0,1.01,18.852,2.74,.68,0x3f4242);
             block(d,0,4.092,18.913,2.743,.24,0xc4c6c6);
             for(let a of [-1,1]){
                block(d+4.67*a,0,4.356,3.396,1.87,.339,0x94958f);
                block(d,a*1.556,2.02,19.23,.04,.284,0x138057);
                block(d,a*1.547,3.802,19.223,.029,.104,0x138057);
                for(let k=0;k<13;k++){
                   let x=d+(k-6)*1.413;
                   block(x,1.552*a,2.963,1.201,.042,1.028,0x30414a);
                   if(k%3===2)block(x,1.573*a,2.545,.051,.037,2.33,0x656767)
                }
             }
          }
          head+=19.824
       }
       head-=l;if(code===1&&head<0)head=1;
       travelled+=l
    }
 }
}

function* districtGround(b,geo,plantTree,clear,mobile){
 let budget=0;
 const rnd=rand(925537);
 ridges(b,geo.terrain,mobile?2:1);yield;
 for(const [data,h,col,mat] of [[geo.land,8.11,0x776f62,M.grass],[geo.water,3.35,0x778493,M.river],[geo.grass,8.155,0x617444,M.grass]]){
    for(let j=0;j<data.length;j+=6){
      if(++budget===540){budget=0;yield}
      const p=i=>v(data[i],data[i+1],h);
      b.tri(p(j),p(j+2),p(j+4),col,mat)
    }
 }
 for(let j=0;j<geo.slopes.length;j+=9){
    if(++budget===540){budget=0;yield}
    const p=i=>v(geo.slopes[i],geo.slopes[i+1],geo.slopes[i+2]);
    b.tri(p(j),p(j+3),p(j+6),0x8c8372,M.dirt);
 }
 budget=0;
 for(const bank of geo.banks){
    yield;
    for(let i=2;i<bank.length;i+=2){
       const p=v(bank[i-2],bank[i-1],3.6),q=v(bank[i],bank[i+1],3.6);
       const l=len(p,q);
       if(l<1.38)continue;
       b.beam(p,q,.934,0x9c968a,M.concrete,.67,up,1,false);
       if(l>6&&l<210)for(let t=1;t<l;t+=rnd(3.7,7.41)){
         let c=vadd(p,sub(q,p),t/l);
         plantTree(c[0],-c[2],3.58,rnd(.82,2.25),rnd,true)
       }
    }
 }
 for(const [x,y,count] of geo.groves){
    if(++budget===16){budget=0;yield}
    const high=rnd(6.83,14.26);
    plantTree(x,y,8.108,high,rnd);
    for(let n=1;n<count;n++){
       plantTree(x+rnd(-5,5),y+rnd(-5,5),8.08,rnd(.28,.78)*high,rnd,n%3===0)
    }
 }
 for(const pts of geo.parks){
    yield;
    let len2=pts.length;
    for(let j=0;j<len2;j+=2){
       const x=pts[j],y=pts[j+1],dx=pts[(j+2)%len2]-x,dy=pts[(j+3)%len2]-y;
       const l=Math.hypot(dx,dy);
       for(let u=rnd(0,7);u<l;u+=rnd(5.3,12)){
         const a=x+u*dx/l,b=y+u*dy/l,h=rnd(4.26,15.44);
         plantTree(a,b,8.11,h,rnd);
         if(rnd()<.331)plantTree(a+rnd(-3,3),b+rnd(-3,3),8.09,h*.43,rnd,true)
       }
    }
 }
}
// OSM lanes are individually cut at junctions, some only a few metres long.
// Layered surface levels avoid coplanar stripes at ramps and intersections.
function* mappedStreets(b,trim,list,plantTree,clear){
 let budget=0;
 const rng=rand(59721);
 for(const [lanes,rank,bridge,range,pts] of list){
   if(++budget===10){budget=0;yield}
   const w=districtWidth(lanes),z=roadLevel(rank,bridge,range),near=range<117;
   for(let i=2;i<pts.length;i+=2){
     const p=v(pts[i-2],pts[i-1],z),q=v(pts[i],pts[i+1],z),l=len(p,q);
     if(l<.24)continue;
     const f=unit(sub(q,p)),r=unit(cross(f,up));
     const at=(d,x,h)=>vadd(vadd(vadd(p,f,d),r,x),up,h);
     if(bridge)b.beam(vadd(p,up,-.48),vadd(q,up,-.48),w,0x76746e,M.road,.96,up);
     else b.quad(at(-.24,-w*.5,0),at(-.24,w*.5,0),at(l+.25,w*.5,0),at(l+.25,-w*.5,0),0x676767,M.road);
     for(const sign of [-1,1]){
        const side=sign*(w*.5-.124);
        if(bridge||rank&&near)b.beam(at(0,side,.126),at(l,side,.126),.247,0xb9b4a8,M.concrete,bridge?.95:.233,up,.94,false);
        if(!bridge&&range<386&&l>6&&rank<2){
          for(let t=rng(2,9);t<l;t+=rng(7.9,15.1)){
             const h=rng(5.8,11.66),pos=at(t,sign*(w*.5+h*.545+1),0);
             plantTree(pos[0],-pos[2],8.1,h,rng)
          }
        }
     }
     if(bridge&&l>10){
        for(let d=6;d<l;d+=35){
           if(openSpan(at(d,0,0)))continue;
           b.box(at(d,0,-6.7),2.35,11.69,2.37,0xafa998,1);
           b.box(at(d,0,-1.41),w*.98,.994,2.88,0x868378,1,r,up,f)
        }
     }
     if(!trim||(!near&&!bridge)||l<3)continue;
     if(near&&lanes>1){
       for(let j=1;j<lanes;j++){
          const x=(j/lanes-.5)*w,y=j*2===lanes;
          for(let u=.214;u<l;u+=y?l:10.23){
             const d=Math.min(l,u+(y?l:4.72));
             trim.quad(at(u,x-.064,.027),at(u,x+.064,.027),at(d,x+.064,.027),at(d,x-.064,.027),y?0xe2b153:0xe3dfd4,M.paint)
          }
       }
     }
     if(rank>0&&range<493)for(let t=6;t<l;t+=31){
        const x=w*.5-.09;
        if(!clear(at(t,x,7.4),2.65))continue;
        const pos=at(t,x,7.25);
        trim.beam(at(t,x,.1),pos,.135,0x878a82,M.metal);
        trim.beam(pos,at(t,x-1.64,7.51),.093,0x8a8985,M.metal);
        trim.box(at(t,x-1.93,7.43),.801,.123,.24,0xffe9bd,M.diffuser,r,up,f)
     }
   }
 }
}
const roadLevel=(rank,bridge,range)=>bridge&&range>=25?13.42+rank*.121:8.216+rank*.103;
// The large districts stream while the train is still in the tunnel. A
// completed group owns its VAOs only. Scratch arrays can be reused immediately.
function sectorBatches(g,sector){
 const parts=[];
 return {
    count:0,
    flush(b){
       if(!b.n)return;
       const part=b.upload(g,sector);
       parts.push(part);this.count+=part.count;
       b.n=b.t=b.clear.length=0
    },
    draw(blend,test){
       let n=0;
       for(const part of parts)n+=part.draw(blend,test);
       return n
    },
    free(){for(const part of parts)part.free();parts.length=0}
 }
}
export function* prepareDistrict(g,geo,clear,canPlant=plantingClearance(clear,[],[geo]),mobile=false){
 const b=new Builder(78700),trim=mobile?null:new Builder(78700);
 const base=sectorBatches(g,246),near=sectorBatches(g,116);
 const dry=vergeCheck(geo);
 const tree=plant.bind(null,b,(p,r)=>canPlant(p,r)&&(p[1]<6||dry(p[0],-p[2])));
 let ready=false;
 try{
    const parts=[districtGround(b,geo,tree,clear,mobile),skyline(b,geo),trails(b,geo),yardScenery(b,geo.yard,clear),
        mappedStreets(b,trim,geo.roads,tree,clear),cityBuildings(b,trim,geo)];
    for(const steps of parts){
       while(!steps.next().done){
          yield;
          if(b.n>=47700){base.flush(b);yield}
          if(trim&&trim.n>=47700){near.flush(trim);yield}
       }
    }
    base.flush(b);yield;
    if(trim){near.flush(trim);yield}
    const traffic=mobile?null:districtTraffic(geo.roads,true);
    ready=true;
    return {base,near,traffic}
 }finally{
    if(!ready){base.free();near.free()}
 }
}

export function automobile(color,van=false){
 const b=new Builder(2100),black=0x191c20,chrome=0xabaeb3;
 const z0=van?.085:0;
 const belt=(h,w,n,f,c,steps=4)=>{
    let out=[];
    for(let [i,dx,dy] of [[0,1,1],[1,-1,1],[2,-1,-1],[3,1,-1]]){
       for(let j=0;j<=steps;j++){
          const q=(i+j/steps)*Math.PI/2;
          out.push(v(dx*(w/2-c)+c*Math.cos(q),(dy>0?n-c:f+c)+c*Math.sin(q),h))
       }
    }
    return out;
 };
 function skin(rings,t,m=3){
    for(let n=1;n<rings.length;n++){
       const a=rings[n-1],z=rings[n];
       for(let j=0;j<a.length;j++){const k=(j+1)%a.length;b.quad(a[j],a[k],z[k],z[j],t,m)}
    }
    const ring=rings.at(-1);
    for(let j=1;j<ring.length-1;j++)b.tri(ring[0],ring[j],ring[j+1],t,m)
 }
 // Northbound traffic faces along local +Z.
 skin([belt(.153,1.74,2.22,-2.24,.264),belt(.296,1.91,2.39,-2.41,.27),belt(.594,1.906,2.4,-2.376,.224),
       belt(.741,1.908,2.358,-2.31,.23),belt(.963+z0,1.761,2.087,-1.41,.19)],color,3);
 skin([belt(.946+z0,1.79,1.911,-1.443,.241),belt(1.052+z0,1.692,1.644,-1.28,.231),
       belt(1.402+z0*3,1.48,van?1.553:1.062,-.548,.261)],0x29313c,M.wind);
 skin([belt(1.396+z0*3,1.533,van?1.781:1.209,-.595,.216),belt(1.483+z0*3,1.324,van?1.717:1.168,-.452,.282)],color,3);
 b.box([0,.512,2.396],1.305,.297,.042,black,3);
 b.box([0,.442,2.43],.507,.147,.021,0xe0e3db,3);
 for(const p of [-1,1]){
    for(let z of [-1.449,1.459]){
       b.pipe([p*.804,.374,z],[p*.973,.374,z],.333,black,3,14,true);
       b.pipe([p*.974,.374,z],[p*.988,.374,z],.201,chrome,3,12,true)
    }
    b.beam([.858*p,.93,1.26],[.693*p,1.409+z0*3,.533],.069,color,3);
    b.box([.996*p,1.072,.875],.209,.131,.219,color,3);
    b.box([p*.612,.693,2.35],.489,.138,.095,black,3);
    b.box([p*.617,.705,2.402],.412,.065,.021,0xfff5db,6);
    b.box([p*.642,.71,-2.414],.401,.084,.068,0xff352a,6)
 }
 return b
}
