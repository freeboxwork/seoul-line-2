import {M} from './mesh.js';

// Samseong, Line 2. The column wraps, temporary signs and the small
// platform monitor panels are drawn into the existing station texture.
const steel=0xadb6b8, iron=0x4c5354, white=0xffffff, amber=0xf2b728;
export function samseongSigns(sign,c,previous,next){
 const ink='#202e35',green='#00764e',paper='#faf9f2';
 const poly=(color,...points)=>{
   c.beginPath();
   for(const [x,y] of points)c.lineTo(x,y);
   c.closePath();c.fillStyle=color;c.fill()
 };
 for(const reverse of [false,true]){
    const [a,b]=reverse?[next,previous]:[previous,next];
    sign(reverse?'ssReturn':'ssPillar',164,246,paper,(t,rect,d)=>{
       d(82,35,27,green);t('219',82,34,22,'#fff');
       t('삼 성',82,88,34,ink);t('(무역센터)',82,115,16,ink);
       t('Samseong',82,141,19,ink);t('(World Trade Center)',82,160,12,ink);
       rect(8,181,144,2,green);d(82,182,5,green);d(82,182,3,paper);
       poly(green,[145,175],[158,182],[145,189]);
       for(const [o,x] of [[a,40],[b,124]]){
          t(o.name,x,205,16,ink,'center',76);t(o.en,x,224,9,ink,'center',75)
       }
    })
 }
 // The two ends of each diagonal meet at the seam of a cylindrical sleeve.
 sign('ssSleeve',514,66,'#ffc522',()=>{
    for(let x=-32;x<550;x+=32)poly('#191c1c',[x,1],[x+16,1],[x+48,65],[x+32,65])
 });
 sign('ssWorks',438,130,paper,(t,b,d)=>{
    b(0,0,438,7,green);b(0,123,438,7,green);
    d(59,65,40,'#f8ca3b');d(59,65,36,ink);d(59,65,33,'#f8ca3b');
    d(59,65,18,ink);b(36,69,46,5,ink);b(42,65,34,2,'#f8ca3b');
    b(56,44,6,15,ink);b(53,46,2,11,'#f8ca3b');b(63,46,2,11,'#f8ca3b');
    t('삼성역 확장 공사 중',261,44,33,ink,'center',311);
    t('이용에 불편을 드려 죄송합니다',261,89,21,'#455760')
 });
 sign('ssPanel',160,96,'#e2ebdf',(t,b)=>{
    b(0,0,160,19,'#275092');t('승강장 안전문',80,9,12);
    for(let i=0;i<10;i++){
       const x=7+30*(i%5),y=i<5?23:59;
       b(x,y,26,30,'#63cd74');
       for(let k=1;k<4;k++)b(x,y+7*k,26,1,'#38796e')
    }
 });
 // A stylised platform in perspective. No camera or additional render pass.
 sign('ssCctv',160,96,'#d3d4bc',(t,b,d)=>{
    poly('#777d70',[0,0],[160,0],[96,29],[0,42]);
    poly('#eae9d1',[0,96],[93,27],[160,96]);
    poly('#e6bd55',[42,96],[93,27],[57,96]);
    poly('#464e48',[0,0],[94,27],[0,80]);
    for(let i=0;i<8;i++){
       const u=1/(1+.5*i),x=94-u*94;
       b(x,27-23*u,7*u,73*u,'#adb6ac');
       b(94+49*u,27-18*u,13*u,67*u,'#959987');
       b(94-37*u,25-24*u,13*u,6*u,'#fffde3')
    }
    for(const [x,h] of [[87,30],[116,41],[80,17],[68,26],[96,13]]){
       const y=28+h*.34;
       d(x,y,h*.11,ink);b(x-h*.145,y+h*.12,h*.29,h*.42,ink);
       for(const leg of [-1,1])b(x+leg*h*.07-1,y+h*.54,h*.09,h*.34,ink)
    }
    b(0,87,160,9,'#26302f')
 })
}


// Two narrow rows run down the centre of the island. Even the baseplates
// sit over five metres from either track, clear of the walking lanes.
function prop(r,s,x,detail){
 const at=y=>r.pos(s,x,y,.5);
 r.box(s,x,1.18,.206,.038,.206,iron,M.brushed,.5);
 r.b.pipe(at(1.197),at(3.58),.054,white,M.sign,detail?10:6,false,r.tiles.ssSleeve);
 r.b.pipe(at(3.57),at(3.943),.036,steel,M.brushed,6);
 r.box(s,x,3.83,.119,.132,.13,amber,M.paint,.5);
 if(detail){
    r.b.pipe(at(1.195),at(1.24),.063,iron,M.brushed,8);
    r.box(s,x,3.895,.153,.044,.14,iron,M.metal,.5)
 }
}

export function samseongColumn(r,s,detail){
 r.box(s,0,2.71,.949,3.098,1.074,0xe8e8e3,M.fascia,.5);
 r.box(s,0,1.234,.981,.146,1.097,0x292e2e,M.brushed,.5);
 for(const y of [1.933,3.493,3.802])r.box(s,0,y,.972,.021,1.089,steel,M.brushed,.5);
 for(const side of [-1,1]){
    r.side(s,side*.482,2.715,.998,1.513,side>0?'ssPillar':'ssReturn',.5,false,side>0);
    if(detail)for(const d of [-.528,.528])r.box(s+d,side*.475,2.767,.033,2.926,.032,steel,M.brushed,.5)
 }
}

