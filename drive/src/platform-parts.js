// Platform modules share the train's curving local frame. Changing a station
// finish cannot change a stop mark, door centre, train or simulation setting.
import {M,tint} from './mesh.js';
const metal=0x858d8c,dark=0x262f32,silver=0xbec2c0,white=0xffffff,green=0x05875c;
const modes={
 // Eaves, crown, profile, translucent half-width, glazing, frame, sill, top window
 ridge:[6.88,8.59,0,2.62,0xe2deb6,0xa29370,2.05,5.31],
 twin:[6.93,9.14,1,2.51,0x9ccdb3,0x28624c,2.15,5.54],
 hall:[7.29,7.97,0,0,0xbdb98c,0x646959,2.19,4.28],
 gable:[7.53,8.79,0,0,0xd8e0cb,0xb2ab96,2.34,5.89],
 low:[7.57,7.81,0,0,0xfaf1cd,0x6c706e,2.43,4.49],
 fold:[6.73,8.39,2,0,0xffefd0,0xbfc3bb,1.85,5.96],
 vault:[6.95,9.37,1,4.26,0xf5e3bc,0x605847,2.14,6.13],
 amber:[6.64,8.28,0,1.97,0xf1c578,0x656758,2.06,4.73],
 lattice:[7.13,8.04,0,1.98,0xe1d6ad,0x504c45,2.07,4.74],
 spire:[6.93,9.73,0,2.16,0xffedbe,0x6c7864,2.47,4.96],
 shelter:[6.48,7.29,2,0,0xe1d8bd,0xae9779,2.08,5.31],
 blue:[6.49,8.16,1,4.74,0x72c8d7,0x8b908d,1.77,5.36]
};
const at=(spec,x)=>{
 const [eave,crown,kind]=spec;
 const t=Math.min(1,Math.abs(x)/10);
 const lift=kind===1?Math.sqrt(1.-.947*t*t)*1.301-.301:kind===2?Math.min(1,(1-t)*1.65):1-t;
 return eave+(crown-eave)*lift
};
export const canopyFor=style=>modes[style.form]||modes.low;
export function roofStrips(r,s,e,style){
 const spec=canopyFor(style),light=spec[3];
 for(let j=-8;j<8;j++){
    const x=j*1.25,top=at(spec,x),end=at(spec,x+1.25);
    const pane=Math.abs(x+.625)<light;
    r.plane(s,e,x,x+1.25,top,pane?spec[4]:style.soffit,pane?M.skylight:M.rib,.5,.94,null,end-top);
    r.slab(s,e,x,top-.063,.083,.154,spec[5],M.galvanized,.5,1,11);
 }
 r.slab(s,e,10,spec[0]-.058,.117,.173,spec[5],M.galvanized,.5);
 for(let sign of [-1,1]){
    const x=sign*3.817;
    r.slab(s,e,x,at(spec,x)-.19,.16,.163,spec[5],M.brushed,.5);
    if(style.form!=='shelter')r.slab(s,e,x,at(spec,x)-.277,.129,.04,style.bulb,M.diffuser,.5)
 }
}
export function truss(r,s,style,front=false){
 const k=r.a.frame(s),spec=canopyFor(style),col=spec[5];
 const mid=k.op*.5;
 const chord=x=>Math.max(6.278,at(spec,x)-(front?.514:.704));
 const pt=(x,y)=>k.point(mid+x,y);
 const brace=(x,start,y,end,w,h=w,colour=col)=>r.b.beam(pt(x,start),pt(y,end),w,colour,M.galvanized,h,k.u,1,false);
 for(let j=-8;j<8;j++){
   const x=1.25*j,e=x+1.25,lo=chord(x),hi=chord(e),u=at(spec,x),v=at(spec,e);
   brace(x,lo,e,hi,front?.384:.213,.155);
   brace(x,u-.094,e,v-.094,front?.58:.188,front?.218:.147);
   if(front)brace(x,(lo+u)/2,e,(hi+v)/2,.433,.409,style.accent);
   else{
     brace(x,j%2?lo:u-.129,e,j%2?v-.129:hi,.079);
     if(j%2===0){
        r.box(s,x,(lo+u)*.5,.077,u-lo,.097,col,M.galvanized,.5);
        r.box(s,x,lo,.229,.213,.273,tint(col,.793),M.galvanized,.5)
     }
   }
 }
 if(front)return;
 for(let o=0;o<2;o++){
    const x=o?k.op*.5:-k.op*.5;
    const level=chord(x),loc=o?k.op:0;
    r.box(s,loc,(level+6.14)*.5,.079,level-6.09,.092,metal,M.metal);
    r.box(s,loc,6.111,.847,.103,.222,silver,M.brushed);
    for(let i=0;i<6;i++)r.box(s,loc,5.799+i*.053,.194,.028,.174,0xcad0c7,M.ceramic);
    r.box(s,loc,5.943,.053,.468,.041,dark,M.metal)
 }
}
// The two side platforms cantilever past the track deck. Close the whole
// section, including the outboard wall and soffit, in the same curved
// frames as the paving. Only the actual ends get transverse faces.
const rear=7.994,web=2.101,soffit=-.626;
export function sideDeck(r,s,e,q,o,hub){
 const end=hub?12.63:rear;
 r.wall(s,e,q*rear,soffit,1.161,0xa49e92,M.concrete,o);
 r.plane(s,e,q*web,q*end,soffit,0x807d74,M.concrete,o,.68);
 r.slab(s,e,q*6.524,-1.329,1.117,1.406,0x99958b,M.concrete,o,.84,11);
 r.slab(s,e,q*7.946,.948,.158,.337,0xbcb8af,M.concrete,o);
 if(hub)r.wall(s,e,q*end,soffit,-.34,0x8b887f,M.concrete,o);
}
export function deckEnd(r,s,q,o,dir,hub){
 const k=r.a.frame(s),at=(x,y,d=0)=>k.point(q*x+o*k.op,y,d*dir);
 const face=(a,b,y,t,col,shade=1)=>r.b.quad(at(a,y),at(b,y),at(b,t),at(a,t),col,M.concrete,null,shade);
 const box=(x,y,d,w,h,l,c,tag=M.concrete,ao=1)=>r.b.box(at(x,y,d),w,h,l,c,tag,k.r,k.u,k.f,ao);
 face(web,rear,soffit,1.161,0xaca79b,[.66,.69,.93,.93]);
 face(1.6595,web,.804,1.156,0x938b7c);
 face(5.9655,7.0825,-2.032,soffit,0x8e8a80,.8);
 if(hub)face(rear,12.63,soffit,-.34,0x979287);
 // Coping, drip edge, recessed joints and a dark bearing shadow.
 box(5.025,.98,.042,6.014,.353,.186,0xc1bcb0);
 box(5.029,.764,.01,5.967,.057,.081,0x5d5c55,M.metal);
 box(5.05,-.526,.068,5.941,.198,.242,0x8e8b82);
 for(const x of [3.924,5.974])box(x,.158,-.006,.024,1.171,.018,0x746f66);
 // Set the guard just behind the coping. Its posts, mesh and rails stay
 // attached at the same chainage on either side of an end or a LOD seam.
 box(5.033,1.24,.131,5.19,.161,.152,0x787d7c,M.galvanized);
 for(const h of [1.353,1.856,2.386])
    box(5.033,h,.131,5.188,h>2?.079:.05,.093,h>2?silver:metal,M.galvanized);
 for(let j=0;j<=4;j++){
    const x=2.495+1.267*j;
    box(x,1.751,.131,.087,1.207,.093,0x78817f,M.galvanized);
    box(x,1.194,.131,.181,.065,.212,0x626863,M.brushed);
 }
 const panel=(x,y)=>at(x,y,.144);
 r.b.quad(panel(2.5,1.35),panel(7.55,1.35),panel(7.55,2.37),panel(2.5,2.37),
    0x919b9d,M.fence,[0,0,5.05,1.02]);
}
// Carry both longitudinal girders on the viaduct's centre pier. The
// outside bays remain clear for streets passing under a station.
export function deckPier(r,s,hub){
 const k=r.a.frame(s),reach=(hub?12.38:7.362)-k.op*.5;
 const bottom=Math.min(-3.7,4-k.p[1]);
 r.box(s,0,-2.579,reach*2,.963,2.63,0xa09c91,M.concrete,.5,.88);
 for(const side of [-1,1]){
    r.box(s,side*6.524,-2.06,.968,.129,1.48,0x484947,M.metal,side<0?1:0);
 }
 r.box(s,0,-3.305,6.492,.545,2.58,0x918d82,M.concrete,.5);
 r.box(s,0,(bottom-3.5)*.5,2.67,-3.5-bottom,2.52,0xa39f95,M.concrete,.5,.87)
}
export function windows(r,s,e,q,o,style){
 const [eave,,,,,steel,sill,high]=canopyFor(style),x=q*7.607;
 r.wall(s,e,x,1.113,sill,style.wall,style.tiles,o);
 r.wall(s,e,x,sill,high,0x9aafbe,M.glass,o);
 r.wall(s,e,x,high,eave+.52,style.form==='amber'?0x78564a:tint(style.wall,.945),M.rib,o);
 const bar=(h,w,c,m=M.brushed)=>r.slab(s,e,x-q*.019,h,.132,w,c,m,o);
 bar(sill,.132,steel);bar(high,.144,steel);bar(sill-.178,.139,green,M.paint);
 bar(Math.max(2.79,sill+.107),.054,steel);
 if(high>5.2)bar(high-.919,.07,steel);
 const dense=style.form==='gable'||style.form==='hall';
 const n=dense?6:style.form==='vault'?2:4;
 for(let i=0;i<n;i++){
    r.box(s+(e-s)*i/n,x,(high+sill)*.5,.137,high-sill,.086,steel,M.galvanized,o)
 }
}
export function pillar(r,s,x,o,style,base=1.161,top=4.263,scale=1){
 const {pier,wall,accent,tiles}=style;
 const a=r.a.frame(s),pt=h=>a.point(x+a.op*o,h);
 const round=['pearl','tile','brick','pink','collar','steel','bronze','oval'].includes(pier);
 const coat=pier==='green'?0x86a286:pier==='black'?0x424a48:pier==='brick'?0xb77657:
            pier==='steel'?0xc3c7c6:pier==='bronze'?0xada182:pier==='pink'?0xe0b5a5:
            pier==='tile'||pier==='pearl'||pier==='collar'?0xe4e3dc:wall;
 const mat=pier==='steel'||pier==='bronze'?M.brushed:pier==='brick'?M.brick:pier==='tile'?M.mosaic:
            pier==='stone'?M.limestone:pier==='pearl'||pier==='collar'||pier==='oval'?M.ceramic:tiles;
 const w=(pier==='brick'?1.27:pier==='oval'?.981:pier==='steel'?.797:.861)*scale;
 const band=(l,h,d,col,m)=>{
    if(round)r.b.pipe(pt(l),pt(h),w*.5+d,col,m,16,d>0);
    else r.box(s,x,(h+l)*.5,w+d*2,h-l,w*1.1+d*2,col,m,o)
 };
 band(base,top,0,coat,mat);
 band(base-.008,base+.162,.022,pier==='black'?metal:0x575853,M.brushed);
 band(top-(pier==='collar'?.356:.137),top+.004,.021,metal,M.brushed);
 if(!['brick','pink','green','steel','black','bronze'].includes(pier)){
    band(2.347,2.413,.013,pier==='tile'?green:accent,M.brushed);
    if(pier==='collar'||pier==='oval')band(3.542,3.563,.013,metal,M.brushed)
 }
}

