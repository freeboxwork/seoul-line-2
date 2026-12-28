// Route coordinates are public interval metres. Direction changes do not
// change the sign of chainage, including on the return branches.
export const routeLabel=r=>r.label||'내선순환';
export const labelEn=r=>r.en||'Inner Circle';
export const codeOf=stop=>stop.code||String(stop.id);
export const transferColors={'1':'#21428b','3':'#e87b22','4':'#4aafde','5':'#9556ba','6':'#a36032','7':'#768512','8':'#e73876','9':'#aa8852','신림':'#769cd2','수인분당':'#e6a70e','신분당':'#cf3345','경의중앙':'#67bdb4','공항':'#0090d2','우이신설':'#b0bf3f'};
export const transferName=code=>/^\d+$/.test(code)?code+'호선':code==='공항'?'공항철도':
    code==='본선'?'2호선 본선':code.endsWith('선')?code:code+'선';
export const connections=(st,service)=>(st.transfer||({216:'8',218:'9'}[st.id])||'').split('·').filter(Boolean)
   .map(code=>code==='성수지선'&&service.cars===4||code==='신정지선'&&service.cars===6?'본선':code);
export const openAir=stop=>stop.level==='고가'||stop.level==='지상';
export const doorSide=stop=>stop.side||1;
export const carCount=r=>r.cars||10;
export const windowStart=(stops,index,last=stops.length-1,first=0)=>Math.max(0,Math.min(last-4,Math.max(first,index-2)));
export const doorText=stop=>doorSide(stop)===1?'오른쪽':'왼쪽';
export const routeName=r=>r.cars===10?'본선 · '+r.label:r.cars?r.label+' · '+r.stations.at(-1).name+'행':'잠실철교 · 단거리';
// The guide links only to existing route keys and registered departure
// points. Invalid or stale bookmarks always fall back to the short run.
export function guideDeparture(routes,hash){
 const match=/^#([a-z]+)\/(\d{3,4})$/.exec(hash);
 if(!match)return null;
 const service=routes.find(r=>r.key===match[1]);
 if(!service)return null;
 const first=service.stations.slice(0,-1).find(o=>o.id===Number(match[2]));
 return first?{service,first}:null
}
export function departureFor(routes,current,station){
 // Prefer this service, but offer the return leg at a branch terminus.
 const order=[current,...routes.filter(r=>r.cars&&r.cars===current.cars),...routes.slice(1)];
 for(const route of order){
    const index=route.stations.findIndex(o=>o.id===station.id);
    if(index>=0&&index<route.stations.length-1)return [routes.indexOf(route),index]
 }
 return null
}
// A short trip stays a short trip on the full alignment. Keep original
// station indices so the renderer, timetable and traffic still agree.
export const endOfTrip=(route,start,short)=>Math.min(route.stations.length-1,short?start+4:Infinity);
export function connectingTrip(routes,run){
 const leg=departureFor(routes,run.route,run.target);
 if(!leg)return null;
 const [service,index]=leg,route=routes[service];
 const short=run.shortTrip||!run.route.cars;
 const from=route.stations[index],to=route.stations[endOfTrip(route,index,short)];
 return {service,from,to,short}
}
export function inTunnel(route,s){
 if(!route.outside)return s>=route.portal;
 for(const [a,b] of route.outside)if(a<=s&&s<b)return false;
 return true
}
// Signed distance to the closest portal. Positive in the tunnel. This is
// continuous at both entries and exits, even through the short open cuts.
export function coverDepth(route,s){
 if(!route.outside)return s-route.portal;
 let d=1e5;
 for(const [a,b] of route.outside){
    if(a<=s&&s<b)return -Math.min(s-a,b-s);
    d=Math.min(d,Math.abs(s-a),Math.abs(s-b))
 }
 return d
}
export function riverSpan(route,s,margin=0){
 if(!route.outside){
    const [lo,hi]=route.bridge;
    return s>=lo-margin&&s<=hi+margin?{name:'잠실철교',lo,hi,reverse:false}:null
 }
 return route.bridges.find(b=>s>=b.lo-margin&&s<=b.hi+margin)
}
export function routeZone(route,s,here,target){
 const span=riverSpan(route,s);
 if(span)return span.name;
 if(inTunnel(route,s))return '지하 구간';
 if(!route.outside)return s<route.bridge[0]?'강변 고가':s<1830?'잠실나루 고가':'잠실 지하 진입부';
 const a=openAir(here),b=openAir(target);
 if(!b&&coverDepth(route,s)>-520)return target.name+' 진입부';
 const closest=a&&(!b||s-here.s<target.s-s)?here:target;
 return closest.name+' '+(closest.level==='지상'?'지상':'고가')
}
// End-exclusive metres and km/h. The speedometer and arrival forecast
// use the same game limits, including changes between station markers.
const scenicZones=[{end:1380,kph:80},{end:1835,kph:65},{end:2610,kph:55},{end:Infinity,kph:75}];
const mainZones=[{end:Infinity,kph:80}],branchZones=[{end:Infinity,kph:75}];
export const speedZones=route=>!route.outside?scenicZones:route.cars<10?branchZones:mainZones;
export function lineLimit(route,s){
 for(const zone of speedZones(route))if(s<zone.end)return zone.kph
}
export function portalsOf(route){
 if(!route.outside)return [{s:route.portal,direction:1}];
 const end=route.stations.at(-1).s;
 return route.outside.flatMap(([a,b])=>[{s:a,direction:-1},{s:b,direction:1}]).filter(o=>o.s>=0&&o.s<=end)
}
