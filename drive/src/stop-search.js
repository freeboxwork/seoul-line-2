// Compact offline finder for tight intersections and small touch screens.
// Search uses station names and codes already present in the timetable.
import {codeOf} from './services.js';
const lead='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const normal=s=>String(s).toLowerCase().normalize('NFC').replace(/[\s·.()&\-/]/g,'');
const initials=s=>s.replace(/[가-힣]/g,c=>lead[Math.floor((c.charCodeAt(0)-0xac00)/588)]);
export function stationMatches(stations,text){
 const q=normal(text).replace(/(.)역$/,'$1');
 if(!q)return [...stations];
 const matches=[];
 for(const st of stations){
    const terms=[normal(st.name),normal(st.en),normal(codeOf(st)),initials(st.name)];
    if(st.id===205)terms.push('ddp');
    const rank=terms.some(v=>v===q)?0:terms.some(v=>v.startsWith(q))?1:terms.some(v=>v.includes(q))?2:3;
    if(rank<3)matches.push({st,rank})
 }
 return matches.sort((a,b)=>a.rank-b.rank).map(m=>m.st)
}

// Only timetable entries actually included in this run. At Seongsu a
// full lap begins and ends at the same station. Show departure when we
// set out, and the later arrival once we have left the starting mark.
export function mapCalls({stops,startIndex,idx,s,finishIndex=stops.length-1}){
 const origin=stops[startIndex],calls=new Map();
 for(const st of [...stops.slice(idx,finishIndex+1),...stops.slice(startIndex,idx)])
    if(!calls.has(st.id))calls.set(st.id,st);
 if(s<=origin.s+2.5)calls.set(origin.id,origin);
 return calls
}

export function stationFinder(dialog,stations,sim,select){
 const by=id=>document.getElementById(id);
 const trigger=by('findStation'),box=by('lookupBox'),input=by('stationQuery');
 const dismiss=by('endSearch'),list=by('stationOptions'),panel=by('stationLookup');
 const visible=()=>!panel.hidden;
 let options=[],index=-1,order=[],calls;
 function mark(next){
    if(index>=0)list.children[index].setAttribute('aria-selected','false');
    index=next;
    if(index<0){input.removeAttribute('aria-activedescendant');return}
    const active=list.children[index];
    active.setAttribute('aria-selected','true');
    input.setAttribute('aria-activedescendant',active.id);
    const y=active.offsetTop;
    if(y<list.scrollTop)list.scrollTop=y;
    else if(y+active.offsetHeight>list.scrollTop+list.clientHeight)
       list.scrollTop=y+active.offsetHeight-list.clientHeight
 }
 function display(){
    options=stationMatches(order,input.value);
    index=-1;list.replaceChildren();
    by('lookupCount').textContent=options.length?
      (input.value.trim()?'검색 결과':'2호선 전체')+'  ·  '+options.length+'개 역':'일치하는 역이 없습니다.';
    for(const st of options){
       const number=document.createElement('span'),name=document.createElement('b');
       const when=document.createElement('small'),item=document.createElement('div');
       // Give tap focus a target inside the list until the click is delivered.
       item.id='lookup-'+st.id;item.tabIndex=-1;
       item.setAttribute('role','option');item.setAttribute('aria-selected','false');
       number.textContent=codeOf(st);name.textContent=st.name;
       const call=calls.get(st.id);
       if(st.id===sim.target.id){
          when.textContent=sim.waiting?'이번 역':sim.willPass?'통과역':'다음 역';item.className='onward'
       }else if(call){
          const info=sim.callInfo(call);
          when.textContent=info.pass?.endsWith(' 통과')?'통과':info.pass||info.status||info.arrival||info.departure
       }
       else when.textContent=st.id>2340?'신정지선':st.id>2110?'성수지선':'본선';
       item.append(number,name,when);list.append(item)
    }
    list.scrollTop=0;mark(options.length?0:-1)
 }
 function show(on){
    trigger.hidden=by('mapClose').hidden=on;
    panel.hidden=box.hidden=dismiss.hidden=!on;
    input.setAttribute('aria-expanded',String(on));
    trigger.setAttribute('aria-expanded',String(on));
    dialog.classList.toggle('finding',on)
 }
 function hide(focus=true){
    if(!visible())return;
    show(false);input.removeAttribute('aria-activedescendant');
    if(focus&&dialog.open)trigger.focus({preventScroll:true})
 }
 function open(){
    // One row per physical station. For a loop, recommend the next call.
    calls=mapCalls(sim);
    order=Array.from(calls.keys(),key=>stations.get(key));
    for(const st of stations.values())if(!calls.has(st.id))order.push(st);
    show(true);input.value='';display();input.focus({preventScroll:true})
 }
 function choose(st){
    if(!st)return;
    hide(false);select(st);
    by('mapNear').focus({preventScroll:true})
 }
 trigger.onclick=open;dismiss.onclick=()=>hide();
 input.addEventListener('input',display);
 input.addEventListener('keydown',e=>{
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Enter'){e.preventDefault();choose(options[index])}
    else if(e.key==='Escape'){e.preventDefault();hide()}
    else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
       e.preventDefault();
       if(options.length)mark((index+options.length+(e.key==='ArrowDown'?1:-1))%options.length)
    }
 });
 list.addEventListener('mousedown',e=>e.preventDefault());
 list.addEventListener('click',e=>{
    const item=e.target.closest('[role=option]');
    if(item)choose(options[Array.prototype.indexOf.call(list.children,item)])
 });
 // The search is part of the existing modal. Esc dismisses only one layer.
 dialog.addEventListener('cancel',e=>{if(visible()){e.preventDefault();hide()}});
 dialog.addEventListener('pointerdown',e=>{
    if(visible()&&!e.target.closest('#stationLookup,#lookupBox,#endSearch'))hide(false)
 });
 dialog.addEventListener('focusin',e=>{
    if(visible()&&!e.target.closest('#lookupBox,#endSearch,#stationLookup'))hide(false)
 });
 return {open,hide,visible}
}
