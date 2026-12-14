// The sky, terrain, canopy and reflected rays converge on the same air
// colour. A cold veil over the river should not turn far ridges into snow.
vec3 airLight(vec3 rd){
 float up=clamp(rd.y*4.,0.,1.);
 float phase=clamp(dot(sun,rd),0.,1.);
 vec3 gold=mix(vec3(.686,.701,.725),vec3(.519,.59,.693),up);
 gold+=vec3(.141,.084,.041)*pow(phase,8.);
 vec3 ice=mix(vec3(.681,.718,.776),vec3(.608,.652,.721),up);
 ice+=vec3(.094,.076,.056)*pow(phase,5.);
 return mix(gold,ice,snow);
}
float humidity(){return .000413+snow*.000289;}
vec3 winterVeil(vec3 ray,vec3 c){
 float l=dot(c,vec3(.252,.594,.154));
 vec3 pearl=vec3(.784,.843,.905)*(.817+.232*l)+vec3(.118,.073,.026)*exp(-length(ray-sun)*6.2);
 c=mix(c,mix(vec3(l)*vec3(.904,.958,1.086),pearl,.38),snow*.815);
 return mix(c,airLight(ray),.914*exp(-29.*max(ray.y,0.)));
}
