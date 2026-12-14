#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 uvS;
layout(location=2) in vec4 packedN;
layout(location=3) in vec4 color;
uniform mat4 VP,transform;
uniform int mode;
out vec3 p;
out vec2 tex;
out vec4 base;
out vec3 N;
flat out int tag;
void main(){
 vec3 v=position;
 if(mode==0)v=vec3(position.x,position.z-2.65,-position.y);
 p=(transform*vec4(v,1.)).xyz;
 gl_Position=VP*vec4(p,1.);
 tag=mode==0?0:max(1,int(packedN.w+.5));
 tex=uvS.xy;base=color;N=mat3(transform)*(packedN.xyz-127.)/126.;
}
