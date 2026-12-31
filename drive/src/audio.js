// Audio starts only after a player gesture. The motor, bogies, wind and
// station acoustics are synthesized locally. The PA uses local speech clips.
import {clamp,smooth} from './sim.js';
import {coverDepth,carCount,riverSpan,inTunnel,connections} from './services.js';
import {RunningGear,gearSamples} from './running-gear.js';
import {carPitch} from './consist.js';
import {curveSound} from './traffic.js';
import {rand} from './path.js';
import cuts from '../data/pa-cuts.json' with {type:'json'};
const glide=(param,v,time,tau=.059)=>param.setTargetAtTime(v,time,tau);
// The two slots in chimes.mp3 start at 0 and 2 seconds. Use the line map's
// interchange data, including the short route and the two branch termini.
// At normal speed leave a whole opening phrase before the first word.
// The faster cues fade in the rests between phrases, at the original pitch.
const transferCue=rate=>({offset:2,duration:rate>=4?5.2:rate>=2?10.41:17.42,
                          lead:rate>=4?1.44:rate>=2?1.84:5.22});
export function stationCue(stop,route,rate){
 if(!connections(stop,route).length)return {offset:0,duration:1.9,lead:.92};
 return transferCue(rate)
}
// Every cut is in a recorded pause. Keep the voices at their original speed.
export function noticeLength(buffer,id,rate,language='standard'){
 const cue=cuts[id];
 if(!cue)return buffer.duration;
 const end=rate>=4?cue.short:language==='ko'?cue.ko:
    rate>=2||language==='en'||language!=='all'&&!cue.major?cue.en:buffer.duration;
 return Math.min(end,buffer.duration)
}
// The car has its own short stereo response, separate from the railway
// environment. Mouth consonants stay in the direct path. Early arrivals
// alternate sides, followed by a diffuse decay and a soft treble roll-off.
function cabinImpulse(c,korean=false){
  const sr=c.sampleRate,tail=c.createBuffer(2,Math.ceil((korean?.59:.38)*sr),sr),noise=rand(216);
  const taps=[[.0083,.47],[.0137,-.29],[.0214,.27],[.0337,.19],[.046,-.12]];
  for(let ch=0;ch<2;ch++){
    const a=tail.getChannelData(ch);
    const start=Math.round(((korean?.029:.017)+ch*.0021)*sr);
    let energy=0;
    for(let i=start;i<a.length;i++){
       const v=noise(-1,1)*Math.exp(-(korean?12.25:19.6)*(i-start)/sr);
       a[i]=v;energy+=v*v
    }
    const level=(korean?.97:.785)/Math.sqrt(energy);
    for(let i=start;i<a.length;i++)a[i]*=level;
    for(const [i,[delay,g]] of taps.entries()){
       const dt=ch?(i%2?-.00172:.00213):0;
       a[Math.round((delay+dt)*sr)]+=g
    }
  }
  return tail
}
// Short reflections off the nearby structures precede the diffuse tail.
// Use a fixed response per space so repeated blasts don't change timbre.
function hornImpulse(c,tunnel){
 const sr=c.sampleRate,seconds=tunnel?1.85:1.06;
 const ir=c.createBuffer(2,Math.ceil(sr*seconds),sr);
 const random=rand(tunnel?241:242);
 const taps=tunnel?[[.018,.36],[.031,-.21],[.057,.17],[.095,.13]]:
                   [[.035,.29],[.071,.22],[.119,-.13]];
 const fade=Math.exp(-7/(sr*seconds));
 for(let ch=0;ch<2;ch++){
   const a=ir.getChannelData(ch),start=Math.round((tunnel?.032:.055)*sr);
   let energy=0,decay=1,rise=0;
   for(let i=start;i<a.length;i++){
     rise=Math.min(1,rise+42/sr);
     const v=random(-1,1)*decay*rise;
     a[i]=v;energy+=v*v;decay*=fade
   }
   const level=.92/Math.sqrt(energy);
   for(let i=start;i<a.length;i++)a[i]*=level;
   for(const [i,[time,amount]] of taps.entries()){
     const spread=ch?(i%2?.0029:-.0018):0;
     a[Math.round((time+spread)*sr)]+=amount
   }
 }
 return ir
}
export class Sound {
 constructor(data){
   this.data=data;this.enabled=true;this.paused=false;this.voice=true;this.language='standard';this.failed=false;
   this.pa=null;this.nodes=new Set();this.buffers={};this.volume=.74;this.effectsVolume=1;
   this.radioEnabled=true;this.radio=null;this.radioId=0;
   this.hornRooms=new Map();
 }
 start(){
   if(!this.enabled||this.failed||this.paused)return;
   try{
      if(!this.ctx){
        this.ctx=new AudioContext({latencyHint:'interactive'});
        this.design()
      }
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{this.failed=true});
   }catch(e){this.failed=true;console.warn('오디오 초기화 실패',e.message)}
 }
 gain(n,out){
   const g=this.ctx.createGain();g.gain.value=n;g.connect(out);return g
 }
 filter(type,f,q,out){
    const node=this.ctx.createBiquadFilter();node.type=type;node.frequency.value=f;
    node.Q.value=q;node.connect(out);return node
 }
 position(p,out){
   const stereo=this.ctx.createStereoPanner();stereo.pan.value=p;stereo.connect(out);return stereo
 }
 design(){
   const c=this.ctx,sr=c.sampleRate;
   const limiter=c.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=9;
   limiter.ratio.value=5;limiter.attack.value=.004;limiter.release.value=.153;
   limiter.connect(c.destination);
   const main=this.master=this.gain(this.volume,limiter);
   this.wet=this.gain(.012,main);
   const room=c.createConvolver(),impulse=c.createBuffer(2,Math.ceil(.78*sr),sr);
   const rng=rand(214);
   for(let side=0;side<2;side++){
      let a=impulse.getChannelData(side);
      for(let i=1193;i<a.length;i++){
        const t=i/sr;
        a[i]=rng(-1,1)*Math.exp(-t*7.4)*(.26+.22*Math.cos(t*535+side));
      }
   }
   room.buffer=impulse;room.connect(this.wet);
   this.bus=this.gain(.878,main);this.bus.connect(room);
   // Both continuous layers and one-shot sounds follow this fader.
   // The PA has its own direct and reflected paths to the master.
   this.effects=this.gain(this.effectsVolume,this.bus);
   this.tracks=this.gain(.9,this.effects);
   const sample=this.noise=c.createBuffer(1,sr*4,sr);
   const white=sample.getChannelData(0);
   for(let i=0;i<white.length;i++)white[i]=rng(-1,1);
   const band=(f,q,p=0,type='bandpass')=>{
      const amp=this.gain(0,this.position(p,this.tracks));
      const pass=this.filter(type,f,q,amp);
      const src=c.createBufferSource();src.buffer=sample;src.loop=true;
      src.connect(pass);src.start(0,rng(.01,3.95));
      return [amp.gain,pass.frequency];
   };
   const tone=(type,f,p=0)=>{
      const amp=this.gain(0,this.position(p,this.tracks));
      const src=c.createOscillator();src.frequency.value=f;
      if(Array.isArray(type)){
        src.setPeriodicWave(c.createPeriodicWave(new Float32Array(type.length),Float32Array.from(type)))
      }else src.type=type;
      src.connect(amp);src.start();return [amp.gain,src.frequency]
   };
   this.layers={
      ballast:band(179,.85,-.19),rail:band(614,1.67,.43),inside:band(149,.69,.16,'lowpass'),
      outside:band(1369,.5,-.29),air:band(127,.8,.28),
      whoosh:band(277,.917,-.81),traffic:band(1842,2,-.79),rain:band(5891,.81,.17),
      idler:tone('sine',59.94,.12),axle:band(88,2.8,-.12),deck:band(128,3.81,.3),
      tread:band(1265,4.8,-.52),resonance:band(526,26,.09),flange:band(1880,38,.48),curve:tone('sine',1712,.6),
      motor:tone([0,1,.26,.15,.06,.09,.13],41,-.11),
      mesh:tone([0,1,.23,.05,.09],240,.26),drive:tone('sine',240,.09),
      inverter:tone([0,1,.19,.07],602,-.19),sync:tone('sine',608,.18),whir:band(616,13,.11),
      brake:band(2840,1.4,-.21),rub:band(620,5,.29),ring:band(1810,63,-.26),
      squeal:tone('sine',1547,.27),overtone:tone('sine',2632,-.18)
   };
   // The ceiling speakers have much less tunnel spill than the rails.
   const pa=this.paLevel=this.gain(.745,main);
   this.radioBus=this.gain(.88,main);
   pa.connect(this.gain(.218,this.bus));
   // Small ceiling loudspeakers: take out low train rumble, keep articulation
   // forward and soften the top octave before it reaches the cabin returns.
   const presence=this.filter('peaking',1570,.96,pa);presence.gain.value=2.3;
   const body=this.filter('peaking',590,1.18,presence);body.gain.value=.85;
   this.paBus=this.filter('highpass',215,.67,this.filter('lowpass',4860,.71,body));
   // Let the transfer quartet's bass and the plucked attacks through
   // the same PA path without adding low frequencies to the speech.
   this.transferBus=this.filter('highpass',100,.67,this.filter('lowpass',6200,.71,body));
   const car=c.createConvolver();car.normalize=false;car.buffer=cabinImpulse(c);
   this.paRoom=this.gain(.176,main);
   // A softly extended room tail on the Korean announcement. Change
   // sends inside the pause before English. Keep the dry PA level fixed.
   this.regularSend=this.gain(1,car);
   pa.connect(this.regularSend);
   car.connect(this.filter('lowpass',4200,.73,this.paRoom));
   const warm=c.createConvolver();warm.normalize=false;warm.buffer=cabinImpulse(c,true);
   this.koreanSend=this.gain(0,warm);
   pa.connect(this.koreanSend);
   warm.connect(this.filter('lowpass',3950,.72,this.gain(.1155,main)));
   this.pending=new Map();this.recent=[];
   if(this.voice)this.cacheVoice('close');
   this.gear=new RunningGear();
   const samples=gearSamples(c);
   this.impact=(kind,volume,pan,pitch,delay=0)=>{
     const src=c.createBufferSource();
     src.buffer=samples[kind];src.playbackRate.value=pitch;
     src.connect(this.gain(volume,this.position(pan,this.tracks)));
     src.start(c.currentTime+delay);this.remember(src)
   }
 }
 transient(at,len,hz,gain,kind='sine',pan=.07,end=hz,out=this.effects){
   if(!this.ctx||!this.enabled)return;
   const c=this.ctx,when=c.currentTime+at;
   const env=this.gain(0,this.position(pan,out));
   let source,filter;
   if(kind==='noise'){
      source=c.createBufferSource();source.buffer=this.noise;
      filter=this.filter('bandpass',hz,1.25,env);source.connect(filter);
   }else{
      source=c.createOscillator();source.type=kind;source.connect(env)
   }
   const f=filter?filter.frequency:source.frequency;
   f.setValueAtTime(hz,when);f.exponentialRampToValueAtTime(end,when+len);
   env.gain.setValueAtTime(.0001,when);
   env.gain.exponentialRampToValueAtTime(gain,when+Math.min(.014,len*.105));
   env.gain.exponentialRampToValueAtTime(.00007,when+len);
   if(filter)source.start(when,.2+Math.random()*1.17);else source.start(when);
   source.stop(when+len+.005);
   this.remember(source)
 }
 remember(source){
    this.nodes.add(source);
    source.onended=()=>{source.disconnect();this.nodes.delete(source)}
 }
 strike(p=.2,gain=.25,delay=0){
   this.transient(delay,.17,108,gain*.24,'sine',p,43);
   this.transient(delay,.167,416,gain,'noise',p,97);
   this.transient(delay,.054,2700,gain*.23,'noise',p,518);
 }
 // Build the two returns only on first use. Send the tail through the same
 // effects fader as the dry horn, never through the PA or radio channels.
 hornRoom(tunnel){
   const rooms=this.hornRooms;
   if(!rooms.has(tunnel)){
     const room=this.ctx.createConvolver();
     room.normalize=false;room.buffer=hornImpulse(this.ctx,tunnel);
     const level=this.gain(tunnel?.34:.265,this.effects);
     room.connect(this.filter('lowpass',tunnel?1840:2240,.72,level));
     rooms.set(tunnel,room)
   }
   return rooms.get(tunnel)
 }
 // Both reeds and the air valve excite the same space, including replies.
 horn(sim,distance=null){
   const room=this.hornRoom(inTunnel(sim.route,sim.s));
   const c=this.ctx,t=c.currentTime,other=distance!==null;
   const pan=other?-.56:-.045;
   const volume=other?.205/(1+distance/275):.234;
   const outlet=this.gain(1,this.effects);outlet.connect(room);
   const envelope=this.gain(0,this.position(pan,outlet));
   const throat=this.filter('lowpass',other?1860:3150,.69,envelope);
   const gain=envelope.gain;
   gain.setValueAtTime(.0001,t);
   gain.linearRampToValueAtTime(volume,t+.041);
   gain.linearRampToValueAtTime(volume*.85,t+.116);
   this.transient(0,.129,1180,volume*.48,'noise',pan,530,outlet);
   this.reed??=c.createPeriodicWave(new Float32Array(10),
     Float32Array.of(0,.84,.66,.48,.27,.13,.17,.085,.052,.026));
   const voices=(other?[391,491]:[363,456]).map((f,i)=>{
     const o=c.createOscillator(),start=t+.012*i;
     o.setPeriodicWave(this.reed);o.connect(this.gain(i?.72:1,throat));
     o.frequency.setValueAtTime(f*.944,start);
     o.frequency.exponentialRampToValueAtTime(f*1.004,start+.052);
     o.frequency.exponentialRampToValueAtTime(f,start+.122);
     o.start(start);this.remember(o);return {o,f}
   });
   const release=at=>{
     const end=Math.max(t+.16,at);
     gain.setValueAtTime(volume*.85,end);
     gain.exponentialRampToValueAtTime(.0001,end+.154);
     for(const {o,f} of voices){
       o.frequency.setTargetAtTime(f*.954,end,.062);
       o.stop(end+.16)
     }
   };
   if(other)release(t+.27);
   else this.releaseHorn=()=>{this.releaseHorn=null;release(c.currentTime)}
 }
 cacheVoice(name){
   const id=String(name);
   if(this.buffers[id])return Promise.resolve(this.buffers[id]);
   if(this.pending.has(id))return this.pending.get(id);
   if(!this.data[id])return Promise.resolve(null);
   const clip=this.data[id];
   // The offline package keeps bytes in memory. Pages resolves the current
   // stop only, using a first-party URL and the same bounded decoder cache.
   const source=typeof clip==='function'?clip():Promise.resolve(clip.slice().buffer);
   const task=source.then(bytes=>this.ctx.decodeAudioData(bytes)).then(buffer=>{
       this.buffers[id]=buffer;
       // Keep only two station voices. Door, chimes and radio are shared.
       if(cuts[id]){
         this.recent.push(id);
         if(this.recent.length>2)delete this.buffers[this.recent.shift()]
       }
       return buffer
   }).catch(()=>{this.voiceError=true;return null}).finally(()=>this.pending.delete(id));
   this.pending.set(id,task);return task
 }
 paStop(){
   this.noticeId=(this.noticeId||0)+1;
   this.pa?.stop();this.chime?.source.stop();
   this.pa=this.chime=this.playingCall=null
 }
 radioStop(){
   this.radioId++;
   if(this.radio){
     this.radio.stop();this.radio=null;
     glide(this.paLevel.gain,.745,this.ctx.currentTime,.092)
   }
 }
 async transmit(sim){
   this.radioStop();
   if(!this.radioEnabled)return;
   const call=sim.dispatch?.current,id=this.radioId;
   if(!call)return;
   const buffer=await this.cacheVoice('radio');
   if(!buffer||id!==this.radioId||!this.radioEnabled||!this.enabled||!sim.cab.ready||
      sim.dispatch?.current!==call||sim.time-call.at>12)return;
   const c=this.ctx,src=this.radio=c.createBufferSource();
   src.buffer=buffer;src.connect(this.radioBus);
   glide(this.paLevel.gain,.17,c.currentTime,.027);
   src.start(0,call.offset,call.duration);
   this.remember(src);
   src.addEventListener('ended',()=>{
      if(this.radio!==src)return;
      this.radio=null;glide(this.paLevel.gain,.745,c.currentTime,.109)
   })
 }
 playChime(cue,when){
   const c=this.ctx,o=c.createBufferSource();
   o.buffer=this.buffers.chimes;
   // The motif and speech share speaker EQ, cabin reflections and radio
   // priority. Lower the accompaniment just before the first syllable.
   const level=this.gain(1,cue.offset ? this.transferBus : this.paBus),g=level.gain;
   const underVoice=cue.offset ? .35 : .42,fadeTime=cue.offset ? .59 : .43;
   let end=when+cue.duration;
   const envelope=start=>{
     g.cancelScheduledValues(c.currentTime);
     g.setValueAtTime(1,Math.max(c.currentTime,start-.32));
     g.linearRampToValueAtTime(underVoice,start-.015)
   };
   const fade=()=>{
     g.cancelScheduledValues(end-fadeTime);
     g.setValueAtTime(underVoice,end-fadeTime);
     g.linearRampToValueAtTime(0,end)
   };
   envelope(when+cue.lead);
   fade();
   this.chime={source:o,when,transfer:!!cue.offset,shorten:(duration,earlierStart)=>{
     const next=Math.max(when+duration,c.currentTime+fadeTime);
     if(next>=end)return;
     end=next;
     if(earlierStart)envelope(earlierStart);
     fade();o.stop(end)
   }};
   o.connect(level);o.start(when,cue.offset,cue.duration);
   this.remember(o);
   o.addEventListener('ended',()=>{
     level.disconnect();if(this.chime?.source===o)this.chime=null
   })
 }
 async speak(id,rate,cue=null){
   if(!this.ctx||!this.voice||!this.enabled)return;
   this.paStop();
   const notice=this.noticeId;
   let buffer=this.buffers[id];
   if(!buffer||cue&&!this.buffers.chimes){
      // A scene jump may enter an approach before either clip is cached.
      // Bound the extra wait for the optional chime on slow connections.
      const speech=this.cacheVoice(id);
      if(cue&&!this.buffers.chimes){
        await Promise.race([this.cacheVoice('chimes'),new Promise(done=>setTimeout(done,350))])
      }
      buffer=await speech;
      if(!buffer||this.noticeId!==notice||!this.voice||!this.enabled)return
   }
   const when=this.ctx.currentTime+.011;
   if(!this.buffers.chimes)cue=null;
   const end=noticeLength(buffer,id,rate,this.language);
   if(cue)this.playChime({...cue,duration:Math.min(cue.duration,cue.lead+end)},when);
   this.playVoice(buffer,id,rate,when+(cue?.lead||0),end)
 }
 playVoice(buffer,id,rate,start,end){
   const c=this.ctx,o=this.pa=c.createBufferSource();
   o.buffer=buffer;
   this.playingCall={id,rate,start,end};
   const until=start+Math.min(end,cuts[id]?.ko??end);
   for(const [send,wet] of [[this.koreanSend,1],[this.regularSend,0]]){
     send.gain.cancelScheduledValues(c.currentTime);
     send.gain.setValueAtTime(wet,c.currentTime);
     send.gain.setValueAtTime(wet,until-.025);
     send.gain.linearRampToValueAtTime(1-wet,until+.022)
   }
   o.connect(this.paBus);o.start(start,0,end);
   this.remember(o);
   o.addEventListener('ended',()=>{if(this.pa===o)this.pa=null});
 }
 event(id,sim){
   if(['reset','powerOff','dispatchOff','complete','connection'].includes(id))this.radioStop();
   if(['powerOff','complete','connection'].includes(id))this.paStop();
   if(id==='reset'){
     this.releaseHorn=null;
     // A scene change must not carry a suspended horn tail to a new station.
     for(const room of this.hornRooms.values())room.disconnect();
     this.hornRooms.clear();
     this.paStop();for(const n of this.nodes)n.stop();
     this.gear=new RunningGear();return
   }
   if(id==='hornOff'){this.releaseHorn?.();return}
   if(!this.enabled||!this.ctx||this.paused)return;
   switch(id){
     case 'radio':this.transmit(sim);break;
     case 'hornOn':if(!this.releaseHorn)this.horn(sim);break;
     case 'greeting':this.horn(sim,sim.cab.greeting.distance);break;
     case 'startup':
        this.strike(.19,.26);
        this.transient(.063,1.47,56,.078,'sine',-.18,115);
        this.transient(.115,1.35,208,.182,'noise',.13,671);
        this.strike(-.25,.155,.37);break;
     case 'powerOn':this.transient(0,.245,927,.061);break;
     case 'powerOff':this.strike(.22,.21);this.transient(.01,.54,92,.046,'sine',0,41);break;
     case 'headlights':this.strike(-.23,.095);break;
     case 'notch':this.strike(.39,.156);break;
     case 'mode':this.transient(0,.125,818,.049);break;
     case 'departure':
        this.strike(.4,.28);
        this.transient(.023,.72,1637,.067,'noise',.24,462);
        break;
     case 'announce':
        this.speak(sim.target.pa||sim.target.id,sim.rate,stationCue(sim.target,sim.route,sim.rate));break;
     case 'arrival':
        // Discard a network response arriving after the train has stopped.
        if(!this.pa)this.paStop();
        break;
     case 'open':case 'closing':{
        const close=id==='closing',s=Math.max(.52,1/sim.rate);
        if(close){
           if(sim.rate===1)this.speak('close',1);
           else this.paStop();
           for(let i=0;i<3;i++)this.transient(.051+i*.357*s,.217,966,.076,'sine',.42);
        }
        const start=close?1.61*s:.03;
        this.transient(start,.92*s,1972,.147,'noise',.71,613);
        this.transient(start,1.654*s,331,.134,'noise',.74,477);
        this.strike(.74,.29,start+1.378*s);
        this.strike(.57,.164,start+1.468*s);
        break
     }
     case 'complete':
        for(const [i,f] of [523.25,659.26,783.99,1046.5].entries())this.transient(.076*i,1.224,f,.097);
        break;
     case 'wiper':
        this.transient(0,.68,679,.058,'noise',-.3,249);
        this.transient(.68,.633,317,.067,'noise',.3,755);break;
     case 'locked':this.transient(0,.194,281,.044);break
   }
 }
 pause(on){
    this.paused=on;
    if(on&&this.ctx?.state==='running')this.ctx.suspend().catch(()=>{});
    if(!on&&this.enabled&&this.ctx)this.start()
 }
 setEffects(value){
    this.effectsVolume=Math.max(0,Math.min(1,value));
    if(this.effects)glide(this.effects.gain,this.effectsVolume,this.ctx.currentTime,.019)
 }
 toggle(on){
    this.enabled=on;
    if(on)this.start();
    if(this.master)glide(this.master.gain,on?this.volume:0,this.ctx.currentTime,.019);
    if(!on)this.event('reset')
 }
 update(sim,opt){
    const c=this.ctx;
    if(!c||!this.enabled||this.paused||this.failed)return;
    const t=c.currentTime,{v,brake,s,motor}=sim;
    const set=(key,a,f)=>{
      let [gain,freq]=this.layers[key];
      glide(gain,a,t,.061);glide(freq,f,t,.043)
    };
    const velocity=clamp(v/21),roll=smooth(.01,2.86,v);
    const tunnel=smooth(-3,12,coverDepth(sim.route,s));
    const station=1-smooth(-8,15,Math.min(...sim.stops.map(o=>Math.abs(o.s-s-sim.route.lead)-o.length*.5)));
    const speech=sim.target.pa||sim.target.id;
   if(this.voice&&!sim.willPass&&this.voiceTarget!==speech){
      this.voiceTarget=speech;this.cacheVoice(speech);
      if(!this.buffers.chimes)this.cacheVoice('chimes')
   }
   const call=this.playingCall;
   if(this.pa&&call&&cuts[call.id]&&sim.rate>call.rate){
      // A mid-sentence speed change may drop later languages but never a
      // syllable of the current sentence.
      const cue=cuts[call.id],elapsed=t-call.start,buffer=this.pa.buffer;
      const limit=noticeLength(buffer,call.id,sim.rate,this.language);
      const next=[cue.short,cue.ko,cue.en,cue.zh].find(at=>at>=limit&&at>elapsed+.02&&at<call.end);
      let earlier;
      if(this.chime?.transfer){
         const faster=transferCue(sim.rate);
         // Only move an unheard call. Once the level starts falling,
         // keep the original speech onset even if the speed changes.
         const start=Math.max(t+.32,this.chime.when+faster.lead);
         if(start<call.start)earlier=start;
         const available=(earlier??call.start)-this.chime.when+(next??call.end);
         this.chime.shorten(Math.min(faster.duration,available),earlier)
      }
      if(earlier){
         this.pa.stop();
         this.playVoice(buffer,call.id,sim.rate,earlier,next??call.end)
      }else{
         if(next){this.pa.stop(call.start+next);call.end=next}
         call.rate=sim.rate
      }
   }
    const span=riverSpan(sim.route,s,9),cabin=opt.view===3;
    const bridge=span?smooth(-9,9,Math.min(s-span.lo,span.hi-s)):0;
    const crossing=sim.passing[0],opposite=sim.otherDistance;
    const tail=opposite+carCount(sim.route)*carPitch;
    const pass=smooth(67,0,opposite)*smooth(-25,15,tail);
    const relative=clamp((crossing?.speed||0)/20+.3*velocity);
    const gaps=.81+.19*Math.sin(2*Math.PI*opposite/carPitch);
    const curve=curveSound(sim.route,s);
    glide(this.wet.gain,.015+tunnel*.451+station*.106,t,.098);
    glide(this.tracks.gain,this.radio?.35:this.pa?.51:.94,t,.173);
    // Slow variations follow the rail bed. A shorter pulse follows each
    // wheel revolution, independent of the frame rate and playback speed.
    const wheel=2*Math.PI*s/2.69;
    const grain=1+.094*Math.sin(s*.73)+.072*Math.sin(s*.267)+.054*Math.cos(s*2.86);
    const tread=grain*(.9+.1*Math.sin(wheel)+.07*Math.cos(2*wheel+.29));
    const floor=cabin?1.22:1;
    set('ballast',roll*(.133+.227*velocity)*grain,123+6.61*v);
    set('rail',roll*(.036+.092*velocity)*tread,448+22.5*v);
    set('tread',roll*(.03+.054*velocity)*(1.9-tread),947+27*v);
    set('resonance',smooth(3,15,v)*(.16+.11*bridge)*tread,318+15.7*v+8*Math.sin(s*.37));
    set('axle',roll*(.39+.51*velocity)*tread*floor,61+1.67*v);
    set('deck',bridge*roll*floor*(.27+.36*velocity)*grain,106+v*1.14);
    set('inside',tunnel*roll*(.277+.34*velocity),129+3.1*v);
    set('outside',(1-tunnel)*velocity*(cabin ? .028 : .056)*(1-station*.74),775+v*28);
    set('air',.055*sim.cab.progress+.051*sim.open+station*.032,322+sim.open*164);
    set('whoosh',pass*gaps*.49,207+velocity*117);
    set('traffic',pass*gaps*.157*relative,782+530*relative+99*gaps);
    set('rain',opt.rain?(1-station)*.031*(1-tunnel):0,5141);
    set('idler',.0064*sim.cab.progress,59.95);
    const bend=curve*roll*(.59+.22*Math.sin(s*.49)+.19*Math.cos(wheel));
    set('flange',bend*.214,2080+v*9+37*Math.sin(s*.72));
    set('curve',bend*.007,1242+v*3.36+14*Math.sin(s*1.31));

    // Motor orders track wheel speed. The inverter's initial carrier blends
    // into synchronous harmonics as the motors spin up. Coasting unloads
    // the drive, and regeneration fades into friction at walking speed.
    const regen=brake*smooth(.9,4.6,v);
    const load=clamp(motor+.84*regen)*smooth(0,.42,v);
    const hz=5.24*v+1.9*motor-1.14*regen;
    const sync=smooth(3.8,6.8,v),upper=smooth(7.65,10.24,v),slip=1+.002*Math.sin(t*14);
    set('motor',load*.046,Math.max(24,2*hz));
    set('drive',load*(.026+.011*regen),Math.max(36,6*hz));
    set('mesh',(.004*roll+.013*load)*tread,Math.max(48,40.61*v)*slip);
    set('inverter',load*(1-sync)*.021,(507+hz*5.65)*slip);
    set('sync',load*sync*(1-upper)*.017,Math.max(70,hz*18));
    set('whir',load*(.085+.064*sync),Math.max(209,12*hz));

    // Pneumatic shoe noise gives way to brief high, uneven resonances.
    // The final few centimetres have their own envelope, not the rolling fade.
    const friction=brake*smooth(0,.29,v),low=smooth(8.25,.52,v);
    const final=smooth(2.27,.52,v);
    const bite=friction*low*(.53+.27*Math.sin(wheel)+.16*Math.sin(t*14)+.48*final);
    const pitch=1378+v*16+19*Math.sin(t*35)+9*Math.cos(wheel*2)+115*final;
    set('brake',friction*(.046+.051*low)*tread,2310+v*41);
    set('rub',friction*(.073+.117*low)*grain,451+v*28);
    set('ring',bite*.196,pitch*1.15);
    set('squeal',bite*.023,pitch);
    set('overtone',bite*.01*(.68+.32*Math.cos(t*12)),pitch*1.73-37);
    this.gear.update(sim,t,bridge,cabin,this.impact)
 }
}
