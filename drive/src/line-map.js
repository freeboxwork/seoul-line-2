import {alignment} from './path.js';
import {onDismiss,icon} from './ui.js';
import {controlMap} from './control-map.js';
import {eyeSetback} from './consist.js';
import {stationFinder,mapCalls} from './stop-search.js';
import {drawConsist,exitSigns,outlineLayer} from './map-detail.js';
import {clamp,formatMetres} from './sim.js';
import {routeName,codeOf,doorText,departureFor,transferColors,connections,transferName} from './services.js';

// The 3D world is in metres in a rotated Korean central belt projection.
// Undo the rotation and use screen Y down, so the same train can move on a
// surveyed street map and a curved track without interpolation between stops.
export function mapPoint([g,f],x,y){
 return [x*g+y*f,x*f-y*g]
}
export function mapAlignment(axis,route){
 const path=alignment(route);
 const locate=s=>{
   const [x,,z]=path.at(s-route.lead);
   return mapPoint(axis,x,-z)
 };
 const stops=route.stations.map(o=>({...o,point:locate(o.s)}));
 // Pick a single scale for an entire leg. A winding viaduct can go
 // farther east or west than either endpoint. Include the whole curve
 // without changing zoom each frame or redrawing the street atlas.
 const reach=stops.map(({s,point:[x,y]},i)=>{
    let dx=0,dy=0;
    for(let at=i?stops[i-1].s:s;at<s;at+=route.ds){
       const [px,py]=locate(at);
       dx=Math.max(dx,Math.abs(x-px));dy=Math.max(dy,Math.abs(y-py))
    }
    return [dx+route.ds,dy+route.ds]
 });
 const sample=s=>(s-route.start-route.lead)/route.ds;
 const nextSample=s=>Math.floor(sample(s))+1;
 const first=nextSample(0);
 const points=[stops[0].point,...route.path.slice(first,Math.ceil(sample(path.end)))
        .map(q=>mapPoint(axis,q[0],q[1])),stops.at(-1).point];
 // Keep a muted complete route beneath the chosen trip. Use the
 // interpolated station centre before resuming the five-metre samples.
 const fromStop=(i,end=stops.length-1)=>{
   if(!i&&end===stops.length-1)return points;
   const a=1+nextSample(stops[i].s)-first,b=1+Math.ceil(sample(stops[end].s))-first;
   return [stops[i].point,...points.slice(a,b),stops[end].point]
 };
 return {locate,stops,reach,points,fromStop}
}
// Look along the line toward the next stop. Leave room for the arrow,
// map controls and attribution even in a short landscape phone window.
export function miniFrame(model,idx,at,w,h){
 const [x,y]=model.stops[idx].point,[dx,dy]=model.reach[idx];
 const width=Math.max(w*.36,w-84),height=Math.max(h*.432,h-49);
 const unit=Math.min(.128,w/1780,width/dx,height/dy);
 const limit=(v,m)=>clamp(v,-.5*m/unit,.5*m/unit);
 const u=at[0]+limit((x-at[0])*.5,width);
 const v=at[1]+limit((y-at[1])*.5,height);
 return {p:[u,v],unit}
}
const landmarks=new Set(['남산','서울숲','여의도공원','선유도공원','서서울호수공원','하늘공원','올림픽공원','관악산','용산공원','서울월드컵경기장']);
const lineIndex=route=>route.cars===4?1:route.cars===6?2:0;
function pathOf(raw,pockets=false){
 const path=new Path2D();
 for(const xy of raw){
    if(xy.length<4)continue;
    path.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2)path.lineTo(xy[i],xy[i+1]);
    if(pockets)path.closePath()
 }
 return path
}
function poly(points){return pathOf([points.flat()])}
const dot=(c,x,y,r,color)=>{
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
};
const id=n=>document.getElementById(n);
const colors=['#3a4c56','#495d67','#556974','#617782','#4e5e64'];
export function liveMap(sim,opt,sound,services,roads,refresh,plan){
 const {axis}=roads;
 const sheets=services.map(r=>mapAlignment(axis,r));
 const base=[sheets[1],sheets[3],sheets[5]];
 const subset=base.flatMap(s=>s.stops);
 const xs=subset.map(o=>o.point[0]),ys=subset.map(o=>o.point[1]);
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const center=[(x1+x0)/2,(y1+y0)/2];
 const shapes=roads.layers.map(paths=>pathOf(paths));
 const outlines=outlineLayer(roads.detail);
 // Keep these local OSM shapes out of the moving minimap and the overview.
 const shore=roads.detail.shore;
 let edges;
 function crossings(c,z){
    if(z<.137||!shore)return;
    edges??={decks:pathOf(shore.decks,true),cycle:pathOf(shore.cycle),links:pathOf(shore.link),
       platforms:pathOf(shore.platforms.map(p=>p[1]),true)};
    c.save();
    c.globalAlpha=Math.min(1,(z-.137)*6);
    c.fillStyle='#263e4c';c.strokeStyle='#6f8c99';c.lineWidth=1/z;
    c.fill(edges.decks);c.stroke(edges.decks);
    c.strokeStyle='#577575';c.lineWidth=Math.max(.86/z,1.48);c.stroke(edges.links);
    c.strokeStyle='#497c7d';c.lineWidth=Math.max(1.12/z,2.12);c.stroke(edges.cycle);
    if(z>=.42){
       c.fillStyle='#386554';c.strokeStyle='#8fbeab';c.lineWidth=.9/z;
       c.fill(edges.platforms);c.stroke(edges.platforms)
    }
    c.restore()
 }
 const streets=roads.tiles.map(([x,y,raw])=>({x,y,raw}));
 const access=base.flatMap((s,i)=>(services[1+i*2].bridges||[]).map(gate=>{
    const [x,y]=s.locate((gate.hi+gate.lo)*.5+services[1+i*2].lead);
    return ['span',x,y,gate.name]
 }));
 const places=[...access,...roads.places];
 const names={place:[.098,'#dcceb3',.96],civic:[.247,'#c5bfa9',.9],span:[.053,'#abd5dd',1.03],han:[0,'#70b4d8',1.05],river:[.059,'#6aadc9',.86],
     park:[.051,'#76ac9d',.89],peak:[.033,'#769d93',.94],dong:[.044,'#809cae',.98],
     bridge:[.139,'#95acb9',.89],road:[.135,'#9cb0bc',.84],avenue:[.313,'#9db3bf',.89],lane:[.509,'#849eac',.81]};
 const filters=Object.keys(names);
 places.sort((a,b)=>filters.indexOf(a[0])-filters.indexOf(b[0]));
 const miniPlaces=places.filter(([kind])=>['han','span','river','park'].includes(kind));
 const land=pathOf(roads.park.flat(),true),water=pathOf(roads.water.flat(),true);
 const expand=id('mapDialog'),mini=id('miniChart'),large=id('lineChart');
 const panel=controlMap(sim);
 let diagram=false,stopped=false;
 const backing=document.createElement('canvas');
 let route=null,origin=-1,finish=-1,background=null,model,lines,course,zoom=0,focus=center,drag=null,paused=false;
 let frameKey='',small=true,compact=false;
 let chosen=null,proposal=null,hotspots=[],stations=new Map(),screenToMap=null;
 const overview=(w,h)=>Math.max(.0005,Math.min((w-64)/(x1-x0),(h-56)/(y1-y0)));
 const zoomTo=resolution=>Math.max(0,Math.ceil(Math.log(resolution/overview(large.clientWidth,large.clientHeight))/Math.log(1.66)));
 const maxZoom=()=>clamp(zoomTo(1.14),6,12);
 const reset=()=>{zoom=0;focus=center};
 const pointOf=e=>{
    const r=large.getBoundingClientRect();
    return [e.clientX-r.left,e.clientY-r.top]
 };
 function selectStation(st,follow=false){
    chosen=st;id('stationDetail').hidden=!st;proposal=null;
    if(st){
       id('mapDepart').hidden=!plan||!departureFor(services,route,st);
       const obj=mapCalls(sim).get(st.id);
       const links=connections(st,sim.route);
       id('stationNumber').textContent=codeOf(st);
       id('selectedName').textContent=st.name;
       id('selectedEnglish').textContent=st.en;
       const facts=id('stationFacts');
       facts.textContent=[st.level,st.platform].filter(Boolean).join('  ·  ');
       if(links.length){
          facts.append('  ·  환승');
          for(const line of links){
             const label=document.createElement('span');
             label.style.setProperty('--swatch',transferColors[line]||'#00976b');
             label.textContent=transferName(line);facts.append(label)
          }
       }
       const schedule=id('stationSchedule');
       schedule.replaceChildren();
       if(!obj)schedule.textContent='현재 운행 구간 밖';
       else{
          const {arrival,departure,pass,status}=sim.callInfo(obj);
          const times=[];
          if(pass)times.push(pass);
          if(status)times.push(status);
          if(arrival)times.push('도착 '+arrival);
          if(departure)times.push('출발 '+departure);
          if(arrival||status&&status!=='출발역')times.push(doorText(obj)+' 문');
          for(const label of times){
             const part=document.createElement('span');
             part.textContent=label;
             if(schedule.childElementCount)schedule.append(' ');
             schedule.append(part)
          }
       }
       if(follow){
          zoom=Math.max(zoom,2);
          focus=st.point
       }
    }
    frameKey='';draw()
 }
 const finder=stationFinder(expand,stations,sim,st=>{
    zoom=Math.max(zoom,zoomTo(.128));
    selectStation(st,true)
 });
 id('deselect').onclick=()=>selectStation(null);
 id('mapNear').onclick=()=>{
    if(!chosen)return;
    focus=chosen.point;zoom=clamp(zoomTo(.73),2,maxZoom());
    frameKey='';draw()
 };
 function backgroundLayer(w,h,p,unit,dpr){
    // Redraw the atlas with a margin only once every several hundred metres.
    const margin=small?84:10;
    if(!background||background.unit!==unit||background.route!==route||background.w!==w||background.h!==h||
       background.dpr!==dpr||Math.abs(p[0]-background.p[0])*unit>margin-3||Math.abs(p[1]-background.p[1])*unit>margin-3){
       background={p,w,h,dpr,unit,route};
       const W=w+margin*2,H=h+margin*2;
       backing.width=Math.ceil(W*dpr);backing.height=Math.ceil(H*dpr);
       const c=backing.getContext('2d',{alpha:false});
       c.scale(dpr,dpr);c.fillStyle='#122733';c.fillRect(0,0,W,H);
       c.translate(W*.5,H*.5);c.scale(unit,unit);c.translate(-p[0],-p[1]);
       c.fillStyle='#193d37';c.fill(land,'evenodd');
       c.fillStyle='#14516e';c.fill(water,'evenodd');
       c.lineJoin='round';c.lineCap='round';
       if(!small){outlines(c,p,unit,W,H);crossings(c,unit)}
       if(unit>.061){
          c.strokeStyle='#35505e';c.lineWidth=Math.max(2.26,.75/unit);c.globalAlpha=Math.min(1,(unit-.061)*22);
          const rx=W*.5/unit,ry=H*.5/unit;
          for(const tile of streets){
             if(tile.x>p[0]+rx||tile.x+1400<p[0]-rx||tile.y>p[1]+ry||tile.y+1400<p[1]-ry)continue;
             tile.path??=pathOf(tile.raw);
             c.stroke(tile.path)
          }
       }
       const wide=unit>.072?1:.68;
       for(const type of [4,0,1,2,3]){
          c.strokeStyle=colors[type];c.lineWidth=Math.max(wide*[.72,.95,1.29,1.62,1.32][type]/unit,[4.5,5.6,7.4,8.5,1.6][type]);
          if(type===4)c.setLineDash([3/unit,3/unit]);else c.setLineDash([]);
          c.globalAlpha=type===0?.66:.82;c.stroke(shapes[type])
       }
       c.globalAlpha=1;c.setLineDash([]);
       // Trace all three lines with a wide dark casing; highlight the selected run.
       const width=small?3.5:4.5;
       for(const [list,color,size] of [[lines,'#061a25',width+3.5],[lines,'#52987e',width-.74],[[course],'#44e49b',width]]){
          c.lineWidth=size/unit;c.strokeStyle=color;
          for(const path of list)c.stroke(path)
       }
    }
    return [margin+(p[0]-background.p[0])*unit,margin+(p[1]-background.p[1])*unit]
 }
 // A station under inspection belongs in the uncovered part of the map.
 // Do not apply this offset to manual panning or a cursor-anchored zoom.
 function framedStop(unit,w,h,train){
    if(!chosen||chosen.point!==focus)return focus;
    const info=id('stationDetail');
    const side=w>h;
    const left=side?info.offsetLeft+info.offsetWidth+13:0;
    const top=!side&&info.offsetTop<h*.5?info.offsetTop+info.offsetHeight+10:0;
    const bottom=!side&&info.offsetTop>=h*.5?info.offsetTop-8:h;
    const right=w-48;
    // Keep the train visible when the camera can comfortably fit both.
    function position(x,dx,lo,hi){
       const mid=(lo+hi)*.5;
       if(Math.abs(dx)>hi-lo-49)return mid;
       return clamp(clamp(x,lo+28,hi-28),lo+19-dx,hi-19-dx)
    }
    const x=position(left>w*.24?(left+right)*.5:w*.5,(train[0]-focus[0])*unit,left,right);
    const y=position(bottom-top<h*.81?(bottom+top)*.5:h*.5,(train[1]-focus[1])*unit,top,bottom);
    return [focus[0]+(w*.5-x)/unit,focus[1]+(h*.5-y)/unit]
 }
 const focusOnScreen=()=>screenToMap?screenToMap([large.clientWidth*.5,large.clientHeight*.5]):focus;
 function draw(){
    if(diagram)return;
    const canvas=small?mini:large;
    if(small&&(!opt.minimap||compact||id('hud').hidden))return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(window.devicePixelRatio||1,2,opt.graphics?.mobile?Math.sqrt(1500000/(w*h)):2);
    const at=model.locate(sim.s);
    const fullScale=overview(w,h);
    if(!small)zoom=Math.min(zoom,maxZoom());
    const scale=fullScale*Math.pow(1.66,zoom);
    const {p,unit}=small?miniFrame(model,sim.idx,at,w,h):{p:framedStop(scale,w,h,at),unit:scale};
    const key=[small,w,h,dpr,unit,sim.idx,sim.waiting,sim.complete,sim.dispatch?Math.floor(sim.dispatch.time*5):'-',...p.map(v=>Math.round(v*unit*2)),...at.map(v=>Math.round(v*unit*2))].join('/');
    if(key===frameKey)return;
    frameKey=key;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
       canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
    }
    const c=canvas.getContext('2d',{alpha:false});
    c.setTransform(dpr,0,0,dpr,0,0);
    const [dx,dy]=backgroundLayer(w,h,p,unit,dpr);
    c.drawImage(backing,-dx,-dy,backing.width/dpr,backing.height/dpr);
    const screen=([x,y])=>[(x-p[0])*unit+w*.5,(y-p[1])*unit+h*.5];
    const [x,y]=screen(at),[a,b]=screen(model.locate(sim.s+5));
    const radius=small?3.6:unit<.024?3.4:4.55;
    const here=sim.here.id,target=sim.target.id;
    const hot=[];
    if(!small){
       screenToMap=([u,v])=>[p[0]+(u-w*.5)/unit,p[1]+(v-h*.5)/unit];
       if(zoom===0){
          // Fade the edges of the finite offline map in tall windows.
          const [x0,y0]=screen(roads.bounds),[x1,y1]=screen(roads.bounds.slice(2));
          for(const [u,v,dx,dy] of [[x0,0,1,0],[x1,0,-1,0],[0,y0,0,1],[0,y1,0,-1]]){
             if(u< -80||v< -80||u>w+80||v>h+80)continue;
             const k=dx?Math.min(64,4300*unit):Math.min(108,6970*unit);
             const gradient=c.createLinearGradient(u,v,u+dx*k,v+dy*k);
             gradient.addColorStop(0,'#122733');gradient.addColorStop(1,'#12273300');
             if(dx&&Math.abs(u-w*.5)<w*.5+k||dy&&Math.abs(v-h*.5)<h*.5+k){
                c.fillStyle=gradient;c.fillRect(dx>0?0:dx<0?u-k:0,dy>0?0:dy<0?v-k:0,dx>0?u+k:dx<0?w-u+k:w,dy>0?v+k:dy<0?h-v+k:h)
             }
          }
       }
    }
    const nearby=[...stations.values()].map(o=>{
       const [u,v]=screen(o.point);
       const weight=!small&&o.id===chosen?.id?7:o.id===target?6:o.id===here?5:o.transfer?3:o.id===214||o.id===222?2:1;
       return {o,u,v,weight}
    }).filter(({u,v})=>u>=-10&&u<=w+10&&v>=-10&&v<=h+10);
    for(const {o,u,v,weight} of nearby){
       if(!small)hot.push([u-12,v-12,24,24,o]);
       if(weight===7){dot(c,u,v,14,'#b2ffe34c');dot(c,u,v,10,'#ffffff');dot(c,u,v,8,'#0d8860')}
       dot(c,u,v,radius+1.26,'#062525');dot(c,u,v,radius,weight>=5?'#fcffff':'#54bc97');
       if(weight>=3)dot(c,u,v,radius*.5,weight===6?'#00ab66':'#14302c')
    }
    c.textBaseline='middle';c.textAlign='center';
    const size=small?(w<160?10:11.5):w<630?11:13.4;
    const blocked=[[x-14,y-14,28,28],[w-23,0,23,34]];
    if(small){
       const btn=w<165?25:33;
       blocked.push([0,h-17,w<165?73:92,17],[w-btn,h-btn,btn,btn],[0,0,btn,btn])
    }
    else{
       drawConsist(c,model,sim,screen,unit,blocked);
       blocked.push([0,h-33,w*.18+32,33],[w-63,h-163,64,164]);
       if(chosen){
          const r=large.getBoundingClientRect(),d=id('stationDetail').getBoundingClientRect();
          blocked.push([d.left-r.left-2,d.top-r.top-2,d.width+4,d.height+4])
       }
    }
    const overlaps=(u,v,bw,bh)=>u<1||v<3||u+bw>w-2||v+bh>h-2||
       blocked.some(([a,b,W,H])=>u<a+W&&u+bw>a&&v<b+H&&v+bh>b)||
       nearby.some(q=>q.u>u-1&&q.u<u+bw+1&&q.v>v-2&&q.v<v+bh+2);
    for(const {u,v,weight,o} of nearby.sort((a,b)=>b.weight-a.weight)){
       c.font=(weight>=3?'700 ':'500 ')+size+'px RailKR, sans-serif';
       const left=u<w*.5?-1:1,near=Math.hypot(x-u,y-v)<24;
       const gap=weight>=5&&(near||!small)?17:7;
       function put(label,tx,ty,tw,th){
          const box=[tx-tw/2,ty-th/2,tw,th];
          if(overlaps(...box))return false;
          if(!small)hot.push([...box,o]);
          blocked.push(box);c.lineWidth=3.5;c.lineJoin='round';c.strokeStyle='#0a202b';c.strokeText(label,tx,ty-.3);
          c.fillStyle=weight===6?'#83ffc2':weight>=3?'#f5fafb':'#c6dce4';
          c.fillText(label,tx,ty-.3);
          return true
       }
       const tw=c.measureText(o.name).width+7,th=size+6;
       const choices=[[left*(gap+tw/2),0],[-left*(gap+tw/2),0],[0,-th*.5-gap],[0,th*.5+gap],
           [left*(tw*.5+4),th],[-left*(tw*.5+4),-th],[left*(tw*.5+4),-th],[-left*(tw*.5+4),th]];
       if(small&&weight>=5){
          const shift=clamp(u,tw*.5+2,w-tw*.5-2)-u;
          for(const j of [-1,1]){
             choices.push([shift,j*(gap+th/2)],[shift,j*(gap+th)]);
             for(const k of [-1,1])choices.push([j*(tw/2+6),k*th*.64],[j*(tw/2+6),k*th*1.27])
          }
       }
       if(choices.some(([ox,oy])=>put(o.name,u+ox,v+oy,tw,th)))continue;
       if(!small||weight!==6)continue;
       // A compact landscape map can be narrower than a long Hangul
       // label plus both controls. Try a tightly spaced caption, then
       // its matching stop number rather than covering the train.
       for(const text of [o.name,codeOf(o)]){
          const a=c.measureText(text).width+4,b=size+3;
          let best=Infinity,pos;
          for(let j=4+b/2;j<h-1-b/2;j+=3)for(let i=2+a/2;i<w-1-a/2;i+=3){
             const dx=Math.max(0,Math.abs(i-u)-a/2),dy=Math.max(0,Math.abs(j-v)-b/2);
             const dist=dx*dx+dy*dy;
             if(dist<20||dist>700)continue;
             const score=dist+.11*((i-u)**2+(j-v)**2);
             if(score>=best||overlaps(i-a/2,j-b/2,a,b))continue;
             best=score;pos=[i,j]
          }
          if(pos&&put(text,...pos,a,b))break
       }
    }
    if(!small){
       hotspots=hot;
       const n=exitSigns(c,roads.detail.gates,screen,unit,blocked,overlaps);
       id('exitKey').hidden=unit<.409;
       large.dataset.exits=String(n)
    }
    // Secondary OSM names are admitted after station names and controls.
    // Their positions, thresholds and bearings refer to the actual geometry.
    const prevLabel=new Map();
    let admitted=0;
    for(const [kind,tx,ty,label,heading=0] of (small?miniPlaces:places)){
       const settings=names[kind];
       if(!small&&zoom===0&&!['han','span'].includes(kind)&&!landmarks.has(label))continue;
       if(!settings||unit<settings[0])continue;
       if(admitted>=(small?2:Math.max(5,w*h/18510)))break;
       const u=(tx-p[0])*unit+w*.5,v=(ty-p[1])*unit+h*.5;
       if(u<10||v<18||u>w-10||v>h-14)continue;
       const prior=prevLabel.get(label);
       if(prior&&Math.hypot(u-prior[0],v-prior[1])<(kind==='han'?276:192))continue;
       const text=kind==='han'?'한  강':kind==='peak'?'△ '+label:label;
       const angle=small||kind==='han'?0:heading;
       const fs=small?10:Math.max(9.8,size*settings[2]);
       c.font='500 '+fs+'px RailKR, sans-serif';
       const cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle)),width=c.measureText(text).width+9;
       const bw=cos*width+sin*fs+6,bh=sin*width+cos*fs+8;
       const span=kind==='span';
       // A name at midspan often collides with a ten-car train on the bridge.
       const gap=bw/2+21;
       const positions=span?[[0,23],[gap,0],[-gap,0],[0,-23]]:[[0,0]];
       if(!small&&span)positions.push([gap+16,33],[-gap-16,-33],[gap+18,-38],[-gap-18,38]);
       for(const [i,j] of positions){
          const box=[u+i-bw/2,v+j-bh/2,bw,bh];
          if(overlaps(...box))continue;
          c.save();c.translate(u+i,v+j);c.rotate(angle);
          c.strokeStyle=kind==='han'?'#164864':'#132e39';c.lineWidth=2.75;c.strokeText(text,0,0);
          c.fillStyle=settings[1];c.fillText(text,0,0);
          c.restore();blocked.push(box);admitted++;prevLabel.set(label,[u,v]);break
       }
    }
    // Use the same incoming front and scheduled leading cab as the 3D view.
    if(small&&sim.dispatch){
      const d=sim.dispatch;
      function other(s,dir){
         if(s<0||s>route.stations.at(-1).s||Math.abs(sim.s-s)>3100)return;
         const [xx,yy]=screen(model.locate(s)),[u,v]=screen(model.locate(s+dir*5));
         c.save();c.translate(xx,yy);c.rotate(Math.atan2(v-yy,u-xx));c.translate(0,5);
         c.lineWidth=2;c.strokeStyle='#091e2c';c.fillStyle=dir>0?'#80ffd1':'#8fcdff';
         c.beginPath();c.moveTo(6,0);c.lineTo(-4,-4);c.lineTo(-2,0);c.lineTo(-4,4);c.closePath();c.stroke();c.fill();c.restore()
      }
      for(const otherTrain of d.trains)other(otherTrain.s-d.origin,1);
      for(const t of sim.passing)other(t.front+route.lead*2+eyeSetback,-1)
    }
    // North-up heading marker. The train position is the centre of the consist.
    c.save();c.translate(x,y);c.rotate(Math.atan2(a-x,y-b));
    const k=small?.84:1;
    c.scale(k,k);dot(c,0,0,17,'#ffbf4d2b');dot(c,0,0,11.4,'#101f2d');dot(c,0,0,9.4,'#ffce69');
    c.beginPath();c.moveTo(0,-7);c.lineTo(5.7,5.6);c.lineTo(0,3.3);c.lineTo(-5.7,5.6);c.closePath();
    c.fillStyle='#132b33';c.fill();c.restore();
    if(!small){
       // The legend doubles as a one-press return to our train. If a
       // distant station is inspected, point back towards the actual position.
       const back=id('mapTrain');
       const hidden=x<11||y<11||x>w-11||y>h-11||x>w-60&&y>h-158;
       const bearing=hidden?Math.atan2(x-w*.5,h*.5-y):Math.atan2(a-x,y-b);
       back.classList.toggle('away',hidden);
       back.firstElementChild.style.transform='rotate('+bearing+'rad)';
       const bar=[2000,1000,500,200,100,50,25].find(m=>m*unit<w*.18)||20;
       const len=bar*unit;c.fillStyle='#e3f1fc';
       c.fillRect(18,h-12,len,1.7);c.fillRect(18,h-16,1.5,4);c.fillRect(18+len,h-16,1.5,4);
       c.textAlign='left';c.font='bold 11px Arial';c.fillText(bar>=1000?(bar/1000)+' km':bar+' m',18,h-24);
       id('zoomOut').disabled=!zoom;id('zoomIn').disabled=zoom>=maxZoom();
       large.dataset.scale=String(unit)
    }
 }
 function update(){
   if(route!==sim.route||origin!==sim.startIndex||finish!==sim.finishIndex){
      origin=sim.startIndex;finish=sim.finishIndex;route=sim.route;model=sheets[services.indexOf(route)];
      chosen=null;id('stationDetail').hidden=true;stations.clear();
      for(const segment of base)for(const st of segment.stops)stations.set(st.id,st);
      for(const st of model.stops){
         const ref=stations.get(st.id);
         stations.set(st.id,{...ref,...st,transfer:st.transfer||ref?.transfer,code:st.code||ref?.code})
      }
      const idx=lineIndex(route);
      lines=base.map((s,i)=>poly((i===idx&&route.key?model:s).points));
      course=poly(model.fromStop(origin,finish));frameKey='';background=null
   }
   id('miniMap').hidden=!opt.minimap;
   if(diagram){panel.update();return}
   draw()
 }
 function playback(){
    sim.paused=!diagram||!sim.auto||stopped||document.hidden;
    sound.pause(sim.paused);
    const btn=id('mapPause');
    btn.hidden=!sim.auto;
    btn.setAttribute('aria-pressed',stopped);
    btn.innerHTML=icon(stopped?'play':'pause')+(stopped?'계속 운행':'일시정지');
    refresh()
 }
 function setMode(traffic){
    finder.hide(false);
    diagram=traffic&&!!sim.dispatch;
    expand.classList.toggle('traffic',diagram);
    id('trafficBody').hidden=!diagram;
    id('mapModes').hidden=!sim.dispatch;
    id('trafficMode').setAttribute('aria-pressed',diagram);
    id('geoMode').setAttribute('aria-pressed',!diagram);
    frameKey='';
    id('whereNow').textContent=diagram?'2호선 관제':routeName(sim.route);
    id('routeStep').textContent=(sim.waiting||sim.complete?sim.target.name+' 정차':sim.here.name+' → '+sim.target.name+(sim.willPass?' 통과':'')+' · '+formatMetres(sim.left)+' m');
    playback();
    if(diagram)panel.open();
    update()
 }
 id('mapPause').onclick=()=>{stopped=!stopped;playback();panel.update(true)};
 id('trafficMode').onclick=()=>setMode(true);
 id('geoMode').onclick=()=>setMode(false);
 document.addEventListener('visibilitychange',()=>{if(expand.open)playback()});
 function open(){
    if(sim.paused||sim.complete||expand.open||document.querySelector('dialog[open]'))return;
    paused=sim.paused;stopped=false;
    small=false;chosen=null;proposal=null;id('stationDetail').hidden=true;reset();frameKey='';
    expand.showModal();setMode(!!sim.dispatch)
 }
 onDismiss(expand,()=>{
    diagram=false;
    finder.hide(false);
    if(opt.graphics?.mobile)large.width=large.height=0;
    small=true;drag=null;fingers.clear();frameKey='';sim.paused=paused;
    if(proposal){
       const selected=proposal;proposal=null;
       plan(...selected)
    }else if(!document.hidden)sound.pause(paused);
    refresh();update()
 });
 id('mapDepart').onclick=()=>{
    if(!chosen||!plan)return;
    proposal=departureFor(services,route,chosen);
    if(proposal)expand.close()
 };
 id('mapExpand').onclick=open;
 id('mapClose').onclick=()=>expand.close();
 id('mapFold').onclick=()=>{
    compact=!compact;
    id('miniMap').classList.toggle('compact',compact);
    id('mapFold').setAttribute('aria-expanded',!compact);
    id('mapFold').title=compact?'미니맵 펼치기':'미니맵 접기';
    frameKey='';update()
 };
 const fingers=new Map();
 function setFocus(x,y){focus=[clamp(x,x0-650,x1+650),clamp(y,y0-650,y1+650)]}
 function changeZoom(delta,anchor){
   const was=zoom;
   zoom=clamp(zoom+delta,0,maxZoom());
   if(!zoom)reset();
   else if(anchor&&screenToMap){
      const pos=screenToMap(anchor),ratio=1.66**(was-zoom);
      const current=focusOnScreen();
      setFocus(pos[0]+(current[0]-pos[0])*ratio,pos[1]+(current[1]-pos[1])*ratio)
   }else if(!was)focus=chosen?.point||model.locate(sim.s);
   draw()
 }
 id('zoomOut').onclick=()=>changeZoom(-1);id('zoomIn').onclick=()=>changeZoom(1);
 id('mapTrain').onclick=()=>{
    focus=model.locate(sim.s);zoom=Math.max(zoom,zoomTo(.41));
    selectStation(null)
 };
 id('mapHome').onclick=()=>{
    if(zoom)reset();else{focus=model.locate(sim.s);zoom=Math.max(4,zoomTo(.172))}
    selectStation(null)
 };
 function stationAt([u,v]){
    let best=null,distance=Infinity;
    for(const [x,y,w,h,o] of hotspots){
       if(u<x||u>x+w||v<y||v>y+h)continue;
       const d=Math.hypot(u-x-w*.5,v-y-h*.5);
       if(d<distance){distance=d;best=o}
    }
    return best
 }
 function pinch(){
    const [[a,b],[x,y]]=fingers.values();
    return {length:Math.max(8,Math.hypot(x-a,y-b)),at:[(a+x)/2,(b+y)/2]}
 }
 large.addEventListener('wheel',e=>{
    if(e.ctrlKey)return;
    e.preventDefault();
    if(e.deltaY)changeZoom(Math.sign(-e.deltaY),pointOf(e))
 },{passive:false});
 large.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    const xy=pointOf(e);
    large.setPointerCapture(e.pointerId);fingers.set(e.pointerId,xy);
    drag={xy,p:focusOnScreen(),id:e.pointerId,pinch:fingers.size===2?pinch():null,pan:fingers.size>1}
 });
 large.addEventListener('pointermove',e=>{
    const xy=pointOf(e);
    if(!drag){
       if(e.pointerType!=='touch')large.style.cursor=stationAt(xy)?'pointer':zoom?'grab':'zoom-in';
       return
    }
    if(!fingers.has(e.pointerId))return;
    fingers.set(e.pointerId,xy);
    if(fingers.size===2&&drag.pinch){
       const next=pinch();
       const ratio=next.length/drag.pinch.length;
       if(ratio>1.37||ratio<.736){
          changeZoom(ratio>1?1:-1,next.at);drag.pinch=next
       }
       return
    }
    if(e.pointerId!==drag.id||fingers.size!==1)return;
    const delta=[drag.xy[0]-xy[0],drag.xy[1]-xy[1]];
    if(Math.hypot(...delta)>5)drag.pan=true;
    if(!drag.pan||!zoom)return;
    large.style.cursor='grabbing';
    const scale=+large.dataset.scale;
    setFocus(drag.p[0]+delta[0]/scale,drag.p[1]+delta[1]/scale);draw()
 });
 function pointerEnd(e){
    if(!fingers.delete(e.pointerId))return;
    const tap=drag&&!drag.pan&&e.type==='pointerup';
    drag=null;
    large.style.cursor='';
    if(tap){
       const xy=pointOf(e),st=stationAt(xy);
       if(st||chosen)selectStation(chosen?.id===st?.id?null:st,!!st&&large.clientWidth<630);
       else if(zoom===0)changeZoom(2,xy)
    }
    if(fingers.size===1){
       const [[id,xy]]=fingers;
       drag={id,xy,p:focusOnScreen(),pan:true}
    }
 }
 for(const e of ['pointercancel','pointerup','lostpointercapture'])large.addEventListener(e,pointerEnd);
 document.addEventListener('keydown',e=>{
    if(!expand.open||e.metaKey||e.altKey||e.ctrlKey)return;
    if(finder.visible()||e.defaultPrevented||e.isComposing)return;
    if(e.key==='/'){e.preventDefault();if(diagram)setMode(false);finder.open();return}
    if(e.code==='KeyN'){e.preventDefault();if(!e.repeat)expand.close();return}
    if(diagram)return;
    if(e.key==='+'||e.key==='=')changeZoom(1);
    if(e.key==='-')changeZoom(-1);
    if(e.key==='Home'){e.preventDefault();id('mapHome').click()}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
       e.preventDefault();
       const stops=model.stops,forward=e.key==='ArrowRight';
       const prev=chosen?stops.findIndex((t,i)=>i>=origin&&i<=finish&&t.id===chosen.id):-1;
       const count=finish+1-origin-(stops[origin].id===stops[finish].id?1:0);
       const next=prev<0?(forward?sim.idx:sim.idx-1):prev+(forward?1:-1);
       const index=origin+(next-origin+count)%count;
       selectStation(stations.get(stops[index].id),true)
    }
 });
 expand.addEventListener('click',e=>{
    if(e.target!==expand)return;
    const r=expand.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)expand.close()
 });
 // The key can wrap independently of the viewport on a small phone.
 new ResizeObserver(()=>{if(expand.open)draw()}).observe(large);
 return {update,open}
}
