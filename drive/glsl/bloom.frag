#version 300 es
precision highp float;
in vec2 tex;
uniform sampler2D img;
uniform vec2 dir;
uniform float threshold;
out vec4 pixel;
void main(){
 vec3 sum=vec3(0.);
 for(int j=-4;j<=4;j++){
    float f=float(j);
    vec3 c=texture(img,tex+dir*f).rgb;
    float l=dot(c,vec3(.28,.58,.14));
    sum+=c*mix(1.,smoothstep(.655,.988,l),threshold)*exp(-.116*f*f)*.197;
 }
 pixel=vec4(sum,1.);
}
