import {M} from './mesh.js';
import {platformMast} from './dispatch.js';
import {styleFor} from './architecture.js';
import {canopyFor,roofStrips,truss,windows,pillar,backGates,rearWall,stair,islandModule,headBand,atrium,outerRoad,terminal,platformBackdrop,sideDeck,deckEnd} from './platform-parts.js';
import {openAir,doorSide,carCount} from './services.js';
import {doorCentre,screenLeaf} from './consist.js';
import {samseongColumn,samseongBay,samseongServices,samseongLights,samseongTrackLights,samseongMonitors} from './samseong.js';
const iron=0x646867,steel=0xb6b7b3,cream=0xe8e6dc,white=0xffffff,black=0x20272a;
const line=0x00875a;
const bayOffset=1.622,bayPitch=8.336,signOffset=.76;
const stationAt=(r,id)=>r.a.data.stations[id];
const profile=(r,id)=>styleFor(stationAt(r,id));
const palette=(r,id)=>profile(r,id).colors;
const count=r=>carCount(r.a.data)*4;
const halfScreen=(r,id)=>stationAt(r,id).id===214;
export function signal(r,s,amber=false){
 const p=r.a.frame(s),x=2.16,b=r.b;
 r.box(s,x,1.356,.095,2.558,.101,0x79766d,M.metal);
 r.box(s,x,2.411,.408,.99,.285,black,M.metal);
 r.box(s,x,.297,.28,.359,.272,0x786f64,1);
 r.face(s-.151,x,1.725,.232,.179,white,M.sign,r.tiles.ws);
 for(let i=0;i<3;i++){
   const h=2.714-.312*i;
   b.pipe(p.point(x,h,-.129),p.point(x,h,-.192),.14,0x111618,3,12,true);
   const on=amber?i===1:i===0;
   b.pipe(p.point(x,h,-.191),p.point(x,h,-.205),.101,on?(amber?0xffad35:0x38fc9f):0x23292a,M.signal+i,15,true);
   r.box(s-.209,x,h+.126,.299,.025,.188,black,3);
 }
}
// Separate panels at the first and last columns frame the tracks as the train arrives.
export function crosshead(r,s,id,entrance){
 const [accent,wall,roof,bulb]=palette(r,id),outer=openAir(stationAt(r,id));
 const center=r.a.frame(s).op*.5;
 const style=profile(r,id),high=outer?canopyFor(style)[0]:5.915;
 if(outer){
    truss(r,s,style,true);
    if(entrance){
       const plate=canopyFor(style)[1]-.406;
       r.box(s-.247,center,plate,4.72,.879,.178,0x495758,3);
       r.face(s-.347,center,plate,4.436,.816,white,M.display,r.tiles['green'+id])
    }
 }else{
    r.box(s,center,high-.036,19.408,.574,.88,0x797671,1);
    r.box(s,center,5.55,.764,1.243,.873,0x7e7970,1,.0);
 }
 for(const side of [-1,1]){
    const o=side<0?1:0;
    r.box(s,2.24*side,(high+.21)*.5,.48,high+.81,.515,iron,3,o);
    if(outer){
      deckEnd(r,s,side,o,entrance?1:-1,style.form==='twin'||style.form==='junction');
    }else{
      r.box(s,6.614*side,2.62,7.435,6.24,.583,wall,style.tiles,o);
      r.box(s,side*6.66,4.939,7.38,1.43,.618,accent,M.rib,o);
      r.box(s,side*6.693,2.517,7.41,.13,.597,line,M.paint,o);
      r.box(s,2.669*side,3.15,.523,6.257,.682,0x998f81,1,o);
      if(entrance){
        r.face(s-.361,2.665*side,2.29,.399,2.68,white,M.sign,r.tiles.fence,o);
      }
    }
    r.box(s,2.13*side,2.022,.265,2.02,.221,steel,3,o);
    if(entrance){
      r.box(s-.334,3.987*side,4.427,3.667,.92,.116,iron,3,o);
      r.face(s-.407,3.99*side,4.431,3.575,.839,white,M.display,r.tiles['green'+id],o);
      r.face(s-.332,2.241*side,2.89,.368,.359,white,M.sign,r.tiles.warn,o)
    }
 }
}
function bay(r,s,j,id){
 const {b,a}=r,k=a.frame(s);const outer=openAir(stationAt(r,id));
 const [accent,wall,roof,bulb]=palette(r,id);
 const style=profile(r,id);
 if(outer){
   truss(r,s,style);
 }else{
   r.box(s,0,5.726,12.74,.284,.42,0x7f7971,1,.5);
   if(j%2===0){
      r.box(s,0,2.668,.55,5.989,.605,0xaca696,1,.5);
      r.box(s,0,2.23,.574,.061,.627,0x495052,3,.5);
      r.box(s,0,.193,.69,.962,.715,0x605a4e,1,.5);
      if(j%4===0)r.face(s-.319,0,2.91,.451,.488,white,M.sign,r.tiles.warn,.5)
   }
 }
 for(let side of [-1,1]){
    const o=side<0?1:0;
    if(outer){
      const spec=canopyFor(style),h=spec[1]-(spec[1]-spec[0])*.445-.49;
      const leg=style.pier==='beam';
      if(leg){
         r.box(s,side*2.332,(h+1.15)*.5,.234,h-1.122,.349,spec[5],3,o);
         for(let f of [-1,1])r.box(s,side*(2.332+.118*f),(h+1.15)*.5,.049,h-1.12,.438,steel,3,o);
         r.box(s,side*2.331,1.487,.393,.395,.472,iron,3,o)
      }else pillar(r,s,side*2.458,o,style,1.161,h,style.form==='vault'?.89:.674);
      r.box(s,side*7.19,spec[0]*.5+.61,.289,spec[0]-1.193,.394,accent,3,o);
      b.beam(k.point(side*2.38+k.op*o,h-1.049),k.point(side*3.72+k.op*o,h-.19),.127,spec[5],3);
      r.box(s,side*7.156,2.185,.373,.766,.419,steel,3,o)
    }else{
      r.box(s,side*2.121,4.542,.374,2.354,.338,roof,M.rib,o);
      r.box(s,side*2.306,3.864,.625,.262,.371,accent,3,o);
      if(style.form!=='split'&&style.form!=='stairs'&&style.form!=='atrium'&&style.form!=='gallery'){
         const at=side*(style.form==='junction'?5.472:6.51);
         pillar(r,s,at,o,style,1.161,4.281,style.form==='junction'?1.08:.887);
         if(j%3===2){
            r.box(s-.461,at,2.523,.644,1.266,.083,steel,M.brushed,o);
            r.face(s-.508,at,2.543,.581,1.112,white,M.sign,r.tiles.info,o)
         }
      }
    }
    if(j%3===1){
      // Only the half-height platform has a suspended nameboard.
      if(halfScreen(r,id)){
         r.side(s+signOffset,1.723*side,3.598,3.455,.614,(o?'other':'name')+id,o,true,side<0);
         r.box(s+signOffset,side*1.813,3.599,.114,.652,3.58,steel,3,o);
         for(const d of [-1,1])r.box(s+signOffset+d*1.41,side*1.812,5.432,.047,3.048,.043,iron,3,o)
      }
      // Hang both boards from the roof. Shorter sets berth at different
      // offsets. Keep a clear sightline to the nameboard in the lead door.
      const c=doorCentre(stationAt(r,id),0,1,r.a.data.lead);
      const base=s+(Math.abs(s+2.09-c)<3.1?-4.12:0);
      const high=outer?canopyFor(style)[0]+.39:style.form==='atrium'?7.151:4.272;
      r.box(base+1.122,side*4.26,3.595,2.29,.351,.146,0x272b2a,3,o);
      r.face(base+1.038,side*4.26,3.598,2.224,.311,white,M.display,r.tiles['exit'+id],o);
      r.box(base+3,side*4.12,3.405,1.49,.535,.182,black,3,o);
      r.face(base+2.902,side*4.12,3.425,1.41,.448,white,M.display,r.tiles[(o?'returnClock':'clock')+id],o);
      for(const d of [-1,1]){
         r.box(base+1.122,side*(4.26+d*.71),(3.74+high)*.5,.042,high-3.74,.05,silver,3,o);
         r.box(base+3,side*(4.12+d*.45),(3.65+high)*.5,.042,high-3.65,.05,steel,3,o)
      }
    }
    if(j%2===0&&o&&style.form!=='atrium'){
      // Interior benches and display advertisements.
      r.box(s+1.361,side*6.75,1.662,.495,.14,2.361,openAir(stationAt(r,id))?0x225644:steel,3,o);
      r.box(s+1.361,side*6.991,1.934,.128,.45,2.361,openAir(stationAt(r,id))?0x295c49:steel,3,o);
      for(let dz of [.44,2.342])r.box(s+dz,side*6.744,1.401,.076,.488,.067,iron,3,o)
    }
    // Beneath the fascia a row of thin warning lights catches the metal rail.
    r.box(s+1.5,side*1.806,1.094,.045,.066,.168,0xffc75d,M.light,o);
    if(!outer&&!['gallery','rose','arch','sport','curve','lime','duct'].includes(style.form)){
       r.box(s+1,side*1.839,4.314,.168,.085,style.form==='panel'?6.5:3.88,bulb,M.light,o)
    }
 }
}
const darkIron=0x454443,silver=0x999e99;

