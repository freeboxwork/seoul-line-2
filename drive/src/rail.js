import {riverSpan} from './services.js';
import {outsideMast,tunnelMast} from './dispatch.js';
import {steel} from './track.js';
import {bridgeRamp} from './river-roads.js';
import {M,tint,Builder} from './mesh.js';
import {rand} from './path.js';
import {smooth,mix} from './sim.js';
import {platform,signal,doorLeaves} from './station.js';
import {deckPier} from './platform-parts.js';
const zinc=0x939b9c,dark=0x292c2c,wire=0x373330,silver=0xadb3ae,
      ivory=0xd9d6c7,concrete=0x918d83,ironGray=0x595e5e;
export const SECTION=48;
// Right-positive track coordinates and chainage. Parallel track spacing is
// sampled independently at every vertex, also across the Jamsil curve.
export class Strip{
 constructor(b,path,tiles){this.b=b;this.a=path;this.tiles=tiles}
 pos(s,x,h,other=0){const q=this.a.frame(s);return q.point(x+q.op*other,h)}
 box(s,x,h,w,y,d,col,m=0,opp=0,oc=1,mask=15){
   const k=this.a.frame(s);this.b.box(k.point(x+k.op*opp,h),w,y,d,col,m,k.r,k.u,k.f,oc,mask)
 }
 face(s,x,h,w,l,col,m,uv,opp=0,ao=1){
   const k=this.a.frame(s);this.b.card(k.point(x+k.op*opp,h),w,l,k.r,k.u,col,m,uv,ao)
 }
 side(s,x,h,w,l,tag,opp=0,light=true,reverse=false){
   const k=this.a.frame(s),r=reverse?k.f:k.f.map(e=>-e);
   this.b.card(k.point(x+k.op*opp,h),w,l,r,k.u,0xffffff,light?M.display:M.sign,this.tiles[tag])
 }
 slab(s,e,x,y,w,h,color,m=1,other=0,ao=1,mask=15){
   const A=this.a.frame(s),B=this.a.frame(e),l=x-w/2,r=x+w/2,z=y-h/2,t=y+h/2;
   function ring(k){const q=k.op*other;return [k.point(l+q,z),k.point(r+q,z),k.point(r+q,t),k.point(l+q,t)]}
   this.b.shell(ring(A),ring(B),color,m,false,ao,mask)
 }
 wall(s,e,x,y1,y2,color,m=1,other=0,ao=1,uv=null,lean=0){
   const a=this.a.frame(s),b=this.a.frame(e),l=x+a.op*other,r=x+b.op*other;
   this.b.quad(a.point(l,y1),b.point(r,y1),b.point(r+lean,y2),a.point(l+lean,y2),color,m,uv,ao)
 }
 plane(s,e,x1,x2,y,color,m=1,other=0,ao=1,uv=null,lift=0){
   const a=this.a.frame(s),b=this.a.frame(e);
   this.b.quad(a.point(x1+a.op*other,y),a.point(x2+a.op*other,y+lift),b.point(x2+b.op*other,y+lift),b.point(x1+b.op*other,y),color,m,uv,ao)
 }
}
function way(r,from,to,detail){
 const {a}=r,rr=rand(from*1381+350);
 for(let s=from;s<to;s+=6){
    const t=s+6,under=a.under(s+3),stop=a.station(s+3)>=0;
    const mat=under?M.concrete:M.stone;
    // Formation and cross drains below rail level.
    const wide=a.width(s)>5.05||a.width(t)>5.05;
    if(wide)r.plane(s,t,-11.52,10,-.391,under?0x675d50:0xb4a08c,mat,.5);
    else r.plane(s,t,-6.4,2.25,-.391,under?0x675d50:0xb4a08c,mat,0,1);
    for(let o=0;o<=1;o++){
      r.plane(s,t,-1.48,1.48,-.302,under?0x807668:0xc8bcb0,mat,o,1);
      for(let sign of [-1,1]){
        const x=sign*.751;
        steel(r,s,t,x,o,detail);
        if(under&&sign===1)r.slab(s,t,1.361,-.216,.09,.143,0x64584b,M.metal,o);
      }
    }
    r.slab(s,t,0,-.24,.31,.23,0x867e72,M.concrete,.5,.93,14);
    r.slab(s,t,0,-.116,.323,.025,0x978d7d,M.duct,.5,.95,14);
    if(detail){
      // Twin conduits, spaced clips and drainage across the formation.
      for(const q of [-1,1]){
         r.slab(s,t,.195*q,-.186,.058,.063,0x3d3833,M.metal,.5,.84,14);
         for(let i=0;i<3;i++){
            r.box(s+.48+2*i,.201*q,-.2,.087,.107,.05,0x756c5e,M.metal,.5,.87,14);
         }
      }
      if(s%18===0){
         for(let o=0;o<=1;o++){
            r.box(s+1.2,0,-.286,2.79,.038,.235,0x595959,M.grate,o,.92,14);
            for(const j of [-1,1])r.box(s+1.2+j*.108,0,-.262,2.801,.014,.021,0x84725d,3,o);
         }
      }
    }
    if(under||stop){
      for(const k of [-1,1]){
        let o=k<0?1:0;
        r.slab(s,t,1.705*k,-.152,.336,.422,0xb1a397,M.concrete,o,1,14);
        r.slab(s,t,1.59*k,.087,.08,.06,0x493a2b,M.metal,o,1,14);
      }
    }
    // Sleepers are drawn separately with instance transforms in track.js.
    if(s%12===0){
      r.box(s,0,-.101,.337,.014,.052,0x99958b,M.brushed,.5);
      if(rr()<.34){
        r.box(s+4,.07,-.157,.335,.078,.54,0xd9ac52,M.paint);
        r.box(s+4,.07,-.114,.297,.013,.42,0x947442,M.metal);
      }
    }
 }
}
function gantry(r,s,detail){
 const {a,b}=r,k=a.frame(s),P=(x,h,l=0)=>k.point(x,h,l);
 const left=k.op-2.257,right=2.257;
 for(const [mid,d] of [[left,-1],[right,1]]){
    r.box(s,mid,.12,.57,.568,.64,0xb2a699,1);
    r.box(s,mid,.421,.535,.05,.59,0x646161,3);
    for(let i of [-1,1])for(let j of [-1,1]){
       r.box(s+.183*j,mid+.168*i,4.228,.067,7.602,.063,zinc,M.galvanized);
       if(detail)r.box(s+.252*j,mid+.211*i,.479,.04,.071,.04,0x6c6c64,M.metal)
    }
    for(let i=0;i<13;i++){
       let z=.43+i*.586;
       for(let q of detail?[-1,1]:[-1]){
         b.beam(P(mid-.157,z,.18*q),P(mid+.157,z+.59,.18*q),.042,silver,3,.026,null,.99,false);
         b.beam(P(mid+.157,z,.18*q),P(mid-.157,z+.59,.18*q),.042,silver,3,.026,null,.99,false)
       }
       if(detail){
         const sign=i%2?1:-1;
         for(const x of [-.168,.168])b.beam(P(mid+x,z,.18*sign),P(mid+x,z+.585,-.18*sign),.036,zinc,M.metal,.028,null,.95,false)
       }
       if(i%3===1){
         r.box(s,mid,z,.399,.045,.43,silver,3);
         if(detail)b.beam(P(mid-.15*d,z+.18),P(mid-.47*d,z+.18),.032,0x484a45,3);
       }
    }
    r.box(s,mid,7.997,.427,.064,.485,silver,3);
    if(detail){
       // Foot plates and bolted gussets behind the lattice.
       for(let d of [-1,1]){
          r.box(s+d*.209,mid,.68,.414,.387,.021,0x868988,M.galvanized);
          for(const x of [-.139,.139])for(const h of [.542,.803])
             r.box(s+d*.224,mid+x,h,.028,.028,.011,0x4d4c48,M.metal);
          for(const y of [2.27,4.617,6.96]){
             r.box(s+d*.217,mid,y,.407,.136,.028,0x838887,M.galvanized);
             for(const x of [-.164,.164])r.box(s+d*.237,mid+x,y,.03,.028,.014,0x5b5d58,M.metal);
          }
       }
       r.box(s-.217,mid,2.421,.299,.47,.041,0x564d44,M.metal);
       r.face(s-.243,mid,2.421,.266,.436,0xffffff,M.sign,r.tiles['m'+(Math.abs(Math.round(s/36))%16)]);
       r.face(s-.234,mid,1.011,.215,.215,0xfff9e6,M.sign,r.tiles.warn)
    }
 }
 for(const off of [-.192,.192]){
    for(const h of [7.24,7.923])b.beam(P(left,h,off),P(right,h,off),.071,silver,3,.066);
    const n=15;
    for(let j=0;j<n;j++){
       const x=mix(left,right,j/n),z=j%2?7.253:7.913;
       b.beam(P(x,z,off),P(mix(left,right,(j+1)/n),15.166-z,off),.055,zinc,3,.04,null,1,false);
       if(detail&&j%2===0)b.beam(P(x,7.236,off),P(x,7.918,off),.042,silver,3,.04,null,1,false)
    }
 }
 for(let o=0;o<2;o++){
    const x=o?k.op:0,q=o?-1:1;
    const arm=x+1.07*q;
    b.beam(P(arm,7.3),P(arm,5.317),.045,0x7b7b74,3);
    b.beam(P(arm,5.33),P(x,5.16),.026,0x655444,3);
    b.beam(P(arm,6.36),P(x,5.996),.035,wire,3);
    b.beam(P(x,7.23),P(x,5.89),.027,0x464743,3);
    if(detail){
      for(let i=0;i<8;i++){
        r.box(s,x,7.04-i*.067,.188,.038,.184,ivory,3);
        b.beam(P(arm+q*i*.07,5.64),P(arm+q*i*.07,5.786),.038,ivory,3,.179)
      }
      r.box(s,x,6.38,.114,.175,.149,dark,3)
    }
    b.beam(P(arm,5.707),P(x+2.28*q,5.707),.026,wire,3)
 }
}

