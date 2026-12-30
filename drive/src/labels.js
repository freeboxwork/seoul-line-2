import {destination} from './traffic.js';
import {beamLabels} from './cab-systems.js';
import {stopReading} from './evaluation.js';
import {clock,label,formatMetres,clamp,smooth} from './sim.js';
import {styleFor} from './architecture.js';
import {samseongSigns} from './samseong.js';
export function canvas(w,h){
  const el=document.createElement('canvas');el.width=w;el.height=h;return el.getContext('2d',{alpha:true})
}
export function type(ctx,txt,x,y,h,color='#fff',align='center',w=999,weight=700,family='RailKR, "Malgun Gothic", sans-serif'){
 ctx.font=weight+' '+h+'px '+family;
 ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(txt,x,y,w)
}
const circle=(ctx,x,y,r,col)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=col;ctx.fill()};
const block=(ctx,x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)};
import {transferColors,connections,routeLabel,labelEn,portalsOf,codeOf,carCount,doorSide} from './services.js';

// Original neighbourhood posters on the existing atlas. Their illustrations
// are a game detail, not reproductions of real advertising or station signs.
const print={
  skyline:[212,220,221,222,223,225,238,243,2113,2343],
  water:[210,214,215,231,237,208,209,2111,2341],
  park:[206,207,226,227,228,229,242,2342,2344],
  night:[211,218,219,230,239,240,241,205],
  dawn:[213,216,217,232,233,234,235,236,2112,2114]
};
const inks=[
 ['#172e47','#2e759d','#fbdd8d','#8dd1d1','#feac86'],
 ['#305451','#70bda7','#f9dfac','#0c6d76','#ef8f6a'],
 ['#674139','#dd8066','#fbe6b1','#415a65','#fdad84'],
 ['#182938','#546b9c','#f4ebe1','#c3c4ee','#e5a5ae'],
 ['#264544','#2a8984','#ffffe1','#f3ca7e','#a1d4ac'],
 ['#292634','#875775','#f2d79c','#f0ab8b','#abbbda']
];
function districtPrint(ctx,stop,t,b,d){
 const id=stop.id,style=Object.keys(print).find(k=>print[k].includes(id))||'old';
 const [deep,dusk,sun,detail,accent]=inks[(id*5+Math.floor(id/7))%inks.length];
 const fill=(ink,...points)=>{
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.closePath();ctx.fillStyle=ink;ctx.fill()
 };
 const sky=ctx.createLinearGradient(0,70,0,288);
 sky.addColorStop(0,deep);sky.addColorStop(.643,dusk);sky.addColorStop(1,accent);
 b(0,0,234,296,sky);b(15,15,18,2,sun);
 t('SEOUL   /   '+stop.code,40,16,8,sun,'left');
 t(stop.name,15,47,Math.min(31,201/stop.name.length),whiteInk,'left',202,900);
 t(stop.en.toUpperCase(),16,72,10,sun,'left',200);
 const a=56+id%6*24;
 if(style==='night'){
    for(let i=0;i<7;i++){
       const r=74-i*8.9;
       d(123,177,r,i%2?dusk:deep)
    }
    d(123,177,24,accent);d(123,177,5,deep);
    ctx.strokeStyle=sun;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(188,106);ctx.lineTo(195,165);ctx.lineTo(163,201);ctx.stroke();
    d(188,106,7,sun);b(155,195,12,12,detail);
    for(let i=0;i<22;i++)b(10+i*10,244,4,6+18*Math.abs(Math.sin(id+i*3.67)),i%7===0?detail:deep)
 }else if(style==='park'){
    d(a,142,42,sun);
    for(let j=0;j<3;j++){
       const row=[[0,297]];
       for(let i=-1;i<29;i++){
          const h=165+j*34+21*Math.sin(id*1.28+i*.223-j*1.3)+6*Math.cos(i*1.42+id);
          row.push([i*9,h])
       }
       fill([accent,dusk,deep][j],...row,[247,299])
    }
    for(let i=0;i<17;i++){
       const x=(i*67+id)%245,y=218+i*4,h=14+(i%5)*7;
       fill(deep,[x-8,y],[x,y-h],[x+8,y])
    }
 }else if(style==='old'){
    d(a,142,41,accent);
    for(let i=0;i<3;i++){
       const y=114+i*47,w=44+i*13;
       b(117-w+9,y+22,w*2-18,35,deep);
       for(let j=0;j<4;j++)b(117-w+14+j*(2*w-24)/4,y+29,(2*w-24)/4-6,19,sun);
       fill(deep,[117,y-11],[117+w,y+12],[117+w+24,y+8],[117+w-8,y+25],[117-w+9,y+25],[117-w-23,y+8],[117-w,y+12]);
       b(117-w+4,y+22,2*w-8,3,detail)
    }
    b(21,253,192,43,deep)
 }else{
    d(a,style==='water'?138:162,36+id%16,sun);
    for(let i=0;i<24;i++){
       const h=17+Math.abs(Math.sin(i*3.81+id))*54+(style==='skyline'&&i%5===0?52:0);
       b(i*10,216-h,12,h+22,i%3===0?dusk:deep);
       for(let j=0;j<h-7;j+=6)if(Math.cos(j+i*id)>.28)b(2+i*10,220-h+j,2.4,1.88,sun)
    }
    if(style==='water'){
       b(0,201,234,96,dusk);
       for(let j=1;j<41;j++)b((a+j*197)%232,202+(j*13)%85,7+j%13,1,j%3?detail:sun);
       for(let i=-1;i<8;i++){
          b(i*32,190,5,33,deep);
          fill(deep,[i*32-4,193],[i*32+9,193],[i*32+5,199],[i*32,199])
       }
       b(0,186,234,8,deep);b(0,184,234,3,sun)
    }else if(style==='dawn'){
       b(0,214,234,20,deep);b(0,196,234,16,whiteInk);
       for(let j=0;j<18;j++)b(2+j*14,199,10,6,dusk);
       b(0,207,234,3,detail);
       for(let j=0;j<3;j++)b(16+j*90,225,10,79,deep)
    }else{
       b(0,213,234,83,deep);
       for(let j=0;j<7;j++)fill(j%2?detail:dusk,[a,198],[-230+j*74,302],[-224+j*74,302])
    }
 }
 b(0,267,234,29,deep);d(20,281,8,sun);t('2',20,280,11,deep);
 t('서울 한 바퀴',35,281,10,whiteInk,'left');t('CITY WALKS',218,281,8,sun,'right')
}
const whiteInk='#fff9f0';