// Model the second face of a shared platform at the two multi-track hubs.
// It is behind the platform, out of the opening path of both sets of leaves.
// The two through tracks at Sindorim flank a central island. Beyond
// each track the outer platform is separated by a row of concrete piers,
// a second track and its own screen. Both directions share one module.
export function outerRoad(r,s,e,side,o,style,id){
 const q=x=>-side*x,p=(s+e)/2;
 r.plane(s,e,q(3.09),q(11.523),-.385,0x625a51,M.tunnel,o);
 r.plane(s,e,q(3.35),q(11.524),5.89,style.soffit,M.tunnel,o,.79);
 r.plane(s,e,q(6.429),q(11.522),1.161,style.floor,style.paving,o,.91);
 r.plane(s,e,q(6.736),q(7.036),1.167,0xe9ac1f,M.tactile,o);
 r.wall(s,e,q(11.49),-.54,5.96,0xd3d4c7,M.squareTile,o);
 r.wall(s,e,q(6.42),-.39,1.16,0x756c60,M.concrete,o);
 r.slab(s,e,q(6.433),1.08,.19,.109,0xc38d30,M.curb,o);
 r.slab(s,e,q(6.555),3.697,.171,.667,0xe1e6de,M.fascia,o);
 r.slab(s,e,q(6.451),3.403,.053,.086,green,M.paint,o);
 r.slab(s,e,q(7.17),4.019,.229,.07,style.bulb,M.diffuser,o);
 r.plane(s,e,q(6.484),q(11.496),4.282,style.soffit,M.ceiling,o);
 r.slab(s,e,q(2.391),5.534,.677,.741,0x958f7c,M.tunnel,o);
 r.slab(s,e,q(2.364),-.114,.713,.492,0x837865,M.concrete,o);
 for(const rail of [3.911,5.413]){
    r.slab(s,e,q(rail),-.166,.121,.259,0x746054,M.metal,o);
    r.slab(s,e,q(rail),-.013,.086,.048,silver,M.rail,o)
 }
 const steps=Math.max(1,Math.ceil((e-s)/.642));
 for(let j=0;j<steps;j++)r.box(s+(j+.5)*(e-s)/steps,q(4.662),-.267,2.566,.171,.25,0xa09a87,M.tie,o);
 for(let j=0;j<3;j++){
    const f=s+(e-s)*j/3,t=s+(e-s)*(j+1)/3;
    r.box(f,q(6.573),2.274,.128,2.254,.101,dark,M.metal,o);
    r.wall(f,t,q(6.587),1.187,3.36,0x4c6767,M.glass,o);
    r.wall(f,t,q(6.562),2.147,2.222,0x99a69f,M.paint,o)
 }
 if(e-s>1.94){
    r.box(p,q(2.351),2.638,.562,5.349,.586,0xb2ad99,M.concrete,o);
    r.box(p,q(2.351),.52,.642,1.031,.676,0x807969,M.tunnel,o);
    r.box(p,q(2.351),5.101,.755,.341,.849,0x968e7f,M.tunnel,o);
    r.box(p,q(2.351),2.19,.564,.063,.59,metal,M.brushed,o);
    r.box(p,q(9.133),2.744,.873,3.187,.764,style.wall,M.smallTile,o);
    r.box(p,q(9.133),2.42,.881,.128,.779,green,M.paint,o);
    if(Math.floor(s/4)%4===0)r.side(p,q(6.452),3.725,2.995,.532,'name'+id,o,true,side>0)
 }
}