// The illuminated panel is a part of the platform fascia, not a second
// surface a few millimetres in front of it. Cut both at the same section
// boundaries and interpolate the atlas coordinates through every cut.
export function fascia(r,s,e,lo,side,id,o=side<0?1:0){
 const first=lo+bayOffset+bayPitch+signOffset,period=3*bayPitch;
 const centre=first+period*Math.round(((s+e)*.5-first)/period);
 const width=3.184,a=centre-width*.5,b=centre+width*.5;
 const tile=r.tiles[(o?'other':'name')+id]||r.tiles['name'+id]||[0,1,1,0];
 const {housing,frame}=profile(r,id);
 const u=t=>tile[0]+(tile[2]-tile[0])*(side<0?(t-a)/width:(b-t)/width);
 const cuts=[s];
 if(a>s&&a<e)cuts.push(a);
 if(b>s&&b<e)cuts.push(b);
 cuts.push(e);
 for(let i=1;i<cuts.length;i++){
    const l=cuts[i-1],h=cuts[i],x=side*1.7445;
    // Leave out the inward face of the aluminium casing. The three
    // adjacent quads below provide its entire visible front.
    r.slab(l,h,side*1.838,3.638,.187,.688,housing,M.fascia,o,1,side<0?13:7);
    r.wall(l,h,x,3.294,3.352,line,M.paint,o);
    r.wall(l,h,x,3.352,3.41,housing,M.fascia,o);
    if(l>=a&&h<=b){
       r.wall(l,h,x,3.41,3.982,white,M.display,o,1,[u(l),tile[1],u(h),tile[3]])
    }else{
       r.wall(l,h,x,3.41,3.982,housing,M.fascia,o)
    }
    r.slab(l,h,side*1.837,4.014,.257,.064,frame,M.metal,o);
    r.slab(l,h,side*1.806,4.058,.188,.024,0x535955,M.brushed,o);
    r.slab(l,h,side*1.795,4.111,.144,.082,palette(r,id)[3],M.diffuser,o)
 }
}

