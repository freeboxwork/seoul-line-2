import {signalReading} from './dispatch.js';
import {clock,clamp,stamp} from './sim.js';
import {connections,transferName,routeLabel,codeOf} from './services.js';

// Schematic coordinates. Each station has one location even where two
// services or the two ends of the circle meet. Chainage stays in metres.
function layout(compact){
 const map=new Map();
 const [left,top,radius,w,h,pitch]=compact?[121,127,32,372,496,66]:[132,85,43,896,491,102];
 const y=(h-2*radius)/9;
 for(let i=0;i<10;i++){
   // Leave room on both sides of the two columns of 동대문역사문화공원.
   const x=compact?(w-2*radius-22)*i/9+(i<5?0:i===5?11:22):(w-2*radius)*i/9;
   map.set(i?200+i:243,[left+radius+x,top,'top']);
   map.set(210+i,[left+w,top+radius+y*i,'right']);
   map.set(233+i,[left,top+h-radius-y*i,'left'])
 }
 for(let i=0;i<13;i++)map.set(220+i,[left+w-radius-(w-2*radius)*i/12,top+h,'bottom']);
 for(let i=1;i<=4;i++){
   map.set(2110+i,[left+w-pitch*i,map.get(211)[1],'bottom']);
   map.set(2340+i,[left+pitch*i,map.get(234)[1],'top'])
 }
 return map
}
const wide=layout(false),portrait=layout(true);

function bend(a,b){
 if(a[0]===b[0]||a[1]===b[1])return null;
 return a[2]==='left'||a[2]==='right'?[a[0],b[1]]:[b[0],a[1]]
}
function line(stations,positions){
 const [x,y]=positions.get(stations[0].id);
 let path='M'+x+' '+y;
 for(let i=1;i<stations.length;i++){
   const a=positions.get(stations[i-1].id),b=positions.get(stations[i].id);
   const c=bend(a,b);
   path+=(c?' Q'+c.join(' ')+' ':' L')+b[0]+' '+b[1]
 }
 return path
}
export function diagramPoint(route,index,s,positions=wide){
 const st=route.stations,i=Math.max(1,index);
 const a=positions.get(st[i-1].id),b=positions.get(st[i].id);
 const c=bend(a,b)||[(a[0]+b[0])/2,(a[1]+b[1])/2];
 const t=clamp((s-st[i-1].s)/(st[i].s-st[i-1].s)),u=1-t;
 const at=j=>u*u*a[j]+2*u*t*c[j]+t*t*b[j];
 const slope=j=>u*(c[j]-a[j])+t*(b[j]-c[j]);
 const angle=Math.atan2(slope(1),slope(0));
 return [at(0)-Math.sin(angle)*14,at(1)+Math.cos(angle)*14,angle*180/Math.PI]
}