// A terminal end wall and a single accessible track distinguish the
// west-end shuttle at Kkachisan from a through station.
export function terminal(r,s,e,lo,hi,id,belongs){
 const st=r.a.data.stations[id];
 const wall=0xd3c994;
 r.wall(s,e,-1.976,-.597,5.94,wall,M.squareTile);
 r.slab(s,e,-1.949,2.473,.091,.203,0x467d9a,M.paint);
 r.slab(s,e,-1.915,2.659,.065,.044,green,M.paint);
 r.slab(s,e,-1.869,4.412,.225,.263,metal,M.brushed);
 r.slab(s,e,-1.827,4.256,.113,.052,0xfff6e1,M.diffuser);
 r.slab(s,e,-1.925,.139,.245,.928,0x787265,M.concrete);
 for(let at=lo+5;at<hi;at+=12){
    if(!belongs(at))continue;
    r.side(at,-1.867,2.783,3.151,.625,'green'+id,0,true,true);
    r.box(at,-1.933,2.782,.118,.689,3.216,metal,M.brushed);
    r.box(at+3,-1.906,2.949,.161,5.864,.439,0xa59e8b,M.squareTile)
 }
 const arrivals=st.s>0;
 const end=arrivals?hi+6.7:lo-6.7;
 if(!belongs(arrivals?hi-1:lo+1))return;
 const dir=arrivals?1:-1;
 r.box(end,-2.095,2.788,12.712,7.454,.65,0x756f68,M.tunnel);
 for(let j=0;j<5;j++)r.box(end-.424*dir,-2.31+1.154*j,2.826,.202,5.977,.257,0x9b9081,M.concrete);
 for(const h of [.72,1.68,4.128])r.box(end-.561*dir,.068,h,4.781,.146,.129,dark,M.brushed);
 r.box(end-.634*dir,.097,4.036,1.692,.097,.25,0xf8e8c7,M.diffuser);
 r.box(end-2.68*dir,0,.673,2.72,.296,.276,0x987448,M.brushed);
 r.face(end-2.837*dir,0,.677,2.7,.286,white,M.sign,r.tiles.fence);
 for(const x of [-.81,.81]){
    r.box(end-2.67*dir,x,.348,.349,.879,.417,0x585955,M.metal);
    r.box(end-2.433*dir,x,1.129,.126,1.072,.116,metal,M.metal);
    r.box(end-2.433*dir,x,1.709,.356,.363,.279,dark,M.metal);
    r.b.pipe(r.pos(end-2.578*dir,x,1.709),r.pos(end-2.623*dir,x,1.709),.102,0xff3222,M.light,17,true)
 }
}
export function backGates(r,s,e,side,o,style){
 const z=x=>x*side;
 r.slab(s,e,z(7.55),3.666,.21,.739,0xdfded5,M.fascia,o);
 r.slab(s,e,z(7.432),3.376,.036,.083,green,M.paint,o);
 r.slab(s,e,z(7.469),1.228,.181,.141,metal,M.brushed,o);
 r.slab(s,e,z(7.447),4.12,.132,.088,style.bulb,M.diffuser,o);
 for(let i=0;i<4;i++){
    const a=s+(e-s)*i/4,b=s+(e-s)*(i+1)/4;
    r.box(a,z(7.521),2.257,.124,2.135,.115,dark,3,o);
    r.wall(a,b,z(7.542),1.266,3.302,0x526a6f,M.glass,o);
    r.wall(a,b,z(7.536),2.153,2.262,0x85989a,M.paint,o)
 }
 r.plane(s,e,z(7.729),z(12.63),-.34,0x615e54,M.stone,o);
 r.plane(s,e,z(7.67),z(12.63),5.873,style.soffit,M.rib,o);
 for(const rail of [8.755,10.257]){
    r.slab(s,e,z(rail),-.175,.121,.271,0x71605b,M.metal,o);
    r.slab(s,e,z(rail),-.027,.081,.063,silver,M.rail,o)
 }
 if(style.id===211){
    r.slab(s,e,z(12.23),.33,.295,1.286,0xa49f91,1,o);
    r.slab(s,e,z(12.28),1.29,.083,.103,metal,3,o);
    r.box(s,z(12.191),2.91,.227,5.925,.208,style.accent,M.galvanized,o)
 }else{
    r.wall(s,e,z(12.251),-.471,6.012,0x989489,M.squareTile,o);
    r.slab(s,e,z(12.188),2.68,.132,.177,green,M.paint,o)
 }
}
export function rearWall(r,s,e,sign,o,style,daylight=false){
 const {wall,tiles,form,accent}=style;
 const x=sign(7.674);
 const trim=(h,w,c,m=M.paint)=>r.slab(s,e,sign(7.642),h,.103,w,c,m,o);
 if(daylight){
    r.wall(s,e,x,1.146,2.083,wall,tiles,o);
    r.wall(s,e,x,2.083,3.772,0xbacabf,M.glass,o);
    r.wall(s,e,x,3.772,4.48,wall,tiles,o);
    for(let j=0;j<4;j++)r.box(s+(e-s)*j/4,sign(7.615),2.927,.132,1.736,.064,metal,M.brushed,o);
    trim(2.045,.115,metal);trim(3.795,.104,metal)
 }else if(form==='split'){
    r.wall(s,e,x,1.146,2.474,0xb2b5b4,tiles,o);
    r.wall(s,e,x,2.474,4.48,wall,tiles,o);
    trim(2.471,.052,metal,M.brushed)
 }else{
    r.wall(s,e,x,1.146,4.482,wall,tiles,o);
    if(form==='brick'||form==='lime'){
       r.box(s,sign(7.65),2.704,.1,3.09,form==='lime'?.413:.668,accent,tiles,o)
    }
    const bold=['tile','campus','map','lime','curve','flute','brick'].includes(form);
    trim(2.54,bold?.184:.096,form==='curve'?0x395771:green);
    trim(2.548+(bold?.112:.075),.027,accent,M.brushed);
    if(form==='gallery'){
       r.slab(s,e,sign(7.543),1.472,.244,.606,0x3d4546,M.brushed,o);
       r.slab(s,e,sign(7.532),3.382,.237,.154,0x52554e,M.brushed,o)
    }
 }
 if(form==='curve'||form==='flute'){
    for(let j=0;j<6;j++){
       const a=j*Math.PI/12,b=(j+1)*Math.PI/12,h=3.53,w=6.862;
       r.wall(s,e,sign(w+.806*Math.cos(a)),h+.731*Math.sin(a),h+.731*Math.sin(b),
          form==='curve'?0xd4d6c3:wall,form==='curve'?M.ceiling:M.flute,o,1,null,sign(.806*(Math.cos(b)-Math.cos(a))))
    }
 }
}
// A through stair model with real risers, an upper opening, steel skirts and
// illuminated direction boards. Place it at a full bay clear of stopping marks.
export function stair(r,s,id,side,o,style){
 const k=r.a.frame(s),x=side*5.853;
 const at=(u,h,v)=>k.point(x+u+k.op*o,h,v);
 const box=(u,h,v,w,y,d,c,m=M.brushed)=>r.b.box(at(u,h,v),w,y,d,c,m,k.r,k.u,k.f);
 for(let i=0;i<16;i++){
    const y=1.23+i*.163,z=-2.29+i*.286;
    box(0,y,z,2.207,.17,.293,0x97928d,M.limestone);
    box(0,y+.083,z-.104,2.19,.019,.058,0x555858);
    if(i===0||i===15)box(0,y+.089,z-.021,2.19,.022,.046,0xd0a752)
 }
 for(const side of [-1,1]){
    const u=side*1.161;
    box(u,2.681,.075,.177,3.071,5.392,style.wall,style.tiles);
    box(u,1.234,.075,.19,.146,5.392,metal);
    r.b.pipe(at(u*.88,2.082,-2.45),at(u*.88,4.153,1.22),.043,silver,M.brushed,8);
    for(let j=0;j<4;j++)box(u*.939,2.07+.634*j,-2.45+j*1.1,.191,.053,.059,metal)
 }
 box(0,3.909,-2.613,2.53,.515,.146,dark);
 r.face(s-2.699,x,3.901,2.414,.418,white,M.display,r.tiles['exit'+id],o);
 box(0,2.681,2.72,2.491,3.044,.12,style.wall,style.tiles);
 box(0,1.186,-2.935,2.458,.041,.294,0xe6b123,M.tactile)
}
function curvedBay(r,s,e,side,style,accent){
 const a=side;
 r.wall(s,e,a*.863,1.163,2.793,style.wall,M.ceramic,.5);
 r.wall(s,e,a*.87,2.352,2.478,green,M.paint,.5);
 for(let j=0;j<8;j++){
    const z=j*Math.PI/16,w=(j+1)*Math.PI/16;
    const h=2.793+Math.sin(z)*1.482,y=2.793+Math.sin(w)*1.482;
    const x=2.341-Math.cos(z)*1.478,p=2.341-Math.cos(w)*1.478;
    r.wall(s,e,a*x,h,y,accent?style.accent:style.wall,M.ceramic,.5,1,null,a*(p-x))
 }
 if(accent)r.slab(s,e,a*.889,1.749,.082,1.167,style.accent,M.fascia,.5)
}
export function islandModule(r,s,j,id,style){
 if(style.form==='arch'){
    for(const side of [-1,1]){
       curvedBay(r,s,s+.655,side,style,true);
       curvedBay(r,s+.655,s+8.336,side,style,false);
       r.box(s+3.112,side*.911,2.5,.104,.662,3.443,green,M.paint,.5);
       r.side(s+3.112,side*.976,2.496,3.359,.565,'plate'+id,.5,true,side>0);
       r.box(s+6.298,side*.962,2.11,.248,1.888,1.971,metal,M.brushed,.5);
       r.side(s+6.298,side*1.096,2.131,1.867,1.73,'info',.5,true,side>0)
    }
    return true
 }
 if(style.form==='closet'||style.form==='lowline'&&j%4===0){
    r.box(s+2.146,0,2.692,2.309,3.07,5.211,style.wall,M.ceramic,.5);
    for(const side of [-1,1]){
       r.box(s+2.143,side*1.17,2.443,.032,.105,5.215,green,M.paint,.5);
       r.box(s+1.025,side*1.177,2.27,.055,2.189,1.464,0xadb4b4,M.brushed,.5);
       r.box(s+1.025,side*1.217,1.497,.034,.327,.977,0x606d6c,M.vent,.5);
       r.side(s+3.462,side*1.192,2.447,1.947,.434,'green'+id,.5,true,side>0)
    }
    return true
 }
 if(style.form==='kiosk'||style.form==='aqua'||style.form==='duct'){
    if(j%3===1){
       r.box(s+3.18,0,2.424,1.31,2.518,2.349,dark,M.brushed,.5);
       for(const q of [-1,1]){
          r.box(s+3.18,q*.66,2.425,.035,2.409,2.11,metal,M.metal,.5);
          r.side(s+3.18,q*.693,2.485,1.591,2.036,q>0?'local'+id:'poster'+(j+id)%6,.5,true,q>0)
       }
       r.box(s+3.18,0,3.738,1.344,.107,2.381,style.accent,M.brushed,.5);
       return true
    }
 }
 return false
}