// Passenger-side fittings are registered to groups of four doors. Use
// self-contained runs so a column or a lightbox never spans a station end.
function wallBay(r,s,car,id,ext,near){
 const x=ext?7.49:7.559;
 const framing=(u,h,w,height,label,light=true)=>{
    r.box(u,x,h,.15,height+.075,w+.077,0x363c3e,M.brushed);
    if(near){
       r.box(u,x-.077,h,.023,height+.025,w+.033,0xb6bdbb,M.brushed);
       r.box(u,x-.091,h,.014,height,w,0x303537,M.paint);
    }
    r.side(u,x-.103,h,w-.026,height-.022,label,0,light)
 };
 framing(s-3.316,2.544,3.357,1.19,'guide');
 framing(s-6.461,2.526,1.27,1.748,car%2===0?'local'+id:'poster'+(car+id+1)%6);
 framing(s-7.852,2.526,1.27,1.748,'poster'+(car+id+3)%6);
 framing(s-13.14,2.541,1.45,.95,'info',false);
 const c=s-10.626;
 // Recessed service door with a brushed jamb, lever and ventilation grille.
 r.box(c,x,2.316,.166,2.315,1.462,0x585f60,M.brushed);
 r.box(c,x-.089,2.299,.026,2.217,1.323,0x8a9798,M.brushed);
 r.box(c,x-.111,1.64,.035,.384,.987,0x636d6c,M.vent);
 r.box(c+.456,x-.126,2.144,.091,.235,.113,0x646960,M.brushed);
 r.box(c+.369,x-.179,2.18,.04,.034,.216,steel,M.brushed);
 if(!near)return;
 const u=s-14.796;
 r.box(u,x-.071,2.125,.251,1.848,.719,0x954530,M.brushed);
 r.box(u,x-.213,2.105,.032,1.744,.674,0xb93827,M.brushed);
 r.side(u,x-.244,2.263,.373,.418,'intercom',0,false);
 r.box(u,x-.219,2.896,.042,.046,.201,0xff4520,M.light);
 r.box(u,x-.246,1.638,.029,.25,.46,0x963b2d,M.vent);
 for(const d of [-1,1]){
    r.box(u+.272*d,x-.25,2.14,.04,.13,.022,0xc2aa92,M.brushed);
    r.box(c-.633,x-.116,2.24+d*.811,.03,.122,.048,0x434944,M.brushed)
 }
 for(let j=0;j<4;j++){
    const p=s-16.94-j*.427;
    r.box(p,6.87,1.605,.52,.1,.398,ext?0x246354:0x7a8587,M.brushed);
    r.box(p,7.089,1.929,.094,.5,.398,ext?0x29594d:0x94a2a3,M.brushed)
 }
 r.box(s-17.579,6.877,1.535,.138,.083,1.501,iron,M.brushed);
 for(let d of [-1,1]){
    r.box(s-17.579+d*.65,6.872,1.364,.071,.383,.075,iron,M.brushed);
    r.box(s-17.579+d*.65,6.872,1.18,.427,.041,.083,darkIron,M.brushed)
 }
}

