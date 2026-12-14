uniform highp sampler2D irradiance;
uniform highp sampler2D areaDepth;
uniform mat4 areaVP;

// Contact hardening under passengers, seats and metal enclosures.
// Start with a short blocker search, then widen the shadow of objects
// farther above the floor to approximate the fluorescent area source.
float stationShadow(vec3 position,vec3 N){
    vec3 p=(areaVP*vec4(position+N*.012,1.)).xyz*.5+.5;
    float border=max(abs(p.x-.5),abs(p.y-.5));
    if(border>=.498||p.z<.0||p.z>1.)return 1.;
    vec2 stepSize=vec2(1./10.42,1./28.);
    float z=p.z-.0022,dist=0.,count=0.;
    const mat2 rot=mat2(-.73736888,.67549029,-.67549029,-.73736888);
    vec2 axis=vec2(.46,.888);
    for(int i=0;i<6;i++){
       vec2 uv=p.xy+stepSize*axis*.031*float(i);
       float depth=textureLod(areaDepth,uv,0.).r;
       if(z>depth){dist+=z-depth;count+=1.;}
       axis=rot*axis;
    }
    if(count<.5)return 1.;
    float radius=clamp(.019+dist/max(1.,count)*1.213,.021,.196);
    vec2 radiusUV=stepSize*radius;
    float shadow=0.;
    for(int i=0;i<15;i++){
       vec2 uv=p.xy+radiusUV*axis*sqrt(float(i)/15.);
       shadow+=step(textureLod(areaDepth,uv,0.).r,z);
       axis=rot*axis;
    }
    return 1.-.539*shadow/15.*(1.-smoothstep(.379,.496,border));
}
// A compact five-direction irradiance atlas. Use a half-texel inset and
// explicit LOD so filtering never crosses between distinct sections.
vec3 diffuseAxis(vec2 at,float dir){
    vec3 s=textureLod(irradiance,at+vec2(dir*.2,0.),0.).rgb;
    return s*s;
}
vec3 indirect(vec2 position,vec3 n,float area){
    vec2 p=clamp((position+n.xy*.079+vec2(2.2,.65))/vec2(10.4,8.8),0.,1.);
    p=(p*vec2(127.,95.)+vec2(.5,.5+96.*area))/vec2(640.,288.);
    vec3 c=n*n;
    return c.x*diffuseAxis(p,n.x>0.?0.:1.)+c.y*diffuseAxis(p,n.y>0.?2.:3.)+c.z*diffuseAxis(p,4.);
}
// Project onto infinitely long ceiling luminaires in the local section.
// The light profile has a soft source radius and a finite side lobe.
float tube(vec2 delta,vec2 normal){
    float d2=dot(delta,delta)+.23;
    vec2 axis=delta*inversesqrt(d2);
    return inversesqrt(d2)*(.044+sat(dot(normal,axis)))*(.16+.84*sat(axis.y+.035));
}
float stripSpec(vec2 delta,vec2 R,float roughness){
    float l=length(R);
    float aim=max(.0,dot(delta,R)/max(.001,length(delta)*l));
    float focus=1./max(.00045,roughness*roughness*roughness*.65);
    return sqrt(l)*pow(aim,focus)*sat(delta.y*1.2)/(1.+.3*length(delta));
}
void interiorLighting(vec2 p,vec3 n,vec3 r,float tubeZ,float dist,float dark,float station,
                      float smoothness,float specular,vec3 lampCol,vec3 stationCol,
                      inout vec3 artificial,inout vec3 bounce,inout vec3 highlight){
    float nearL=1.-smoothstep(197.,441.,dist);
    float bore=dark*(1.-station);
    if(bore>.001){
       vec3 lamp=vec3(2.864-p.x,3.102-p.y,-sign(tubeZ)*max(0.,abs(tubeZ)-.56));
       float d2=.117+dot(lamp,lamp);
       vec3 direction=lamp*inversesqrt(d2);
       float cone=.54+.46*sat(-direction.x);
       float power=4.295*cone/(.968+d2);
       float spread=exp(-.363*abs(tubeZ));
       vec3 bounced=indirect(p,n,0.);
       bounce+=bore*(.013+vec3(.657,.783,1.)*.019+
              (vec3(.297,.383,.518)+lampCol*(.51+spread*1.038))*bounced);
       float exposure=.035+1.17*sat(dot(n,direction));
       artificial+=bore*lampCol*power*exposure*nearL;
       float gloss=pow(sat(dot(direction,r)),1./max(.003,smoothness*smoothness*.44));
       highlight+=lampCol*bore*power*gloss*specular*(.17+1.5*nearL);
    }
    if(station>.001){
       vec2 e=vec2(1.762,3.925)-p;
       vec2 a=vec2(2.784,4.038)-p;
       vec2 b=vec2(5.612,4.038)-p;
       vec2 c=vec2(lineEnvironment.z*trackLocal.z-1.762,3.925)-p;
       float track=1.-smoothstep(1.74,1.98,p.x);
       vec3 fill=indirect(p,n,mix(2.,1.,step(.5,dark)));
       float grid=.92+.061*cos((chain+.979)*1.0472)+.027*sin(chain*2.0944);
       float direct=tube(e,n.xy)*(.265+.496*track);
       direct+=(tube(a,n.xy)+tube(b,n.xy))*(1.-.715*track)*.804;
       direct+=tube(c,n.xy)*track*.589;
       float gate=1.-smoothstep(3.91,4.34,p.y);
       float ceiling=.061+.056*sat(n.y)+.034*(1.-gate);
       float amount=station*(1.-.17*(1.-dark));
       bounce+=amount*stationCol*(1.13*fill+.044*(1.-track));
       artificial+=amount*stationCol*(ceiling+min(1.76,direct)*grid);
       if(smoothness<.55){
          float lines=stripSpec(e,r.xy,smoothness)+stripSpec(a,r.xy,smoothness)+stripSpec(b,r.xy,smoothness);
          highlight+=amount*stationCol*specular*(.019+lines*.854)*nearL;
       }
    }
}