function bridgeFixings(r,s,t,q,o,edge){
 const at=(x,d,h,w,y,l,c,mat=M.galvanized)=>r.box(s+d,q*x,h,w,y,l,c,mat,o);
 const post=edge-.119;
 for(const d of [0,2,4]){
    at(post,d,-.133,.227,.052,.216,ironGray);
    at(post-.036,d,1.049,.109,.04,.126,zinc);
    at(post-.042,d,.592,.093,.084,.123,0x666f6b);
    for(const a of [-1,1])at(post-.067,d+.064*a,-.1,.023,.023,.021,0x474844)
 }
 // Deck expansion covers, stay plates, reflectors and a drain.
 if(s%24===0){
    at(2.348,.043,.636,.397,.076,.088,dark);
    at(2.142,.043,.358,.026,.482,.088,0x4a4846);
    at(2.136,.108,.356,.034,.477,.108,0x91877c);
    at(2.136,-.033,.356,.034,.477,.108,0x91877c);
    for(const d of [-.047,.119])for(const h of [.19,.498])at(2.106,d,h,.026,.036,.036,0x504e48);
    at((edge+2.518)*.5,.056,-.415,edge-2.56,.019,.139,0x484644);
    for(const d of [-.035,.143])at((edge+2.518)*.5,d,-.402,edge-2.56,.013,.02,0xbdb7a3)
 }
 if(s%12===0){
    at(edge-.498,4.77,-.414,.347,.031,.622,0x696763,M.grate);
    at(2.358,2.69,.703,.048,.087,.132,0x797b73);
 }
 r.slab(s,t,post*q,.344,.026,.019,0x737671,M.galvanized,o,1,14);
 r.slab(s,t,q*2.516,.386,.076,.067,0x706b62,M.galvanized,o,1,14);
}

