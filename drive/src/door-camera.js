import {doorText} from './services.js';
import {smooth} from './sim.js';

// The HUD owns the hit target and the captions. The live picture stays on
// the GPU, in the same viewport coordinates as the transparent button.
export function doorCamera(sim,opt){
 const byId=id=>document.getElementById(id);
 const hud=byId('hud'),button=byId('doorCam'),label=byId('camLabel');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let box=null,stop=null,entered=0,shut=null;
 const resize=new ResizeObserver(()=>{box=null});
 for(const el of [hud,byId('controls'),byId('notice'),byId('nowPlaying'),byId('miniMap')])resize.observe(el);
 function place(){
    const rect=id=>byId(id).getBoundingClientRect();
    const {width:w,height:h}=hud.getBoundingClientRect();
    const pad=Math.min(18,Math.max(7,w*.009));
    const keys=rect('controls'),notice=rect('notice'),player=rect('nowPlaying');
    const right=keys.right,phone=w<=620,short=phone&&h<=530;
    const top=Math.max(rect('quick').bottom,player.bottom,phone&&!short?rect('miniMap').bottom:0)+pad;
    const base=(phone?rect('telemetry').top:keys.top)-pad;
    const desired=Math.min(848,Math.max(276,w*.22),w*.61);
    // On narrow screens the stop prompt moves above the controls. Use
    // the larger free rectangle, either beside it or just above it.
    const beside=short?w*.425:notice.width&&notice.top<base?right-notice.right-pad:desired;
    const above=notice.width?Math.min(notice.top-pad,base):base;
    const stack=!short&&beside<desired&&(above-top)*16/9>beside;
    const bottom=stack?above:base;
    const width=Math.floor(Math.min(desired,stack?desired:beside,(bottom-top)*16/9));
    if(width<120)return null;
    const height=Math.round(width*9/16);
    const left=Math.round(right-width),y=Math.round(bottom-height),radius=Math.round(Math.min(14,width*.026));
    Object.assign(button.style,{left:left+'px',top:y+'px',width:width+'px',height:height+'px',
       borderRadius:radius+'px',fontSize:Math.max(10,Math.min(25,width*.043))+'px'});
    return {left,top:y,width,height,radius,screenW:w,screenH:h}
 }
 function clear(){
    if(stop)hud.classList.remove('monitoring');
    if(!button.hidden)button.hidden=true;
    stop=shut=box=null;
    return null
 }
 function frame(now){
    if(!stop&&!sim.waiting)return null;
    if(!opt.doorMonitor||opt.view===3||sim.auto||hud.hidden||sim.complete)return clear();
    if(sim.waiting){
       if(stop!==sim.target){
          stop=sim.target;entered=now;shut=null;box=null;hud.classList.add('monitoring')
       }
       const closing=sim.state==='closing';
       if(closing&&sim.open===0&&shut===null)shut=now;
       const word=sim.state==='aligned'?'열림 대기':sim.state==='opening'?'열리는 중':
          !closing?'열림':sim.open===0?'닫힘':sim.open===1?'닫힘 예고':'닫히는 중';
       const text=doorText(stop)+' 문 '+word;
       if(label.textContent!==text){
          label.textContent=text;
          button.ariaLabel=text+' · 출입문 화면 확대';
          button.classList.toggle('closing',closing&&sim.open>0)
       }
    }else if(!stop||shut===null)return clear();
    // At "closed" the simulation already targets the next station. Hold
    // the last closed frame, even when the next platform is on the other side.
    const tail=shut===null?0:now-shut-500;
    if(tail>=(reduced.matches?1:180))return clear();
    button.toggleAttribute('disabled',!sim.waiting);
    box??=place();
    if(!box){button.hidden=true;return null}
    button.hidden=false;
    const alpha=reduced.matches?1:smooth(0,190,now-entered)*(1-smooth(0,180,tail));
    button.style.opacity=String(alpha);
    return {...box,alpha,live:sim.waiting}
 }
 return {frame,clear}
}
