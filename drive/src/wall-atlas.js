import {canvas,type} from './labels.js';
import {codeOf,connections,transferColors,routeLabel,labelEn} from './services.js';

// Match each printed insert to its physical opening, including the offset
// cab door. Keep a gutter around every print to protect its mip levels.
const W=2048,H=1664;
const prints=[
 ['mapCab',16,16,.518,968],['mapRear',850,16,.732,968],
 ['infoCab',16,1016,.946,626],['infoRear',1010,1016,.732,626]
].map(([key,x,y,width,h])=>({key,x,y,w:Math.round(width*h/.626),h}));
export const wallTiles=Object.fromEntries(prints.map(({key,x,y,w,h})=>
 [key,[2+(x+1)/W,(y+h-1)/H,2+(x+w-1)/W,(y+1)/H]]));

export function wallAtlas(route,scale=1){
 const c=canvas(W*scale,H*scale),paper='#f7f8f2',navy='#122f35',green='#00864e',line='#39b16f',grey='#475c65';
 c.scale(scale,scale);
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const dot=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()};
 const text=(s,x,y,h,color=navy,w=999,align='left',weight=700)=>type(c,s,x,y,h,color,align,w,weight);
 const badge=(s,x,y,r,col=green,f=1)=>{dot(x,y,r,col);text(s,x,y-1,r*f,'#fff',1.75*r,'center')};
 const long=route.stations.length>6;
 function map(w,h){
   const stops=long?route.stations.slice(0,43):route.stations;
   rect(0,0,w,139,'#0c392f');badge('2',76,70,48,line,1.25);
   text(routeLabel(route)+' 운행 구간',156,49,49,paper,w-177);
   text(labelEn(route),158,102,29,'#d1eee1',w-184,'left',500);
   const cols=long?3:1,rows=Math.ceil(stops.length/cols),span=(w-46)/cols;
   const pitch=(h-220)/rows;
   for(let j=0;j<cols;j++){
     const group=stops.slice(j*rows,j*rows+rows),x=23+j*span+(long?30:61);
     const y=154+pitch*.5,r=long?21:47;
     rect(x-r*.15,y,r*.3,(group.length-1)*pitch,line);
     group.forEach((s,i)=>{
       const v=y+i*pitch,transfers=connections(s,route);
       dot(x,v,r,transferColors[transfers[0]]||green);dot(x,v,r*.8,paper);
       text(codeOf(s),x,v-1,r*.65,navy,r*1.45,'center');
       if(long)text(s.name,x+31,v-1,26,navy,span-74);
       else{
         const start=x+81;
         text(s.name,start,v-21,48,navy,w-start-225);
         text(s.en,start,v+30,29,grey,w-start-210,'left',500);
         transfers.slice(0,3).forEach((code,index)=>{
           const cx=w-68-74*index,color=transferColors[code]||green;
           badge(code,cx,v,32,color,1.1)
         });
         if(i<group.length-1)rect(start,v+pitch*.5,w-start-40,2,'#d2ded8')
       }
     })
   }
   rect(27,h-65,w-54,2,'#a4b9af');
   text('서울 지하철   SEOUL METRO',34,h-34,21,'#466858',326);
   text(stops[0].name+'  →  '+(long?stops[0]:stops.at(-1)).name,w-33,h-34,23,navy,w-392,'right')
 }
 function info(w,h){
   rect(0,0,w,124,navy);badge('i',70,62,39,'#168262',1.26);
   text('이용 안내',137,58,49,paper);text('Information',w-34,64,30,'#e1edec',270,'right',500);
   const notes=[['내리는 사람 먼저','Let passengers exit first'],['노란선 뒤에서 기다려 주세요','Wait behind the yellow line'],['발빠짐 주의','Watch your step']];
   notes.forEach(([ko,en],i)=>{
     const y=126+(i+.5)*(h-130)/3;
     badge(i+1,82,y,40,[green,'#17689d','#de5c28'][i]);
     text(ko,155,y-28,43,navy,w-192);text(en,155,y+29,29,grey,w-192,'left',500);
     if(i<2)rect(33,y+82,w-66,2,'#d2ded8')
   })
 }
 for(const {key,x,y,w,h} of prints){
   c.save();c.translate(x,y);rect(-8,-8,w+16,h+16,paper);
   (key.startsWith('map')?map:info)(w,h);c.restore()
 }
 return c.canvas
}