// The cut approaches the tunnel in grades. Joints and utility runs are
// attached to the interpolated wall so they stay fixed through the curve.
function retainingWall(r,s,t,q,o,h,tH,detail){
 const {b}=r;
 const at=(x,d,y,w,dy,dz,c,m=M.galvanized)=>r.box(s+d,x*q,y,w,dy,dz,c,m,o);
 const anchor=(d,x,y)=>r.pos(s+d,x*q,y,o);
 const H=h-.217;
 if(s%12===0){
    at(2.711,0,H*.5,.073,H,.115,0x424344);
    for(const d of [-.074,.074])at(2.685,d,H*.5,.061,H,.039,0x8b8981);
    if(detail)for(let z=.79;z<h-.27;z+=1.31){
       at(2.643,0,z,.039,.139,.258,0x787973);
       for(const d of [-.071,.071])at(2.616,d,z,.021,.049,.043,dark)
    }
 }
 if(!detail)return;
 const height=(d)=>mix(h,tH,d/6);
 if(s%24===6&&H>2.61){
    const z=height(2.47);
    at(2.63,2.47,(z+.15)*.5,.132,z-.15,.183,0x626462);
    at(2.624,2.47,z-.183,.208,.323,.357,0x888479);
    for(let y=.95;y<z-.2;y+=1.16)at(2.59,2.47,y,.172,.071,.247,0xb0afa2)
 }
 if(H<1.982)return;
 for(let row=0;row<2;row++){
    let last=anchor(0,2.597,1.515-.115*row);
    for(const d of [1.5,3,4.5,6]){
       const q=anchor(d,2.597,1.515-.115*row-.157*Math.sin(Math.PI*d/6));
       b.beam(last,q,.037,row?0x45423d:0x514637,M.metal,.04,null,.94,false);
       last=q
    }
 }
 at(2.634,0,1.436,.169,.348,.118,0x68685f);
 at(2.547,0,1.412,.03,.277,.061,0x9f9281);
 if(s%36===0){
    at(2.583,4.771,1.157,.193,.893,.751,0x5f625b);
    at(2.467,4.771,1.158,.042,.839,.696,0x898983);
    at(2.431,4.774,.924,.046,.157,.509,0x525853,M.vent);
    r.side(s+4.77,q*2.428,1.314,.166,.166,'warn',o,false,o===1)
 }
 const short=s%18===0;
 if(H>4.04&&short){
    const z=3.12;
    at(2.643,3.89,z,.179,.273,1.558,0x454941);
    at(2.516,3.89,z,.086,.111,1.406,0xffe4b2,M.diffuser);
    for(const d of [-.723,.723])at(2.533,3.89+d,z,.123,.167,.057,zinc)
 }
}

