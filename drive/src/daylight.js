// Visual day length for Seoul. This follows the user's clock (UTC+9) and
// never changes timetable seconds, including while the train runs at 4x.
export const seasons=['winter','spring','summer','autumn'];
export function seoulLight(utc){
 const local=new Date(utc+9*3600000);
 const hour=local.getUTCHours()+local.getUTCMinutes()/60+local.getUTCSeconds()/3600;
 const day=(local-Date.UTC(local.getUTCFullYear(),0,1))/86400000;
 const half=6+1.24*Math.cos((day-171)*2*Math.PI/365.25);
 const height=half-Math.abs(hour-12.5);
 const t=Math.max(0,Math.min(1,(height+.73)/1.9));
 const dayLight=t*t*(3-2*t);
 return {dayLight,twilight:4*dayLight*(1-dayLight),hour}
}
const storage='line2.scenery.v1';
export function loadScenery(opt){
 try{
   const saved=JSON.parse(localStorage.getItem(storage));
   if(!seasons.includes(saved?.season))return;
   opt.season=saved.season;opt.koreaTime=saved.koreaTime===true;
   opt.rain=saved.rain===true;
   opt.snow=!opt.rain&&opt.season==='winter'&&saved.snow===true
 }catch{}
}
export function saveScenery({season,koreaTime,snow,rain}){
 try{localStorage.setItem(storage,JSON.stringify({season,koreaTime,snow,rain}))}catch{}
}
