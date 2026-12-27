import {$,glyph} from './ui.js';

// One value per channel, even when a second control is visible in the playlist.
// The master mute keeps its last non-zero level, including across page reloads.
const defaults={volume:74,effectsLevel:100,musicLevel:42};
const key='line2.mixer.v1';
const percent=(v,otherwise)=>Number.isFinite(v)?Math.min(100,Math.max(0,Math.round(v))):otherwise;

export function bindMixer(sound,initialMusic,changeMusic,syncMusic){
 let stored;
 try{stored=JSON.parse(localStorage.getItem(key))}catch{}
 const levels={
   volume:percent(stored?.volume,defaults.volume),
   effectsLevel:percent(stored?.effectsLevel,defaults.effectsLevel),
   musicLevel:percent(initialMusic,defaults.musicLevel)
 };
 const last={...defaults};
 for(const id of Object.keys(last))last[id]=percent(stored?.last?.[id],last[id])||defaults[id];
 sound.volume=levels.volume/100;
 sound.enabled=levels.volume>0;
 sound.voice=stored?.voice!==false;
 const language=$('paLanguage');
 sound.language=['standard','all','ko','en'].includes(stored?.language)?stored.language:'standard';
 language.value=sound.language;
 sound.setEffects(levels.effectsLevel/100);
 const save=()=>{
   try{localStorage.setItem(key,JSON.stringify({volume:levels.volume,effectsLevel:levels.effectsLevel,voice:sound.voice,language:sound.language,last}))}catch{}
 };
 function paint(id){
   const n=levels[id],input=$(id),channel=input.closest('.channel');
   const button=channel.querySelector('button');
   input.value=n;
   input.setAttribute('aria-valuetext',n+'%');
   input.style.setProperty('--pct',n+'%');
   channel.querySelector('output').value=n+'%';
   button.setAttribute('aria-pressed',String(n===0));
   button.title=input.labels[0].firstChild.textContent+(n?' 음소거':' 음소거 해제');
   glyph(button,n?'sound':'muted');
   if(id==='musicLevel'){
     $('albumLevel').value=n;
     $('albumLevel').setAttribute('aria-valuetext',n+'%');
     $('albumLevel').style.setProperty('--pct',n+'%');
     $('levelValue').value=n+'%'
   }
 }
 function set(id,value){
   const n=levels[id]=percent(value,defaults[id]);
   if(n)last[id]=n;
   if(id==='volume'){
      sound.volume=n/100;sound.toggle(n>0);
   }else if(id==='effectsLevel')sound.setEffects(n/100);
   else changeMusic(n);
   paint(id);syncMusic();save()
 }
 const toggle=id=>set(id,levels[id]?0:last[id]);
 for(const id of Object.keys(levels)){
    $(id).oninput=e=>set(id,e.target.valueAsNumber);
    $(id).closest('.channel').querySelector('button').onclick=()=>toggle(id);
    paint(id)
 }
 $('albumLevel').oninput=$('musicLevel').oninput;
 $('resetLevels').onclick=()=>{for(const [id,n] of Object.entries(defaults))set(id,n)};
 $('speak').checked=sound.voice;
 language.onchange=()=>{sound.language=language.value;save()};
 language.disabled=!sound.voice;
 $('speak').oninput=e=>{
   sound.voice=e.target.checked;
   language.disabled=!sound.voice;
   if(!sound.voice)sound.paStop();
   save();syncMusic()
 };
 return ()=>toggle('volume')
}