// Upper wall and light channel, the most visible parts from a driver's eye.
export function headBand(r,s,e,q,o,style,ext){
 const {form,accent,wall,bulb}=style;
 const h=ext?(form==='shelter'?4.143:form==='hall'?4.44:form==='twin'?4.73:4.63):form==='atrium'?6.9:5.895;
 const duct=form==='duct',split=['silver','split','lowline','panel','map','square'].includes(form);
 const finish=split?M.fascia:form==='flute'?M.flute:form==='tile'||form==='city'?style.tiles:M.rib;
 if(duct){
    for(let j=0;j<4;j++){
       const w=.08+j*.024;
       r.b.pipe(r.pos(s,2.086*q,4.416+j*.307,o),r.pos(e,2.086*q,4.416+j*.307,o),w,metal,M.brushed,8)
    }
    r.wall(s,e,q*2.252,3.96,h,0x737577,M.vent,o);
    r.slab(s,e,q*1.936,5.441,.356,.158,0x666665,M.brushed,o)
 }else if(split){
    r.wall(s,e,q*1.997,3.961,h,tint(wall,.907),M.fascia,o);
    r.slab(s,e,q*1.974,4.333,.123,.336,accent,M.brushed,o);
    r.slab(s,e,q*1.944,4.534,.108,.056,metal,M.metal,o);
    if(form==='lowline'||form==='silver')r.slab(s,e,q*1.971,5.023,.126,.825,accent,M.vent,o)
 }else{
    r.wall(s,e,q*1.997,3.954,h,accent,finish,o);
    if(!ext){
       r.slab(s,e,2.007*q,h-.117,.155,.228,tint(accent,.75),M.brushed,o);
       if(['gallery','rose','arch','sport','curve','lime'].includes(form)){
          r.slab(s,e,1.974*q,4.251,.112,.036,silver,M.brushed,o);
          r.slab(s,e,1.969*q,4.193,.077,.041,tint(bulb,.89),M.diffuser,o)
       }
    }
 }
}
export function atrium(r,s,e,side,o){
 const x=side*6.831;
 r.slab(s,e,x,5.862,1.722,3.447,0xdadad2,M.ceramic,o);
 r.slab(s,e,side*5.937,5.841,.225,.296,0x9abfb2,M.fascia,o);
 for(const y of [4.644,5.413,6.603])r.slab(s,e,side*5.933,y,.237,.103,0x88ab99,M.fascia,o);
 r.wall(s,e,side*1.962,4.062,5.317,0xbac6cc,M.glass,o);
 r.plane(s,e,side*1.916,side*6.36,7.162,0xe3dfd0,M.ceiling,o);
 r.slab(s,e,side*4.318,7.026,1.49,.137,0xfffdec,M.skylight,o)
}