function outside(r,from,to,detail){
 const {b,a}=r;
 for(let s=from;s<to;s+=6){
   const t=s+6;
   if(a.under(s))continue;
   const env=a.station(s+3);
   const above=a.bridge(s),span=above?riverSpan(a.data,s,90):null;
   const jamsil=above&&span?.name==='잠실철교';
   const canal=span?.name==='도림천 고가';
   const ramp=a.road?.approach(s+3);
   if(ramp)bridgeRamp(b,a,s,t);
   if(a.data.outside){
      // Lower chord, bearings and pier caps viewed on bends and across the water.
      const width=env>=0?16.1:jamsil?15.4:above?10.7:9.1;
      r.slab(s,t,0,-.673,width,.477,0x99958a,M.concrete,.5,.9);
      for(const side of [-1,1])r.slab(s,t,side*2.18,-1.46,1.67,1.226,
         above&&!canal?0x597675:0x77766f,above&&!canal?M.metal:M.concrete,.5,.89);
   }
   if(s%(above&&!canal?54:30)===0){
      const station=a.data.stations[a.station(s)];
      if(station&&station.side!==-1){
         deckPier(r,s,station.id===211)
      }else if(a.data.outside&&a.at(s)[1]>13.81){
         const h=a.at(s)[1]-1.76;
         r.box(s,0,-h*.5-2.45,2.67,h,2.52,0xa7a39a,M.concrete,.5);
         r.box(s,0,-2.514,7.56,.838,3.26,0xa5a299,M.concrete,.5)
      }
   }
   r.plane(s,t,-7.18,2.76,-.425,0x766958,1);
   for(const q of [-1,1]){
     const o=q<0?1:0;
     // Pre-cast shoulder, steel trough cover, and cable risers.
     r.slab(s,t,q*1.854,-.184,.61,.39,0xa79e91,1,o,.88,14);
     r.slab(s,t,q*1.849,.054,.648,.093,0xbbb6ac,M.duct,o,.97,14);
     r.slab(s,t,q*1.579,.094,.089,.079,0x8c8376,3,o,.98);
     if(env>=0)continue;
     if(detail){
        // Flush fasteners and panel joints are part of the duct material.
        if(s%18===0){
           r.box(s+.76,1.882*q,.108,.421,.021,.482,0x45433e,M.grate,o);
           for(const d of [-1,1])r.box(s+.76,1.882*q+.198*d,.122,.032,.014,.483,0xa19986,3,o);
        }
     }
     if(above&&!jamsil){
       // Exclusive rail bridges have a maintenance walk and a light railing.
       const paint=canal?0x828787:span.name==='당산철교'?0x5d8e91:0x64867f;
       const edge=canal?2.742:3.195;
       r.slab(s,t,(edge+2.176)*.5*q,-.18,edge-2.125,.38,canal?0xb2afa4:0x969797,1,o,1,14);
       r.slab(s,t,(edge-.12)*q,.16,.251,.34,0xb7b4a9,M.concrete,o);
       r.slab(s,t,(edge-.12)*q,.354,.284,.064,0x777973,M.metal,o);
       r.slab(s,t,(edge-.02)*q,-.36,.148,.416,paint,M.metal,o);
       for(const y of [.55,.836,1.144])r.slab(s,t,(edge-.1)*q,y,.057,y>1?.081:.052,paint,M.galvanized,o,1,14);
       for(let i=0;i<3;i++){
         r.box(s+i*2,q*(edge-.102),.764,.077,.883,.085,paint,M.galvanized,o);
         if(detail)r.box(s+i*2,q*(edge-.102),.41,.18,.064,.196,ironGray,M.metal,o)
       }
       if(detail){
          r.wall(s,t,q*(edge-.079),.371,1.127,0x888c8a,M.fence,o,1,[s*.851,0,t*.851,.772]);
          r.slab(s,t,2.199*q,.052,.085,.071,dark,M.galvanized,o);
          if(s%18===0){
             r.box(s+1,q*(edge-.182),.846,.042,.19,.124,ironGray,M.metal,o);
             r.box(s+.974,q*(edge-.214),.863,.028,.126,.061,0xffc55d,M.reflect,o)
          }
       }
     }else if(jamsil){
       r.slab(s,t,2.339*q,.023,.372,1.142,0xb7b4ab,M.parapet,o,1,14);
       r.slab(s,t,2.344*q,.62,.386,.093,0xc3bfb3,M.parapet,o);
       r.slab(s,t,2.171*q,.137,.058,.067,dark,3,o);
       if(detail){
         r.box(s+2.7,2.249*q,.72,.084,.154,.059,dark,3,o);
         r.box(s+2.671,2.248*q,.74,.066,.11,.012,0xffba4e,20,o);
         r.box(s+2.016,2.141*q,.36,.034,.028,.03,0x514f48,3,o);
       }
       const walk=span.reverse?q<0:q>0,edge=walk?6.28:6.68;
       if(!walk&&ramp)continue;
       // West is the cycle/pedestrian deck. Traffic runs north.
       r.plane(s,t,2.45*q,edge*q,-.431,walk?0x835649:0x48494a,walk?M.cycle:M.road,o);
       for(const x of walk?[2.84,4.48,5.99]:[2.784,6.10]){
           r.plane(s,t,x*q,(x+.081)*q,-.415,walk&&x===4.48?0xd3a039:0xe1ddd0,0,o)
       }
       r.slab(s,t,(edge-.12)*q,-.32,.316,.302,0xa8a295,1,o);
       for(const h of [.04,.59,1.006])r.slab(s,t,(edge-.08)*q,h,.063,.064,silver,3,o,1,14);
       for(const u of [0,2,4])r.box(s+u,(edge-.096)*q,.417,.078,1.26,.097,zinc,3,o);
       if(detail){
         r.wall(s,t,(edge-.11)*q,.042,.969,0x777974,M.fence,o,1,[s*.95,.0,t*.95,.927]);
         bridgeFixings(r,s,t,q,o,edge)
       }
     }else{
       const low=a.depth(s+3)>-540;
       let h=low?mix(1.81,6.74,smooth(-440,-10,a.depth(s))):1.18;
       r.slab(s,t,q*2.68,.063,.43,1.12,concrete,1,o,1,14);
       if(low){
          const tH=mix(1.81,6.74,smooth(-440,-10,a.depth(t))),p=(sd,z)=>r.pos(sd,q*2.725,z,o);
          b.quad(p(s,.11),p(t,.11),p(t,tH),p(s,h),0xaba697,M.retaining,[s,h,t,tH],[.45,.45,.99,.99]);
          retainingWall(r,s,t,q,o,h,tH,detail);
          b.beam(p(s,h),p(t,tH),.213,0xd1c8b6,1,.153);
          // Intermittent ribbed and clear sound barriers on the descending ramp.
          const top=(sd,z)=>r.pos(sd,q*2.92,z,o);
          let ht=a.depth(s)<-176?1.72:1.05;
          b.quad(top(s,h),top(t,tH),top(t,tH+ht),top(s,h+ht),
            s%18?0x7c969e:0x9d9b8a,s%18?M.glass:M.rib,null,[.83,.83,1,1]);
          for(let i=0;i<=2;i++)b.beam(top(s,h+ht*i/2),top(t,tH+ht*i/2),.052,0x868a87,3);
          for(let j=0;j<3;j++){
             let z=mix(h,tH,j/3);
             r.box(s+j*2,2.893*q,z+ht*.5,.129,ht+.08,.109,zinc,3,o)
          }
          if(s%18===0)r.box(s,2.67*q,h*.5,.074,h,.083,0x918c81,1,o);
       }else{
          r.slab(s,t,q*2.651,.97,.064,.06,0x656968,3,o);
          r.slab(s,t,q*2.651,1.405,.082,.07,0x8a8e89,3,o);
          for(let i=0;i<3;i++)r.box(s+2*i,2.65*q,.974,.069,.98,.067,0x747573,3,o)
       }
     }
   }
   if(jamsil&&env<0&&s%36===0){
     const k=a.frame(s),flip=span.reverse?-1:1,o=span.reverse?1:0;
     const P=(x,h,d)=>k.point(k.op*o+x*flip,h,d),x=6.211;
     b.pipe(P(x,-.45,0),P(x,8.169,0),.073,0x697174,3,9);
     for(const sign of [-1,1]){
       let near=P(x,7.86,.15*sign),joint=P(x-.58,8.69,.764*sign),tip=P(x-1.279,8.891,1.242*sign);
       b.beam(near,joint,.073,0x515554,3);
       b.beam(joint,tip,.056,zinc,3);
       r.box(s+sign*1.264,(x-1.33)*flip,8.919,.725,.125,.39,0x656767,3,o);
       r.box(s+sign*1.264,(x-1.334)*flip,8.847,.561,.025,.245,0xffe4b3,6,o);
     }
   }
   // Keep a clear sightline to the suspended station board. The entrance
   // truss carries the contact wires through this last short span.
   if(s%36===12&&env<0&&a.depth(s)<-13&&a.station(s+10)<0&&a.station(s-5)<0)gantry(r,s,detail);
   if(outsideMast(a.data,s,env<0))signal(r,s+1,a.depth(s)>-120);
 }
}
function wires(r,from,to,detail){
 const {b,a}=r;
 for(let s=from;s<to;s+=6){
   const t=s+6,darkRun=a.depth(s)>=-12;
   for(let o=0;o<2;o++){
     const z=s=>.164*Math.sin((s-12)*Math.PI/36),sag=s=>5.94+.134*Math.cos((s-12)*Math.PI/18);
     let k=r.pos(s,z(s),5.136,o),end=r.pos(t,z(t),5.136,o);
     b.beam(k,end,darkRun?.064:.024,darkRun?0x756953:0x443e35,M.wire,darkRun?.095:.022,null,1,false);
     if(!darkRun){
       const c=r.pos(s,z(s),sag(s),o);
       b.beam(c,r.pos(t,z(t),sag(t),o),.016,wire,M.wire,.016,null,1,false);
       b.beam(c,k,.012,0x5b564b,M.wire,.011,null,1,false);
       if(detail){
         for(let x of [-.067,.067])b.beam(r.pos(s,x+z(s),5.159,o),r.pos(s,x+z(s),5.21,o),.044,zinc,3);
       }
       if(a.station(s)<0){
         const sign=o?-1:1;
         for(let j=0;j<2;j++)b.beam(r.pos(s,(2.14-j*.16)*sign,6.782+j*.143,o),r.pos(t,(2.14-j*.16)*sign,6.782+j*.143,o),.022,wire,M.wire,.015,null,1,false);
       }
     }else if(s%12===0){
       r.box(s,0,5.586,1.26,.083,.098,0x86817a,3,o);
       r.box(s,z(s),5.39,.135,.382,.131,0x756d62,3,o)
     }
   }
 }
}

