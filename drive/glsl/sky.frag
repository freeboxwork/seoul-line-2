#version 300 es
precision highp float;
in vec2 tex;
uniform vec3 forward,rightAxis,vertical,sun;
uniform vec2 aperture;
uniform sampler2D sky;
uniform float inside,snow;
out vec4 pixel;
#include <atmosphere>
// Decode a Cycles HDR panorama tone-mapped for this exposure.
void main(){
 vec2 off=(tex*2.-1.)*aperture;
 vec3 rd=normalize(forward+off.x*rightAxis+off.y*vertical);
 vec3 color=texture(sky,vec2(atan(rd.x,-rd.z)*.159154943+.5,.5-asin(max(-.067,rd.y))*.318309886)).rgb;
 float rad=length(rd-sun);
 float e=exp(-rad*6.2);
 color=mix(color,vec3(.86,.813,.779),.322*exp(-11.*max(0.,rd.y)));
 // Leave headroom in the photographic sky for the solar disk and bloom.
 color=pow(color,vec3(1.062))*vec3(.944,.946,.972);
 color-=.087*e;
 color+=vec3(1.,.641,.317)*(.105*e+min(.191,.00018/(rad*rad+.00029)));
 color=mix(color,vec3(1.,1.,.994),1.-smoothstep(.005,.009,rad));
 color=winterVeil(rd,color);
 pixel=vec4(color,1.);
}