function hoarding(r,s,id,detail){
 // Recessed into the central work area, well behind the screen doors.
 r.box(s,0,2.505,1.964,2.688,4.724,0xe0e3df,M.fascia,.5);
 r.box(s,0,1.26,1.992,.194,4.75,iron,M.brushed,.5);
 for(const side of [-1,1]){
    const front=side>0;
    r.box(s,side*.991,1.816,.026,.125,4.712,0x13796a,M.paint,.5);
    if(detail){
       r.box(s,side*.991,1.924,.027,.034,4.712,0x68bea7,M.paint,.5);
       for(const z of [-2.34,-1.17,0,1.17,2.34])r.box(s+z,side*.984,2.604,.041,2.492,.034,steel,M.brushed,.5)
    }
    r.box(s,side*1.016,2.501,.047,.744,2.424,iron,M.brushed,.5);
    r.side(s,side*1.049,2.501,2.37,.699,'ssWorks',.5,false,front);
    r.box(s,side*1.025,3.462,.06,.747,3.815,iron,M.brushed,.5);
    r.side(s,side*1.063,3.462,3.738,.681,(front?'name':'other')+id,.5,true,front)
 }
}

// Keep several open bays and seats. Temporary work bays are recognisable
// from the first pair of passenger doors, even at reduced detail.
export function samseongBay(r,s,j,id,pitch,detail){
 const enclosed=j%6===5||j===0;
 const work=enclosed||j%6===1||j%6===4;
 if(!work)return false;
 const centre=s+(j===0?pitch-3.21:3.21);
 if(enclosed)hoarding(r,centre,id,detail);
 const half=enclosed?2.346:1.766;
 for(const x of [-1.48,1.48]){
    const a=r.pos(centre-half-.16,x,3.83,.5),b=r.pos(centre+half+.16,x,3.83,.5);
    r.b.pipe(a,b,.042,steel,M.brushed,6);
    for(const end of [centre-half,centre+half])prop(r,end,x,detail)
 }
 const steps=detail?6:2;
 for(let i=0;i<=steps;i++){
    const z=centre+half*(2*i/steps-1);
    r.b.pipe(r.pos(z,-1.577,3.904,.5),r.pos(z,1.577,3.904,.5),.037,steel,M.brushed,6);
    if(i%steps===0)for(const x of [-1.48,1.48])r.box(z,x,4.09,.032,.35,.032,iron,M.brushed,.5)
 }
 return enclosed
}


// The suspended wiring and lights terminate at the top of the platform
// screen doors. The tunnel side uses separate, widely spaced fixtures.
export function samseongServices(r,s,e,side,o,detail){
 for(const [x,y,w] of [[3.22,4.046,.069],[3.43,4.049,.087],[4.31,4.137,.044]]){
    r.b.pipe(r.pos(s,side*x,y,o),r.pos(e,side*x,y,o),w,steel,M.brushed,6)
 }
 r.slab(s,e,side*3.892,4.037,.482,.093,iron,M.vent,o);
 if(detail)for(const x of [3.747,3.872,3.996]){
    r.b.pipe(r.pos(s,side*x,4.103,o),r.pos(e,side*x,4.103,o),.039,0x333538,M.metal,6)
 }
}
export function samseongLights(r,s,sign,o,bulb,detail){
 const x=sign(2.715);
 r.box(s,x,3.966,.489,.108,1.752,iron,M.brushed,o);
 r.box(s,x,3.906,.42,.052,1.69,bulb,M.diffuser,o);
 r.box(s,sign(3.685),3.94,1.442,.055,.05,steel,M.brushed,o);
 for(const d of [-.728,.728])r.box(s+d,x,4.147,.042,.261,.041,steel,M.brushed,o);
 if(detail){
    r.box(s,sign(4.381),4.093,.039,.35,.046,iron,M.brushed,o);
    r.box(s,sign(3.092),4.093,.039,.35,.046,iron,M.brushed,o)
 }
}
export function samseongTrackLights(r,s,detail){
 for(const side of [-1,1]){
    const o=side<0?0:1;
    r.box(s,-side*3.117,3.775,.265,.294,2.454,iron,M.brushed,o);
    r.box(s,-side*2.976,3.777,.063,.167,2.3,0xfffbed,M.diffuser,o);
    if(detail){
       r.box(s,-side*2.939,3.777,.019,.021,2.328,steel,M.brushed,o);
       for(const y of [1.081,1.564])r.box(s,-side*3.043,y,.159,.113,.117,steel,M.brushed,o)
    }
 }
}

export function samseongMonitors(r,end){
 const s=end-.72,x=-2.305;
 r.box(s,x,2.593,.078,2.826,.093,iron,M.brushed);
 for(let i=0;i<3;i++){
    const y=3.083-i*.464;
    r.box(s-.136,x,y,.742,.462,.22,0x2f3435,M.brushed);
    r.box(s-.25,x,y,.706,.424,.041,0x121819,M.paint);
    const uv=i?r.tiles.ssCctv:r.tiles.ssPanel;
    const panel=i===2&&uv?[uv[2],uv[1],uv[0],uv[3]]:uv;
    r.face(s-.277,x,y,.616,.364,i===1?0xb8c2be:white,M.display,panel)
 }
 r.box(s-.125,x-.425,2.887,.14,.29,.11,iron,M.brushed);
 for(const y of [2.815,2.888,2.961])r.box(s-.189,x-.425,y,.08,.048,.034,0x4bff98,M.light);
 for(const offset of [.55,1.42]){
    r.b.pipe(r.pos(s,-offset+x,1.164),r.pos(s,-offset+x,2.144),.033,steel,M.brushed,8)
 }
 for(const y of [1.593,2.14]){
    r.b.pipe(r.pos(s,x-1.452,y),r.pos(s,x-.515,y),.035,steel,M.brushed,8,true)
 }
}