const id=name=>document.getElementById(name);
function put(name,value){
 const el=id(name);
 if(el.textContent!==value)el.textContent=value
}
const ns='http://www.w3.org/2000/svg';
const inward=r=>['inner','seongsu','sinjeong'].includes(r.key);
const trainKey=t=>t.route.key+'/'+t.number;
const displayName=t=>t.number+' · '+t.label;
const split={205:['동대문역사','문화공원'],228:['서울대','입구'],232:['구로디지털','단지']};
// Preserve the timetable pin when a train is held. Only a known release
// time can be shown as an adjusted departure. A queue may still grow.
export function timetableLine(t,d,stopped){
 const s=d.run;
 if(t.mine){
   if(s.untimed)return '자유 운전';
   if(s.willPass)return '무정차 통과';
   if(s.state==='ready')return d.blocksDeparture?'출발 대기 · 관제 조정':'출발 기준 '+clock(stamp(s.here.departure)+s.scheduleOffset);
   if(s.waiting)return '도착 시각 '+clock(s.stopsMade.at(-1).at);
   return '도착 목표 '+clock(s.due)+(s.controlDelay>=1?' · 관제 보정':'')
 }
 const {row,start,end}=t.trip;
 if(d.time<row[2]-30||t.index<start||t.index>end)return '본선 진입 중';
 if(d.time-t.delay>row.at(-1)+30)return '본선 운행 종료';
 const depart=stopped&&t.index<end;
 const pin=row[2+2*(t.index-start)+(depart?1:0)];
 const event=depart?'출발':'도착';
 const held=d.training?.number===t.number&&d.training.departure===pin&&depart;
 if(t.delay>0&&!held&&t.speed===0&&!stopped)return '시간표 '+clock(pin)+' 도착 · 대기 중';
 const adjusted=held?d.training.release:pin+t.delay;
 return event+' 시각 '+clock(pin)+(adjusted-pin>=1?' → '+clock(adjusted):'')
}
function station(st,positions){
 const [x,y,edge]=positions.get(st.id);
 const up=edge==='top',flat=up||edge==='bottom';
 const narrow=positions===portrait;
 const text=narrow&&st.id===2343?['신정','네거리']:narrow&&st.id===2342?['양천','구청']:split[st.id]||[st.name];
 const offset=flat?0:edge==='left'?-32:32;
 const top=flat?(up?-37-(text.length-1)*19:50):6;
 const anchor=flat?'middle':edge==='left'?'end':'start';
 let label;
 if(narrow&&flat&&st.id<1000){
   const parts=st.id===205?text:[st.name];
   const height=Math.max(...parts.map(t=>t.length));
   label=parts.map((part,k)=>'<text text-anchor="middle">'+Array.from(part,(ch,j)=>
     '<tspan x="'+((k-(parts.length-1)*.5)*18)+'" y="'+((up?-35-(height-1)*17:45)+j*17)+'">'+ch+'</tspan>'
     ).join('')+'</text>').join('')
 }else label='<text x="'+offset+'" y="'+top+'" text-anchor="'+anchor+'">'+text[0]+
   (text.length===2?'<tspan x="0" dy="19">'+text[1]+'</tspan>':'')+'</text>';
 return '<g id="node'+st.id+'" transform="translate('+x+' '+y+')" class="stationMark">'+
   (st.transfer?'<circle r="9" class="interchange"/>':'')+'<circle r="5"/>'+label+'</g>'
}
function diagram(routes,positions){
 const tight=positions===portrait;
 const stops=new Map(),track=[];
 for(const {route} of routes){
   if(!inward(route))continue;
   for(const st of route.stations)if(!stops.has(st.id))stops.set(st.id,st);
   track.push(line(route.stations,positions))
 }
 const branches=tight?'<text x="176" y="213" text-anchor="middle">성수지선</text><text x="437" y="549" text-anchor="middle">신정지선</text>':
   '<text x="560" y="179" text-anchor="end">성수지선</text><text x="600" y="494">신정지선</text>';
 return '<svg id="networkPanel" viewBox="0 0 '+(tight?'614 790':'1160 662')+'" xmlns="'+ns+'" aria-label="2호선 본선, 성수지선, 신정지선">'+
    '<defs><pattern id="nodeGrid" width="29" height="29" patternUnits="userSpaceOnUse">'+
    '<circle cx="1" cy="1" r="1" fill="#28414e"/></pattern></defs>'+
    '<rect width="100%" height="100%" fill="url(#nodeGrid)"/>'+
    '<g class="tracks"><path d="'+track.join(' ')+'"/><path id="diagramTrip"/><path id="diagramDone"/></g>'+
    Array.from(stops.values(),st=>station(st,positions)).join('')+
    '<g class="branchName">'+branches+'</g>'+
    '<g id="selectedLeg" text-anchor="middle" transform="'+(tight?'translate(-273 45)':'')+'">'+
    '<text id="focusTitle" x="580" y="284"/>'+
    '<g transform="'+(tight?'translate(406 0) scale(.30 1)':'')+'">'+
    '<path d="M409 329H751" stroke="#426171" stroke-width="5" stroke-linecap="round"/>'+
    '<path id="journeyBar" d="M409 329H751" pathLength="1" stroke-dasharray="0 1" stroke-width="5" stroke-linecap="round"/>'+
    '<circle cx="409" cy="329" r="6"/><circle cx="751" cy="329" r="6"/></g>'+
    '<path id="journeyArrow" d="M-10 -9L12 0L-10 9L-6 0Z"/>'+
    '<text id="focusFrom" x="'+(tight?510:385)+'" y="338" text-anchor="end"/><text id="focusTo" x="'+(tight?650:775)+'" y="338" text-anchor="start"/>'+
    '<text id="focusStats" x="580" y="383"/></g>'+
    '<g id="trainMarkers"></g></svg>'
}

