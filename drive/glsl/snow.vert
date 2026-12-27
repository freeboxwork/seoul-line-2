#version 300 es
precision highp float;
// Each flake lives in a wrapping world volume. Glancing past a nearby
// snowflake makes a short streak in the direction of relative motion.
uniform mat4 VP;
uniform vec3 eye,along,across,carOrigin;
uniform vec2 cabinRange;
uniform float trainS,clockSec,speed,projection;
uniform highp sampler2D routeTex;
out vec4 shape;
out float intensity;
vec3 random3(uint v){
 uvec3 q=v*uvec3(1597334677u,3812015801u,2798796415u)+uvec3(81,873,3819);
 q=(q^(q>>16))*uvec3(2246822519u,3266489917u,1597334677u);
 return vec3(q^(q>>16))*(1./4294967295.);
}
void main(){
 uint id=uint(gl_VertexID);
 vec3 a=random3(id*3u+13u),b=random3(id*3u+14u);
 // A smaller, softer near field keeps falling flakes readable over
 // pale concrete and sky while the train is still at the start.
 bool farLayer=(id%3u)==2u;
 bool nearLayer=id%9u==0u;
 farLayer=farLayer&&!nearLayer;
 vec3 box=nearLayer?vec3(33.,16.,33.):farLayer?vec3(115.,42.,115.):vec3(48.,19.,48.);
 float phase=a.y*31.+clockSec*(.59+a.x);
 vec3 drift=vec3(.42+.35*b.x,-.735-1.065*b.y,-.119+.198*b.z);
 vec3 off=drift*clockSec+vec3(sin(phase),0.,cos(phase*.74))*.279;
 vec3 delta=box*(fract(a+((off-eye)/box)+.5)-.5);
 float ahead=dot(delta,along),range=length(delta);
 int n=clamp(int(round((trainS+ahead)/3.))+100,0,(textureSize(routeTex,0).y/3)*2048-1);
 ivec2 index=ivec2(n%2048,(n/2048)*3);
 vec4 conditions=texelFetch(routeTex,index+ivec2(0,2),0);
 vec3 center=texelFetch(routeTex,index,0).xyz;
 float lateral=abs(dot(eye+delta-center,across));
 bool roof=conditions.w>.1&&lateral<12.4&&eye.y+delta.y<center.y+7.95;
 // Test the same rigid shell at every camera position, even on curves.
 // Include the step and both open doors, with clearance for the sprite.
 vec3 local=(eye-carOrigin)+delta;
 float toRear=-dot(local,along);
 bool coach=toRear>cabinRange.x-.28&&toRear<cabinRange.y+.28&&
            abs(dot(local,across))<1.78&&dot(local,cross(across,along))<4.28;
 // The remaining cars continue to follow the track.
 coach=coach||(toRear>cabinRange.y&&lateral<1.82&&eye.y+delta.y<center.y+4.28);
 vec4 p=VP*vec4(delta,1.);
 if(roof||coach||conditions.x>0.||range<1.42||p.w<.7||abs(p.x)>p.w*1.12||abs(p.y)>p.w*1.12){
    gl_Position=vec4(-2.,-2.,0.,1.);gl_PointSize=1.;intensity=0.;shape=vec4(0.);
    return;
 }
 vec4 t=VP*vec4(drift-along*speed,0.);
 vec2 flow=(t.xy-p.xy*t.w/p.w)/p.w;
 flow.y*=-1.;
 float fade=1.-smoothstep(.314,.499,max(abs(delta.x),abs(delta.z))/box.x);
 float diam=projection*(nearLayer?.029+.052*b.z:farLayer?.082+.062*b.z:.017+.039*b.z*b.z)/p.w;
 float trail=min(4.2,length(flow)*projection*.0067);
 float radius=clamp(diam,1.79,nearLayer?13.47:8.6);
 gl_PointSize=radius+trail;
 gl_Position=p;
 shape=vec4(normalize(flow+vec2(.00001)),gl_PointSize/radius,b.x);
 intensity=(.589+.406*b.y)*fade*smoothstep(1.42,2.86,range)*smoothstep(.09,1.46,diam)*(nearLayer?.89:farLayer?.76:1.);
}
