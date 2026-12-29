import {clamp,label} from './sim.js';

// EB has a separate latch. Dragging over the left end cannot apply it.
export const railNotch=fraction=>clamp(Math.floor(fraction*12)-7,-7,4);
export const detent=(side,value)=>side<0?Math.min(value,0):side>0?Math.max(value,0):value;
export const locked=sim=>sim.cab?.ready===false||sim.paused||sim.waiting||sim.complete||sim.state==='missed';

export function leverDisplay(){
 const lever=document.getElementById('lever'),scale=lever.querySelector('.leverScale').children;
 const value=document.getElementById('leverValue'),emergency=document.getElementById('emergency');
 return (n,hold,inside,powered)=>{
    const eb=n===-8,slot=Math.max(-7,n)+7;
    const text=hold?'조작 잠김':eb?'비상 · N으로 해제':n===0?'중립 (N)':(n<0?'제동 ':'가속 ')+Math.abs(n)+'단 ('+label(n)+')';
    lever.dataset.mode=hold?'hold':eb?'eb':n<0?'brake':n>0?'power':'neutral';
    lever.style.setProperty('--slot',slot);
    lever.setAttribute('aria-valuenow',slot-7);
    lever.setAttribute('aria-valuetext',text);
    lever.setAttribute('aria-disabled',String(hold));
    lever.tabIndex=hold?-1:0;
    lever.title=!powered?'전원을 켜고 운전 준비를 마쳐 주세요.':hold?'정차 중에는 레버를 조작할 수 없어요.':eb?'중립(N) 또는 Space로 비상 제동 해제':'왼쪽 제동 · 오른쪽 가속 · 중립(N)에서 손을 떼고 다시 끌기';
    document.getElementById('notchCode').textContent=hold?'N':label(n);
    value.textContent=hold?'잠김':eb?'비상 제동':n===0?'중립':(n<0?'제동 ':'가속 ')+Math.abs(n)+'단';
    for(let i=0;i<scale.length;i++)scale[i].classList.toggle('selected',i===slot&&!eb&&!hold);
    emergency.disabled=hold||eb;
    emergency.classList.toggle('latched',eb);
    document.getElementById('auto').disabled=eb||!powered;
    document.getElementById('brakeKey').textContent=inside?'↓':'S';
    document.getElementById('powerKey').textContent=inside?'↑':'W'
 }
}

export function leverInput(sim,releaseKeys,select){
 const lever=document.getElementById('lever'),rail=document.getElementById('leverRail');
 let drag=null;
 const read=e=>{
   const rect=rail.getBoundingClientRect();
   return railNotch((e.clientX-rect.left)/rect.width)
 };
 function cancel(){
   if(!drag)return;
   const {id}=drag;drag=null;
   lever.classList.remove('dragging');
   if(rail.hasPointerCapture(id))rail.releasePointerCapture(id)
 }
 rail.addEventListener('pointerdown',e=>{
   if(drag||e.button!==0||!e.isPrimary||locked(sim))return;
   e.preventDefault();releaseKeys();
   const n=read(e);
   if(sim.request===-8&&n!==0)return;
   // Touch a notch to select directly. A single slide can ease back to N
   // but cannot engage the other side without lifting the hand first.
   const releasing=sim.request===-8;
   select(n);
   if(releasing)return;
   drag={id:e.pointerId,side:Math.sign(n),last:n};
   rail.setPointerCapture(e.pointerId);
   lever.classList.add('dragging')
 });
 function slide(e){
   if(!drag||drag.id!==e.pointerId)return;
   if(locked(sim)||sim.request===-8){cancel();return}
   const n=detent(drag.side,read(e));
   if(n===drag.last)return;
   if(!drag.side)drag.side=Math.sign(n);
   drag.last=n;select(n)
 }
 rail.addEventListener('pointermove',slide);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])rail.addEventListener(type,e=>{
   if(e.pointerId!==drag?.id)return;
   if(type==='pointerup')slide(e);
   cancel()
 });
 lever.addEventListener('keydown',e=>{
   if(e.altKey||e.metaKey||e.ctrlKey||locked(sim))return;
   const key=e.key;
   if(!['ArrowLeft','ArrowRight','Home','End','Enter'].includes(key))return;
   e.preventDefault();
   const n=key==='Home'?-7:key==='End'?4:key==='Enter'?0:
     clamp((sim.auto||sim.assisting?sim.notch:sim.request)+(key==='ArrowLeft'?-1:1),-7,4);
   if(sim.request===-8&&n!==0)return;
   releaseKeys();select(n)
 });
 return cancel
}