// A passenger looking out of the right-hand doors sees forward to the
// left. Across the tracks both the facing and the direction are reversed.
export function boardDestination(route,j,other=false){
 const stations=route.stations,n=stations.length;
 const index=j+(other?-1:1);
 const loop=stations[0].id===stations.at(-1).id;
 let to=stations[index];
 if(!to&&loop)to=stations[index<0?n-2:1];
 const name=to?.name||(!route.key?(other?'구의':'삼성'):'종착역');
 return {name,arrow:to||!route.key?doorSide(stations[j])>0?'←':'→':''}
}
// Direction screens act as wayfinding. Follow the order of the actual
// service and wrap at Seongsu only on the main line. Share identical
// panels to leave room for detailed local posters on a single atlas.
const interchange=new Set([201,205,208,211,216,220,222,226,230,234,237,239]);
export function viaStations(route,index,other=false){
 const stops=route.stations,step=other?-1:1;
 if(!route.key){
    const nearby=other?['건대입구','성수','왕십리']:['삼성','강남','사당'];
    if(other?stops[index].id>216:stops[index].id<216)nearby.unshift('잠실');
    return nearby.slice(0,3)
 }
 if(route.cars<10){
    const next=stops[index+step],last=stops.at(other?0:-1);
    return next?[...new Set([next.name,last.name])]:[]
 }
 const out=[],end=stops.length-1;
 for(let k=1;k<=end&&out.length<3;k++){
    const next=stops[(index+k*step+end)%end];
    if(interchange.has(next.id))out.push(next.name)
 }
 return out
}
export function signAtlas(route,scale=1){
 const long=route.stations.length>6,service=routeLabel(route),english=labelEn(route);
 const trip=long?service+'  ·  성수 순환':route.stations[0].name+'   →   '+route.stations.at(-1).name;
 // Pack in the same coordinate system on every device. Only the physical
 // canvas shrinks, so route changes never alter sign UVs or door markings.
 const W=4096,H=long?4096:2688,c=canvas(W*scale,H*scale),tiles={},pending=[];
 c.scale(scale,scale);
 const sign=(k,w,h,bg,draw)=>{
   const factor=!long?1:/^(returnClock|clock)/.test(k)?.56:/^green/.test(k)?.5:/^exit/.test(k)?.58:/^other/.test(k)?.41:/^name/.test(k)?.685:/^local/.test(k)?.94:1;
   pending.push({k,w,h,bg,draw,factor,width:Math.floor(w*factor),height:Math.floor(h*factor)})
 };
 // Sort by pixel height before packing. Large routes share one fixed-size
 // texture with their branch signs, local illustrated panels and car labels.
 function paint(){
   const shelves=[];
   for(const {k,w,h,bg,draw,factor,width,height} of pending.sort((a,b)=>b.height-a.height||b.width-a.width)){
      let shelf=shelves.find(row=>row.x+width+3<=W);
      if(!shelf){
         const last=shelves.at(-1),y=last?last.y+last.h+6:3;
         if(y+height+3>H)throw Error('Sign atlas full '+k);
         shelves.push(shelf={y,x:3,h:height})
      }
      const {x,y}=shelf;
      c.save();c.translate(x,y);c.scale(factor,factor);c.beginPath();c.rect(0,0,w,h);c.clip();
      block(c,0,0,w,h,bg);
      draw((...v)=>type(c,...v),(...v)=>block(c,...v),(...v)=>circle(c,...v));
      c.restore();tiles[k]=[(x+1)/W,(y+height-1)/H,(x+width-1)/W,(y+1)/H];shelf.x+=width+6
   }
 }
 const paired=new Map(),aliases={};
 const green='#00a562',dark='#1d2830',ivory='#f4f3ee',amber='#ffcd3b';
 for(let j=0;j<route.stations.length;j++){
    const o=route.stations[j],name=o.name;
    sign('local'+j,234,296,'#142f34',(t,b,d)=>districtPrint(c,{...o,code:codeOf(o)},t,b,d));
    sign('carNext'+j,314,60,'#0b1318',(t,b,d)=>{
       const last=j===route.stations.length-1;
       d(28,30,21,green);t('2',28,29,29);
       t(name,59,19,27,'#ffce63','left',196);
       t(o.en,60,45,14,'#b0f2de','left',183);
       t(o.side===-1?'←':'→',281,19,28,'#f9ffba');
       t(last?'종착':'내리는 문',281,44,12,'#fcfff6','center',54)
    });
    const links=connections(o,route);
    const link=links[0];
    for(const other of [false,true]){
       const dest=boardDestination(route,j,other);
       const left=doorSide(o)>0;
       const key=(other?'other':'name')+j;
       sign(key,896,164,'#fafaf5',(t,b,d)=>{
          const main=left?218:0,cx=main+87,title=main+411;
          const neighbor=left?125:767;
          const ink='#152631',line='#008655';
          b(0,144,896,11,line);b(0,158,896,6,'#acb6ae');
          b(left?218:676,27,2,88,'#d5d9d5');
          d(cx,71,58,line);
          t(codeOf(o),cx,69,46,'#fff','center',104);
          t(name,title,49,63,ink,'center',480);
          t(o.en,title,110,28,'#475964','center',474);
          const dx=dest.arrow?(left?16:-16):0;
          t(dest.name,neighbor+dx,59,32,ink,'center',dest.arrow?139:170);
          if(dest.arrow)t(dest.arrow,left?29:866,59,41,ink,'center',52);
          if(links.length){
             const start=neighbor-(links.length-1)*21;
             links.forEach((q,i)=>{
                const x=start+i*42;
                d(x,109,18,transferColors[q]||line);
                t(q==='본선'||q.endsWith('지선')?'2':q,x,108,24,'#fff','center',31)
             })
          }else t('2호선',neighbor,108,19,'#466157')
       })
    }
    sign('green'+j,768,166,'#027442',(t,b,d)=>{
      d(87,83,61,'#fff');d(87,83,56,'#00834e');t(codeOf(o),87,79,44,'#fff','center',97);
      t(name,161,55,64,'#ffffff','left',452);t(o.en,165,121,30,'#e3fff1','left',451);
      t('→',687,65,83,'#fff');t(service,682,129,20,'#f1fff0')
    });
    if(styleFor(o).bay==='label'||o.id===241){
       sign('plate'+j,487,107,'#017e4b',(t,b,d)=>{
          const bg='#f8f8f2',ink='#192735';
          b(52,7,382,93,bg);d(54,53.5,46,bg);d(433,53.5,46,bg);
          d(54,53.5,40,'#00874f');t(codeOf(o),54,52,29,'#fff','center',68);
          t(name,273,35,43,ink,'center',332);t(o.en,273,76,20,'#40555a','center',332)
       })
    }
    const type=links.join('/');
    if(paired.has(type)){
       aliases['exit'+j]=paired.get(type);
       continue
    }
    paired.set(type,'exit'+j);
    sign('exit'+j,750,110,'#19222c',(t,b,d)=>{
      b(15,13,294,83,'#ffd451');t('↑  나가는 곳',156,43,34,dark);
      t('Exit',147,81,19,dark);
      if(link){
         const w=links.length>2?55:71;
         links.forEach((q,i)=>{
            const x=356+i*w;
            d(x,55,w*.46,transferColors[q]||green);t(q==='본선'||q.endsWith('지선')?'2':q,x,53,w*.58,'#fff','center',w*.83)
         });
         const tx=links.length===1?564:links.length===2?595:618;
         t('갈아타는 곳',tx,39,34,ivory,'center',195);t('Transfer',tx,80,22);
      }else{
         d(393,55,41,green);t('2',393,50,49);
         t(service+'    →',580,39,35);t(english,565,80,20);
      }
    });
 }
 const samseong=route.stations.findIndex(o=>o.id===219);
 if(samseong>=0)samseongSigns(sign,c,route.stations[samseong-1],route.stations[samseong+1]);
 sign('alert',440,104,'#282932',(t,b,d)=>{
    t('⚠',53,45,63,amber);t('발빠짐 주의!',243,32,36,amber);
    t('Watch your step',238,77,21,'#fff')
 });
 sign('stop',184,262,'#efece0',(t,b)=>{
   b(8,8,168,246,'#21252a');b(15,15,154,232,'#fcfaf1');
   t(String(carCount(route)),92,64,80,dark);b(23,127,138,7,dark);t('정지',92,180,50,dark);t('STOP',92,226,21,dark)
 });
 sign('limit55',170,170,'#eabe3f',(t,b,d)=>{d(85,85,78,dark);d(85,85,72,'#f1c238');t('55',84,79,77,dark)});
 sign('clear',338,105,'#081c1b',(t,b,d)=>{t('← 비상구',157,47,52,'#73ffd1')});
 sign('warn',158,158,'#edbc30',(t,b)=>{t('ϟ',79,49,78,'#311d0b');t('전기위험',79,122,24,'#1e140a')});
 for(let n=0;n<16;n++){
   sign('m'+n,104,175,'#efede4',(t,b)=>{
     t(2,52,37,54,'#23323a');b(14,85,76,4,dark);t(32+n,52,123,52,dark)
   });
 }
 // Six distinct public-art prints around the station-specific lightboxes.
 // All shapes and type stay in the existing texture budget.
 for(let n=0;n<6;n++){
    const paper=['#acd7e6','#13223e','#efe7d1','#8b1b27','#134539','#513ea7'][n];
    const ink=n===0?'#123759':n===2?'#283234':'#fff7df';
    sign('poster'+n,290,394,paper,(t,b,d)=>{
       const [title,word]=[['한강 산책','RIVER WALK'],['밤의 서울','SEOUL NIGHT'],['도시와 쉼','MODERN LIVING'],
          ['겨울 음악회','WINTER CONCERT'],['우리의 숲','GREEN SEOUL'],['서울의 오늘','SEOUL TODAY']][n];
       const path=(color,points)=>{
          c.beginPath();
          for(const [x,y] of points)c.lineTo(x,y);
          c.closePath();c.fillStyle=color;c.fill()
       };
       const snow=(top,bottom)=>{
          for(let i=0;i<59;i++)d((i*129.19+22)%290,top+(i*59.47)%(bottom-top),.74+i%4*.44,ink)
       };
       b(19,23,34,3,ink);t('SEOUL    02',271,24,13,ink,'right');
       if(n===0){
          d(211,163,47,'#ffca57');
          for(let i=0;i<3;i++){
             const color=['#7eabb9','#4b89aa','#194c71'][i];
             path(color,[[0,161+i*35],[81,148+i*34],[135,179+i*40],[230,141+i*38],[290,174+i*25],[290,291],[0,291]])
          }
          b(0,222,290,173,'#2178ab');
          for(let j=0;j<56;j++)b((j*93.77)%276,236+(j*61.1)%142,5+j%20,1+j%3,j%3===0?'#ffebce':'#87bfda');
          for(let j=0;j<6;j++){
             const x=j*58-27;
             b(x,210,8,55,ink);b(x-8,219,24,9,ink);b(x-13,205,34,8,ink);
             c.beginPath();c.arc(x+34,211,30,Math.PI,2*Math.PI);c.lineWidth=4;c.strokeStyle=ink;c.stroke()
          }
          b(0,208,290,7,ink)
       }else if(n===1){
          snow(125,306);d(99,188,47,'#f8c76a');d(114,175,40,paper);
          for(let j=0;j<20;j++){
             const x=j*15,h=36+Math.abs(Math.sin(3.9*j))*68;
             b(x,370-h,16,h+32,j%5===0?'#384b87':'#203966');
             for(let k=0;k<h-8;k+=7)if(Math.cos(k+9*j)>.21)b(x+3,375-h+k,3,3.5,'#ffce81')
          }
          path('#0b1730',[[0,391],[0,334],[126,254],[191,266],[290,332],[290,394]]);
          b(151,112,4,171,ink);b(145,152,16,48,'#e7f0ff');b(133,162,40,14,'#fd8a52');b(136,178,34,9,ink);d(153,112,4,'#ff644f')
       }else if(n===2){
          b(23,139,244,199,'#f1ac5f');
          d(96,216,73,'#d25e36');b(23,210,136,128,'#d25e36');
          d(172,244,95,'#367671');b(77,244,190,94,'#367671');d(172,244,61,paper);
          b(111,244,122,94,paper);
          for(let j=0;j<5;j++)b(75+j*17,329-j*17,180-j*17,17,'#203c39');
          d(173,203,18,'#da6a41')
       }else if(n===3){
          snow(134,346);
          for(let i=0;i<4;i++){
             const y=161+i*43,w=37+21*i;
             path(i%2?'#193f3a':'#286052',[[145,y-28],[145+w,y+50],[145-w,y+50]]);
             b(146-w,y+47,w*2-2,2,'#ffca63')
          }
          d(145,136,9,'#ffde8c');b(138,339,14,15,'#fbb94e');
          for(let k=0;k<18;k++)d(145+Math.sin(k*4.2)*(k*4.61),163+9.68*k,k%3+2,k%2?'#ff6438':'#ffde73')
       }else if(n===4){
          for(let i=0;i<3;i++)for(let j=0;j<3;j++){
             const x=61+i*84,y=179+j*69,color=['#80ac74','#eec56b','#bcd091'][(i+2*j)%3];
             if(i===j)d(x,y,31,color);
             else path(color,[[x,y-38],[x-31,y+26],[x+31,y+26]]);
             b(x-2,y,4,34,ink)
          }
       }else{
          const wheel=['#369ccb','#fb7852','#ffe281','#e99ec9'];
          for(let i=0;i<4;i++)for(let k=0;k<3;k++){
             const x=55+i*60,y=177+k*66;
             c.beginPath();c.arc(x,y,32,(k+i)*Math.PI*.5,(k+i+3)*Math.PI*.5);
             c.lineTo(x,y);c.closePath();c.fillStyle=wheel[(2*i+k)%4];c.fill()
          }
       }
       t(title,19,70,43,ink,'left',253,900);t(word,21,111,17,ink,'left');
       b(0,356,290,38,paper);t('서울   •   SEOUL',20,375,13,ink,'left');
       t('0'+(n+1)+' / 06',269,375,12,ink,'right')
    })
 }
 const panels=new Map();
 for(let j=0;j<route.stations.length;j++)for(const other of [false,true]){
    const inside=(route.key!=='outer')!==other,circle=long||!route.key;
    const direction=circle?inside?'내선순환':'외선순환':service;
    const en=circle?inside?'Inner Circle':'Outer Circle':english;
    const via=viaStations(route,j,other);
    const copy=via.length?via.join('  ·  ')+'  방면':'이 역에서 운행을 마칩니다';
    const key=(other?'returnClock':'clock')+j;
    const tag=direction+'/'+copy;
    if(panels.has(tag)){aliases[key]=panels.get(tag);continue}
    panels.set(tag,key);
    sign(key,580,190,'#031218',(t,b,d)=>{
       d(39,45,27,green);t('2',39,43,34);
       t(direction,87,43,32,'#ffd546','left',291);t(en,548,45,22,'#9fd7e6','right',181);
       b(20,81,536,2,'#426467');
       t(copy,21,120,33,'#effbc1','left',529);
       t('열차와 승강장 사이를 주의하세요',23,164,21,'#6fe8d9','left');
       b(0,184,580,6,green)
    })
 }
 const destinations=new Set(route.opposing?.map(t=>destination(route,t))||
   ['외선순환','신도림행','삼성행','서울대입구행','홍대입구행','을지로입구행']);
 destinations.add(carCount(route)===10?routeLabel(route):route.stations.at(-1).name+'행');
 if(route.key==='kkachi')destinations.add('도림천행');
 for(const direction of destinations)sign('led'+direction,342,78,'#1b1310',t=>{
    t(direction,171,38,66,'#ff7428','center',322,700)
 });
 for(let n=0;n<10;n++)sign('ledDigit'+n,47,86,'#1b1310',t=>{
    t(String(n),23.5,41,84,'#ff7428','center',44,700,'Arial')
 });
 sign('bike',280,98,'#1b586d',(t,b)=>{t('잠실철교',141,25,32);t('Jamsil Railway Bridge',140,71,17)});
 sign('ws',130,150,'#eeeeeb',(t,b,d)=>{t('W',65,45,73,'#293033');b(0,105,130,45,'#26282a')});
 for(const gate of portalsOf(route)){
    const st=route.stations.find(x=>x.s>=gate.s)||route.stations.at(-1);
    sign('tunnel'+gate.s,570,97,'#1c312d',(t,b,d)=>{
       d(51,48,33,green);t('2',51,44,34);t(st.name+'    '+st.en,292,44,41,'#fff','center',362);t('→',512,46,45)
    })
 }
 sign('tunnel',570,97,'#1c312d',(t,b,d)=>{d(51,48,33,green);t('2',51,44,34);t('잠실     Jamsil',302,44,41);t('➜',512,46,45)});
 sign('fence',420,95,'#444343',(t,b)=>{
   for(let i=0;i<7;i++){c.beginPath();c.moveTo(-64+i*80,0);c.lineTo(-20+i*80,0);c.lineTo(55+i*80,95);c.lineTo(10+i*80,95);c.fillStyle='#ffd750';c.fill()}
 });
 for(const side of ['L','R']){
   sign('push'+side,330,107,'#0f664c',(t,b,d)=>{
     const left=side==='L';
     t(left?'←':'→',left?53:277,52,67,ivory);
     t('열리는 방향',left?202:127,32,35,ivory);
     t('Stand clear',left?202:127,79,22,'#d5efdf');
     b(0,101,330,6,'#18aa74')
   })
 }
 sign('carMap',1832,196,'#f5f4ee',(t,b,d)=>{
    d(43,38,27,green);t('2',43,37,35);
    t(service,85,35,28,'#142b33','left',211);
    t(english,24,86,20,'#41525d','left',218);
    b(27,110,182,2,'#799094');
    t('서울교통공사',25,143,21,'#3b464d','left');
    t('SEOUL METRO',27,170,14,'#3b464d','left');
    const group=long?[route.stations.slice(0,22),route.stations.slice(22).reverse()]:[route.stations];
    for(let k=0;k<group.length;k++){
      const stops=group[k],y=long?25+k*91:88;
      b(284,y-5,1487,10,green);
      if(long&&k===0){b(1768,y-5,37,10,green);b(1795,y-5,10,97,green);b(1769,y+86,36,10,green)}
      for(const [i,st] of stops.entries()){
         const x=284+1487*i/(stops.length-1);
         const ring=transferColors[st.transfer?.split('·')[0]]||green;
         d(x,y,long?17:29,ring);d(x,y,long?13:23,'#fff');
         t(codeOf(st),x,y-1,long?11:17,'#12462b','center',long?22:41);
         t(st.name,x,y+(long?35:51),long?16:24,'#1a3440','center',long?66:175);
         t(st.en,x,y+(long?52:82),long?9:15,'#425160','center',long?64:195)
      }
    }
 });
 sign('priority',495,90,'#7a3449',(t,b,d)=>{
    d(47,45,31,'#fff0e6');t('♥',47,42,34,'#a53450');
    t('교통약자 배려석',99,28,33,'#fff','left');t('PRIORITY SEATING',100,65,16,'#ffdbdb','left');
    for(let i=0;i<3;i++){
      const x=355+50*i;
      d(x,23,8,'#fff');b(x-6,33,12,24,'#fff');b(x-14,52,14,7,'#fff');b(x-16,56,7,14,'#fff');
      b(x+12,44,4,22,'#ffdedb');b(x-8,63,22,4,'#ffdedb')
    }
 });
 sign('ride',800,80,'#eae6d6',(t,b,d)=>{
    b(0,70,800,10,'#00a05a');d(61,35,29,'#00864a');t('2',61,33,36);
    t(long?service+'  ·  '+(route.key==='inner'?'성수    잠실    강남    홍대입구    시청':'성수    시청    홍대입구    강남    잠실'):route.stations.map(s=>s.name).join('  →  '),439,33,26,'#172633','center',668)
 });
 sign('caution',480,80,'#faf6ed',(t,b)=>{
    b(0,0,18,80,'#d24538');t('출입문에 기대지 마세요',249,36,37,'#321e1e')
 });
 sign('fingers',140,304,'#f0ba3b',(t,b)=>{
    t('⚠',70,62,72,'#202326');t('손 끼임',70,141,31,'#34312c');t('주 의',70,197,34,'#34312c');t('CAUTION',70,260,19,'#34312c')
 });
 for(let n=0;n<40;n++){
   sign('gate'+n,112,69,'#18252b',(t,b)=>{
      b(0,0,112,5,green);t((Math.floor(n/4)+1)+'-'+(n%4+1),56,33,42,ivory,'center',101)
   });
 }
 sign('guide',1080,380,'#efece4',(t,b,d)=>{
   b(0,0,1080,82,'#14332d');d(52,40,30,green);t('2',52,38,37);
   t(service+'  운행 구간',100,36,37,ivory,'left');t(english,1036,39,25,'#d3e4de','right');
   if(long){
      for(let k=0;k<2;k++){
         const list=route.stations.slice(22*k,22*k+22);
         if(k===1)list.reverse();
         const y=108+k*117;
         b(35,y-4,1009,8,green);
         if(!k)b(1036,108,8,117,green);
         for(let [i,st] of list.entries()){
            const x=36+i*46.98,circle=transferColors[st.transfer?.split('·')[0]]||green;
            d(x,y,14,circle);d(x,y,10,'#f6fff9');
            t(codeOf(st),x,y,10,dark,'center',18);
            t(st.name,x,y+(i%2?80:39),15,dark,'center',78);
            t(st.en,x,y+(i%2?97:57),9,'#355064','center',77)
         }
      }
   }else{
   b(0,174,1080,19,green);
   for(let i=0;i<5;i++){
      const st=route.stations[i],x=102+217*i;
      if(st.transfer||[216,218].includes(st.id)){d(x,183,43,'#fff');d(x,183,40,transferColors[st.transfer?.split('·')[0]]||'#de8242')}
      d(x,183,33,green);d(x,183,26,'#fff');t(codeOf(st),x,181,21,'#0a6146','center',47);
      t(st.name,x,254,35,dark,'center',191);t(st.en,x,300,16,'#52616b','center',197)
   }
   }
   b(30,337,1020,2,'#a5afa8');t('서울 지하철   SEOUL METRO',41,357,14,'#436358','left');
   t(trip,1042,356,16,dark,'right');
 });
 sign('info',564,364,'#f7f5ed',(t,b,d)=>{
   b(0,0,564,76,'#213339');d(41,38,22,'#faf8eb');t('i',41,35,33,dark);
   t('이용 안내',88,35,32,ivory,'left');t('Information',542,40,20,'#d8ebe3','right');
   for(let i=0;i<3;i++){
     const y=109+83*i;d(52,y+11,25,['#008a66','#1380ad','#d45425'][i]);t(i+1,52,y+9,27);
     t(['내리는 사람 먼저','노란선 뒤에서 기다려 주세요','발빠짐 주의'][i],105,y-1,25,dark,'left',420);
     t(['Let passengers exit first','Wait behind the yellow line','Watch your step'][i],105,y+30,16,'#586165','left');b(20,y+52,524,1,'#aeb1ae')
   }
 });
 sign('glassStripe',480,78,'#e2e7e3',(t,b,d)=>{
   b(0,0,480,6,'#178456');b(0,72,480,6,'#198054');
   d(45,39,26,'#1b7c56');t('2',45,37,32);
   t('안전문에 기대지 마세요',278,34,33,'#213834','center',371)
 });
 sign('queue',174,256,'#076452',(t,b,d)=>{
   b(8,7,158,242,ivory);b(12,11,150,234,'#076452');
   c.fillStyle=ivory;c.beginPath();c.moveTo(87,28);c.lineTo(149,89);c.lineTo(111,89);
   c.lineTo(111,158);c.lineTo(63,158);c.lineTo(63,89);c.lineTo(25,89);c.fill();
   t('승차',87,198,38,ivory)
 });
 sign('intercom',196,220,'#a52617',(t,b,d)=>{
    d(98,65,43,ivory);t('!',98,59,70,'#ac221b');t('비상통화',98,142,35);t('EMERGENCY',98,185,22);
 });
 paint();
 for(const [key,first] of Object.entries(aliases))tiles[key]=tiles[first];
 return {tiles,canvas:c.canvas}
}

