// Nullbyte Studio shares play_mode, play_count and play_seconds across games.
const tagId='G-5C5F42QPZE';
const root='/seoul-line-2/';
const preference='seoul-line-2-analytics@1';
const prefix='seoulline2';
const sessionCookie='_ga_'+tagId.slice(2);

export function publicGame(url){
 return url.origin==='https://freeboxwork.github.io' &&
   (url.pathname===root||url.pathname===root+'index.html') && !url.searchParams.has('qa');
}

// Measure foreground wall time, independent of timetable jumps and 2x/4x.
// A departure after an intermediate stop continues the current trip.
export class PlayClock{
 constructor(send){
   this.send=send;this.mode=null;this.last=null;this.ms=0;
 }
 tick(sim,now,visible,event){
   const active=visible&&!sim.paused&&!sim.complete&&event!=='reset'&&
     (sim.state!=='ready'||sim.stopsMade.length>0);
   const mode=sim.auto?'auto':'driver';
   const changed=active&&this.mode!==mode;
   if(this.last!==null){
     const dt=now-this.last;
     if(dt>0&&dt<5000)this.ms+=dt;
   }
   if(this.ms&&(!active||changed||this.ms>=60000)){
     this.send('play_time',{play_mode:this.mode,play_seconds:Math.round(this.ms)/1000});
     this.ms=0;
   }
   this.last=active?now:null;
   if(changed){
     if(!this.mode)this.send('trip_start',{play_mode:mode});
     this.mode=mode;
     this.send('play_start',{play_mode:mode,play_count:1});
   }
   if(active&&event==='arrival'&&sim.stopsMade.length===1)this.send('first_stop',{play_mode:mode});
   if(event==='complete'&&this.mode)this.send('trip_complete',{play_mode:mode});
   if(event==='reset'||event==='complete')this.mode=null;
 }
}

function readChoice(){
 try{return localStorage.getItem(preference)}catch{return null}
}
function clearCookies(){
 // Never expire the generic client cookie used by other GitHub Pages games.
 for(const name of [prefix+'_ga',prefix+sessionCookie]){
   document.cookie=name+'=; Path='+root+'; Max-Age=0; SameSite=Lax; Secure';
 }
}

export function startUsage(sim){
 if(!publicGame(new URL(location.href)))return null;
 const box=document.getElementById('usageChoice');
 if(!box?.showModal)return null;
 const settings=document.getElementById('usageSettings');
 const disable='ga-disable-'+tagId;
 let choice=readChoice(),clock=null,script=null;
 function gtag(){window.dataLayer.push(arguments)}
 function send(name,params){
   if(choice==='yes')gtag('event',name,{...params,send_to:tagId});
 }
 function apply(){
   const enabled=choice==='yes';
   settings.textContent=enabled?'공유 중':choice==='no'?'공유 안 함':'선택하기';
   window[disable]=!enabled;
   if(!enabled){
     clock=null;
     if(script)gtag('consent','update',{analytics_storage:'denied'});
     try{clearCookies()}catch{} // Storage may be disabled by the browser.
     return;
   }
   if(!script){
     window.dataLayer??=[];
     gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',
       ad_user_data:'denied',ad_personalization:'denied'});
     // Apply privacy and cookie scope before the tag initializes its first page view.
     gtag('set',{
       allow_google_signals:false,allow_ad_personalization_signals:false,
       page_location:location.origin+root,page_referrer:document.referrer?new URL(document.referrer).origin:'',
       cookie_domain:'none',cookie_path:root,cookie_prefix:prefix,cookie_flags:'SameSite=Lax;Secure'
     });
     gtag('js',new Date());
     gtag('config',tagId);
     script=document.createElement('script');
     script.async=true;script.referrerPolicy='origin';
     script.src='https://www.googletagmanager.com/gtag/js?id='+tagId;
     document.head.append(script);
   }else gtag('consent','update',{analytics_storage:'granted'});
   clock=new PlayClock(send);
 }
 function open(){
   for(const b of box.querySelectorAll('button'))b.setAttribute('aria-pressed',String(choice===b.value));
   box.showModal();
 }
 settings.hidden=settings.labels[0].hidden=false;
 settings.addEventListener('click',open);
 box.addEventListener('keydown',e=>e.stopPropagation());
 box.addEventListener('submit',e=>{
   e.preventDefault();
   const value=e.submitter?.value;
   if(!value)return;
   box.close();
   if(choice===value)return;
   choice=value;
   try{localStorage.setItem(preference,choice)}catch{}
   apply();
 });
 apply();
 if(!choice)open();
 const flush=()=>clock?.tick(sim,performance.now(),false);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
 window.addEventListener('pagehide',flush);
 window.addEventListener('storage',e=>{
   if(e.key!==preference&&e.key!==null)return;
   const value=readChoice();
   if(value!==choice){choice=value;apply()}
 });
 for(const link of document.querySelectorAll('[data-feedback]')){
   link.addEventListener('click',()=>send('feedback_open',{screen_name:link.dataset.feedback}));
 }
 return {
   tick:now=>clock?.tick(sim,now,!document.hidden),
   event:name=>{
     if(name==='arrival'||name==='complete'||name==='reset')clock?.tick(sim,performance.now(),!document.hidden,name);
   }
 };
}