function tunnelFittings(r,s,q,o){
 const {b}=r;
 const part=(d,x,h,w,y,l,c,m=M.galvanized)=>r.box(s+d,q*x,h,w,y,l,c,m,o);
 const p=(d,x,h)=>r.pos(s+d,x*q,h,o);
 // Separate cable bundles and clips cast distinct edge and contact shading.
 for(let i=0;i<3;i++){
    const h=1.368+.29*i;
    for(let j=0;j<2;j++){
       const y=h+(j-.5)*.086;
       b.pipe(p(0,2.808,y),p(6,2.808,y),.047,j===0?0x353537:i===1?0x5a4739:0x3b4244,M.metal,6);
    }
    for(const d of [.162,2.775]){
       part(d,2.818,h,.102,.213,.065,0x797768);
       part(d,2.828,h-.131,.124,.033,.135,0x5c554b)
    }
 }
 for(let d of [.054,2.667]){
    for(const z of [2.168,3.767,4.047]){
       part(d,3.069,z,.302,.057,.097,0x797363);
       part(d,2.911,z,.052,z>3?.269:.193,.087,0x88847b)
    }
    part(d,3.081,2.616,.22,.049,.082,0x6c695f)
 }
 if(s%24===0){
    part(3.666,2.663,.866,.672,.026,.716,0x63615e,M.grate);
    for(let d of [3.285,4.049])part(d,2.663,.883,.675,.013,.026,0x9a9482);
    part(4.857,3.121,2.671,.207,.769,.633,0x75726b);
    part(4.857,2.977,2.668,.086,.711,.581,0x9a9c95);
    part(4.657,2.914,2.654,.048,.127,.044,dark);
    part(4.868,2.909,2.493,.039,.142,.398,0x555247,M.vent);
    for(let i=-1;i<=1;i++){
       const a=4.857+.129*i;
       b.pipe(p(a,3.078,2.338),p(a-.082,3.026,2.036),.019,0x303332,3,6);
       part(a,3.084,2.265,.09,.081,.074,0x675f52)
    }
 }
 if(s%12===0){
    part(.51,3.165,3.13,.226,.513,1.74,0x5a5b56);
    part(.51,2.954,3.235,.257,.041,1.48,0x878b84);
    for(let d of [-.009,.24,.78,1.024])part(d,2.779,3.113,.039,.182,.017,0x655f57);
    for(let i=-1;i<=1;i++){
       const d=1.647+i*.102;
       b.beam(p(d,3.119,2.101),p(d+.329,3.219,2.564),.027,0x474744,3,.027,null,1,false);
       b.beam(p(d+.329,3.219,2.564),p(d+.294,3.219,3.697),.027,0x464641,3,.027,null,1,false)
    }
 }
 // Cover strips, expansion joints and fasteners across the maintenance walk.
 for(let d of [.063,3.063]){
    part(d,2.633,.857,.904,.009,.024,0x403e38);
    part(d,2.152,.321,.033,.967,.057,0x60594e);
    part(d,2.195,.86,.068,.025,.112,0xae9c7a);
    for(const y of [.121,.558])part(d,2.125,y,.02,.056,.037,0x968a77)
 }
}
function tunnel(r,from,to,detail){
 const {a,b}=r;
 if(a.depth(from)<-SECTION-18)return;
 const R=rand(from+238);
 for(const gate of a.portals){
   if(gate.s<from||gate.s>=to)continue;
   const s=gate.s,root=a.frame(s),xc=root.op*.5;
   r.box(s+.59,xc,6.88,18,1.97,1.21,0xb6aea0,1);
   r.box(s+.046,xc,7.86,18.7,.219,.23,0xbcb4a2,1);
   r.box(s+.2,xc,5.96,11.16,.289,.56,0x76736b,3);
   r.box(s+.08,xc,8.09,17.33,.288,.45,silver,3);
   for(let side of [-1,1]){
     const x=side*5.341+xc;
     r.box(s+.46,x+side*1.65,2.75,3.66,6.59,.97,0xa9a498,1);
     r.box(s+.29,x+side*.044,2.84,.409,6.288,.792,0x8c8678,1);
     r.face(s-.127,x+side*.042,1.764,.39,1.8,0xf2ded0,M.sign,r.tiles.fence);
     r.face(s-.128,x+side*.042,3.41,.316,.321,0xffffff,M.sign,r.tiles.warn);
   }
   r.face(s-.028,xc,6.81,2.81,.485,0xffffff,M.sign,r.tiles['tunnel'+s]||r.tiles.tunnel);
   r.box(s-.047,xc,7.15,3.28,.076,.151,0x61675e,M.galvanized);
   r.box(s-.122,xc,7.114,2.86,.047,.065,0xffe5b0,M.diffuser);
   for(let d of [-1,1]){
      r.box(s-.041,xc+d*3.41,6.79,1.146,.418,.173,0x827c77,M.galvanized);
      r.box(s-.145,xc+d*3.41,6.79,1.065,.347,.062,0x363937,M.vent);
      r.box(s-.081,xc+d*5.07,3.551,.153,5.003,.129,dark,3);
      for(let i=0;i<5;i++)r.box(s-.147,xc+d*5.071,1.159+i*1.161,.252,.066,.089,zinc,3)
   }
   for(let j=-6;j<=6;j++)r.box(s+.03,j+xc,8.671,.048,1.26,.048,0x8b8880,3);
   for(let j=0;j<2;j++)r.box(s+.036,xc,8.6+.63*j,13.4,.053,.06,silver,3)
 }
 for(let s=from;s<to;s+=6){
   let t=s+6;
   if(!a.under(s+3))continue;
   let u=a.data.outside?s:Math.max(s,a.portal),stop=a.station(s+3)>=0;
   for(const st of a.data.stations){
      const c=st.s-a.data.lead;
      if(c-st.length*.5>=s&&c-st.length*.5<t){t=c-st.length*.5;stop=false;break}
      if(c+st.length*.5>s&&c+st.length*.5<=t){u=c+st.length*.5;stop=false;break}
   }
   if(t-u<.001)continue;
   // Cut-and-cover concrete barrel with a chamfer at the haunch.
   if(!stop){
     const radius=Math.max(a.width(u),a.width(t))*.5+4.12;
     r.plane(u,t,-radius,radius,5.954,0x8e8981,M.tunnel,.5,.82);
     r.plane(u,t,-radius,radius,-.72,0x5e564f,M.tunnel,.5);
     r.slab(u,t,0,5.647,.574,.552,0x918f85,M.tunnel,.5,.95,11);
     if(s%48===0){
       r.box(s+2,0,5.79,10.53,.33,.679,0x827a70,M.tunnel,.5);
     }
     if(s%12===0){
       const col=R(.87,1.1);
       r.box(s+.286,0,2.533,.515,6.598,.734,tint(0xa29480,col),M.tunnel,.5);
       r.box(s+.286,0,.16,.624,.861,.876,0x695e53,1,.5);
       r.box(s+.286,0,4.997,.677,.309,.93,0x786e61,1,.5);
       if(s%36===0){
         r.face(s-.091,0,1.913,.25,.369,0xfaf9ef,M.sign,r.tiles['m'+((s/36)%16)],.5);
       }
       if(detail){
         for(const d of [-1,1]){
            r.box(s+.289,.278*d,2.579,.072,3.806,.068,0x474943,3,.5);
            for(let h of [1.024,2.596,4.163])r.box(s+.289,.283*d,h,.077,.045,.19,0x938a7b,M.galvanized,.5);
            r.box(s+.289,.232*d,4.78,.115,.116,.795,0x4f493f,3,.5)
         }
         r.box(s+.29,0,.647,.583,.067,.816,0x4b4641,3,.5);
         r.box(s+.29,0,.698,.531,.027,.748,0xc0b59b,1,.5)
       }
       if(s%48===0)r.face(s-.092,0,1.2,.241,.094,0x9bffce,M.light,null,.5)
     }
     for(let q of [-1,1]){
       const o=q<0?1:0;
       if(detail&&u===s)tunnelFittings(r,s,q,o);
       const tone=tint(s>=3910?0x8b8580:0x989087,R(.86,1.014));
       r.wall(u,t,3.245*q,-.625,5.35,tone,M.tunnel,o,[.49,.49,1,1]);
       r.wall(u,t,3.245*q,5.34,5.957,0x817771,M.tunnel,o,.81,null,-.702*q);
       r.slab(u,t,2.705*q,.171,1.06,1.31,0x817669,M.tunnel,o,.77,14);
       r.slab(u,t,2.614*q,.818,.954,.078,0x948a7b,M.concrete,o,.97,14);
       r.slab(u,t,2.18*q,.798,.06,.13,0xa89d7c,1,o);
       r.slab(u,t,2.629*q,.418,.152,.47,dark,M.metal,o);
       for(let j=0;j<3;j++){
         r.slab(u,t,3.031*q,1.27+j*.29,.354,.06,j===1?0x584537:0x706455,3,o);
         r.slab(u,t,2.969*q,1.362+j*.29,.296,.112,0x393536,3,o);
       }
       for(let j of [0,1,2,3]){
         const h=[2.126,2.23,3.778,4.045][j],radius=[.042,.037,.111,.067][j];
         const x=[3.07,3.10,3.024,3.056][j]*q;
         const col=[0x3b3835,0x414448,0x7d6354,0x777471][j];
         if(detail){
           b.pipe(r.pos(u,x,h,o),r.pos(t,x,h,o),radius,col,3,8);
           if(u+.18<t)b.pipe(r.pos(u+.007,x,h,o),r.pos(u+.136,x,h,o),radius*1.18,0x777368,3,8)
         }else r.slab(u,t,x,h,radius*1.93,radius*2,col,3,o)
       }
       if(t-u>2){
         for(let i=0;i<2;i++){
            r.box(u+i*2.61,3.173*q,2.568,.122,3.373,.149,0x48423a,3,o);
            if(detail)for(let j=0;j<3;j++)r.box(u+i*2.61,2.97*q,1.215+.29*j,.426,.082,.098,0x746a5a,3,o)
         }
       }
       if(s%12===0&&a.under(s)){
         const x=q*2.989;
         const lightColor=s>=3950?0xf5dbae:s>=2750?0xc0e6ee:0xffeac2;
         r.box(s+.513,x,3.117,.236,.252,1.424,0x534d44,3,o);
         r.box(s+.513,x-.113*q,3.124,.133,.101,1.269,lightColor,M.light,o);
         r.box(s+.513,x-.121*q,3.042,.108,.032,1.266,0xfff2d5,M.light,o);
         for(let j of [-1,1])r.box(s+.513+j*.658,x-.101*q,3.122,.182,.244,.061,0x77756a,3,o);
         if(s%60===0&&q>0){
           r.box(s+3,2.791,1.631,.628,1.52,.928,0x7a3127,3);
           r.box(s+3,2.462,1.684,.047,1.305,.786,0x9d3729,3);
           r.face(s+2.52,2.664,2.078,.105,.105,0xff4021,M.light);
           r.side(s+3,2.43,1.761,.548,.284,'warn');
           r.side(s+2,2.898,2.51,1.48,.44,'clear');
         }else if(s%48===0&&q<0){
           r.box(s+3.92,-2.76,1.78,.822,1.945,2.61,0x7a7972,3,o);
           for(let j=0;j<4;j++)r.box(s+3+j*.589,-2.32,1.82,.117,1.71,.544,0x545954,3,o)
         }
       }
       if(s%24===0)r.box(s+.053,3.196*q,3.003,.083,4.909,.082,0x453d32,3,o)
     }
     if(tunnelMast(s))signal(r,s+2.75,false)
   }
 }
}
// Each yield boundary is a place where the renderer can return to the cab
// for a frame. No incomplete section is ever added to the visible set.
export function* prepareSection(path,tiles,start,detail){
 const to=start+SECTION,b=new Builder(24576),r=new Strip(b,path,tiles);
 way(r,start,to,detail);yield;
 outside(r,start,to,detail);yield;
 tunnel(r,start,to,detail);yield;
 wires(r,start,to,detail);yield;
 for(let i=0;i<path.data.stations.length;i++){
   const stop=path.data.stations[i],lo=stop.s-path.data.lead-.5*stop.length,hi=lo+stop.length;
   if(to<lo-16||start>hi+20)continue;
   platform(r,start,to,lo,hi,i,detail);
 }
 return b
}
export function scenery(...args){
 const it=prepareSection(...args);
 let stage;
 do{stage=it.next()}while(!stage.done);
 return stage.value
}
export function movingDoors(path,tiles,id){
 const b=new Builder(),r=new Strip(b,path,tiles);
 doorLeaves(r,id);return b
}

