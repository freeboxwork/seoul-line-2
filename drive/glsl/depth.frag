#version 300 es
precision highp float;
flat in int matID;
in vec2 tex;
in vec3 trackLocal;
uniform bool nearPlatform;
uniform sampler2D park;
void main(){
 if(matID==27||matID==16||matID==6||matID==22||matID==12)discard;
 if(nearPlatform&&(trackLocal.y<1.188||trackLocal.y>3.209||trackLocal.x<1.919))discard;
 if(matID==11&&texture(park,tex).a<.41)discard;
}
