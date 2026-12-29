#version 300 es
precision highp float;
precision highp sampler2D;
precision highp sampler2DShadow;
in vec2 tex;
uniform sampler2D depths;
uniform vec2 aperture,pixels;
uniform sampler2DShadow shadows,skylineDepth;
uniform mat4 lightVP,skylineVP;
uniform vec3 eye,sun,forward,screenRight,screenUp,along,across;
uniform float inside,pathS,station,headlight,dipped;
uniform vec3 carriage;
uniform vec2 coachRange;
uniform int quality;
out vec4 pixel;
// The bottom tenth of the range belongs to the cab, already shaded in Cycles.
vec3 point(vec2 pos){
 vec2 uv=(floor(pos)+.5)/pixels;
 float z=texture(depths,uv).r;
 float distance=z<.099?0.:.162/(1.000008757-z);
 return vec3((uv*2.-1.)*aperture*distance,-distance);
}
vec3 closer(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
float volume(vec3 pos,float seed){
   vec3 ray=normalize(forward*(-pos.z)+screenRight*pos.x+screenUp*pos.y);
   float reach=min(length(pos),113.);
   float facing=max(dot(ray,sun),0.);
   float sum=0.;
   if(inside<.999&&facing>.37){
      float phase=.149+1.23*pow(facing,8.)+1.766*pow(facing,38.);
      int taps=quality==2?19:11;
      vec3 start=(lightVP*vec4(eye,1.)).xyz*.5+.5;
      vec3 delta=(lightVP*vec4(ray,0.)).xyz*.5;
      vec3 wide=(skylineVP*vec4(eye,1.)).xyz*.5+.5;
      vec3 line=(skylineVP*vec4(ray,0.)).xyz*.5;
      for(int i=0;i<19;i++){
         if(i>=taps)break;
         float t=(float(i)+seed)/float(taps);
         float dist=reach*t;
         vec3 shadowAt=start+dist*delta;
         float beam=textureLod(skylineDepth,wide+dist*line,0.);
         float bound=max(abs(shadowAt.x-.5),abs(shadowAt.y-.5));
         if(bound<.5)beam*=mix(textureLod(shadows,shadowAt,0.),1.,smoothstep(.426,.5,bound));
         sum+=beam*(1.-.642*t);
      }
      return sum/float(taps)*(reach/113.)*phase*(1.-inside)*(1.-station*.652);
   }
   if(inside>.01){
      // Single scattering in the near headlight cone and around the closest
      // two wayside lights. Integrate only up to the first visible surface.
      float side=dot(ray,across);
      float distanceToBeam=length(vec2(side,ray.y-along.y+mix(.086,.18,dipped)));
      float lamp=exp(-distanceToBeam*5.74)*(1.-exp(-reach*.053));
      lamp*=mix(1.,.64*smoothstep(.01,.11,along.y-ray.y),dipped);
      float ahead=mod(.51-pathS,12.);
      float back=0.;
      for(int i=0;i<2;i++){
         float z=ahead+12.*float(i);
         vec3 delta=along*z+across*(side>0.?2.861:-7.39)+vec3(.0,.46,.0);
         float k=clamp(dot(ray,delta),0.,reach);
         vec3 offset=delta-ray*k;
         back+=exp(-2.15*length(offset))*(1.-exp(-k*.72));
      }
      return (.373*lamp*headlight+.751*back)*(1.-station*.74)*inside;
   }
   return 0.;
}
void main(){
 vec2 pos=floor(tex*pixels)+.5;
 vec3 o=point(pos);
 float z=-o.z;
 pixel=vec4(1.,clamp(z*.025,0.,1.),0.,1.);
 float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 // The indoor section is lit by diffused strips. Keep floor contact, but
 // don't project outside shafts or a large, noisy AO kernel onto faces.
 vec3 local=eye-carriage+screenRight*o.x+screenUp*o.y-forward*o.z;
 float rear=-dot(local,along);
 bool coach=rear>coachRange.x&&rear<coachRange.y&&abs(dot(local,across))<1.62;
 if(!coach&&z>.43)pixel.b=clamp(volume(o,seed)*.62,0.,1.);
 if(z<.19||z>58.)return;
 vec3 dx=closer(point(pos+vec2(1,0))-o,o-point(pos-vec2(1,0)));
 vec3 dy=closer(point(pos+vec2(0,1))-o,o-point(pos-vec2(0,1)));
 vec3 n=normalize(cross(dx,dy));
 float a=6.2831853*seed;
 vec2 axis=vec2(cos(a),sin(a));
 const mat2 turn=mat2(-.73736888,.67549029,-.67549029,-.73736888);
 float radius=clamp(pixels.y*.27/(aperture.y*z),8.,109.);
 float shade=0.;
 for(int j=0;j<16;j++){
   float q=(float(j)+.5)/16.;
   vec3 v=point(pos+axis*(1.8+radius*q*q))-o;
   float d2=dot(v,v);
   float m=max(0.,dot(v,n)*inversesqrt(d2+.000017)-.097);
   shade+=m*.91/(1.+d2*2.85);
   axis=turn*axis;
 }
 float ao=clamp(1.-shade*.13,.377,1.);
 if(coach)ao=mix(ao,1.,.25+.50*smoothstep(.46,.95,dot(local,cross(across,along))));
 pixel.r=mix(ao,1.,smoothstep(25.,58.,z));
}
