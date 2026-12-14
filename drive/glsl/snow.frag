#version 300 es
precision highp float;
in vec4 shape;
in float intensity;
out vec4 pixel;
void main(){
 vec2 p=2.*gl_PointCoord-1.;
 vec2 q=vec2(dot(p,shape.xy),dot(p,vec2(-shape.y,shape.x))*shape.z);
 float r=length(q);
 float glow=1.-smoothstep(.095,1.,r);
 float core=1.-smoothstep(.12,.67,r);
 float alpha=intensity*(.46*glow+.54*core);
 pixel=vec4(mix(vec3(.84,.932,1.),vec3(1.,.99,.946),shape.w),alpha);
}
