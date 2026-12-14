#version 300 es
precision highp float;
in vec2 tex;
uniform sampler2D img;
uniform float alpha;
uniform vec2 size;
uniform float radius;
out vec4 pixel;

void main(){
  vec2 corner=abs(tex-.5)*size-size*.5+radius;
  float d=length(max(corner,0.))-radius;
  pixel=vec4(texture(img,tex).rgb,alpha*(1.-smoothstep(-1.,0.,d)));
}
