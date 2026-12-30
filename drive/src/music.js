// A separate media clock keeps music at concert pitch during accelerated runs.
// One MP3 at a time, from the offline bundle or the same static site.
import {$,glyph,onDismiss} from './ui.js';
import {bindMixer} from './mixer.js';

const pad=n=>String(n).padStart(2,'0');
const time=n=>Math.floor(n/60)+':'+pad(Math.floor(n%60));
const active=(e,on)=>e.setAttribute('aria-pressed',String(on));
const memoryKey='line2.radio.v1';
export function winterMix(data,sound,sim,refresh,ui){
 const tracks=data.music,cover=tracks.map((_,i)=>URL.createObjectURL(data['sleeve'+pad(i+1)]));
 const source=tracks.map((_,i)=>{
   const file=data['song'+pad(i+1)];
   return typeof file==='string'?file:URL.createObjectURL(file)
 });
 const audio=new Audio();
 audio.preload=source[0].startsWith('blob:')?'metadata':'none';audio.volume=0;
 const list=$('songs'),dialog=$('musicDialog'),mini=$('nowPlaying'),arc=$('playedArc');
 const seek=$('seekSong'),rows=[],stack=[],order=[];
 let level=42,shuffle=false,repeat=false,index=-1,wanted=false,manual=false,playing=false,token=0,failed=false;
 const auto=$('autoMusic'),show=$('showMusic');
 try{
    const a=JSON.parse(localStorage.getItem(memoryKey));
    if(Number.isFinite(a?.level))level=Math.round(Math.max(0,Math.min(100,a.level)));
    if(a){auto.checked=a.auto!==false;show.checked=a.show!==false}
 }catch{}
 function save(){
   try{localStorage.setItem(memoryKey,JSON.stringify({level,auto:auto.checked,show:show.checked}))}catch{}
 }
 const duration=()=>Number.isFinite(audio.duration)?audio.duration:tracks[index].length;
 const text=(id,label)=>{const el=$(id);if(el.textContent!==label)el.textContent=label};
 function meter(){
    const length=duration(),now=Math.min(length,audio.currentTime||0),p=now/length;
    arc.setAttribute('stroke-dashoffset',100*(1-p));
    if(dialog.open){
       seek.value=Math.round(p*1000);
       seek.style.setProperty('--pct',100*p+'%');
       seek.setAttribute('aria-valuetext',time(now)+' / '+time(length));
       text('heard',time(now));text('songLength',time(length))
    }
 }
 function message(){
    text('musicStatus',failed?'재생할 수 없습니다. 곡을 다시 선택해 주세요.':
         !sound.enabled||!sound.volume?'전체 음소거 중 · M 키로 해제':level===0?'음악 음량이 0입니다.':
         repeat?'한 곡 반복':shuffle?'무작위 재생':playing?'순서대로 재생 중':
         !manual&&auto.checked?'출발하면 음악이 시작됩니다.':'재생 대기 중')
 }
 function redraw(){
    playing=wanted&&!audio.paused;
    for(const button of [$('playSong'),$('miniPlay')]){
       glyph(button,playing?'pause':'play');
       button.title=playing?'음악 일시정지':'음악 재생';
       button.setAttribute('aria-label',button.title)
    }
    mini.classList.toggle('on',playing);
    dialog.classList.toggle('on',playing);
    active($('randomOrder'),shuffle);active($('loopSong'),repeat);
    const song=tracks[index];
    text('songName',song.en);text('mySong',song.en);
    text('songKo',song.title);text('mySongKo',song.title);
    text('myStyle',song.style);
    text('songNumber',pad(index+1)+' / '+tracks.length);
    for(const id of ['miniJacket','albumLabel','jacket']){
       if($(id).src!==cover[index])$(id).src=cover[index]
    }
    $('jacket').alt=song.title+' 재킷';
    rows.forEach((row,i)=>row.setAttribute('aria-current',String(i===index)));
    message();meter()
 }
 function showRow(){
    if(!dialog.open)return;
    const row=rows[index],y=row.offsetTop;
    if(y<list.scrollTop||y+row.offsetHeight>list.scrollTop+list.clientHeight)
       list.scrollTop=Math.max(0,y-(list.clientHeight-row.offsetHeight)*.5)
 }
 function mix(){
    // Duck the music instead of boosting the PA or changing the user's device.
    const audible=sound.enabled&&!document.hidden&&wanted;
    audio.muted=!audible||level===0||sound.volume===0;
    const duck=(sound.pa||sound.radio)&&!sound.paused?.195:1;
    const fade=Math.min(1,(duration()-audio.currentTime)*.93);
    const gain=sound.volume*(level/100)*.8*duck*Math.max(0,fade);
    const amount=audio.volume>gain?.5:.174;
    audio.volume=Math.max(0,Math.min(1,audio.volume+(gain-audio.volume)*amount));
    if(dialog.open)message()
 }
 function play(){
    wanted=true;failed=false;const trial=++token;
    if(document.hidden)return;
    mix();
    audio.play().then(()=>{if(trial===token)redraw()}).catch(err=>{
       if(trial!==token||err.name==='AbortError')return;
       failed=true;wanted=false;redraw();
       ui.toast('음악 재생 버튼을 눌러 주세요.')
    })
 }
 function pause(){
    token++;wanted=false;audio.pause();redraw()
 }
 function select(i,run=true,remember=true){
    token++;
    if(index!==i){
       if(remember&&index!==-1){
         stack.push(index);
         if(stack.length>80)stack.shift()
       }
       index=i;audio.volume=0;audio.src=source[i];
    }else audio.currentTime=0;
    if(run)play();
    redraw();showRow()
 }
 function advance(){
    if(!shuffle){select((index+1)%tracks.length);return}
    if(!order.length)for(let i=0;i<tracks.length;i++)if(i!==index)order.push(i);
    const at=Math.floor(Math.random()*order.length);
    select(order.splice(at,1)[0])
 }
 function toggle(){
    manual=true;if(wanted)pause();else play()
 }
 const toggleMute=bindMixer(sound,level,n=>{level=n;save()},mix);
 $('prevSong').onclick=$('miniPrev').onclick=()=>{manual=true;select(stack.pop()??(index+tracks.length-1)%tracks.length,true,false)};
 $('nextSong').onclick=$('miniSkip').onclick=()=>{manual=true;advance()};
 $('miniPlay').onclick=$('playSong').onclick=toggle;
 $('randomOrder').onclick=()=>{shuffle=!shuffle;order.length=0;repeat=false;redraw()};
 $('loopSong').onclick=()=>{repeat=!repeat;if(repeat)shuffle=false;redraw()};
 seek.oninput=()=>{audio.currentTime=duration()*(+seek.value/1000);meter()};
 $('albumLength').textContent=tracks.length+'곡 · '+time(Math.round(tracks.reduce((n,s)=>n+s.length,0)));
 for(const [i,song] of tracks.entries()){
    const row=document.createElement('button');
    row.innerHTML='<span></span><img alt=""><span><b lang="en"></b><small></small></span><time></time>';
    row.firstElementChild.textContent=pad(i+1);
    row.children[1].src=cover[i];
    row.querySelector('b').textContent=song.en;
    row.querySelector('small').textContent=song.title;
    row.title=song.style;
    row.querySelector('time').textContent=time(song.length);
    row.onclick=()=>{manual=true;order.length=0;if(i===index)toggle();else select(i)};
    list.appendChild(row);rows.push(row)
 }
 function open(){
    if(sim.paused||sim.complete||document.querySelector('dialog[open]'))return;
    sim.paused=true;sound.pause(true);dialog.showModal();
    redraw();showRow()
 }
 $('albumOpen').onclick=$('miniQueue').onclick=open;
 $('albumClose').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
 });
 document.addEventListener('keydown',e=>{
   if(!dialog.open||e.metaKey||e.altKey||e.ctrlKey)return;
   if(e.code==='KeyJ'){e.preventDefault();if(!e.repeat)dialog.close()}
   if(e.code==='KeyM'){e.preventDefault();if(!e.repeat)toggleMute()}
 });
 onDismiss(dialog,()=>{
    sim.paused=false;
    if(!document.hidden)sound.pause(false);
    refresh()
 });
 auto.oninput=()=>{
    save();manual=false;
    if(!auto.checked)pause();
    else if(sim.state!=='ready')play();
    redraw()
 };
 show.oninput=()=>{save();mini.hidden=!show.checked};
 const begin=()=>{if(!manual&&auto.checked&&!wanted)play()};
 audio.addEventListener('ended',()=>{
    if(!wanted)return;
    if(repeat)select(index);
    else advance()
 });
 audio.addEventListener('timeupdate',meter);
 audio.addEventListener('playing',redraw);
 audio.addEventListener('pause',redraw);
 // Interrupt playback without forgetting whether the player had paused it.
 let suspended=false;
 function syncPlayback(){
    if(document.hidden||suspended){audio.pause();token++}
    else if(wanted)play()
 }
 function suspend(value){suspended=value;syncPlayback()}
 document.addEventListener('visibilitychange',syncPlayback);
 select(0,false);mini.hidden=!show.checked;mix();
 const clock=setInterval(()=>{if(wanted||dialog.open)mix()},74);
 function dispose(){
    clearInterval(clock);pause();
    for(const url of [...cover,...source])if(url.startsWith('blob:'))URL.revokeObjectURL(url);
 }
 window.addEventListener('pagehide',e=>{if(!e.persisted)dispose()});
 return {begin,open,pause,suspend,mix,toggleMute,audio,get index(){return index}}
}