// A reusable six metre mesh of fractured ballast. The surface below is
// normal-mapped, so the stones can drop out of view at small projected sizes.
export function ballast(){
 const b=new Builder(75500),rng=rand(24351);
 const tones=[0xa19990,0x665e54,0x625e56,0x938f89,0x656466,0x8c8a85,0x84766a,0x7f8282,0x756f68];
 function fragment(x,z,r){
    const cx=x+rng(-.27,.27)*r,h=-.305+r*rng(.73,1.49),cz=z+rng(-.27,.27)*r;
    const a=rng(0,6.28),ratio=rng(.616,1.3),base=[],top=[];
    const color=tint(tones[rng(0,tones.length)|0],rng(.734,1.287));
    const sides=rng()>.63?5:4,cut=rng(.29,.79);
    for(let k=0;k<sides;k++){
       const t=a+Math.PI*2*k/sides+rng(-.222,.222);
       const dx=Math.cos(t)*r*rng(.748,1.136),dz=Math.sin(t)*ratio*r;
       base.push([x+dx,rng(-.325,-.294),z+dz]);
       top.push([cx+dx*cut,h+r*rng(-.381,.052),cz+dz*cut])
    }
    for(let k=0;k<sides;k++){
       const j=(k+1)%sides;
       b.quad(base[k],base[j],top[j],top[k],color,32,null,[.37,.43,.94,.92]);
       if(k>0&&k+1<sides)b.tri(top[0],top[k+1],top[k],color,32,rng(.862,1.0))
    }
 }
 for(let j=0;j<78;j++){
    const z=(j+.5)*6/78-3;
    for(let i=0;i<39;i++){
       let x=(i+.5)*.081-1.56;
       if(Math.abs(x)<1.2&&Math.abs((z+3)%.6-.3)<.077)continue;
       fragment(x+rng(-.032,.032),z+rng(-.031,.031),rng(.033,.077))
    }
 }
 return b
}