function lightGrid(r,s,sign,o,bulb,ext,detail,style){
 const {form}=style;
 if(form==='spot'){
    for(const x of [2.931,5.473]){
       const pt=(z)=>r.pos(s,sign(x),z,o);
       r.b.pipe(pt(4.223),pt(4.262),.227,black,M.brushed,12,true);
       r.b.pipe(pt(4.21),pt(4.229),.162,bulb,M.diffuser,12,true)
    }
    return
 }
 if(form==='panel'||form==='cross'||form==='closet'||form==='split'||form==='square'){
    r.box(s,sign(4.64),4.214,2.15,.086,.494,steel,M.brushed,o);
    r.box(s,sign(4.64),4.161,2.032,.026,.411,bulb,M.diffuser,o);
    if(form!=='split')r.box(s,sign(4.64),4.145,2.118,.014,.046,silver,M.brushed,o);
    r.box(s,sign(2.684),4.209,.238,.104,2.951,bulb,M.diffuser,o);
    return
 }
 // Alternating luminaires, acoustic panels and short supply vents.
 for(let d of (form==='atrium'?[2.784]:[2.784,5.612])){
   const x=sign(d);
   if(ext)for(const k of [-1,1]){
      r.box(s+k*1.42,x,5.519,.033,2.693,.033,iron,3,o)
   }
   r.box(s,x,4.135,.243,.211,2.967,0x6b7171,M.brushed,o);
   r.box(s,x,4.026,.178,.064,2.854,bulb,M.diffuser,o);
   if(detail)for(const k of [-1,1]){
      r.box(s,sign(d+k*.101),4.019,.019,.073,2.918,steel,M.brushed,o);
      r.box(s+k*1.436,x,4.014,.195,.085,.041,iron,M.brushed,o);
   }
 }
 if(!ext&&form!=='atrium'){
    const x=sign(4.124);
    r.box(s,x,4.248,.575,.084,1.197,0x888e8b,M.brushed,o);
    r.box(s,x,4.199,.491,.024,1.105,0x484d49,M.vent,o);
    if(detail){
       r.box(s,x,4.183,.032,.03,1.107,0xb4b7b1,M.brushed,o);
       r.box(s+1.046,x,4.23,.195,.079,.194,0xd3d3ca,M.paint,o);
       r.box(s+1.046,x,4.186,.041,.028,.043,0x2b3431,M.metal,o)
    }
 }
}

