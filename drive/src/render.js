import {mat4,vec3,vec4} from 'gl-matrix';
import {clamp,smooth} from './sim.js';
import {seasons,seoulLight} from './daylight.js';
import {alignment,landscapePlan,sub,vadd,side,up,forward,unit,cross,rand,deg} from './path.js';
import {model,Builder,M,frustum} from './mesh.js';
import {automobile,metropolis,districtTraffic,prepareDistrict,plantingClearance} from './city.js';
import {bridgeTraffic} from './river-roads.js';
import {driver,pivot,panelKey} from './cab.js';
import {wallAtlas} from './wall-atlas.js';
import {passengerFlow} from './passengers.js';
import {passengerModels} from './rider-mesh.js';
import {saloon,firstCarDoors,carEnds,leafPlane} from './saloon.js';
import {doorOffset,doorOffsets,doorCentre,carPitch,eyeSetback,screenLeaf} from './consist.js';
import {passingConsist,destinationBoards} from './encounter.js';
import {carCount,riverSpan,doorSide} from './services.js';
import {prepareSection,SECTION,movingDoors,ballast} from './rail.js';
import {ties,routeField} from './track.js';
import {signAtlas,dashPainter} from './labels.js';
import {frameSize,shaders,texture,maps,field,target,depthTarget,unit as bind} from './gl.js';
import {mobileFrameSize,uploadImage} from './graphics.js';
import sceneV from '../glsl/scene.vert';
import sceneSource from '../glsl/scene.frag';
import riverSource from '../glsl/river.frag';
import facadeSource from '../glsl/facade.frag';
import lighting from '../glsl/lighting.frag';
import stationSource from '../glsl/station.frag';
import saloonSource from '../glsl/saloon.frag';
import concreteSource from '../glsl/concrete.frag';
import atmosphere from '../glsl/haze.frag';
const sceneF=sceneSource.replace('#include <atmosphere>',atmosphere).replace('#include <river>',riverSource).replace('#include <facade>',facadeSource)
    .replace('#include <lighting>',lighting).replace('#include <station>',stationSource)
    .replace('#include <concrete>',concreteSource).replace('#include <saloon>',saloonSource);
