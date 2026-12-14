#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 uvS;
layout(location=2) in vec4 packedN;
layout(location=3) in vec4 color;
layout(location=4) in vec4 tieOrigin;
layout(location=5) in vec4 tieAxis;
uniform highp sampler2D routeTex;
uniform mat4 transform,VP,lightVP;
uniform int mode;
uniform vec3 eye,along,projectOrigin;
uniform float sOrigin,doors,clockSec,gripSway;
uniform vec4 body;
uniform vec2 reaction;
out vec3 nWorld,pWorld;
out vec3 trackLocal,trackDir;
out vec4 base;
out vec2 tex;
out float chain;
out vec3 lineEnvironment;
out vec4 shadowCoord;
flat out int matID;
flat out float leafSide;
// Rotate in the vertical plane along the rails, independent of which way
// the character is facing. Keep the feet planted and the handle in the hand.
void swingAlong(inout vec3 p,inout vec3 n,vec2 axis,float angle,vec3 pivot){
   mat2 turn=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
   vec2 a=vec2(dot(p.xz-pivot.xz,axis),p.y-pivot.y);
   vec2 b=turn*a;
   p.xz+=(b.x-a.x)*axis;p.y=pivot.y+b.y;
   vec2 v=vec2(dot(n.xz,axis),n.y);
   vec2 w=turn*v;
   n.xz+=(w.x-v.x)*axis;n.y=w.y;
}
void main(){
 int m=int(packedN.w+.5);
 vec3 xyz=position,interiorVertex=position;
 vec3 normal=(packedN.xyz-127.)/126.;
 tex=uvS.xy;
 base=color;
 chain=uvS.z;
 leafSide=0.;
 if(mode==7){
    vec3 r=normalize(cross(tieAxis.xyz,vec3(0.,1.,0.)));
    mat3 axes=mat3(r,cross(r,tieAxis.xyz),-tieAxis.xyz);
    xyz=tieOrigin.xyz+axes*position;
    normal=axes*normal;
    chain=tieOrigin.w-position.z;
    tex=position.xz;
    base.rgb*=tieAxis.w;
 }else if(mode!=0){
    xyz=(transform*vec4(xyz,1)).xyz;
    normal=mat3(transform)*normal;
    chain=sOrigin;
    if(mode==1){
       chain+=position.y;
       tex=position.yz;
       m=m==1?19:m==2?6:m==3?29:m==4?24:color.w>.369?3:0;
       base.w=1.;
    }else if(mode==4){
       if(m==71){
          // Suspended grips lag slightly behind a change in acceleration.
          float a=gripSway*(.955+.045*sin(position.x*4.));
          vec3 q=position;
          q.xy+=vec2(-sin(a),cos(a)-1.)*(q.y-2.009);
          interiorVertex=q;xyz=(transform*vec4(q,1.)).xyz;
       }
       chain+=dot(xyz-transform[3].xyz,along);
    }else if(mode==3){
       m=30;
       base.rgb*=body.rgb;
       base.w*=body.w;
       float t=clockSec*(.87+body.r*.27)+body.a*70.;
       float breath=sin(t*1.73)*smoothstep(.71,1.47,position.y);
       float weight=smoothstep(1.292,1.571,position.y);
       float look=.129*weight*sin(t*.88+.2*sin(t*.54));
       mat2 face=mat2(cos(look),sin(look),-sin(look),cos(look));
       vec3 q=position,n=(packedN.xyz-127.)/126.;
       q.xz=face*q.xz;n.xz=face*n.xz;
       q.y+=.0053*breath;
       q.x+=.0045*breath+.008*sin(t*.54)*smoothstep(.4,1.74,q.y);
       if(any(notEqual(reaction,vec2(0.)))){
          vec2 axis=normalize(vec2(dot(transform[0].xyz,along),dot(transform[2].xyz,along)));
          if(int(packedN.w+.5)==33){
             swingAlong(q,n,axis,-reaction.y*smoothstep(.0,.22,.89-q.y),vec3(.0,.89,.23));
          }
          swingAlong(q,n,axis,reaction.x*smoothstep(.11,.74,q.y),vec3(0.,.115,0.));
       }
       xyz=(transform*vec4(q,1)).xyz;
       normal=mat3(transform)*n;
    }
 }else if(m==27){
    float signX=tex.x>0.?1.:-1.;
    leafSide=signX;
    tex.x-=2.*signX;
    // A curved platform has a different slide direction at each pair.
    vec3 tangent=normalize(cross(vec3(0.,1.,0.),normal));
    xyz+=tangent*(signX*doors);
 }else if(m==11){
    xyz.x+=.12*sin(clockSec*1.07+position.z*.21+position.y*.23)*pow(max(0.,1.-tex.y),1.59);
 }
 lineEnvironment=vec3(-1e4,0.,1.);
 trackLocal=vec3(0.,0.,-4.4);trackDir=vec3(0.,0.,-1.);
 if(chain> -450.){
    int k=clamp(int(round(chain/3.))+100,0,(textureSize(routeTex,0).y/3)*2048-1);
    ivec2 uvRail=ivec2(k%2048,(k/2048)*3);
    vec4 center=texelFetch(routeTex,uvRail,0);
    vec3 dir=texelFetch(routeTex,uvRail+ivec2(0,1),0).xyz;
    lineEnvironment=texelFetch(routeTex,uvRail+ivec2(0,2),0).xyz;
    if(dot(dir,dir)>.5){
       trackDir=dir;
       vec3 r=normalize(cross(dir,vec3(0.,1.,0.)));
       vec3 delta=xyz-center.xyz;
       trackLocal=vec3(dot(delta,r),dot(delta,cross(r,dir)),center.w);
       chain=float((k-100)*3)+dot(delta,dir);
    }
 }
 pWorld=xyz;nWorld=normal;matID=m;shadowCoord=lightVP*vec4(xyz,1.);
 // Cancel large coordinates before projection to retain millimetre
 // depth differences. For the saloon, subtract before adding trim detail.
 vec3 relative=mode==4?(transform[3].xyz-projectOrigin)+mat3(transform)*interiorVertex:xyz-projectOrigin;
 gl_Position=VP*vec4(relative,1.);
}