// Fill the gaps between matched door pockets, including the two ends of
// the platform, with non-moving glass and mullions. No station length can
// create extra moving leaves.
function platformScreen(r,lo,hi,side,id,detail,belongs){
 const {stations,lead}=r.a.data,stop=stations[id];
 const o=side<0?1:0,edge=doorSide(stop),q=x=>side*edge*x,top=halfScreen(r,id)?2.787:3.347;
 const style=profile(r,id),rail=halfScreen(r,id)?cream:style.rail;
 const post=(s,w,tint)=>{
    const y=(top+1.161)*.5,h=top-1.155;
    r.box(s,q(1.847),y,.118,h,w+.024,0x22292a,M.metal,o);
    r.box(s,q(1.783),y,.024,h,w,style.mullion,M.brushed,o);
    if(detail&&!o){
       r.box(s,q(1.766),y,.014,h-.123,w*.592,tint,M.brushed,o);
       for(const height of [1.467,top-.127])r.box(s,q(1.762),height,.031,.061,w+.008,style.frame,M.brushed,o)
    }
 };
 function fixed(a,b,end,poster){
    const span=b-a;
    if(span<=0)return;
    // Keep one clear end pane in the driver's sightline to the monitors.
    const monitor=stop.id===219&&b===hi&&!o;
    const count=Math.max(1,Math.ceil(span/(monitor?4:2.12)));
    for(let i=0;i<count;i++){
       const start=a+span*i/count,finish=a+span*(i+1)/count;
       if(!belongs(start))continue;
       if(i>0||start===lo)post(start,.078,steel);
       r.wall(start,finish,q(1.842),1.218,top,0x567376,M.glass,o);
       if(end){
          if(!monitor||i!==count-1){
             r.wall(start,finish,q(1.833),2.177,2.239,0xc2cecb,M.paint,o);
             r.wall(start,finish,q(1.833),2.149,2.158,0x96ada8,M.paint,o)
          }
          r.box((start+finish)*.5,q(1.846),1.393,.104,.131,finish-start,iron,M.metal,o)
       }
    }
    if(b===hi&&belongs(b))post(b,.092,steel);
    if(end||!belongs((a+b)/2))return;
    const centre=(a+b)*.5;
    if(poster>=0){
       r.box(centre,q(1.872),2.237,.234,2.115,1.656,rail,M.metal,o);
       r.side(centre,q(1.741),2.31,1.444,1.815,poster===6?'local'+id:'poster'+poster,o,true,q(1)<0)
    }else if(detail||!o){
       r.side(centre+.392,q(1.773),2.214,.514,.126,'alert',o,false,q(1)<0);
       r.box(centre,q(1.848),1.395,.078,.274,span,iron,M.brushed,o);
       r.wall(a,b,q(1.822),2.143,2.199,0xcedbd6,M.paint,o);
       if(detail)r.side(centre-.68,q(1.786),2.179,.747,.117,'glassStripe',o,false,q(1)<0);
    }
 }
 let cursor=lo;
 for(let i=0;i<count(r);i++){
    const index=o?i:count(r)-1-i;
    const c=doorCentre(stop,index,side,lead);
    const left=c-screenLeaf,right=c+screenLeaf;
    const slot=(Math.floor(i/4)+o+(stop.id%3))%4;
    const kiosk=['graphic','map','transfer'].includes(style.bay);
    const poster=i%4!==2||slot===0&&!kiosk?-1:
       slot===2||slot===1&&!o||slot===0?6:(Math.floor(i/4)+stop.id+o)%6;
    fixed(cursor,left,i===0,poster);
    if(belongs(c)){
       post(left,.071,rail);post(right,.071,rail);
       if(o)r.wall(left,right,q(1.842),1.211,top,0x425558,M.glass,o);
       if(!o||detail){
          // A separate head and threshold for each pocket, not an extra
          // operable leaf. The illuminated numbers travel with the station.
          r.box(c,q(1.818),top-.013,.216,.123,1.644,0x303536,M.brushed,o);
          r.box(c,q(1.69),top-.008,.053,.082,.398,0x1a2125,3,o);
          r.box(c,q(1.658),top-.009,.012,.016,.311,0xa0d2bf,M.light,o);
          r.box(c,q(1.776),1.143,.209,.069,1.537,0x676e70,M.brushed,o);
          r.box(c,q(1.784),1.176,.235,.014,1.526,steel,M.brushed,o);
          if(!o){
             r.side(c-.652,q(1.691),top-.017,.202,.125,'gate'+index,0,true,edge<0);
             if(detail){
                for(const d of [-1,1]){
                   const at=r.a.frame(c+d*.885);
                   r.b.card(at.point(q(2.81),1.174),.256,.392,at.f.map(a=>a*edge),at.r.map(a=>-a*edge),0xffffff,M.sign,r.tiles.queue,.882)
                }
             }
          }
       }
    }
    cursor=right;
 }
 fixed(cursor,hi,true,-1)
}
// The island lies in the widened space between tracks. Opposite faces
// share the central floor, ceiling and furnishings, but have their own doors.
function island(r,lo,hi,lower,upper,id,detail,belongs){
 const style=profile(r,id);
 const samseong=style.id===219;
 const junction=style.form==='junction',twin=style.form==='twin';
 const [accent,wall,roof,bulb]=style.colors;
 if(samseong&&belongs(hi-.72))samseongMonitors(r,hi);
 for(const end of [lo,hi]){
    if(!belongs(end))continue;
    if(twin)truss(r,end,style,true);
    if(junction){
       for(const side of [-1,1]){
          const o=side>0?0:1;
          r.box(end,side*7.421,2.862,8.312,6.937,.281,0x887d70,M.concrete,o);
          r.box(end-.168,side*4.652,2.14,2.712,4.886,.089,0x383a39,M.tunnel,o);
          r.box(end-.224,side*4.652,3.228,1.341,.079,.076,bulb,M.diffuser,o);
       }
    }
    r.box(end,0,5.705,21.198,.444,.61,roof,M.tunnel,.5);
    r.box(end,0,.337,10.502,1.631,.374,0x84796c,M.concrete,.5);
    r.box(end,0,2.678,10.754,3.058,.175,wall,style.tiles,.5);
    r.box(end,0,4.82,10.889,1.407,.192,accent,M.rib,.5);
    r.box(end-.13,0,2.42,1.515,2.502,.12,0x768184,M.brushed,.5);
    r.face(end-.197,0,2.438,.544,.518,white,M.sign,r.tiles.warn,.5);
    for(const side of [-1,1]){
       r.box(end-.156,side*3.443,3.503,3.21,.705,.103,black,M.brushed,.5);
       r.face(end-.221,side*3.443,3.499,3.121,.639,white,M.display,r.tiles['green'+id],.5);
       r.box(end,side*5.39,3.006,.32,5.103,.421,steel,M.brushed,.5);
    }
 }
 for(let s=lower;s<upper;s+=4){
    const e=Math.min(upper,s+4);
    if(twin)roofStrips(r,s,e,style);
    else r.plane(s,e,-10.65,10.65,5.89,roof,M.tunnel,.5,.79);
    r.plane(s,e,-5.54,5.54,1.161,style.floor,style.paving,.5,.94);
    if(!twin)r.plane(s,e,-5.37,5.37,4.266,style.soffit,samseong?M.concrete:M.ceiling,.5);
    for(const side of [-1,1]){
       const o=side>0?1:0,q=x=>side*x;
       if(junction)outerRoad(r,s,e,side,o,style,id);
       else if(twin){
          r.slab(s,e,q(-2.613),.334,.362,1.238,0xb1ac96,M.parapet,o);
          r.slab(s,e,q(-2.559),1.049,.106,.079,steel,M.brushed,o);
          r.wall(s,e,q(-2.627),1.021,3.236,0x577e79,M.glass,o);
          r.slab(s,e,q(-2.615),3.269,.117,.11,iron,M.brushed,o);
          r.box(s,q(-2.646),3.513,.17,6.662,.192,0x387366,M.galvanized,o);
       }else{
          r.wall(s,e,q(-3.245),-.653,5.901,wall,style.tiles,o);
          r.slab(s,e,q(-3.188),2.419,.121,.15,line,M.paint,o);
          if(samseong)samseongServices(r,s,e,side,o,detail);
          else{
             r.slab(s,e,q(-3.103),3.792,.284,.672,accent,M.rib,o);
             r.slab(s,e,q(-3.001),3.439,.239,.062,bulb,M.diffuser,o);
          }
          r.slab(s,e,q(-2.736),.114,1.009,1.362,0x897f71,M.tunnel,o);
          for(let h of [1.023,1.363,1.701])r.slab(s,e,q(-3.074),h,.306,.113,iron,M.brushed,o);
       }
       r.wall(s,e,q(2.101),-.626,1.098,0x736451,M.concrete,o,[.46,.46,.58,.58]);
       r.slab(s,e,q(1.982),.98,.645,.352,0x928977,M.curb,o,1,10);
       r.slab(s,e,q(1.708),1.12,.169,.088,0xdba946,M.curb,o,1,14);
       r.slab(s,e,q(1.865),.769,.088,.069,black,M.metal,o);
       r.plane(s,e,q(2.127),q(2.427),1.168,0xf0b323,M.tactile,o);
       r.plane(s,e,q(2.51),q(2.596),1.164,0x52655e,M.terrazzo,o);
       r.slab(s,e,q(1.842),1.178,.157,.035,iron,M.brushed,o);
       headBand(r,s,e,side,o,style,twin);
       if(style.form==='aqua'||style.form==='city'||style.form==='cross'){
           r.plane(s,e,q(4.447),q(4.702),1.169,style.form==='aqua'?0x4fadae:0x535b58,M.terrazzo,o)
       }
       fascia(r,s,e,lo,side,id,o)
    }
 }
 for(let s=lo+1.53;s+1.49<hi;s+=3.01){
    if(!belongs(s))continue;
    for(const side of [-1,1]){
       if(samseong)samseongLights(r,s,x=>x*side,side>0?1:0,bulb,detail);
       else lightGrid(r,s,x=>x*side,side>0?1:0,bulb,twin,detail,style)
    }
 }
 for(let j=0,p=lo+bayOffset;p<hi-1;++j,p+=bayPitch){
    if(!belongs(p))continue;
    if(samseong){samseongColumn(r,p,detail);samseongTrackLights(r,p,detail)}
    else if(twin){truss(r,p,style);pillar(r,p,0,.5,style,1.165,8.49,.87)}
    else if(style.form!=='arch'&&style.form!=='closet')pillar(r,p,0,.5,style);
    if(style.form==='city'){
       r.box(p-.644,0,2.621,.738,1.375,.073,silver,M.brushed,.5);
       r.face(p-.688,0,2.621,.686,1.266,white,M.sign,r.tiles.info,.5);
       if(j%4===1)r.plane(p,p+.39,-4.966,4.966,1.168,0xe3b348,M.tactile,.5)
    }
    if(!twin)r.box(p,0,5.563,20.99,.341,.44,roof,M.tunnel,.5);
    if(j%3===1){
       for(const side of [-1,1]){
          r.box(p+.67,side*2.749,3.594,2.614,.412,.173,black,M.brushed,.5);
          r.face(p+.572,side*2.749,3.585,2.528,.359,white,M.display,r.tiles['exit'+id],.5);
          r.box(p+.67,side*2.749,4.015,.063,.47,.073,steel,M.brushed,.5)
       }
    }else if(j%3===2&&style.form!=='arch'){
       for(const side of [-1,1]){
          // The near face of a central island is to the player's left.
          const x=side*3.92,high=twin?canopyFor(style)[0]+.35:4.26;
          r.box(p+.496,x,3.412,1.546,.538,.163,black,M.brushed,.5);
          r.face(p+.398,x,3.43,1.432,.469,white,M.display,r.tiles[(side<0?'returnClock':'clock')+id],.5);
          for(const d of [-.492,.492])r.box(p+.49,x+d,(3.658+high)*.5,.045,high-3.658,.045,steel,M.brushed,.5)
       }
    }
    if(p>hi-7)continue;
    if(samseong&&samseongBay(r,p,j,id,bayPitch,detail))continue;
    if(p+8.336<hi&&islandModule(r,p,j,id,style))continue;
    const w=j%2===0;
    if(w){
       for(const side of [-1,1]){
          r.box(p+3.115,side*.472,1.633,.505,.105,2.896,steel,M.brushed,.5);
          r.box(p+3.115,side*.242,1.926,.072,.506,2.901,accent,M.brushed,.5);
          for(let d of [1.984,4.261])r.box(p+d,side*.442,1.382,.086,.453,.099,steel,M.brushed,.5)
       }
    }
    r.box(p+3.135,0,3.524,.168,.798,4.099,iron,M.brushed,.5);
    for(const d of [1.477,4.811])r.box(p+d,0,4.013,.102,.476,.073,steel,M.brushed,.5);
    for(const o of [-1,1])r.side(p+3.135,o*.099,3.524,4.017,.732,(o>0?'name':'other')+id,.5,true,o>0);
    if(!w){
       r.box(p+3.019,0,2.088,.454,1.903,1.491,black,M.brushed,.5);
       r.side(p+3.019,.245,2.102,1.323,1.781,'local'+id,.5,true,true);
       r.side(p+3.019,-.245,2.102,1.323,1.781,'poster'+(j+id+2)%6,.5,true)
    }
 }
 for(const side of [-1,1])platformScreen(r,lo,hi,side,id,detail,belongs)
}
export function platform(r,from,to,lo,hi,id,detail){
 const [accent,wall,roof,bulb]=palette(r,id),ext=openAir(stationAt(r,id));
 const lower=Math.max(from,lo),upper=Math.min(to,hi);
 const belongs=s=>s>=from&&s<to;
 const stop=stationAt(r,id),edge=doorSide(stop),style=profile(r,id);
 const hub=style.form==='twin'||style.form==='junction';
 // The lateral datum is 17 cm behind the driver's eye.
 // Align its centre, not the windscreen or the latch, with the sign.
 const mark=stop.s-.17;
 if(belongs(mark)){
    const height=2.635;
    r.box(mark,edge*1.758,2.1,.071,1.9,.074,iron,M.metal);
    for(const h of [-.189,.189])r.box(mark,edge*1.713,height+h,.091,.036,.273,iron,M.metal);
    r.box(mark,edge*1.666,height,.048,.406,.279,black,M.metal);
    r.side(mark,edge*1.638,height,.26,.387,'stop',0,true,edge<0)
 }
 const single=stop.id===2344;
 if(belongs(hi-1.61)&&!(single&&stop.s>0))signal(r,platformMast(r.a.data,stop),false);
 if(edge<0)return island(r,lo,hi,lower,upper,id,detail,belongs);
 if(belongs(lo))crosshead(r,lo,id,true);
 if(belongs(hi))crosshead(r,hi,id,false);
 if(belongs(hi-1.61)){
    const s=hi-1.61;
    const k=r.a.frame(s-.72),x=-1.948;
    const mount=(y,w,h,d,z,col)=>r.b.box(k.point(x,y,z),w,h,d,col,M.brushed,k.r,k.u,k.f);
    mount(1.335,.076,2.988,.075,0,0x869393);
    mount(.112,.233,.284,.241,0,0x5d6564);
    mount(2.71,.669,.168,.051,-.059,0x213638);
    mount(2.71,.655,.148,.019,-.088,0xcad2ca);
    for(const y of [2.57,2.839])mount(y,.106,.032,.114,-.014,0xc3c8c4);
    // A physical offset on the post's own frame avoids a variable gap
    // between plate and rim where projected metres differ from chainage.
    r.b.card(k.point(x,2.71,-.099),.642,.135,k.r,k.u,white,M.display,r.tiles['green'+id]);
    if(!r.a.data.outside&&stop.id===215){
       mount(2.21,.398,.398,.033,-.052,0x424d4c);
       r.b.card(k.point(x,2.21,-.071),.381,.38,k.r,k.u,white,M.sign,r.tiles.limit55)
    }
 }
 if(upper<=lower)return;
 if(single)terminal(r,lower,upper,lo,hi,id,belongs);
 for(let s=lower;s<upper;s+=5){
   const e=Math.min(s+5,upper);
   if(ext){
     roofStrips(r,s,e,style);
   }else{
     const h=style.form==='atrium'?7.46:5.89;
     r.plane(s,e,-13.219,8.115,h,roof,M.tunnel,0,.73);
     r.slab(s,e,0,5.66,.684,.339,0x786d60,1,.5,1,11)
   }
   for(let side of [-1,1]){
     const o=side<0?1:0,sign=n=>side*n;
     // Undercut platform slab and luminous edge, above a clear recess.
     if(ext)sideDeck(r,s,e,side,o,hub);
     r.wall(s,e,sign(2.101),-.626,1.098,0x735f48,M.concrete,o,[.42,.42,.52,.52]);
     r.slab(s,e,sign(1.982),.98,.645,.352,0x928977,M.curb,o,1,10);
     r.slab(s,e,sign(1.708),1.12,.169,.088,0xc09c44,M.curb,o,1,14);
     r.slab(s,e,sign(1.872),.766,.099,.082,0x393432,M.metal,o);
     r.slab(s,e,sign(1.667),.832,.04,.053,0x514d43,M.brushed,o);
     r.plane(s,e,sign(1.759),sign(7.994),1.161,style.floor,style.paving,o,.91);
     r.plane(s,e,sign(2.127),sign(2.427),1.168,0xf0b323,M.tactile,o,.98);
     for(const x of [2.514,5.521]){
        r.plane(s,e,sign(x),sign(x+.081),1.164,0x5a6463,M.terrazzo,o,.94)
     }
     r.slab(s,e,sign(ext?7.557:7.623),1.274,.135,.234,0x6e716b,M.ceramic,o);
     r.slab(s,e,sign(ext?7.539:7.608),1.406,.123,.03,iron,M.brushed,o);
     if(hub)backGates(r,s,e,side,o,style);
     else if(ext)windows(r,s,e,side,o,style);
     else{
       const daylight=style.form==='campus'&&(r.a.data.key==='inner'?e>hi-66:s<lo+66);
       rearWall(r,s,e,sign,o,style,daylight)
     }
     if(style.form==='atrium')atrium(r,s,e,side,o);
     else if(!ext){
       r.plane(s,e,sign(1.992),sign(7.74),4.266,style.soffit,M.ceiling,o);
       r.slab(s,e,sign(7.593),4.174,.237,.21,0x828683,M.vent,o);
       for(let f of [2.096,3.413,4.83,6.256])r.slab(s,e,sign(f),4.247,.046,.048,0x828683,M.brushed,o)
     }
     // Half-height at Gangbyeon, full height on all subsequent platforms.
     const half=halfScreen(r,id);
     r.slab(s,e,sign(1.842),1.178,.157,.035,half?cream:0x535550,M.brushed,o);
     r.slab(s,e,sign(1.778),1.185,.051,.016,0xb1b8b7,M.brushed,o);
     if(half){
        r.slab(s,e,sign(1.838),2.804,.187,.098,iron,M.fascia,o);
        r.slab(s,e,sign(1.833),2.734,.202,.054,line,0,o)
     }else{
        fascia(r,s,e,lo,side,id);
        headBand(r,s,e,side,o,style,ext)
     }
   }
 }
 for(let s=lo+1.53;s+1.49<hi;s+=3.01){
    if(!belongs(s))continue;
    for(const d of [-1,1])lightGrid(r,s,x=>x*d,d<0?1:0,bulb,ext,detail,style)
 }
 for(let j=0;j<25;j++){
   const p=lo+bayOffset+j*bayPitch;
   if(belongs(p)&&p<hi-.7)bay(r,p,j,id)
 }
 for(const side of [-1,1])platformScreen(r,lo,hi,side,id,detail,belongs);
 // Station identifiers on the perimeter wall face the passengers on the train.
 for(let j=0;j<count(r);j+=4){
    const s=doorCentre(r.a.data.stations[id],j,1,r.a.data.lead);
    if(!belongs(s))continue;
    const car=j/4;
    const access=style.form==='stairs'&&car%3===0||['cross','map','square','vault','blue','hall','spire','fold'].includes(style.form)&&car===2;
    if(!hub&&!access)wallBay(r,s,car,id,ext,detail);
    if(access){
       stair(r,s-9.078,id,1,0,style);
       r.plane(s-12.347,s-11.983,2.454,5.983,1.174,0xf0b328,M.tactile);
    }
    if(style.form==='atrium'){
       pillar(r,s-5.882,6.748,0,style,1.16,7.16,2.28);
       pillar(r,s-12.293,-6.748,1,style,1.16,7.16,2.28);
    }
    platformBackdrop(r,s,id,style,ext,hub,car)
 }
}
export function doorLeaves(r,id){
 const o=r.a.data.stations[id],top=halfScreen(r,id)?2.787:3.347;
 for(let j=0;j<count(r);j++){
   const s=doorCentre(o,j,1,r.a.data.lead);
   for(let q of [-1,1]){
     const center=s+q*screenLeaf*.5,k=r.a.frame(center);
     // The moving UV also encodes opening direction for the vertex shader.
     r.b.card(k.point(doorSide(o)*1.836,(top+1.207)*.5),screenLeaf,top-1.207,k.f,k.u,0x435c61,M.door,[q*2,0,q*2+1,1]);
   }
 }
}
