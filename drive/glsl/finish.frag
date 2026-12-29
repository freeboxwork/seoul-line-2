#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 tex;
uniform sampler2D img,halo,depths,aoMap;
uniform float useAO;
uniform float wet,inside,speed,clockSec,stroke,rainAge,cab,blur,exposure,daylight;
uniform vec2 size,sunScreen;
uniform vec3 front,rt,top;
uniform vec2 aperture;
uniform vec4 leftLight,rightLight;
out vec4 pixel;
float hash(vec2 p){vec3 t=fract(p.xyx*vec3(.1031,.103,.0973));t+=dot(t,t.yzx+31.33);return fract((t.x+t.y)*t.z);}
vec2 gather(vec2 uv,float z){
  vec2 value=texture(aoMap,uv).xy;
  float delta=abs(z-value.y);
  float k=1./(1.+237.*delta);
  return vec2(value.x*k,k);
}
float ao(vec2 uv,float d){
  if(d<.099||d>.99728||useAO<.5)return 1.;
  float z=min(.00405/(1.000008757-d),1.);
  vec2 px=vec2(1.921)/size;
  vec2 m=gather(uv,z)*1.3+gather(uv+vec2(px.x,0.),z)+gather(uv-vec2(px.x,0.),z)
    +gather(uv+vec2(0.,px.y),z)+gather(uv-vec2(0.,px.y),z);
  return clamp(m.x/m.y,.56,1.);
}
vec3 bead(vec2 p,float z,float t){
 vec2 a=p*z;vec2 grid=floor(a);vec2 f=fract(a)-.5;
 vec2 rng=vec2(hash(grid+.10),hash(grid*1.411+2.81));
 f+=(rng-.5)*.66;
 f.y+=.09*sin(4.1*rng.x+t*.52);
 f.y*=.875;
 float radius=mix(.018,.119,pow(hash(grid+3.4),2.25));
 float d=length(f)/radius;
 float mask=(1.-smoothstep(.73,1.04,d))*smoothstep(.52,.69,rng.x);
 return vec3(f*mask/radius,mask);
}
vec3 beamGlow(vec4 lamp,float depth){
 if(lamp.w<.00001||depth<.099)return vec3(0.);
 vec2 p=(tex-lamp.xy)*vec2(size.x/size.y,1.);
 float radius=.0016+lamp.w;
 vec2 axis=abs(p)/radius;
 if(axis.x>15.||axis.y>9.)return vec3(0.);
 float z=textureLod(depths,lamp.xy,0.).r;
 if(z<lamp.z-max(.0000026,.00185*lamp.w))return vec3(0.);
 vec3 center=textureLod(img,lamp.xy,0.).rgb;
 float seen=smoothstep(.39,.883,center.r+.057);
 float strength=seen*(.29+.38*smoothstep(.00015,.004,lamp.w));
 float r=length(axis);
 float fog=.303*exp(-r*.58)+.325*exp(-r*r*.45);
 float streak=.092*exp(-axis.x*.226-axis.y*4.6);
 return vec3(1.,.894,.716)*(fog+streak)*strength*(.84+.24*wet+.275*inside);
}
void main(){
 vec2 uv=tex,axis=(tex-.5)*2.,delta=uv-.5;
 vec2 ab=axis*aperture;
 vec3 d=normalize(front+rt*ab.x+top*ab.y);
 vec2 screen=d.xy*1.285/max(.01,-d.z);
 float glass=cab*step(-.52,screen.y)*(1.-smoothstep(1.13,1.199,abs(screen.x)))*step(.01,-d.z);
 vec3 drop=vec3(0.);
 if(wet*glass>.002){
   vec2 local=screen-vec2(-.084,-.533);
   // Invert the arm arc at the glass plane, including the separate blade rake.
   float arm=asin(clamp(local.x/.83,-.844,.87));
   for(int i=0;i<2;i++){
     float x=local.x-tan(arm*.303)*(local.y-.83*cos(arm));
     arm=asin(clamp(x/.83,-.844,.87));
   }
   float radial=(local.y-.83*cos(arm))/cos(arm*.303);
   float inSweep=(1.-smoothstep(.418,.438,abs(radial)))*(1.-smoothstep(.994,1.007,abs(arm)));
   float wiped=inSweep*max(1.-smoothstep(1.7,12.3,rainAge),1.-smoothstep(-.025,.024,arm+.984-2.025*stroke));
   float drops=wet*glass*(1.-.978*wiped);
   drop=bead(screen,21.7,clockSec)+bead(screen+2.91,46.,clockSec*.79)*.59;
   drop*=drops;uv+=drop.xy*vec2(.012,.019);
 }
 vec3 raw=texture(img,uv).rgb;
 vec3 glow=texture(halo,uv).rgb;
 vec3 c=raw;
 float depth=texture(depths,uv).r;
 // A muted second image of the console in the lower, laminated windscreen.
 if(glass>.04&&depth>.099&&d.y<-.07){
   float band=1.-smoothstep(.031,.189,abs(screen.y+.334));
   vec2 st=vec2(tex.x*.864+.043,.086-(screen.y+.334)*.649);
   vec3 ghost=texture(img,clamp(st,.001,.999)).rgb;
   float dark=1.-smoothstep(.19,.434,max(c.r,c.b));
   c+=ghost*band*glass*(.027+.041*inside)*dark;
 }
 float w=clamp((abs(axis.x)+.6*abs(axis.y)-.48),.0,1.);
 float m=clamp(speed/21.,0.,1.)*.012*blur*w*step(.099,depth)*(1.-smoothstep(.56,.71,-axis.y)*cab);
 if(m>.0001){
   for(int i=1;i<4;i++)c+=texture(img,uv-vec2(delta.x,delta.y-.087)*m*(float(i)*.333)).rgb;
   c*=.25;
 }
 float occ=ao(uv,depth);
 c*=mix(vec3(occ),vec3(1.),vec3(.02,.064,.106));
 if(useAO>.5&&depth>.099){
    vec2 h=vec2(1.72)/size;
    float haze=texture(aoMap,uv).b*2.;
    haze+=texture(aoMap,uv+h).b+texture(aoMap,uv-h).b;
    haze+=texture(aoMap,uv+vec2(-h.x,h.y)).b+texture(aoMap,uv+vec2(h.x,-h.y)).b;
    vec3 tint=mix(vec3(1.,.731,.473),vec3(.761,.85,.94),inside);
    c+=tint*haze*(.0184+.007*wet)*(1.-c*.71);
 }
 c+=glow*mix(.114,.221,inside);
 c+=beamGlow(leftLight,depth)+beamGlow(rightLight,depth);
 vec2 dSun=(tex-sunScreen)*vec2(size.x/size.y,1.);
 float scatter=exp(-length(dSun)*3.7);
 float flare=texture(halo,clamp(sunScreen,vec2(.003),vec2(.997))).r;
 float sunOpen=smoothstep(.992,1.,textureLod(depths,clamp(sunScreen,.004,.996),0.).r);
 c+=vec3(.083,.055,.028)*scatter*flare*daylight*(1.-inside)*smoothstep(-.03,.04,sunScreen.y)*(.3+.7*sunOpen);
 float edge=pow(dot(delta,delta)*1.95,1.28);
 c*=1.-.194*edge;
 if(drop.z>0.){
   c*=1.-.38*drop.z+.154*drop.y;
   c+=pow(clamp(dot(drop.xy,vec2(.67,-.91)),0.,1.),4.)*vec3(.98,.946,.831);
 }
 c=(c-.4)*vec3(1.046,1.052,1.05)+.398;
 c+=vec3(-.003,.008,.02)*(1.-smoothstep(.022,.423,c.g));
 float grain=hash(floor(tex*size))-.5;
 c+=grain*(.010+.008*inside);
 pixel=vec4(clamp(c*exposure,0.,1.),1.);
}