const iconPath='M-8 -7L9 0L-8 7L-5 0Z';
function marker(train,mine){
 const g=document.createElementNS(ns,'g');
 g.setAttribute('class','fleetMarker '+(mine?'mine':inward(train.route)?'inner':'outer'));
 g.dataset.train=mine?'me':trainKey(train);
 const title=document.createElementNS(ns,'title');
 title.textContent=(mine?'내 열차 ':'')+displayName(train);
 g.appendChild(title);
 const hit=document.createElementNS(ns,'circle');
 hit.setAttribute('r',mine?16:13);
 g.appendChild(hit);
 const arrow=document.createElementNS(ns,'path');
 arrow.setAttribute('d',iconPath);
 g.appendChild(arrow);
 return g
}

export function controlMap(sim){
 const area=id('trackScroll'),select=id('trainSelect');
 let selected='me',key='',listKey='',lastMessage,previous,positions,nextFrame=0;
 const markerList=new Map();
 function choose(k,center=true){
   selected=k;key='';update(true);
   if(!center)return;
   const node=markerList.get(selected);
   if(!node)return;
   const p=node.getBoundingClientRect(),r=area.getBoundingClientRect();
   area.scrollLeft+=p.x+p.width*.5-r.x-r.width*.5;
   area.scrollTop+=p.y+p.height*.5-r.y-r.height*.5
 }
 area.addEventListener('click',e=>{
    const el=e.target.closest('[data-train]');
    if(el)choose(el.dataset.train,false)
 });
 // Touch and trackpad scrolling use the native scroll container. A mouse
 // can drag the enlarged diagram without grabbing a moving train marker.
 let drag=null;
 area.addEventListener('pointerdown',e=>{
   if(e.pointerType!=='mouse'||e.button!==0||!area.classList.contains('enlarged')||
      e.target.closest('[data-train]')||e.target===area)return;
   area.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX+area.scrollLeft,y:e.clientY+area.scrollTop}
 });
 area.addEventListener('pointermove',e=>{
   if(e.pointerId!==drag?.id)return;
   area.scrollLeft=drag.x-e.clientX;area.scrollTop=drag.y-e.clientY
 });
 area.addEventListener('lostpointercapture',()=>{drag=null});
 select.onchange=()=>choose(select.value);
 id('myTrain').onclick=()=>choose('me');
 id('deskHeadway').onclick=()=>{if(sim.dispatch?.leader)choose(trainKey(sim.dispatch.leader))};
 id('mapZoom').onclick=()=>{
   const big=area.classList.toggle('enlarged');
   id('mapZoom').setAttribute('aria-pressed',big);put('mapZoom',big?'전체':'확대');choose(selected)
 };
 function stations(){
   const {stops,startIndex,finishIndex,idx}=sim;
   id('diagramTrip').setAttribute('d',line(stops.slice(startIndex,finishIndex+1),positions));
   id('diagramDone').setAttribute('d',line(stops.slice(startIndex,idx+(sim.waiting?1:0)),positions));
   for(const el of area.querySelectorAll('.stationMark.active'))el.classList.remove('active');
   id('node'+sim.target.id).classList.add('active');
   if(sim.state==='ready')id('node'+sim.here.id).classList.add('active')
 }
 function details(t){
   const mine=t.mine,seq=t.route.stations;
   const i=!mine&&t.index===t.trip.start&&t.index<t.trip.end?t.index+1:Math.max(1,t.index);
   const a=seq[i-1],b=seq[i];
   const progress=clamp((t.s-a.s)/(b.s-a.s));
   const stopped=mine?(sim.waiting||sim.state==='ready'):!t.speed&&Math.abs(seq[t.index].s-t.s)<.1;
   const st=stopped&&progress<.5?a:b;
   const distance=Math.round(Math.max(0,b.s-t.s));
   const speed=Math.round(3.6*t.speed)+' km/h';
   const status=mine&&sim.dispatch.held?'신호 대기':mine&&sim.willPass?'무정차 통과':
     stopped?mine&&sim.state==='ready'?'출발 준비':'정차 중':t.speed<.02?'대기 중':'운행 중';
   const transfer=connections(st,t.route).map(transferName);
   put('focusTitle',(mine?'내 열차  ·  ':'')+displayName(t));
   const compact=positions===portrait;
   for(const [name,st] of [['focusFrom',a],['focusTo',b]]){
     const el=id(name);
     if(el.textContent===st.name)continue;
     const parts=compact&&st.name.length>5?split[st.id]:null;
     if(parts){
       el.replaceChildren(...parts.map((part,i)=>{
         const span=document.createElementNS(ns,'tspan');
         span.setAttribute('x',el.getAttribute('x'));
         span.setAttribute('dy',i?21:-10);span.textContent=part;return span
       }))
     }else el.textContent=st.name;
     el.style.fontSize=compact?(st.name.length>4?'19px':'22px'):''
   }
   put('focusStats',stopped?st.name+'  ·  '+status:speed+'   /   '+distance.toLocaleString('en-US')+' m 남음');
   const leg=id('selectedLeg');
   leg.setAttribute('class',mine?'mine':inward(t.route)?'inner':'outer');
   id('journeyBar').setAttribute('stroke-dasharray',progress+' 1');
   id('journeyArrow').setAttribute('transform','translate('+(580+(progress-.5)*(compact?102.6:342))+' 329)');
   put('trainJourney',stopped?st.name+' · '+status:a.name+' → '+b.name);
   put('trainDetail',speed+(mine?' · '+(sim.auto?'자동 운전':'직접 운전'):stopped?'':' · '+status)+(t.delay>1?' · 관제 조정':''));
   put('trainSchedule',timetableLine(t,sim.dispatch,stopped));
   put('trainTransfer',codeOf(st)+' '+st.name+(transfer.length?' · '+transfer.join(' · ')+' 환승':' · 환승 없음'))
 }
 function update(force=false){
   const d=sim.dispatch;
   if(!d||id('trafficBody').hidden||!positions)return;
   const now=performance.now();
   if(!force&&now<nextFrame&&d.current===lastMessage)return;
   nextFrame=now+76;
   const current=[sim.route.key,sim.idx,sim.startIndex,sim.finishIndex,sim.state].join('/');
   if(key!==current){key=current;stations()}
   const index=d.route.stations.findIndex((st,i)=>i>0&&st.id===sim.target.id);
   const myLabel=d.route.cars===10?routeLabel(d.route):d.route.stations.at(-1).name+'행';
   const mine={mine:true,route:d.route,number:sim.route.train,label:myLabel,
     s:sim.s+d.origin,index,speed:sim.v};
   const trains=d.network().sort((a,b)=>a.number-b.number);
   const keys=trains.map(trainKey),signature=trainKey(mine)+' '+keys.join(' ');
   if(listKey!==signature||d!==previous){
     listKey=signature;previous=d;
     const options=[new Option('내 열차 '+displayName(mine),'me')];
     for(const t of trains)options.push(new Option(displayName(t),trainKey(t)));
     select.replaceChildren(...options);
     if(!keys.includes(selected))selected='me';
     const live=new Set([...keys,'me']);
     for(const [k,g] of markerList)if(!live.has(k)){g.remove();markerList.delete(k)}
   }
   if(select.value!==selected)select.value=selected;
   let focus=mine;
   const [mx,my]=diagramPoint(mine.route,mine.index,mine.s,positions);
   for(const t of [...trains,mine]){
     const k=t.mine?'me':trainKey(t);
     let g=markerList.get(k);
     if(!g){
       g=marker(t,t.mine);id('trainMarkers').appendChild(g);markerList.set(k,g)
     }
     let [x,y,angle]=diagramPoint(t.route,t.index,t.s,positions);
     // With short headways two arrows may be less than one symbol apart.
     // Offset the other marker across the line, preserving its progress.
     if(!t.mine&&t.route===d.route&&Math.hypot(x-mx,y-my)<31){
       const r=angle*Math.PI/180;
       x-=Math.sin(r)*28;y+=Math.cos(r)*28
     }
     if(t.mine&&g.firstChild.textContent!=='내 열차 '+displayName(t))g.firstChild.textContent='내 열차 '+displayName(t);
     g.setAttribute('transform','translate('+x+' '+y+') rotate('+angle+')');
     g.classList.toggle('picked',selected===k);
     if(selected===k)focus=t
   }
   const picked=markerList.get(selected);
   if(picked.nextSibling)picked.parentNode.appendChild(picked);
   details(focus);
   const {label,headway,order}=signalReading(d);
   id('block').dataset.aspect=d.aspect;
   put('deskSignal',sim.cab.ready?label:'전원 꺼짐');put('deskOrder',sim.cab.ready?order:'운전 준비 전');
   id('deskHeadway').disabled=!d.leader;
   put('deskHeadway',headway);
   put('controlClock',clock(d.time));put('fleetSize','가상 열차 '+trains.length+'대');
   put('controlStatus',sim.paused?(sim.auto?'일시정지':'직접 운전 · 일시정지'):d.training?'관제 체험':'자동 운전 · '+sim.rate+'×');
   put('routeStep',sim.state==='ready'?sim.here.name+' 출발 준비':sim.waiting?sim.target.name+' 정차':sim.here.name+' → '+sim.target.name);
   if(lastMessage!==d.current){
     lastMessage=d.current;
     const items=d.log.map(msg=>{
       const row=document.createElement('li'),time=document.createElement('time');
       const report=msg.number&&['stop','hold','caution'].includes(msg.kind);
       time.textContent=clock(msg.at-d.offset)+(report?' · 앞 열차 '+msg.number:'');
       row.append(time,msg.text);return row
     });
     if(!items.length){
       const empty=document.createElement('li');empty.textContent='운행을 시작하면 무전이 표시돼요.';items.push(empty)
     }
     id('calls').replaceChildren(...items)
   }
 }
 function resize(){
   if(!sim.dispatch||id('trafficBody').hidden||!area.clientWidth)return;
   const layout=area.clientWidth<710&&area.clientHeight>area.clientWidth*.88?portrait:wide;
   if(layout!==positions){
     positions=layout;
     area.classList.toggle('vertical',positions===portrait);
     area.innerHTML=diagram(sim.dispatch.lanes,positions);
     markerList.clear();key='';
     update(true)
   }
 }
 new ResizeObserver(resize).observe(area);
 function open(){
   area.classList.remove('enlarged');
   id('mapZoom').setAttribute('aria-pressed','false');put('mapZoom','확대');
   resize();
   lastMessage=undefined;
   choose('me')
 }
 return {open,update}
}
