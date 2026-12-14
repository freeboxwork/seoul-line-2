#version 300 es
precision highp float;
out vec2 tex;
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 tex=p;
 gl_Position=vec4(p*2.-1.,0.,1.);
}
