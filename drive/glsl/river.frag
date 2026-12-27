// The four channels are two components of slope and their quadrature.
// Advection transports the envelope while the crests run through it.
uniform sampler2D waves;
uniform mat4 VP;
vec2 waveTrain(vec2 p,vec2 dir,float size,float rate){
    mat2 axes=mat2(dir.x,-dir.y,dir.y,dir.x);
    vec2 st=(axes*p)/size-vec2(.0055,.0007)*clockSec*rate;
    vec4 s=texture(waves,st)-.5;
    float t=clockSec*rate;
    return (s.rg*cos(t)+s.ba*sin(t))*axes;
}
vec3 hanRiver(vec3 P,vec3 V,float dist){
    vec2 p=P.xz;
    float t=clockSec;
    float gust=noise(p*vec2(.026,.052)+vec2(.013,-.052)*t);
    float patchiness=noise(p*.0103-vec2(.02,.003)*t);
    float wind=.58+.71*gust+.15*patchiness;
    vec2 drift=p+vec2(2.23,.97)*patchiness;
    vec2 swell=waveTrain(drift,vec2(.33,-.944),119.,1.23);
    vec2 chop=waveTrain(drift,vec2(-.62,-.785),40.7,2.68);
    vec2 capillary=waveTrain(p,vec2(.874,-.486),12.6,4.31);
    vec2 slope=swell*.183+(chop*.258+capillary*.265)*wind;
    if(quality>0)slope+=waveTrain(p,vec2(.16,-.987),5.11,7.13)*(.178+wet*.186);
    vec3 n=normalize(vec3(slope.x,1.,slope.y));
    vec3 R=reflect(-V,n);
    float horizon=1.-smoothstep(.021,.48,V.y);
    vec3 skyDir=normalize(vec3(R.x,max(.005,R.y),R.z));
    vec3 reflection=env(skyDir);
    reflection=mix(reflection,vec3(.88,.847,.805),.35*exp(-11.*skyDir.y));
    reflection=winterVeil(skyDir,reflection);
    float reflectedBuilding=0.;
    if(waterMode>.5){
       // Project the reflected ray into the planar capture. A finite distance
       // correction damps distortion near the bank, where the ray is short.
       vec2 screen=gl_FragCoord.xy/viewport;
       vec4 clip=VP*vec4(R.x,-R.y,R.z,0.);
       vec2 bent=.5+.5*clip.xy/max(.001,clip.w);
       vec2 excursion=clamp(bent-screen,vec2(-.089,-.147),vec2(.089,.147));
       vec2 uv=screen+excursion*(.17+.54*smoothstep(.01,.25,V.y));
       vec2 edge=min(uv,1.-uv);
       float fade=smoothstep(.001,.028,min(edge.x,edge.y));
       vec2 k=vec2(.00062,.00159)*(1.+1.2*horizon);
       vec4 sampleA=textureLod(mirror,uv,0.)*.5;
       sampleA+=.25*(textureLod(mirror,uv-k,0.)+textureLod(mirror,uv+k,0.));
       reflectedBuilding=fade*sampleA.a;
       reflection=reflection*(1.-reflectedBuilding)+sampleA.rgb*fade;
    }
    float nv=sat(dot(n,V));
    float fresnel=.0204+.9796*pow(1.-nv,5.);
    vec3 depthTint=mix(vec3(.058,.157,.181),vec3(.137,.274,.291),patchiness);
    // Diffuse blue skylight and suspended sediment soften the low sun.
    float shimmer=sat(.26+.58*fresnel+.12*horizon);
    depthTint*=mix(vec3(.19,.21,.32),vec3(1.),daylight);
    vec3 c=mix(depthTint,reflection*vec3(.821,.897,.944),shimmer);
    c+=vec3(.023,.033,.035)*(gust-.46)+slope.y*vec3(.09,.14,.14);
    vec3 halfWay=normalize(V+sun);
    float d2=dot(n-halfWay,n-halfWay);
    float rough=.00044+.00196*smoothstep(39.,294.,dist)+.00089*wet;
    float sunGlitter=.0021*rough/sq(rough+d2);
    float scatter=pow(sat(dot(R,sun)),41.);
    vec3 warm=vec3(1.,.689,.384);
    float sunlight=cityShadow(P,vec3(0,1,0));
    c+=warm*daylight*(min(1.31,sunGlitter)*.84+scatter*.229)*(.23+.77*sunlight)*(1.-.83*reflectedBuilding)*(.56+.44*wind);
    float mist=1.-exp(-dist*(.000304+.000124*snow));
    return mix(c,airLight(-V)*vec3(.888,.944,.991),mist);
}