import depthF from '../glsl/depth.frag';
import fsV from '../glsl/tri.vert';
import snowV from '../glsl/snow.vert';
import snowF from '../glsl/snow.frag';
import skySource from '../glsl/sky.frag';
const skyF=skySource.replace('#include <atmosphere>',atmosphere);
import cabV from '../glsl/cab.vert';
import cabF from '../glsl/cab.frag';
import insetF from '../glsl/door-camera.frag';
import finishF from '../glsl/finish.frag';
import bloomF from '../glsl/bloom.frag';
import ambientF from '../glsl/ambient.frag';
const ID=mat4.create(),cos=Math.cos,sin=Math.sin;
const SUN=[sin(34.5*deg)*cos(9.35*deg),sin(9.35*deg),-cos(34.5*deg)*cos(9.35*deg)];
function viewMatrix(eye,f,u,proj){
 const look=mat4.lookAt(mat4.create(),eye,vadd(eye,f),u);
 return mat4.multiply(mat4.create(),proj,look)
}
function basis(x,y,z,p){
 return new Float32Array([x[0],x[1],x[2],0,y[0],y[1],y[2],0,z[0],z[1],z[2],0,p[0],p[1],p[2],1])
}
function planeMirror(VP,eye,axis,origin){
 const plane=mat4.create(),d=vec3.dot(axis,origin);
 for(let i=0;i<3;i++){
   for(let j=0;j<3;j++)plane[4*i+j]-=2*axis[i]*axis[j];
   plane[i+12]=2*d*axis[i]
 }
 const reflectedEye=vadd(eye,axis,2*(d-vec3.dot(axis,eye))).slice(0,3);
 return {VP:mat4.multiply(mat4.create(),VP,plane),eye:reflectedEye}
}
// World positions of both marker lights follow the oncoming EMU. Use the
// same depth interval as scene geometry for the lens occlusion test.
function markerLight(worldToClip,body,x,half,eye){
  const q=vec4.fromValues(x,.013,1.552,1);
  vec4.transformMat4(q,q,body);
  for(let i=0;i<3;i++)q[i]-=eye[i];
  vec4.transformMat4(q,q,worldToClip);
  const d=q[3];
  if(d<1.35||d>319||Math.abs(q[0])>d||Math.abs(q[1])>d)return [0,0,0,0];
  return [.5+.5*q[0]/d,.5+.5*q[1]/d,.55+.45*q[2]/d,.038/(half*d)]
}
function cameras(aspect,yaw,pitch,roll,pose,opt,shake){
 const {f,r,u,p}=pose;
 const yAng=yaw*deg,h=pitch*deg;
 const V=[sin(yAng)*cos(h),sin(h),-cos(yAng)*cos(h)];
 const R=unit(cross(V,up)),U=cross(R,V);
 const rx=unit(vadd(R,U,roll)),uy=unit(cross(rx,V));
 const world=([x,y,z])=>[x*r[0]+y*u[0]-z*f[0],y*u[1]-z*f[1],x*r[2]+y*u[2]-z*f[2]];
 const v=world(V),root=world(rx),vert=world(uy);
 const eye=pose.point(.019+shake[0],2.65+shake[1],opt.offset||0).slice(0,3);
 const a=opt.half,optical=[a*aspect,a];
 const proj=mat4.perspective(mat4.create(),2*Math.atan(a),aspect,.18,18500);
 // Keep the world matrix for culling and planar captures. At the west
 // end of the network a world-space clip transform lost more depth
 // precision than the separation of two station sign faces.
 const localVP=viewMatrix([0,0,0],v,vert,proj);
 const VP=viewMatrix(eye,v,vert,proj);
 const cabProj=mat4.perspective(mat4.create(),2*Math.atan(a),aspect,.012,5.2);
 const cabVP=viewMatrix([0,0,0],V,uy,cabProj);
 const dot=vec3.dot(SUN,v);
 const sunScreen=dot<0?[-8,-8]:[.5+.5*vec3.dot(SUN,root)/(dot*optical[0]),.5+.5*vec3.dot(SUN,vert)/(dot*optical[1])];
 return {eye,VP,localVP,cabVP,V,rx,uy,v,root,vert,aperture:optical,sunScreen}
}
const carTypes=[0xaaa8a3,0x242930,0xd3d4d3,0x59636f];
function passengers(path){
 const items=[];
 for(let id=0;id<path.data.stations.length;id++){
   const station=path.data.stations[id],edge=doorSide(station),seed=station.id;
   const group=seed>=214&&seed<=218?seed-214:seed%5;
   let random=rand(1952+(path.data.outside?seed:id));
   for(let side of [-1,1]){
     for(let bay=4*carCount(path.data)-1;bay>=0;bay--){
       let n=random()<[.59,.68,.924,.65,.71][group]?1:0;
       if(n&&random()<.296)n++;
       if(group===2&&n===2)n++;
       // The four passenger-car doors use the same animated queue in
       // both cab and saloon views, including after the train sets off.
       if(side===1&&bay<4)continue;
       for(let j=0;j<n;j++){
         const s=doorCentre(station,bay,side,path.data.lead)+
             (j===1?-1:1)*(random(.754,1.308)+(j===2?.72:0));
         const fr=path.pose(s),x=(side===1?0:fr.op)+side*edge*(random(2.83,3.711)+j*.422);
         const kind=(bay*7+seed+j*4+(side>0?0:6))%15;
         const scale=random(.963,1.032);
         const t=basis(fr.r,fr.u,fr.f.map(x=>-x),fr.point(x,1.165));
         mat4.rotateY(t,t,-side*edge*Math.PI/2+random(-.63,.63));
         mat4.scale(t,t,[scale,scale,scale]);
         items.push({id,s,x,kind,t,body:[kind,random(.88,1.016),0,random(.91,1)]})
       }
     }
   }
 }
 return items
}
function shadowMatrix(k){
 const at=k.point(-.97,.89,30.5),eye=vadd(at,SUN,147);
 const proj=mat4.ortho(mat4.create(),-49,49,-32,32,2,300);
 const vp=viewMatrix(eye,SUN.map(a=>-a),up,proj);
 // Snap the projected origin to texels so the sun shadow does not swim.
 for(let i of [12,13])vp[i]=Math.round(vp[i]*1024)/1024;
 return vp
}
function platformLight(k,edge){
 const at=k.point(edge*4.539,1.175,4.72),lamp=k.point(edge*2.29,8.45,2.17);
 return viewMatrix(lamp,unit(sub(at,lamp)),k.f,mat4.ortho(mat4.create(),-5.21,5.21,-14.,14.,.18,12.))
}
function skylineLight(at=[167,78,-1306]){
 const proj=mat4.ortho(mat4.create(),-1840,1840,-518,904,15,7040);
 return viewMatrix(vadd(at,SUN,3540),SUN.map(a=>-a),up,proj)
}
export async function createRenderer(g,route,data,opt,scenicRoute,monitor,progress,check){
 const {canvas}=g,profile=opt.graphics,{mobile,safe,atlasScale}=profile;
 const pause=async p=>{
    progress(p);
    await new Promise(resolve=>setTimeout(resolve,0));
    check()
 };
 let path=alignment(route);
 const horizon=()=>Math.min(path.end+1632,route.start+route.ds*(route.path.length-4));
 const lastSection=()=>Math.floor(horizon()/SECTION)-1;
 // Grow the horizon by at most one extra section at each boundary.
 // Avoid building 23 distant meshes in the first frame near an exit.
 const ahead=safe?16:mobile?26:33;
 const endSection=i=>Math.min(lastSection(),i+ahead-clamp(Math.floor((path.depth(i*SECTION)-553)/SECTION),0,ahead-10));
 const maxTex=g.getParameter(g.MAX_TEXTURE_SIZE),samp=g.getParameter(g.MAX_SAMPLES);
 const maxEdge=Math.min(maxTex,g.getParameter(g.MAX_RENDERBUFFER_SIZE),...g.getParameter(g.MAX_VIEWPORT_DIMS));
 await pause(0);
 const programs=await shaders(g,{
    inset:[fsV,insetF],geo:[sceneV,sceneF],shadow:[sceneV,depthF],
    flurries:[snowV,snowF],sky:[fsV,skyF],cab:[cabV,cabF],
    bloom:[fsV,bloomF],grade:[fsV,finishF],...mobile?{}:{ambient:[fsV,ambientF]}
 },check);
 await pause(.15);
 const {geo,shadow,sky,cab,bloom,grade,ambient}=programs;
 const photo=(slot,name,options)=>uploadImage(data[name],name,profile,image=>{
   check();return texture(g,slot,image,options)
 });
 function print(slot,sheet){
   try{return texture(g,slot,sheet,{aniso:8})}
   finally{sheet.width=sheet.height=0}
 }
 await photo(0,'sky',{clamp:false});
 await maps(g,1,data,'map',8,profile,check,p=>progress(.18+.12*p));
 await pause(.3);
 const signs=signAtlas(route,atlasScale);
 let tiles=signs.tiles,atlasTex=print(2,signs.canvas);
 await photo(3,'park');
 // Tier 0 never draws dynamic or platform shadows. Keep the required
 // sampler types bound without reserving full-size unused depth maps.
 const surfaceShadow=depthTarget(g,mobile?1:Math.min(maxTex,2048));bind(g,4,surfaceShadow.map);
 const areaShadow=depthTarget(g,mobile?1:1024,false);
 await photo(5,'instruments',{aniso:4});
 const nightDesk=await photo(6,'instruments-night',{aniso:4});
 let prints=null;
 field(g,8,384,384,data.waves);
 const radiance=field(g,11,640,288,data.irradiance);
 const dash=dashPainter();let meterTex;
 const driverCab=model(g,data.cab),desk=driver(g);
 let room=saloon(g,tiles);
 const lead=model(g,data.train,3),coach=model(g,data.coach);
 let people=passengers(path);
 function makeFeet(){
   const feet=new Builder();
   for(const person of people){
      const p=path.pose(person.s);
      feet.card(p.point(person.x,1.171),1.494,1.151,p.r,p.f,0,M.contact)
   }
   return feet.upload(g,80)
 }
 let footprints=makeFeet();
 const disk=new Builder();disk.card([0,.012,0],1.452,1.169,side,forward,0,M.contact);
 const footprint=disk.upload(g);
 await pause(.54);
 await maps(g,5,data,'outfit',15,profile,check,p=>progress(.54+.12*p));
 const cast=passengerModels(g,data);
 const moving=carTypes.map((c,i)=>automobile(c,i===3).upload(g));
 const traffic=mobile?null:districtTraffic(data.city.roads,false,data.city.bankRoads);
 const stones=mobile?null:ballast().upload(g);
 let drawTies=ties(g,path),alignmentField=routeField(g,path);
 await pause(.7);
 const cladding=mobile?null:new Builder(1195000);
 const {waterfront,clear}=landscapePlan(scenicRoute,data.network.services);
 const canPlant=plantingClearance(clear,data.city.roads,data.districts.areas);
 const blocks=metropolis(waterfront,data.city,cladding,data.districts.areas[0].sites,clear,canPlant,mobile).upload(g,208);
 const trim=cladding?.upload(g,113);
 await pause(.92);
 // Each portion of the line keeps a sun depth atlas centred on nearby
 // buildings. Re-bake only after crossing a district or leaving the atlas.
 const districts=[];
 let skylineVP,atlasAt,atlasKey;
 const skyline=depthTarget(g,Math.min(maxTex,safe?512:mobile?768:opt.quality>0?3072:1024));
 const jobs=[];
 function buildTown(region){
    return prepareDistrict(g,data.districts.areas[region],clear,canPlant,mobile)
 }
 function stream(region,now=false){
    if(districts[region])return;
    if(mobile){
       const other=1-region;
       jobs[other]?.return();jobs[other]=null;
       if(districts[other]){
          districts[other].base.free();districts[other].near.free();
          delete districts[other]
       }
    }
    const job=jobs[region]??=buildTown(region);
    const deadline=performance.now()+2.14;
    do{
       const x=job.next();
       if(x.done){
          districts[region]=x.value;jobs[region]=null;
          return
       }
    }while(now||performance.now()<deadline)
 }
 function townAt(eye,s,show){
    const region=eye[0]>9000?1:0;
    const expanded=show&&(region||eye[2]>-2330);
    if(expanded)stream(region,true);
    if(route.outside&&!show){
       const exit=path.portals.find(p=>p.direction<0&&p.s>s&&p.s-s<2900);
       if(exit)stream(path.at(exit.s)[0]>9000?1:0)
    }
    const extra=expanded?districts[region]:null;
    const jamb=!region&&eye[2]<3750;
    const city=(test,detail=null)=>(jamb?blocks.draw(false,test)+(trim&&detail?trim.draw(false,detail):0):0)
         +(extra?extra.base.draw(false,test)+(detail?extra.near.draw(false,detail):0):0);
    const key=(extra?region+1:0)+(jamb?4:0);
    if(!skylineVP||show&&(atlasKey!==key||extra&&Math.hypot(eye[0]-atlasAt[0],eye[2]-atlasAt[2])>802)){
       atlasAt=extra?[eye[0],78,eye[2]]:[167,78,-1306];
       atlasKey=key;skylineVP=skylineLight(atlasAt);
       bind(g,12,alignmentField);g.depthMask(true);
       skyline.bind();g.enable(g.DEPTH_TEST);g.enable(g.POLYGON_OFFSET_FILL);g.polygonOffset(1.25,1.7);
       shadow.use({VP:skylineVP,lightVP:skylineVP,routeTex:12,park:3,mode:0,transform:ID,clockSec:0});
       city(frustum(skylineVP));
       g.disable(g.POLYGON_OFFSET_FILL);g.bindFramebuffer(g.FRAMEBUFFER,null);
    }
    return {city,extra}
 }
 let painted=0;
 // Platform door sets only move when their own station is in range.
 // A full loop has 44 stops, but at most two are visible together.
 const doors=new Map();
 const parts=new Map(),upcoming=new Map(),boardCache=new Map();
 function boardsFor(train){
    const id=train.number;
    if(!boardCache.has(id)){
       if(boardCache.size>7){
          const oldest=boardCache.keys().next().value;
          boardCache.get(oldest).free();boardCache.delete(oldest)
       }
       boardCache.set(id,destinationBoards(tiles,train).upload(g))
    }
    return boardCache.get(id)
 }
 let primary=null,lastSize='',prevS=-1,lastWater=null;
 const emptyVAO=g.createVertexArray();
 const rect=()=>{g.bindVertexArray(emptyVAO);g.drawArrays(g.TRIANGLES,0,3)};
 // Course changes keep the renderer, global assets and soundtrack alive.
 function changeRoute(next){
   if(next===route)return;
   const labels=signAtlas(next,atlasScale);
   for(const job of jobs)job?.return();jobs.length=0;
   for(const x of parts.values())x.mesh.free();
   for(const x of upcoming.values())x.mesh?.free();
   for(const x of boardCache.values())x.free();
   parts.clear();upcoming.clear();boardCache.clear();
   drawTies.free();footprints.free();
   for(const geom of [...doors.values(),room.pocket,...room.leaves])geom.free();
   doors.clear();
   if(prints){g.deleteTexture(prints);prints=null}
   g.deleteTexture(atlasTex);g.deleteTexture(alignmentField);
   route=next;path=alignment(next);tiles=labels.tiles;
   atlasTex=print(2,labels.canvas);
   room=saloon(g,tiles);
   people=passengers(path);footprints=makeFeet();
   drawTies=ties(g,path);alignmentField=routeField(g,path);
   lastWater=null;prevS=-1
 }
 function buffers(w,h,quality,inset=false){
   const samples=quality<=0?0:Math.min(4,samp);
   const scaled=(ratio,depth=false)=>target(g,Math.max(1,Math.ceil(w*ratio)),Math.max(1,Math.ceil(h*ratio)),depth);
   return {
      fb:target(g,w,h,true,samples),blur1:scaled(.25),blur2:scaled(.25),ao:scaled(quality?.57:0),
      reflection:scaled(inset||!quality?0:quality===2?.59:.394,true),
      platformMirror:scaled([0,.295,.442][quality],true),screenMirror:scaled([0,.268,.414][quality],true),
      output:inset?target(g,w,h):null
   }
 }
 function free(set){
   if(set)for(const buffer of Object.values(set))buffer?.free()
 }
 function resize(){
   const sizeFor=mobile?mobileFrameSize:frameSize;
   const [w,h,quality]=sizeFor(canvas.clientWidth,canvas.clientHeight,window.devicePixelRatio,maxEdge,opt.quality,opt.scale,safe);
   const size=w+'x'+h+'q'+quality;
   if(size===lastSize)return quality;
   free(primary);primary=null;
   if(canvas.width!==w)canvas.width=w;
   if(canvas.height!==h)canvas.height=h;
   primary=buffers(w,h,quality);lastSize=size;
   lastWater=null;
   g.bindFramebuffer(g.FRAMEBUFFER,null);
   return quality
 }
 function section(i,hi,advanceOnly=false){
    let v=parts.get(i);
    if(v&&(v.hi===hi||v.hi))return v;
    let pending=upcoming.get(i);
    if(!pending||hi&&!pending.hi){
       pending?.mesh?.free();
       pending={i,hi,steps:prepareSection(path,tiles,i*SECTION,hi)};
       upcoming.set(i,pending)
    }
    // One generation step or GPU upload per frame when looking ahead.
    // Seek and reset can exhaust a pending generator immediately.
    while(!pending.mesh){
       if(pending.geo){
          pending.mesh=pending.geo.upload(g,-1);
          pending.geo=null;pending.steps=null;
       }else{
          const stage=pending.steps.next();
          if(stage.done)pending.geo=stage.value
       }
       if(advanceOnly)return
    }
    if(advanceOnly)return;
    upcoming.delete(i);
    if(v)v.mesh.free();
    v={i,hi:pending.hi,mesh:pending.mesh};
    parts.set(i,v);return v
 }
 const makeParts=(s,pan)=>{
   const i=Math.floor(s/SECTION);
   const start=Math.max(-5,i-(pan?3:1)),end=endSection(i);
   for(const [id,x] of parts)if(id<start-2||id>end+3){x.mesh.free();parts.delete(id)}
   const visible=[],level=i+(mobile||opt.quality===0?1:3);
   for(let j=start;j<=end;j++){
      const entry=section(j,j<=level);
      if(j<i-1&&!pan)continue;
      visible.push(entry)
   }
   const nextEnd=endSection(i+1);
   for(const [j,p] of upcoming){
      if(j!==level+1&&(j<=end||j>nextEnd)){p.mesh?.free();upcoming.delete(j)}
   }
   // Spread work for near detail and the distant horizon across different
   // halves of this 48 m section. Camera-only pans reuse the same jobs.
   if(s-i*SECTION<SECTION*.5)section(level+1,true,true);
   else for(let j=end+1;j<=nextEnd;j++){
      if(parts.has(j)||upcoming.get(j)?.mesh)continue;
      section(j,false,true);break
   }
   return visible
 };
 // Generate the first blocks over successive frames so a progress display remains responsive.
 async function warmup(s,cb){
    resize();
    const i=Math.floor(s/SECTION);
    const end=endSection(i);
    for(let j=i-1;j<=end;j++){
       section(j,j<=i+(mobile?1:3));
       if((j-i)%(mobile?3:6)===0){
          cb(.7*(j-i)/(end-i+1));await new Promise(r=>setTimeout(r,0));check()
       }
    }
    // The initial view used to exhaust the entire district generator
    // in the first draw call, while the loader already reported 100%.
    const eye=path.at(s),region=eye[0]>9000?1:0;
    if(path.depth(s)<66&&(region||eye[2]>-2330)){
       let pass=0;
       while(!districts[region]){
          stream(region);
          cb(.7+.29*(1-1/(++pass)));
          await new Promise(r=>setTimeout(r,0));check()
       }
    }
    cb(1)
 }
 // Use a small independent set of render targets. The cab and saloon
 // share route meshes, lights and the same simulation tick, never cameras.
 let inset=null,insetQuality=-1,lastStop=null,lastFrame=-Infinity,lastOpen=-1,deskVP;
 function switchAt(x,y){
   return panelKey(deskVP,2*x/canvas.clientWidth-1,1-2*y/canvas.clientHeight)
 }
 function draw(sim,now=performance.now()){
    const quality=resize(),panel=monitor?.(now);
    if(!panel)lastStop=null;
    if(panel?.live){
       const q=Math.min(quality,1);
       const w=Math.min(864,Math.ceil(panel.width*canvas.width/panel.screenW/16)*16),h=w*9/16;
       if(!inset||insetQuality!==q||inset.fb.w!==w){
          free(inset);inset=buffers(w,h,q,true);insetQuality=q;lastStop=null
       }
       const moving=sim.open!==lastOpen||sim.state==='aligned';
       const endpoint=sim.open!==lastOpen&&(sim.open===0||sim.open===1);
       if(lastStop!==sim.target||endpoint||now-lastFrame>=(moving?30:125)){
          renderView(sim,q,inset,{...opt,view:3,looking:true,yaw:0,pitch:0,zoom:1});
          lastFrame=now;lastStop=sim.target;lastOpen=sim.open
       }
    }
    renderView(sim,quality,primary,opt);
    if(!panel||!lastStop||!panel.alpha)return;
    const sx=canvas.width/panel.screenW,sy=canvas.height/panel.screenH;
    const x=Math.round(panel.left*sx),y=Math.round(panel.top*sy);
    const w=Math.round((panel.left+panel.width)*sx)-x,h=Math.round((panel.top+panel.height)*sy)-y;
    g.viewport(x,canvas.height-y-h,w,h);
    bind(g,9,inset.output.tx);
    g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
    programs.inset.use({img:9,alpha:panel.alpha,size:[w,h],radius:panel.radius*sx});rect();
    g.disable(g.BLEND);g.viewport(0,0,canvas.width,canvas.height)
 }
 function renderView(sim,quality,targets,opt){
    const {fb,blur1,blur2,ao,reflection,platformMirror,screenMirror,output}=targets;
    const throughDoor=opt.view===3;
    const cabin=throughDoor&&!opt.looking;
    if(throughDoor){
       if(!prints)prints=print(6,wallAtlas(route,safe?.5:mobile?.75:1));
       else bind(g,6,prints)
    }else bind(g,6,nightDesk);
    const viewing=doorSide(sim.target);
    const {v,elapsed}=sim,ts=sim.elapsed+opt.idle;
    const s=throughDoor?sim.doorwayS:sim.s;
    // Keep the shell rigid between bogies and register the first leaf to
    // the platform. The view, seats and all door pairs use the same frame.
    const k=throughDoor?path.pose(s-doorOffset-firstCarDoors[3]/2,7.2):path.pose(s,7.7);
    if(throughDoor){
       const nose=path.at(s-doorOffset);
       for(let i=0;i<4;i++)k.p[i]=nose[i]
    }
    const current=k;
    const aspect=fb.w/fb.h,portrait=aspect<1.1;
    const cameraMode=opt.view,openView=cameraMode===1;
    const preset=cameraMode===0?opt.framing:0;
    const tilt=preset===1?2.63:preset===2?4.77:0;
    const lens=preset===1?1.116:preset===2?1.227:1;
    const speedSway=opt.shake?smooth(0.,17.,v):0;
    const sway=sin(s*.148)*.54+sin(s*.05021)*.57+sin(s*1.65)*.062;
    const yaw=(cabin?180:throughDoor?90*viewing:0)+opt.yaw+speedSway*.087*sway;
    const pitch=(openView?-2.21:cameraMode===2?-12.02:cabin?-6.5:throughDoor?-7.08:-4.85+tilt)+opt.pitch+speedSway*(sin(s*.386)*.042+sin(s*1.149)*.017)+sim.aSmooth*.126;
    const lineAngle=path.pose(s+8).f,curve=vec3.dot(lineAngle,current.r);
    const roll=speedSway*(-curve*.272+.00136*sway);
    const half=(cabin?Math.max(.48,Math.min(1.05,.989/aspect)):throughDoor?Math.max(.474,Math.min(.89,.904/aspect)):portrait?.64:Math.max(.435,Math.min(.544,(cameraMode===0?.847:.811)/aspect)))*opt.zoom*lens;
    const offset=cabin?-(opt.walk?.x??-.09):0;
    const lateral=cabin?opt.walk?.z??0:throughDoor?.019-.713*viewing:0;
    const cam=cameras(aspect,yaw,pitch,roll,k,{half,offset},[sway*.009*speedSway+lateral-.019,sin(s*.15)*.004*speedSway]);
    const {eye,VP,cabVP,aperture}=cam;
    if(!output)deskVP=throughDoor||openView?null:cabVP;
    // The fixed side lens sees only the immediate platform. Don't advance
    // or evict any of the driver's streaming jobs for this second pass.
    const visible=output?[-2,-1,0,1].map(d=>section(Math.floor(s/SECTION)+d,true)):makeParts(s,Math.abs(yaw)>40);
    const depth=path.depth(s),sunMap=shadowMatrix(k),inside=smooth(-5,12,depth),station=path.fadeStation(s);
    const skyTime=opt.koreaTime?seoulLight(Date.now()):null;
    const daylight=skyTime?.dayLight??1,twilight=skyTime?.twilight??0;
    const season=seasons.indexOf(opt.season);
    const dark=Math.max(smooth(-48,9,depth),(1-daylight)*.96),solar=quality>0&&depth<37;
    const local=route.stations.find(o=>Math.abs(s-o.s+route.lead)<o.length*.5+39);
    const edge=local?doorSide(local):1;
    // Keep above-ground scenery out of the underground volume, including
    // station boxes deeper than surface roads near Hapjeong and Yongdu.
    const gate=path.portals.reduce((best,x)=>!best||Math.abs(x.s-s)<Math.abs(best.s-s)?x:best,null);
    const threshold=gate&&Math.abs(gate.s-s)<1850?path.pose(gate.s):null;
    // Beyond the portal lip there is no reason to draw a city that cannot
    // appear through the opening. A turned cab or saloon can still see back.
    const show=depth<66||(depth<520&&threshold&&vec3.dot(unit(sub(threshold.p,eye)),cam.v)>-.15);
    const {city,extra}=townAt(eye,s,show);
    const river=!output&&show&&quality>0&&!!riverSpan(route,s,267);
    const clip=threshold?[threshold.p[0],threshold.p[2],threshold.f[0]*gate.direction,threshold.f[2]*gate.direction]:[0,0,0,0];
    // Driver eye adapts gradually to the portal. The near lighting retains headlight detail.
    const beam=throughDoor?'off':sim.cab.beam;
    const headlight=beam==='off'?0:1,dipped=beam==='auto'||beam==='low'?1:0;
    const uniforms={eye,VP,daylight,twilight,season,headlight,dipped,blockSignals:sim.dispatch?.lights||[-1,0,0],projectOrigin:[0,0,0],portalClip:clip,portalLevel:threshold?.p[1]||0,
        carriage:k.point(0,1.155).slice(0,3),saloonMessage:tiles['carNext'+sim.idx],doorLamp:sim.open*viewing,gripSway:opt.shake?-sim.ride.bag*.56:0,along:k.f,across:k.r,lightVP:sunMap,clockSec:ts,inside,aperture,sun:SUN,sky:0,surfaces:1,labels:2,park:3,wardrobe:5,wallPrints:6,
        shadows:4,shadowEnable:solar?1:0,platformEdge:edge,snow:opt.snow?1:0,wet:opt.rain?1:0,doors:0,
        lightExp:1+.76*smooth(3,46,depth)-.38*station*inside,
        mirror:14,viewport:[fb.w,fb.h],waterMode:river?1:0,waves:8,quality,
        skylineDepth:10,skylineVP,routeTex:12,irradiance:11,reflectPass:0,
        gateLeft:tiles.pushL,gateRight:tiles.pushR,tilesMirror:9,glassMirror:13,
        platformReflections:0,trainReflection:0,nearPlatform:0,areaDepth:15,areaVP:ID};
    const actors=[];
    if(quality>0&&depth<0&&!throughDoor&&Math.abs(yaw)<74){
       const first=Math.floor(s/6);
       for(let i=first;i<first+(quality===2?6:4);i++){
           let y=i*6+3;if(path.under(y))break;
           const z=path.pose(y,3);
           for(let j=0;j<=1;j++){
              if(j&&i>first+2&&quality<2)continue;
              const dir=((i+j)&1)?1:-1;
              const t=basis(z.r.map(x=>dir*x),z.u,z.f.map(x=>-dir*x),z.point(j*z.op,0));
              actors.push([stones,6,t,y])
           }
       }
    }
    if(throughDoor){
       const m=k;
       actors.push([room.pocket,4,basis(m.f.map(u=>-u),m.u,m.r,m.point(0,1.155)),m.p[3]]);
       for(const edge of [-1,1]){
          const rx=m.f.map(u=>-u*edge),rz=m.r.map(u=>u*edge);
          for(const x of firstCarDoors){
             const slide=edge===viewing?.758*sim.open:0;
             for(let j=0;j<2;j++){
                const shift=(j?-1:1)*edge*slide-x;
                actors.push([room.leaves[j],4,basis(rx,m.u,rz,m.point(edge*leafPlane,1.155,shift)),m.p[3]+shift])
             }
          }
       }
    }
    cast.begin(ts);
    for(const person of passengerFlow(sim,cabin?opt.walk:null)){
       const {x,z,id,yaw,station,placement}=person;
       if(!throughDoor&&Math.abs(z)<1.655)continue;
       // A player standing in the path of an exchange should not see the
       // inside of a passenger's head. Walking also follows these positions.
       if(cabin&&Math.hypot(opt.walk.x-x,opt.walk.z-z)<.31)continue;
       const at=station.s-doorOffset-x;
       const platform=placement>0?path.pose(at):null;
       const fr=placement===1?platform:k;
       const origin=placement===1?platform.point(z,1.165):k.point(z,1.203,-x);
       if(placement>0&&placement<1)vec3.lerp(origin,origin,platform.point(z,1.165),placement);
       const t=basis(fr.r,fr.u,fr.f.map(v=>-v),origin);
       mat4.rotateY(t,t,yaw);
       const along=placement===1?at:s-doorOffset-x;
       actors.push(cast.actor(id,Math.abs(along-s)>26,t,along,person,
         (1-placement)*sim.ride.lean*(.82+.045*(id%5)),[id,1,1-placement,1]))
    }
    // Multiple trains can be on the visible part of the opposing line.
    const passing=output?[]:sim.passing,tr=passing[0]?.front??s+1e4;
    const cars=carCount(route),bodyLength=cars*carPitch;
    let leftLight=[0,0,0,0],rightLight=leftLight,lightAt=Infinity;
    for(const train of passing){
       const {front}=train;
       if(front>s+1700||front+bodyLength*1.17<s-71)continue;
       for(const {j,nose,r,f,u} of passingConsist(path,front,cars,horizon())){
          const y=nose[3];
          if(y<s-46)continue;
          const t=basis(r,f,u,nose);
          if(j===0&&!throughDoor&&front>s&&front<lightAt){
             lightAt=front;
             leftLight=markerLight(cam.localVP,t,-.872,half,eye);rightLight=markerLight(cam.localVP,t,.872,half,eye)
          }
          actors.push([j===0?lead:coach,1,t,y]);
          if(j===0&&y-s<232)actors.push([boardsFor(train),2,t,y])
       }
    }
    // The rear cab uses the same body on our own track, with red marker
    // lights. It must never trigger oncoming flares, horns or headlight dip.
    const rear=sim.dispatch?.rear;
    if(!output&&rear>s&&rear<s+790&&rear<horizon()){
       for(const {j,nose,r,f,u} of passingConsist(path,rear,cars,horizon(),true)){
          const t=basis(r,f,u,nose);
          actors.push([j===0?lead:coach,8,t,nose[3]]);
          if(j===0&&rear-s<232)actors.push([boardsFor(sim.dispatch.leader),2,t,nose[3]])
       }
    }
    const span=riverSpan(route,s,523);
    if(!output)bridgeTraffic(path,elapsed,s,(car,p,r,u,f)=>{
       actors.push([moving[car],2,basis(r,u,f,p),p[3]])
    });
    if((extra||(!route.outside?s>846&&s<2016:span?.name==='잠실철교'))&&quality>0&&!throughDoor&&depth<31){
       const view=frustum(VP);
       const driver=(car,p,r,f)=>{
          const [x,y,z]=p;
          if(!view({x0:x-3,x1:x+3,y0:y,y1:y+2,z0:z-3,z1:z+3}))return;
          actors.push([moving[car],2,basis(r,cross(f,r),f,p),-600])
       };
       if(!extra||span?.name==='잠실철교')traffic(elapsed,eye,driver);
       if(extra)extra.traffic(elapsed,eye,driver)
    }
    for(const human of people){
       const delta=human.s-s;
       if(delta<(throughDoor?-36:-13)||delta>(output?36:229))continue;
       const near=Math.abs(human.s-k.p[3]);
       actors.push(cast.actor(human.kind,near>(quality?24:11),human.t,human.s,null,0,human.body))
    }
    const scene=(prog,sunPass)=>{
       const inView=frustum(sunPass?sunMap:VP);
       prog.set('mode',0);prog.set('transform',ID);
       for(const o of visible){
          if(!sunPass||Math.abs(o.i*SECTION-s)<152)o.mesh.draw(false,inView)
       }
       if(!output){
          prog.set('mode',7);
          drawTies(s,quality,sunPass,Math.abs(yaw)>40);
          prog.set('mode',0)
       }
       if(!sunPass&&show){
          const r=[238,452,655][quality];
          const nearby=box=>box.x0<eye[0]+r&&box.x1>eye[0]-r&&box.z0<eye[2]+r&&box.z1>eye[2]-r&&inView(box);
          painted=city(inView,nearby)/3
       }else if(!sunPass)painted=0;
       for(let a of actors){
          if(sunPass&&(a[1]===6||Math.abs(a[3]-s)>110))continue;
          prog.set('mode',a[1]);prog.set('transform',a[2]);prog.set('sOrigin',a[3]);
          if(a[4]){
            prog.set('body',a[4]);
            prog.set('reaction',a[6]);prog.set('bones[0]',a[7])
          }
          a[0].draw()
       }
    };
    g.disable(g.BLEND);g.enable(g.DEPTH_TEST);g.depthMask(true);g.depthFunc(g.LEQUAL);
    bind(g,12,alignmentField);
    bind(g,11,radiance);
    if(solar){
       surfaceShadow.bind();
       g.enable(g.POLYGON_OFFSET_FILL);g.polygonOffset(1.15,1.68);
       shadow.use({...uniforms,VP:sunMap});scene(shadow,true);
       g.disable(g.POLYGON_OFFSET_FILL)
    }
    bind(g,10,skyline.map);
    bind(g,15,areaShadow.map);
    // Render only the opposite bank and skyline across the horizontal river
    // plane. Water waves distort the projected image in the surface shader.
    if(river&&(!lastWater||Math.abs(lastWater.s-s)>(quality===2?.487:1.35)||Math.abs(lastWater.yaw-yaw)>.102||
         Math.abs(lastWater.pitch-pitch)>.073||Math.abs(lastWater.half-half)>.0021||lastWater.snow!==opt.snow||
         lastWater.season!==season||Math.abs(lastWater.daylight-daylight)>.003)){
       const mirrored=mat4.translate(mat4.create(),VP,[0,6.70,0]);
       mat4.scale(mirrored,mirrored,[1,-1,1]);
       reflection.bind();g.clearColor(0,0,0,0);
       g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
       geo.use({...uniforms,eye:[eye[0],6.70-eye[1],eye[2]],shadowEnable:0,waterMode:-1,mirror:0,
           VP:mirrored,mode:0,transform:ID});
       city(frustum(mirrored));
       lastWater={s,yaw,pitch,half,snow:opt.snow,daylight,season}
    }
    bind(g,14,reflection.tx);
    // Mirror the actual platforms, including waiting passengers. Only
    // geometry within the nearby station can contribute to these planes.
    // The two RTTs are never sampled from their own framebuffer pass.
    const platformRange=route.stations.reduce((d,o)=>Math.min(d,Math.abs(s-o.s+route.lead)),Infinity);
    if(quality&&platformRange<136){
       uniforms.platformReflections=1-smooth(108,136,platformRange);
       const areaVP=platformLight(k,edge);
       areaShadow.bind();
       shadow.use({...uniforms,VP:areaVP,mode:0,transform:ID,nearPlatform:1});
       const onPlatform=frustum(areaVP);
       for(const o of visible){
          if(Math.abs(o.i*SECTION+SECTION/2-s)<49)o.mesh.draw(false,onPlatform)
       }
       for(const [obj,type,mat,at,body,,reaction,pose] of actors){
          if(type!==3||Math.abs(at-s)>22)continue;
          shadow.set('mode',3);shadow.set('transform',mat);shadow.set('sOrigin',at);
          shadow.set('body',body);shadow.set('reaction',reaction);shadow.set('bones[0]',pose);obj.draw()
       }
       uniforms.areaVP=areaVP;
       const mirrorScene=(target,pass,axis,point)=>{
          const camera=planeMirror(VP,eye,axis,point);
          const inView=frustum(camera.VP);
          target.bind();g.clearColor(.046,.058,.068,0);
          g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
          geo.use({...uniforms,...camera,mode:0,transform:ID,reflectPass:pass,
               tilesMirror:0,glassMirror:0,shadowEnable:0,platformReflections:0});
          for(const o of visible){
             if(Math.abs(o.i*SECTION+SECTION/2-s)<67)o.mesh.draw(false,inView)
          }
          for(const [obj,type,mat,at,body,,reaction,pose] of actors){
             if(type!==3||Math.abs(at-s)>30)continue;
             geo.set('mode',3);geo.set('transform',mat);geo.set('sOrigin',at);
             geo.set('body',body);geo.set('reaction',reaction);geo.set('bones[0]',pose);obj.draw()
          }
       };
       mirrorScene(platformMirror,1,k.u,k.point(0,1.161));
       mirrorScene(screenMirror,2,k.r,k.point(edge*1.839,0))
    }else if(quality>0&&!throughDoor&&tr<s+82&&tr+bodyLength>s-11&&Math.abs(yaw)<104){
       // Reuse the platform glass target in the open line. A single
       // reflected pass captures the river bank, masts and tunnel fixtures.
       const pass=path.pose(s+Math.max(1.5,Math.min(59,tr-s+6)),5);
       const camera=planeMirror(VP,eye,pass.r,pass.point(pass.op+1.547,0));
       const inView=frustum(camera.VP);
       screenMirror.bind();g.clearColor(0,0,0,0);
       g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
       geo.use({...uniforms,...camera,mode:0,transform:ID,reflectPass:3,
           tilesMirror:0,glassMirror:0,mirror:0,waterMode:0,shadowEnable:0});
       for(const o of visible){
          if(Math.abs(o.i*SECTION-s)<148)o.mesh.draw(false,inView)
       }
       if(show)city(inView);
       uniforms.trainReflection=(1-smooth(39,82,tr-s))*smooth(-11,1,tr+bodyLength-s)
    }
    bind(g,9,platformMirror.tx);
    bind(g,13,screenMirror.tx);
    fb.bind();g.clearColor(.032,.047,.061,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    g.disable(g.DEPTH_TEST);
    if(show){sky.use({...uniforms,forward:cam.v,rightAxis:cam.root,vertical:cam.vert});rect()}
    g.enable(g.DEPTH_TEST);
    g.depthRange(.1,1.);
    if(quality>0)g.enable(g.SAMPLE_ALPHA_TO_COVERAGE);
    geo.use({...uniforms,VP:cam.localVP,projectOrigin:eye});scene(geo,false);
    g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);
    g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false);
    for(const [obj,type,t,y] of actors)if(obj===lead){
       geo.set('mode',type);geo.set('transform',t);geo.set('sOrigin',y);obj.draw(true)
    }
    geo.set('mode',5);
    for(const item of actors)if(item[5]!=null){
       geo.set('transform',item[2]);geo.set('sOrigin',item[3]);footprint.draw(true)
    }
    geo.set('mode',0);
    footprints.draw(true,frustum(VP));
    for(let j=visible.length-1;j>=0;j--)visible[j].mesh.draw(true);
    for(let j=0;j<route.stations.length;j++){
       let d=route.stations[j].s-s;
       if(d< -37||d>579){
          if(doors.has(j)){doors.get(j).free();doors.delete(j)}
          continue
       }
       if(!doors.has(j))doors.set(j,movingDoors(path,tiles,j).upload(g));
       geo.set('doors',sim.idx===j?sim.open*screenLeaf:0);doors.get(j).draw(true)
    }
    if(throughDoor)for(const [obj,type,t,y] of actors)if(type===4&&obj.transparent){
       geo.set('mode',type);geo.set('transform',t);geo.set('sOrigin',y);obj.draw(true)
    }
    if(opt.snow&&depth<67){
       // Snow wraps around the moving eye, but the train interior stays
       // fixed to the car. The first threshold is the same origin as the seats.
       programs.flurries.use({VP:cam.localVP,eye,across:k.r,along:k.f,trainS:k.p[3]+offset,speed:v,
          carOrigin:k.p.slice(0,3),cabinRange:throughDoor?carEnds:[-eyeSetback,carPitch-eyeSetback],
          clockSec:opt.snowTime,projection:fb.h/(2*half),routeTex:12});
       g.bindVertexArray(emptyVAO);
       g.drawArrays(g.POINTS,0,[6750,11700,14400][quality])
    }
    g.disable(g.BLEND);g.depthMask(true);

    if(!openView&&!throughDoor){
      g.depthRange(0.,.096);
      const meter=dash(sim);
      if(!meterTex)meterTex=texture(g,7,meter,{aniso:4});
      else if(meter){
        bind(g,7,meterTex);
        g.texSubImage2D(g.TEXTURE_2D,0,0,0,g.RGBA,g.UNSIGNED_BYTE,meter);
        g.generateMipmap(g.TEXTURE_2D)
      }
      const glint=.08+Math.pow(.5+.5*cos((s-.51)*.52359878),4);
      const lit=(1.-station*.8)*(1.-dark)*(.94-.7*smooth(1.3,0,Math.abs(s%36-12)));
      const boot=sim.cab.progress;
      cab.use({VP:cabVP,transform:ID,mode:0,dayDesk:5,nightDesk:6,meter:7,dark,station,glint,lit,boot});
      driverCab.draw();
      cab.set('mode',1);desk.live.draw();desk.frame.draw();
      const check=sim.cab.power==='starting'?Math.sin(Math.PI*boot)**2:0;
      cab.set('transform',desk.speed.matrix(-136+clamp(sim.kph,0,120)*2.27+check*211));desk.speed.mesh.draw();
      cab.set('transform',desk.brake.matrix(-133+sim.brake*93.1+check*115));desk.brake.mesh.draw();
      const move=mat4.fromTranslation(mat4.create(),pivot);
      const sweep=opt.stroke*2.025;
      mat4.rotateZ(move,move,-sweep);cab.set('transform',move);desk.wiper.draw();
      mat4.translate(move,move,[-.688,.458,0]);
      mat4.rotateZ(move,move,sweep-opt.stroke*.62);
      mat4.translate(move,move,[.688,-.458,0]);
      cab.set('transform',move);desk.blade.draw()
    }
    g.depthRange(0.,1.);
    fb.finish();g.disable(g.DEPTH_TEST);
    bind(g,12,fb.depthMap);
    if(quality>0){
       ao.bind();ambient.use({depths:12,aperture,headlight,dipped,pixels:[fb.w,fb.h],forward:cam.v,screenRight:cam.root,screenUp:cam.vert,
         eye,along:k.f,across:k.r,pathS:s,carriage:uniforms.carriage,coachRange:throughDoor?carEnds:[0,0],sun:SUN,inside,station,shadows:4,skylineDepth:10,lightVP:sunMap,skylineVP,
         quality});rect()
    }
    bind(g,13,ao.tx);
    blur1.bind();bind(g,9,fb.tx);bloom.use({img:9,dir:[1.6/fb.w,0],threshold:1});rect();
    blur2.bind();bind(g,10,blur1.tx);bloom.use({img:10,dir:[0,1.088/blur1.h],threshold:0});rect();
    if(output)output.bind();
    else{g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,canvas.width,canvas.height)}
    bind(g,11,blur2.tx);
    grade.use({img:9,halo:11,aoMap:13,depths:12,useAO:quality>0?1:0,wet:opt.rain?1:0,cab:openView||throughDoor?0:1,inside,daylight,clockSec:ts,rainAge:opt.rainAge,
      speed:sim.v,stroke:opt.stroke,size:[fb.w,fb.h],sunScreen:cam.sunScreen,blur:opt.shake&&!throughDoor?1:0,rt:cam.rx,top:cam.uy,
      front:cam.V,aperture,exposure:opt.exposure,leftLight,rightLight});rect();
    if(!output)prevS=s;
 }
 function stats(){return {voxels:parts.size,triangles:Math.round([...parts.values()].reduce((n,b)=>n+b.mesh.count,0)/3),
     city:(blocks.count+(trim?.count||0)+districts.reduce((a,d)=>a+d.base.count+d.near.count,0))/3,cityVisible:painted,passengers:people.length,copy:[canvas.width,canvas.height],s:prevS,error:g.getError()}}
 return {draw,warmup,resize,changeRoute,switchAt,stats,context:g}
}
