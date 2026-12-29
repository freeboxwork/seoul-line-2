import {Builder,M} from './mesh.js';
import {mat4,vec3} from 'gl-matrix';
import {up,side,forward,vadd,deg} from './path.js';
import {eyeSetback} from './consist.js';
const blk=0x111718,edge=0x394144,silver=0x647071;
export const glassZ=eyeSetback, pivot=[-.084,-.533,-glassZ];
const panelY=1.065,panelZ=2.13;
const cos=Math.cos(-.37),sin=Math.sin(-.37),high=[0,cos,sin];
const p=(x,z,d=0)=>[x,panelZ-2.65+sin*d+cos*z,-(panelY+cos*d-sin*z)];
const keyX=j=>-.128+(j%2)*.062,keyZ=j=>.067-(j>>1)*.0376;
// Hit-test the keys drawn on the sloping TCMS panel itself. The projection
// includes the current cab framing, pitch, roll and pinch/wheel zoom.
export function panelKey(vp,x,y){
  if(!vp)return;
  const inv=mat4.invert(mat4.create(),vp);
  const ray=vec3.transformMat4(vec3.create(),[x,y,0],inv);
  const origin=p(0,0,-.026),normal=[0,-sin,cos];
  const depth=vec3.dot(normal,origin)/vec3.dot(normal,ray);
  if(depth<=0)return;
  const hit=vec3.scale(ray,ray,depth);
  const z=vec3.dot(high,vec3.subtract(hit,hit,origin));
  for(let j=4;j<7;j++){
    if(Math.abs(hit[0]-keyX(j))<.028&&Math.abs(z-keyZ(j))<.016)
       return ['ignition','lights','horn'][j-4]
  }
}
// Twin sliding lights in a common reveal. Coordinates are in metres relative
// to the seated eye. The deep laminated edge is part of the cab, so it keeps
// correct parallax at the furthest left and right viewing angles.
function observationWindow(frame,k){
  const wall=0x687472,skin=0x79807d,alloy=0x858886,rail=0x495353,
        rubber=0x151c20,polish=0x999e9b;
  const rim=1.378,sill=-.46,header=.458;
  const box=(x,y,z,w,h,d,col,m=3)=>frame.box([k*x,y,z],w,h,d,col,m);
  const peg=(x,y,z,r,d,col=alloy,n=14)=>frame.pipe([k*x,y,z],[k*(x-d),y,z],r,col,M.metal,n,true);
  const latch=(x,y,z)=>{
    box(x,y,z,.02,.183,.06,rail);box(x-.014,y,z,.018,.167,.047,alloy);
    for(let j of [-1,1]){
      peg(x-.024,y+j*.066,z,.0052,.005,blk);
      box(x-.045,y+j*.045,z,.061,.024,.032,rail)
    }
    box(x-.077,y,z,.024,.111,.031,blk);
    box(x-.092,y,z,.005,.093,.019,rail)
  };
  box(1.467,-1.021,.196,.176,1.122,2.877,wall);
  box(1.474,.686,.196,.204,.451,2.877,skin);
  box(1.441,0,-1.121,.195,1.351,.264,wall);
  box(1.463,0,1.111,.184,1.392,.899,wall);
  box(1.387,0,-1.001,.147,.947,.068,rail);
  box(1.396,0,.654,.136,.979,.094,rail);
  box(1.357,-.767,.511,.071,.594,.053,rail);
  for(let i of [0,1]){
    let z=i===0?-.577:.223, x=rim+i*.026,w=i===0?.811:.769;
    // Two metal channels, each with a rolled gasket at the glass.
    for(let j of [-1,1]){
       box(x,j*.448,z,.087,.058,w+.042,alloy);
       box(x-.046,j*.433,z,.022,.018,w,rail);
       box(x,j*.416,z,.039,.017,w-.023,rubber);
       box(x-.033,j*.464,z,.032,.006,w,polish);
       box(x,0,z+j*(w/2-.003),.079,.893,.041,alloy);
       box(x-.044,0,z+j*(w/2-.01),.015,.873,.012,rail);
       box(x,0,z+j*(w/2-.03),.05,.852,.017,rubber);
       for(let l of [-1,1]){
          peg(x-.041,l*.398,z+j*(w/2-.001),.0055,.0055,blk);
          // Rounded rubber corners taper back to the transparent opening.
          let pt=null,back=null;
          for(let h=0;h<=12;h++){
             const a=h*Math.PI/24;
             const xyz=r=>[k*x,l*(.358+r*Math.sin(a)),z+j*(w*.5-.087+r*Math.cos(a))];
             const t=xyz(.05),b=xyz(.063);
             if(h){
               frame.quad(pt,t,b,back,rubber,M.metal);
               frame.tri(back,b,[k*x,l*.42,z+j*(w*.5-.025)],rubber,M.metal)
             }
             pt=t;back=b
          }
       }
    }
  }
  box(1.405,0,-.155,.081,.903,.029,rubber);
  latch(1.342,-.141,-.182);
  box(1.366,header+.052,-.181,.135,.077,1.736,wall);
  box(1.318,header+.038,-.181,.045,.048,1.716,rail);
  box(1.319,header+.017,-.181,.034,.008,1.691,polish);
  box(1.333,sill-.014,-.183,.165,.037,1.751,rail);
  box(1.288,sill-.029,-.183,.054,.034,1.731,skin);
  box(1.276,sill-.056,-.183,.027,.043,1.737,rail);
  box(1.284,sill-.082,-.183,.036,.014,1.717,rubber);
  box(1.331,sill-.11,-.181,.096,.06,1.674,wall);
  // Inset service panel, fasteners, handles, rubber seals and vent.
  box(1.363,-.949,-.246,.049,.685,1.308,rail);
  box(1.345,-.949,-.246,.03,.672,1.295,skin);
  for(let n=0;n<8;n++)box(1.327,-.764-n*.025,-.573,.012,.012,.406,rubber);
  for(let z of [-.873,-.31,.116,.371])for(let y of [-.645,-1.206])peg(1.33,y,z,.01,.007,edge,8);
  for(let z of [-.935,.571]){
     for(let y of [header+.046,sill-.056])peg(1.291,y,z,.007,.015,blk);
     box(1.351,-.147,z,.068,.361,.039,rail);
     for(let h of [-.281,-.023])box(1.29,h,z,.102,.034,.047,alloy);
     frame.pipe([k*1.239,-.288,z],[k*1.239,-.017,z],.014,polish,M.metal,12,true)
  }
}
// The side windows end at a solid return. Close the cabin in eye space
// so even the wide projection can look past the latch into the rear corner.
function partition(frame){
 const panel=0x6c7876,trim=0x414e50,lip=0x879391;
 const box=(x,y,z,w,h,d,c)=>frame.box([x,y,z],w,h,d,c,M.metal);
 box(0,-.382,1.493,3.09,2.39,.136,panel);
 box(0,.666,1.392,2.816,.13,.09,trim);
 box(0,.602,1.354,2.816,.015,.031,lip);
 box(0,-1.416,1.387,2.816,.19,.105,edge);
 for(const sign of [-1,1]){
   const x=sign*.913;
   // Recessed equipment lockers and a continuous corner extrusion.
   box(sign*1.346,-.391,1.399,.096,2.226,.137,trim);
   box(sign*1.301,-.388,1.343,.018,2.217,.017,lip);
   box(x,-.352,1.409,.721,1.814,.052,edge);
   box(x,-.352,1.391,.702,1.789,.038,0x62706e);
   box(x,.391,1.369,.525,.183,.016,trim);
   for(let i=0;i<7;i++){
     box(x,.322+.023*i,1.359,.489,.012,.012,blk);
     box(x,.328+.023*i,1.354,.489,.005,.009,lip)
   }
   for(const d of [-1,1]){
     for(const y of [.498,-1.201]){
        const a=x+d*.318;
        frame.pipe([a,y,1.374],[a,y,1.361],.01,trim,3,12,true)
     }
   }
   box(x+sign*.186,-.435,1.366,.116,.211,.018,trim);
   box(x+sign*.186,-.435,1.353,.086,.184,.015,blk);
   box(x+sign*.186,-.431,1.342,.067,.135,.018,silver);
   box(x,-.967,1.364,.607,.021,.014,trim);
   box(sign*1.336,.638,.236,.109,.171,2.239,0x566260);
   box(sign*1.286,.583,.236,.027,.019,2.242,trim);
   box(sign*1.346,-1.411,.283,.11,.157,2.23,0x343e40);
 }
 box(0,-.38,1.382,1.047,2.022,.096,edge);
 box(0,-.38,1.35,1.001,1.973,.053,panel);
}
export function cabShell(){
 const frame=new Builder();
 // Interior reveal follows the continuous bowed front glazing of the 2922 reference,
 // with a small taper, rounded shoulders and a shallow arch instead of letterboxing.
 const edgePos=(i,t,depth=0)=>{
   let a=i*Math.PI/2,ax=Math.cos(a),ay=Math.sin(a);
   const u=Math.sign(ax)*Math.pow(Math.abs(ax),.175);
   const h=Math.sign(ay)*Math.pow(Math.abs(ay),.19);
   let z=.002+h*(.604+t)+.068*(1-u*u)*(h+1)*.5;
   return [u*(1.186+t-.014*h),z,-glassZ+depth+z*.059+.044*u*u]
 };
 const surround=(a,b,da,db,mat)=>{
    let pa,pb;
    for(let j=0;j<=160;j++){
       let q=j/40+.000001;
       let x=edgePos(q,a,da),y=edgePos(q,b,db);
       if(j)frame.quad(pa,pb,y,x,mat,M.paint);
       pa=x;pb=y
    }
 };
 surround(0,.015,-.015,.024,blk);surround(.015,.026,.024,.031,edge);
 surround(.026,.046,.031,.069,blk);surround(.046,.071,.069,.074,edge);
 surround(.071,.112,.074,.205,0x545c5d);surround(.112,.559,.205,.23,0x313535);
 frame.box([0,-.627,-1.221],3.01,.212,.188,blk);
 frame.box([0,.781,.153],3.075,.127,2.816,0x7a827f);
 frame.box([0,-1.576,-.082],3.025,.189,3.305,0x222925);
 frame.box([0,-1.282,-.779],2.919,.598,.291,0x1a2125);
 frame.box([0,-1.245,-1.128],3.028,.685,.378,0x1a2125);
 frame.box([0,.715,-1.179],2.717,.133,.335,0x434d4f);
 frame.box([0,.674,-1.079],2.631,.046,.197,0x252f30);
 frame.pipe([-1.243,.641,-1.165],[1.243,.641,-1.165],.033,0x3c4747,M.metal,22,true);
 frame.box([0,.61,-1.161],2.418,.041,.008,0x222828);
 frame.box([0,.591,-1.158],2.438,.009,.015,0x4e5655);
 // Closed lower pedestal behind the baked instrument cluster.
 frame.box([0,-1.211,-.997],2.422,.761,.595,0x263235);
 frame.box([0,-.943,-.712],2.411,.063,.083,0x181f20);
 for(let i=-1;i<=1;i++){
    frame.box([i*.772,-1.165,-.694],.738,.36,.042,0x131a1c);
    frame.box([i*.772,-1.168,-.67],.723,.351,.016,0x3b4547);
    for(let y=0;y<7;y++)frame.box([i*.772,-1.081-y*.023,-.661],.445,.012,.011,0x141c1e);
    for(let dx of [-.321,.321])for(let y of [-1.034,-1.287])
        frame.pipe([i*.772+dx,y,-.667],[i*.772+dx,y,-.654],.009,edge,3,8,true)
 }
 for(let k of [-1,1]){
   observationWindow(frame,k);
   frame.box([k*1.254,-1.071,-.891],.303,.927,.431,0x253236);
   frame.box([k*1.257,-.611,-.891],.297,.018,.427,0x121a1d);
   frame.box([k*1.257,-.598,-.891],.287,.015,.417,0x455054);
   frame.box([k*1.24,-.821,-.668],.236,.328,.031,0x394749);
   frame.box([k*1.257,.702,-1.12],.083,.176,.201,edge);
   for(let i=0;i<4;i++){
     const pt=[k*1.239,-.434+.281*i,-1.086];
     frame.pipe(pt,vadd(pt,forward,.012),.009,silver,3,10,true)
   }
 }
 partition(frame);
 return frame
}
export function driver(gl){
 const frame=cabShell(),live=new Builder(),wiper=new Builder(),blade=new Builder();
 const card=(x,z,w,h,d,uv)=>live.card(p(x,z,d),w,h,side,high,0xffffff,M.display,uv);
 card(-.363,-.002,.294,.163,-.033,[.002,.685,.998,.002]);
 for(let j=0;j<8;j++){
    let u=(j%4)*168+7,v=538+111*(j>>2);
    card(keyX(j),keyZ(j),.054,.03,-.026,[u/1024,(v+97)/768,(u+155)/1024,v/768])
 }
 card(.099,-.0416,.057,.031,-.04,[.671,.997,.991,.699]);
 function needle(x,z,r,c){
   const b=new Builder();
   b.tri([-.0023,-.013,0],[.0023,-.013,0],[0,r,0],c,M.light);
   b.box([0,r*.264,0],.0028,r*.949,.0011,c,M.light);
   b.pipe([0,0,.001],[0,0,.002],.0082,blk,M.metal,20,true);
   b.pipe([0,0,.003],[0,0,.004],.0027,silver,M.metal,14,true);
   return {matrix(angle){
      let m=mat4.fromTranslation(mat4.create(),p(x,z,-.0417));
      mat4.rotateX(m,m,-.37);mat4.rotateZ(m,m,-angle*deg);return m
   },mesh:b.upload(gl)}
 }
 // Viewed from the inside the parked blade is on the driver's left.
 const wp=(x,y,z=0)=>[x,y,z];
 wiper.pipe([0,0,-.013],[0,0,.054],.043,blk,0,22,true);
 wiper.pipe([0,0,.053],[0,0,.058],.026,edge,0,12,true);
 wiper.beam(wp(0,0),wp(-.18,.138),.031,edge,0,.026);
 wiper.beam(wp(-.148,.122),wp(-.685,.458),.018,0x303536,0,.019);
 wiper.beam(wp(-.159,.101),wp(-.698,.437),.007,0x222526,0,.009);
 blade.beam(wp(-.558,.057),wp(-.828,.885),.013,0x151a1c,0,.019);
 blade.beam(wp(-.566,.064,.012),wp(-.833,.887,.012),.009,edge);
 for(let sign of [-1,1]){
    blade.beam(wp(-.691,.459,-.028),wp(-.691+sign*.07,.459-sign*.221),.019,blk);
    let a=wp(-.691+sign*.08,.457-sign*.247,-.009);blade.pipe(a,vadd(a,forward,-.033),.013,edge,0,10,true);
 }
 wiper.pipe([-.688,.458,-.024],[-.688,.458,.022],.028,blk,0,20,true);
 wiper.pipe([-.688,.458,.022],[-.688,.458,.026],.009,silver,0,10,true);
 return {frame:frame.upload(gl),live:live.upload(gl),wiper:wiper.upload(gl),blade:blade.upload(gl),
    speed:needle(.099,0,.086,0xff9253),brake:needle(.307,.0085,.071,0xff7639)}
}
