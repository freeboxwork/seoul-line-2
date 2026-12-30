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
uniform vec3 blockSignals;
uniform float sOrigin,doors,clockSec,gripSway;
uniform vec4 body;
uniform vec4 bones[195]; // 65 affine transforms, three rows apiece
uniform vec4 reaction;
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
// the passenger is facing. Keep the feet planted during acceleration.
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
    if(mode==1||mode==8){
       chain+=position.y;
       tex=position.yz;
       m=m==1?19:m==2?6:m==3?29:m==4?24:color.w>.369?3:0;
       if(mode==8&&m==24){base.rgb=vec3(1.,.083,.045);m=6;}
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
       // These two attribute slots are shared with the instanced sleepers.
       // The passenger VAO stores four joint ids and normalized weights.
       ivec4 joint=ivec4(tieOrigin)*3;
       vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.);
       for(int i=0;i<4;++i){
          a+=bones[joint[i]]*tieAxis[i];
          b+=bones[joint[i]+1]*tieAxis[i];
          c+=bones[joint[i]+2]*tieAxis[i];
       }
       // Work in bind space so a glance has the same neck pivot standing,
       // seated or mid-stride. Only eyelid vertices have a closure target.
       vec4 bind=vec4(position,1.);
       vec3 v=(packedN.xyz-127.)/126.;
       float height=1.57+color.b*.255;
       if(color.r>.9)bind.yz+=reaction.y*vec2((color.g*255.-128.)*height/7900.,uvS.z);
       float head=smoothstep(.786,.851,position.y/height);
       if(head>0.){
          vec2 rot=reaction.zw*head;
          mat2 yaw=mat2(cos(rot.x),-sin(rot.x),sin(rot.x),cos(rot.x));
          mat2 pitch=mat2(cos(rot.y),sin(rot.y),-sin(rot.y),cos(rot.y));
          bind.y-=.813*height;
          bind.yz=pitch*bind.yz;v.yz=pitch*v.yz;
          bind.xz=yaw*bind.xz;v.xz=yaw*v.xz;
          bind.y+=.813*height;
       }
       vec3 q=vec3(dot(a,bind),dot(b,bind),dot(c,bind));
       vec3 n=vec3(dot(a.xyz,v),dot(b.xyz,v),dot(c.xyz,v));
       if(reaction.x!=0.){
          vec2 axis=normalize(vec2(dot(transform[0].xyz,along),dot(transform[2].xyz,along)));
          swingAlong(q,n,axis,reaction.x*smoothstep(.11,.74,q.y),vec3(0.,.115,0.));
       }
       // Painted eye coordinates are interpolated on the face, independent
       // of skinning, pose, side of the window and camera distance.
       base=vec4(position.xy/height,color.r,body.w);
       interiorVertex=q;
       xyz=(transform*vec4(q,1)).xyz;
       normal=mat3(transform)*n;
    }
 }else if(m>=74&&m<=76){
    // The three signal lenses share their mast's track distance.
    // Keep the original scenic colours when dispatch is switched off.
    bool lit=base.g>.45;
    if(blockSignals.x>0.){
       int lamp=chain>=blockSignals.x&&chain<blockSignals.y?2:
                chain>=blockSignals.z&&chain<blockSignals.x?1:0;
       lit=m-74==lamp;
       base.rgb=!lit?vec3(35.,41.,42.)/255.:
                lamp==2?vec3(1.,.115,.068):lamp==1?vec3(1.,.68,.208):vec3(.22,.988,.624);
    }
    m=lit?6:3;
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
 vec3 relative=(mode==4||mode==3)?(transform[3].xyz-projectOrigin)+mat3(transform)*interiorVertex:xyz-projectOrigin;
 gl_Position=VP*vec4(relative,1.);
}
