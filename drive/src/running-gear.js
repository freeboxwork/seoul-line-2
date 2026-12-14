import {clamp,smooth} from './sim.js';
import {rand} from './path.js';

// Render short, repeatable mechanical impulses once per context. The same
// samples can overlap at speed without rebuilding filters for every axle.
export function gearSamples(ctx){
  const sr=ctx.sampleRate,random=rand(221),tau=2*Math.PI;
  function sample(duration){
    return ctx.createBuffer(1,Math.ceil(sr*duration),sr)
  }
  const joint=sample(.36),a=joint.getChannelData(0);
  // Rim strike, suspension, then a darker return through the floor.
  for(const [delay,level,pitch] of [[0,1,1],[.022,.38,.75],[.059,.17,.92]]){
    let mid=0,low=0;
    const midCut=1-Math.exp(-tau*1700/sr),lowCut=1-Math.exp(-tau*330/sr);
    const start=Math.round(delay*sr);
    for(let i=start;i<a.length;i++){
      const t=(i-start)/sr,x=tau*pitch*t,n=random(-1,1);
      mid+=(n-mid)*midCut;low+=(n-low)*lowCut;
      const knock=.42*Math.sin(x*83)*Math.exp(-19*t)+.24*Math.sin(x*176)*Math.exp(-28*t);
      const rim=.16*Math.sin(x*487)*Math.exp(-38*t)+.13*Math.sin(x*1187)*Math.exp(-59*t)
               +.084*Math.sin(x*674)*Math.exp(-16*t)+.049*Math.sin(x*2120)*Math.exp(-35*t);
      const grit=2.65*low*Math.exp(-36*t)+1.52*(mid-low)*Math.exp(-86*t);
      const rattle=(.16*Math.sin(x*1767)+.091*Math.sin(x*2311)+.41*(n-mid))
                    *Math.exp(-94*Math.abs(t-.011));
      a[i]+=level*Math.min(1,t*630)*(knock+rim+grit+rattle)
    }
  }
  // Pressure pulse with a short valve click and a descending noise band.
  const vent=sample(.93),b=vent.getChannelData(0);
  let lo=0,hi=0,phase=0;
  for(let i=0;i<b.length;i++){
    const t=i/sr,n=random(-1,1),fall=Math.exp(-3.4*t);
    lo+=(n-lo)*(1-Math.exp(-tau*(430+820*fall)/sr));
    hi+=(n-hi)*(1-Math.exp(-tau*(1920+4250*fall)/sr));
    phase+=tau*(1160+810*fall)/sr;
    const env=smooth(0,.029,t)*Math.exp(-5.7*Math.max(0,t-.091))*smooth(.93,.73,t);
    b[i]=env*((hi-lo)*1.63+lo*.5+.029*Math.sin(phase))*(.94+.06*Math.sin(43*t))
           +.36*Math.sin(tau*286*t)*Math.exp(-72*t)
  }
  return {joint,vent}
}

// Game-scale distances in metres. Each wheelset crosses the same slightly
// irregular seam. The rear bogie is quieter and mostly heard in the saloon.
const axles=[0,2.32,13.78,16.10];
export class RunningGear{
  constructor(){
    this.s=null;this.charged=false;this.moving=false;this.pressure=0;
    this.lastVent=-Infinity;this.emergency=false
  }
  update(sim,t,bridge,cabin,play){
    const {v,s,brake,request,rate}=sim;
    const speed=clamp(v/21);
    if(this.s!==null&&s>this.s&&s-this.s<10&&v>.45){
      for(let i=0;i<(rate>=4?2:4);i++){
        const offset=axles[i],index=Math.round((s-offset)/25);
        const seam=25*index+offset+1.61*Math.sin(index*45.37);
        if(seam<=this.s||seam>s)continue;
        const strength=.68+.32*Math.cos(index*7.18);
        const gain=(.10+.19*speed)*smooth(.45,3,v)*strength*(1+bridge*.24);
        const rear=cabin ? .67 : .29;
        const volume=gain*(i>1 ? rear : 1)*(i%2 ? .81 : 1)/Math.sqrt(rate);
        const pitch=.81+.29*speed+.05*Math.sin(index*13+i*2.1);
        play('joint',volume,i%2 ? .21 : -.26,pitch)
      }
    }
    // Rejoining a run (scenic start or unmute) is not a new application.
    if(this.s===null&&v>.23){
      this.pressure=brake;this.charged=brake>.094;this.emergency=request===-8
    }
    if(v>.23)this.moving=true;
    // Brake demand can disappear on the arrival tick. Keep enough history
    // for one suspension settle, including manual stops between stations.
    if(!v&&this.moving){
      play('joint',.076+.056*this.pressure,-.09,.59);
      if(this.pressure>.07)play('vent',.039+.061*this.pressure,.32,.69,.073);
      this.moving=this.charged=this.emergency=false;this.pressure=0;this.lastVent=t
    }else if(v>.23&&this.s!==null){
      const eb=request===-8&&brake>.8;
      if(eb&&!this.emergency){
        play('vent',.205,-.19,.72);
        this.lastVent=t;this.charged=true
      }else if(brake>.094&&!this.charged){
        if(t-this.lastVent>.54){
          play('vent',.058+.099*brake,.23,1.28-.29*brake);
          this.lastVent=t
        }
        this.charged=true
      }else if(brake<.034&&this.charged){
        if(t-this.lastVent>.45&&this.pressure>.14){
          play('vent',.037+.055*this.pressure,-.24,1.55);
          this.lastVent=t
        }
        this.charged=false;this.pressure=0
      }
      this.emergency=eb;
      this.pressure=Math.max(this.pressure,brake)
    }
    this.s=s
  }
}
