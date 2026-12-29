#version 300 es
precision highp float;
in vec3 p,N;
in vec2 tex;
in vec4 base;
flat in int tag;
uniform sampler2D dayDesk,nightDesk,meter;
uniform float dark,station,glint,speed,lit,shake,boot;
out vec4 pixel;
void main(){
 vec3 c=base.rgb;
 if(tag==0){
   const float P=-.488;
   float depth=dot(p,vec3(0,sin(P),-cos(P)));
   vec2 uv=vec2(.5)+vec2(p.x/1.2,-(p.y*cos(P)+p.z*sin(P))/.45)*.5/depth;
   if(depth<.01)discard;
   c=mix(texture(dayDesk,uv).rgb,texture(nightDesk,uv).rgb,dark);
   float pulse=glint*dark+.32*station;
   c*=(1.055+pulse*.28);
   c+=vec3(.055,.071,.081)*pulse*(.66+max(0.,p.y));
   c+=vec3(.066,.041,.024)*(1.-dark)*lit*smoothstep(.16,1.28,p.x);
   c*=1.-.52*smoothstep(.451,.543,abs(uv.x-.5));
   c*=1.-.68*smoothstep(.467,.511,abs(uv.y-.5));
   c*=mix(.27+.19*(1.-dark),1.,smoothstep(0.,.64,boot));
 }else if(tag==17){
    c=texture(meter,tex).rgb;
    c*=1.-.02*cos(1821.*tex.y);
    c*=1.-dark*.084;
 }else if(tag==6){
    c*=(1.014-.157*dark)*mix(.2,1.,smoothstep(0.,.25,boot));
 }else{
    vec3 n=normalize(N);
    float a=abs(dot(n,normalize(vec3(.62,.83,.5))));
    float glow=pow(a,9.)*.48;
    c*=.248+.55*a+.12*station+.28*glint+glow;
    c*=mix(vec3(1.06,1.,.93),vec3(.477,.516,.67),dark);
    c+=glow*vec3(.28,.265,.235)*(.13+.697*lit+.17*station);
 }
 pixel=vec4(c,1.);
}