// Passenger sightlines through the first set of leaves. Keep fittings close
// to the back wall, leaving the marked waiting aisle and the stair bay clear.
export function platformBackdrop(r,s,id,profile,ext,hub,car){
 const {bay,form,seat}=profile;
 const label=bay==='label';
 const window=bay==='window';
 const cabinet=bay==='cabinet'&&car%3===0;
 const graphic=bay==='graphic'&&car%2===0;
 const transfer=bay==='transfer'&&car%2===0;
 const chart=bay==='map'||bay==='graphic'&&car%2===1;
 const overhead=ext?canopyFor(profile)[0]-.23:form==='atrium'?7.13:4.265;
 // Green perimeter rail and enamel inset on tiled walls. At open-air
 // stations the same board sits on a pair of uprights at the window.
 if(label){
    const x=ext?7.226:7.388,y=profile.id===214?2.51:ext?2.842:2.522;
    r.box(s,x+.07,y,.166,.653,2.777,dark,M.brushed);
    r.box(s,x-.024,y,.04,.625,2.746,green,M.paint);
    r.side(s,x-.052,y,2.692,.587,'plate'+id);
    for(const d of [-1,1]){
       const edge=s+1.16*d;
       if(ext||form==='campus'){
          r.box(edge,x+.084,2.23,.073,2.117,.06,metal,M.brushed);
          r.box(edge,x+.084,1.21,.231,.099,.251,silver,M.brushed)
       }
       r.box(edge,x+.19,y,.181,.27,.121,metal,M.brushed)
    }
 }else{
    const x=ext?6.737:6.33,h=ext?3.554:3.61;
    const width=window?3.19:3.711,rail=window?green:dark;
    r.box(s,x,h,.144,.743,width+.127,rail,M.brushed);
    r.box(s,x-.079,h,.025,.691,width+.056,window?silver:metal,M.brushed);
    r.side(s,x-.101,h,width,.652,'name'+id);
    for(const d of [-1,1]){
       const a=s+width*.391*d;
       r.box(a,x,(overhead+h+.306)*.5,.057,overhead-h-.306,.053,metal,M.brushed);
       r.box(a,x,overhead-.033,.183,.063,.192,dark,M.brushed);
       r.box(a,x,h+.401,.147,.078,.174,silver,M.metal);
       r.box(s+(width*.5+.039)*d,x-.078,h,.033,.565,.02,metal,M.brushed)
    }
 }
 if(hub)return;
 const frame=(at,x,y,w,h,tag)=>{
    r.box(at,x,y,.148,h+.112,w+.112,dark,M.brushed);
    r.box(at,x-.075,y,.024,h+.048,w+.048,metal,M.metal);
    r.side(at,x-.097,y,w,h,tag)
 };
 if(transfer){
    // Lightbox in Korean and English, temperature matched to the ceiling.
    frame(s,7.339,2.519,2.981,.448,'exit'+id);
    for(const q of [-1,1])r.box(s+q*1.083,7.524,2.506,.298,.183,.108,metal,M.brushed);
    r.plane(s-.177,s+.177,2.426,6.935,1.168,0xe9b23e,M.tactile)
 }else if(chart){
    frame(s,7.32,2.473,2.913,1.028,'guide');
    r.box(s,7.535,2.477,.319,.883,2.717,dark,M.brushed)
 }else if(graphic){
    frame(s-.653,7.296,2.298,1.212,1.573,'local'+id);
    frame(s+.684,7.296,2.298,1.212,1.573,'poster'+(profile.id+car)%6);
    r.box(s,7.497,2.297,.282,1.701,2.767,0x4c5151,M.brushed);
    r.box(s,7.27,3.181,.167,.043,2.769,profile.bulb,M.diffuser);
    return
 }else if(cabinet){
    r.box(s,7.387,2.313,.446,2.283,2.472,0x70777b,M.brushed);
    for(const q of [-1,1]){
       const a=s+.608*q;
       r.box(a,7.145,2.306,.044,2.214,1.186,profile.wall,M.fascia);
       r.box(a,7.116,1.451,.034,.287,.966,0x858883,M.vent);
       r.box(s+.125*q,7.086,2.218,.081,.234,.046,metal,M.brushed)
    }
    r.side(s-.609,7.11,2.705,.477,.293,'warn',0,false);
    return
 }
 if(chart||transfer||form==='atrium'||window&&[210,213,237,2112].includes(profile.id))return;
 const wooded=profile.id===240;
 const count=wooded||profile.id===214||profile.id===215?5:profile.id===232?3:4;
 const rail=ext?metal:silver;
 for(let j=0;j<count;j++){
    const p=s+(j-(count-1)/2)*.467;
    r.box(p,6.846,1.661,.518,.082,.442,seat,wooded?M.paint:M.brushed);
    r.box(p,7.081,1.912,.082,.471,.442,seat,M.brushed);
    r.box(p,6.846,1.606,.504,.047,.447,rail,M.brushed);
    if(wooded)for(const dy of [1.818,1.947,2.076])r.box(p,7.037,dy,.036,.08,.435,0xa67250,M.paint)
 }
 for(const q of [-1,1]){
    const p=s+(count-1)*.217*q;
    r.box(p,6.849,1.385,.083,.441,.089,metal,M.brushed);
    r.box(p,6.849,1.194,.471,.068,.103,dark,M.brushed);
    r.box(p+.25*q,6.973,1.777,.063,.324,.046,silver,M.brushed);
    r.box(p+.25*q,6.789,1.923,.344,.073,.049,metal,M.brushed)
 }
}