export function dashPainter(){
 const c=canvas(1024,768);let last='';
 return function(sim){
   const cab=sim.cab,step=Math.floor(cab.progress*12),beam=cab.beam;
   let spec=[Math.round(sim.time*7),sim.idx,sim.target.id,sim.notch,sim.auto,sim.state,sim.assisting,sim.assist,sim.willPass,Math.round(sim.kph),cab.power,step,beam,cab.horn].join('-');
   if(last===spec)return;
   last=spec;const o=sim.target,t=(...args)=>type(c,...args),b=(...args)=>block(c,...args);
   const bright='#cef7ed',white='#f6fff7',muted='#83adb6',gold='#ffcd72';
   b(0,0,1024,768,'#07141e');
   b(0,0,1024,59,'#1b3f50');b(0,0,14,59,'#21dfa2');
   t(sim.auto?'자동 운전':sim.assist?'정차 보조':'수동 운전',43,26,31,bright,'left');t(routeLabel(sim.route),545,27,29,bright);
   t(clock(sim.time),976,26,36,'#f4fff8','right');
   t(sim.waiting||sim.complete?'정차역':sim.willPass?'통과역':'다음 역',38,117,33,muted,'left');
   circle(c,98,238,67,'#00a667');t(codeOf(o),98,230,51,white,'center',115);
   t(o.name,386,193,88,white,'center',405);
   t(o.en,386,287,34,'#b3dbeb','center',387);
   b(620,90,3,225,'#22505c');
   const offset=sim.state==='ready'?null:stopReading(sim);
   t(offset?offset.caption+' · '+offset.side:'남은 거리',655,117,31,muted,'left',336);
   t(offset?offset.number:formatMetres(sim.left),910,228,83,gold,'right',260);
   t(offset?offset.unit:'m',925,246,39,white,'left');
   b(12,339,990,4,'#24434f');b(76,405,870,9,'#416678');
   let progress=clamp(1-sim.left/sim.leg),base=sim.firstDisplayed;
   b(76,405,(sim.idx-1-base+progress)*217.5,9,'#37ed9b');
   for(let i=base;i<base+5;i++){
     const x=76+(i-base)*217.5;
     circle(c,x,409,i===sim.idx?20:15,i<=sim.idx?'#30eb9c':muted);circle(c,x,409,7,i===sim.idx?white:'#0d1c22');
     t(sim.stops[i].name,x,475,29,i===sim.idx?white:muted,'center',i===base||i===base+4?139:195);
   }
   b(0,532,1024,236,'#07141e');
   const lamps=[['운전',sim.state==='run'],['출입문',sim.open>0],['상용',sim.brake>.07&&sim.notch!==-8],['비상',sim.notch===-8],['전원',cab.power!=='off'],[cab.lights?beamLabels[beam]:'전조등',cab.lights],['경적',cab.horn],[label(sim.notch),cab.ready]];
   for(let i=0;i<8;i++){
     let [text,on]=lamps[i],x=i%4*168+6,y=538+(i>>2)*111;
     const color=on?i===3?'#ff6248':i===2||i===6||!cab.ready?'#ffbd56':i===5&&beam==='high'?'#87d9ff':'#90ecaf':'#253334';
     b(x,y,156,98,color);t(text,x+78,y+47,33,on?'#203933':'#8d9690');
   }
   b(684,534,340,234,'#11131a');
   if(cab.ready)t(Math.round(sim.kph),850,638,188,gold);
   else{
     b(0,0,1024,531,'#081219');
     if(cab.power==='starting'){
       t('운전 준비 중',512,216,66,bright);
       b(193,320,638,12,'#283d45');b(193,320,638*step/12,12,'#37ed9b')
     }
   }
   return c.canvas
 }
}
