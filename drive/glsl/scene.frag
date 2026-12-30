#version 300 es
precision highp float;
precision highp sampler2DArray;
precision highp sampler2DShadow;
in vec3 nWorld,pWorld;
in vec3 trackLocal,trackDir;
in vec4 base,shadowCoord;
in vec2 tex;
in float chain;
in vec3 lineEnvironment;
uniform float platformEdge;
uniform vec4 portalClip;
uniform float portalLevel;
flat in int matID;
flat in float leafSide;
uniform sampler2D sky,park,labels,mirror;
uniform vec2 viewport;
uniform float waterMode;
uniform float trainReflection;
uniform float headlight,dipped;
uniform sampler2DArray surfaces,wardrobe;
uniform vec4 body,reaction;
uniform sampler2DShadow shadows;
uniform sampler2DShadow skylineDepth;
uniform mat4 skylineVP;
uniform vec3 eye,sun,along,across;
uniform float clockSec,inside,wet,snow,shadowEnable,lightExp;
uniform highp int mode,quality;
out vec4 pixel;
const vec3 sunColor=vec3(1.,.596,.298);
const vec3 blue=vec3(.53,.68,.87);
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
vec3 film(vec3 x){
 x=max(vec3(0.),x);
 x=(x*(1.97*x+.118))/(x*(1.91*x+.664)+.12);
 return pow(clamp(x,0.,1.),vec3(.493));
}
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
vec3 env(vec3 rd){
 return textureLod(sky,vec2(atan(rd.x,-rd.z)*.15915494+.5,.5-asin(clamp(rd.y,-.17,1.))*.31830989),1.7).rgb;
}
float shadow(float NdotL){
 if(shadowEnable<.5)return 1.;
 vec3 q=shadowCoord.xyz*.5+.5;
 float cell=max(abs(q.x-.5),abs(q.y-.5));
 if(cell>=.5||q.z<0.||q.z>=1.)return 1.;
 q.z-=mix(.00042,.000117,sat(NdotL));
 vec2 h=vec2(.000311,-.000311);
 float c=texture(shadows,q);
 c+=texture(shadows,q+vec3(h,0.));
 c+=texture(shadows,q+vec3(-h,0.));
 c+=texture(shadows,q+vec3(h.xx,0.));
 c+=texture(shadows,q-vec3(h.xx,0.));
 return mix(.04+.192*c,1.,smoothstep(.424,.499,cell));
}
float band(float x,float a,float b,float edge){
 return smoothstep(a-edge,a+edge,x)*(1.-smoothstep(b-edge,b+edge,x));
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float ggx(vec3 N,vec3 V,vec3 L,float rough){
 vec3 H=normalize(L+V);
 float a2=pow(rough,4.);
 float den=sq(sat(dot(N,H)))*(a2-1.)+1.;
 return a2/(3.141593*den*den+.000001);
}
float cityShadow(vec3 at,vec3 normal){
   if(quality==0)return 1.;
   vec3 p=(skylineVP*vec4(at+normal*.49,1.)).xyz*.5+.5;
   if(any(lessThan(p,vec3(.0)))||any(greaterThan(p,vec3(1.))))return 1.;
   p.z-=.00011;
   float visibility=texture(skylineDepth,p);
   return mix(1.,visibility,1.-smoothstep(.45,.499,max(abs(p.x-.5),abs(p.y-.5))));
}
#include <atmosphere>
#include <river>
#include <lighting>
#include <station>
#include <concrete>
#include <facade>
#include <saloon>
void main(){
 vec3 P=pWorld;
 vec3 V=eye-P;
 float dist=max(.012,length(V));V/=dist;
 vec3 N=normalize(nWorld);
 if(dot(N,V)<0.)N=-N;
 vec3 col=base.rgb;
 int m=matID;
 if(mode==4){
    pixel=interior(m,P,V,N,dist);
    return;
 }
 if(waterMode<0.&&(m==12||P.y<3.355))discard;
 if(reflectPass==1&&(trackLocal.y<1.188||floorMaterial(m)||m==41))discard;
 if(reflectPass==2&&trackLocal.x*platformEdge>1.73)discard;
 if(reflectPass==3&&chain> -450.&&trackLocal.x<trackLocal.z+1.594)discard;
 float occ=base.a;
 bool rail=m==4;
 bool fixedObject=chain< -450.;
 if(fixedObject){
   // The portal normal points into the tunnel. Above-ground triangles on
   // the far side must never appear through the mouth or the tunnel shell.
   vec2 axis=portalClip.zw;
   float inward=dot(P.xz-portalClip.xy,axis);
   if(inward>0.){
     float fromEye=dot(eye.xz-portalClip.xy,axis);
     if(fromEye>0.)discard;
     vec3 threshold=mix(eye,P,-fromEye/max(.0001,inward-fromEye));
     float acrossMouth=dot(threshold.xz-portalClip.xy,vec2(-axis.y,axis.x));
     if(abs(acrossMouth)<13.6&&threshold.y<portalLevel+6.39)discard;
   }
 }
 float cover=fixedObject?0.:lineEnvironment.y;
 float dark=fixedObject?0.:smoothstep(-5.,14.,lineEnvironment.x);
 float surface=1.-dark;
 float shade=1.-cover*.672;
 float alpha=1.;
 float rough=.61,specular=.031,metal=0.,emission=0.;
 vec3 lit=vec3(0.);
 vec3 skyRef=env(reflect(-V,N))*mix(.18,1.,daylight);
 vec2 detailUV=abs(N.y)>.65?P.xz:vec2(abs(N.z)>abs(N.x)?P.x:P.z,P.y);
 vec2 uv=tex;
 vec2 deriv=fwidth(uv);
 float lateral=trackLocal.x;
 float sideX=lateral<trackLocal.z*.5?trackLocal.z-lateral:lateral;
 if(cover>.01&&lineEnvironment.z<0.)sideX=-sideX;
 float railDist=abs(abs(sideX)-.751);
 float longitudinal=dot(P-eye,along);
 if(m==31){
    vec2 p=(tex-.5)*2.;
    float t=dot(p,p);
    pixel=vec4(.045,.049,.063,(.367*exp(-t*4.12)+.099*exp(-17.*t))*(1.-smoothstep(.63,1.,t)));
    return;
 }
 if(m==11){
    vec4 t=texture(park,tex);
    bool canopy=quality>0&&waterMode>=0.&&reflectPass==0;
    if(t.a<(canopy?.178:.374))discard;
    vec3 treeColor=t.rgb*base.rgb;
    treeColor*=mix(.41,1.062,1.-smoothstep(.09,.98,tex.y));
    treeColor*=.76+.24*cityShadow(P,vec3(0,1,0));
    treeColor+=vec3(.11,.074,.021)*(.3+.7*sat(t.g*2.))*pow(sat(dot(-V,sun)),4.);
    vec3 air=airLight(-V);
    float frosting=smoothstep(.087,.37,t.g+.09*t.b)*(1.-smoothstep(.02,.84,tex.y));
    if(season>.5){
       // Preserve the trunk and the photographed leaf texture. World-space
       // variation keeps stands of trees stable while the train moves past.
       float tone=noise(P.xz*.084);
       float lum=dot(treeColor,vec3(.22,.66,.12));
       float crown=smoothstep(.046,.24,t.g)*(1.-smoothstep(.64,.94,tex.y));
       vec3 leaf=treeColor*vec3(.83,1.3,.91);
       if(season<1.5){
          vec3 blossom=vec3(1.,.719,.779)*(.51+1.49*lum);
          leaf=mix(leaf,blossom,.91*smoothstep(.295,.65,tone+.17*t.r));
       }else if(season>2.5){
          leaf=mix(vec3(.61,.148,.047),vec3(.949,.65,.121),smoothstep(.25,.81,tone))*(.19+2.56*lum);
       }
       treeColor=mix(treeColor,leaf,crown);
    }else treeColor=mix(treeColor,vec3(.83,.88,.927),snow*(.054+.765*frosting));
    treeColor*=mix(vec3(.129,.192,.31),vec3(1.),daylight);
    pixel=vec4(mix(treeColor,air,1.-exp(-dist*humidity())),canopy?smoothstep(.179,.706,t.a):1.);
    return;
 }
 if(m==12){pixel=vec4(hanRiver(P,V,dist),1.);return;}
 if(m==8||m==9||m==33||m==34){
    facade(m,P,V,N,tex,deriv,dist,col,lit,rough,specular);
 }else if(m==73){
    curtainWall(V,N,tex,deriv,col,lit);
    specular=.045;rough=.235;metal=.201;
 }else if(m==10){
    towerGlass(P,V,N,tex,deriv,col,lit);
    specular=.058;rough=.244;metal=.293;
 }else if(m==1||m==2||m==15||m==25||m==3||m==5||m==14||m==18||(m>=49&&m<=52)){
    concreteFinish(m,P,V,dist,sideX,tex,N,col,occ,rough,specular,metal);
 }else if(rail){
   float edge=abs(tex.x);
   float crown=1.-smoothstep(.021,.033,edge);
   float buff=texture(surfaces,vec3(tex*vec2(7.5,.067),2.)).g;
   float wear=1.-smoothstep(.004,.014,abs(edge-.013));
   col*=mix(.724,.954,crown)*(.77+.35*buff);
   rough=mix(.39,.16,crown)+.07*(buff-.51)-.02*wear;
   metal=.93;specular=mix(.089,.249,crown)+.055*wear;
 }else if(m==35){
   vec2 uvT=vec2(tex.x,chain);
   vec3 grain=texture(surfaces,vec3(uvT*.756,0.)).rgb;
   vec2 bump=texture(surfaces,vec3(uvT*.756,3.)).xy*2.-1.;
   float patina=noise(uvT*vec2(7.5,.43));
   float iron=exp(-railDist*3.2);
   float trench=1.-smoothstep(.19,.391,abs(tex.x));
   vec3 grime=mix(vec3(1.),vec3(.73,.529,.437),iron*.88+.121*patina);
   col*=grime*(.412+.891*grain)*(.84+.24*patina-.157*trench);
   col*=mix(1.,.842,dark);
   occ*=.72+.28*smoothstep(-.298,-.201,trackLocal.y);
   float pocket=(1.-smoothstep(.14,.243,railDist));
   occ*=1.-.622*pocket;
   N=normalize(N+vec3(bump.x,0.,bump.y)*.21);
   rough=.61-.132*wet+.09*patina;
 }else if(m==36||m==37){
   vec2 t=vec2(chain,trackLocal.y);
   float p=texture(surfaces,vec3(t*vec2(.861,3.45),2.)).r;
   float oxide=noise(t*vec2(2.137,13.5));
   float burn=smoothstep(-.067,-.006,trackLocal.y);
   col*=mix(vec3(.76,.782,.862),vec3(1.19,1.07,.931),oxide)*(.494+.774*p);
   col=mix(col,vec3(.432,.419,.399),burn*.73);
   specular=m==37?.107:.046+.04*burn;
   metal=m==37?.81:.54;
   rough=m==37?.334:.56-.23*burn-.113*wet;
 }else if(m==38){
    // One joint per lid, filtered in metres. Signed lateral distance avoids
    // a mirrored streak at the centre of the duct between the two tracks.
    vec2 p=vec2(lateral,chain);
    vec2 footprint=max(vec2(.0001),fwidth(p));
    float y=fract(chain/1.5+.5)*1.5-.75;
    float aa=min(.15,.5*footprint.y);
    float jointLine=(1.-smoothstep(.002,.005+aa,abs(y)))*min(1.,.009/footprint.y);
    float lip=(1.-smoothstep(.002,.004+aa,abs(y-.008)))*min(1.,.006/footprint.y);
    float grain=texture(surfaces,vec3(p*1.81,0.)).g;
    float panel=hash(vec2(floor(chain/1.5),floor(lateral+.5)));
    col*=(.914+.116*grain+.018*panel)*(1.-.286*jointLine+.074*lip);
    if(sideX>1.5&&N.y>.7){
       float size=max(footprint.x,footprint.y);
       float r=length(vec2(abs(sideX-1.864)-.167,y-.107));
       float stud=(1.-smoothstep(.006,.013+size*.41,r))*(1.-smoothstep(.012,.054,size));
       col*=1.-.19*stud;
    }
    rough=.562-.133*wet;
 }else if(m==39){
    vec2 t=vec2(sideX,chain);
    col*=.463+texture(surfaces,vec3(t*.578,0.)).g*.82;
    vec2 v=t*vec2(8.,28.);
    vec2 a=abs(fract(v)-.5);
    vec2 grid=smoothstep(vec2(.051,.121),vec2(.081,.166)+min(fwidth(v)*.36,.35),a);
    col*=1.-.816*grid.x*grid.y;
    metal=.63;rough=.461;specular=.063;
 }else if((m>=40&&m<=48)||(m>=53&&m<=63)){
    stationFinish(m,vec2(sideX,trackLocal.y),uv,V,N,col,occ,rough,metal,specular,emission);
 }else if(m==6||m==24){
   emission=m==6?2.72:6.;
   if(m==24&&mode==1)emission*=mix(.55,1.,smoothstep(255.,315.,dist));
 }else if(m==72){
    // Destination LEDs. Resolve individual dots only at close range.
    vec3 art=texture(labels,tex).rgb;
    vec2 panel=tex*vec2(textureSize(labels,0))*.29;
    float dots=1.-smoothstep(.336,.516,length(fract(panel)-.5));
    float visibility=1.-smoothstep(.23,.51,max(fwidth(panel.x),fwidth(panel.y)));
    col=art*mix(1.,mix(.48,1.17,dots),visibility);
    emission=2.96;specular=.009;
 }else if(m==7||m==17){
    vec3 art=texture(labels,tex).rgb;
    col*=art;
    if(m==17)emission=.485;
    else specular=.014;
 }else if(m==16||m==27){
    glazing(tex,N,V,m,col,alpha,specular,rough,metal,emission);
 }else if(m==19||m==29){
    col=mix(col,skyRef*vec3(.19,.293,.368),.726);specular=.106;rough=.19;
    if(m==29){alpha=.362+.373*pow(1.-abs(dot(N,V)),2.);specular=.078;}
    if(m==19&&dark>.68)col+=vec3(.118,.115,.081);
    metal=.68;
 }else if(m==22){
    vec2 p=tex*11.,line=abs(fract(p)-.5);
    vec2 r=vec2(.083,.062),width=max(vec2(.002),fwidth(p));
    vec2 edge=1.-smoothstep(max(vec2(0.),r-width*.48),r+width*.48,line);
    edge=mix(edge,2.*r,smoothstep(.32,1.,width));
    float coverage=1.-(1.-edge.x)*(1.-edge.y);
    if(quality==0||reflectPass!=0){
       if(line.x>r.x&&line.y>r.y)discard;
    }else{
       if(coverage<.011)discard;
       alpha=coverage;
    }
    metal=.75;rough=.382;
 }else if(m==13){
    float grass=noise(P.xz*.174);
    float broad=noise(P.xz*.037);
    vec3 granules=texture(surfaces,vec3(P.xz*.169,1.)).rgb;
    col*=mix(vec3(.701,.816,.624),vec3(1.134,1.058,.895),broad);
    col*=.641+.433*grass+.317*granules;
    specular=.006;
 }else if(m==20){
    emission=.92;
 }else if(m==30){
    col=texture(wardrobe,vec3(tex,body.x)).rgb;
    if(body.x<6.&&base.z>.25){
       bool bob=body.x<3.;
       vec2 eyeUV=vec2(abs(base.x-(bob?.0006:-.0004))-.0255,base.y-(bob?.891:.892));
       float lid=reaction.y;
       vec2 radius=vec2(.0061,mix(.00905,.00082,lid));
       vec2 pt=eyeUV/radius;
       pt.y+=lid*(.00225-.00182*pt.x*pt.x)/radius.y;
       float edge=length(pt),aa=clamp(.54*fwidth(edge),.057,1.);
       float lidArea=(1.-smoothstep(.011,.014,abs(eyeUV.y)))*(1.-smoothstep(.009,.012,abs(eyeUV.x)));
       vec3 cheek=(bob?vec3(239.,188.,151.):vec3(241.,188.,147.))/255.;
       vec3 ink=mix(vec3(44.,33.,29.)/255.,cheek,smoothstep(1.-aa,1.+aa,edge));
       col=mix(col,ink,lidArea);
    }
    col*=body.y;
    rough=.813;specular=.018;
 }else if(m==32){
    rough=.477;specular=.022;
    float soil=texture(surfaces,vec3(P.xz*2.446,1.)).g;
    float spot=texture(surfaces,vec3(P.xz*1.87,6.)).g;
    col*=.747+.231*noise(P.xz*18.745)+.31*soil;
    rough=spot*(.849-.23*wet);specular=.046+.043*wet;
 }

// Daylight and warm reflected bounce are reduced by the roof and ramp.
 float nl2=sat(dot(N,sun));
 float vis=surface>0.?shadow(nl2):0.;
 if(surface>.01)vis=min(vis,.078+.922*cityShadow(P,N));
 float rim=pow(1.-sat(dot(N,V)),4.);
 float light=vis*surface*shade*daylight;
 float maxN=sat(.5+.5*N.y);
 vec3 diffuse=mix(vec3(.15,.132,.126),vec3(.326,.413,.55),maxN)*.537;
 diffuse*=1.-.23*max(0.,dot(N,sun));
 diffuse+=sunColor*(.014+.04*nl2);
 vec3 direct=nl2*sunColor*1.794*vis;
 float gloss=ggx(N,V,sun,rough);
 float fresnel=mix(specular,mix(.307,.52,metal),rim)*max(.07,1.-rough*1.117);
 vec3 highlight=light*sunColor*(min(gloss*.27,22.)*fresnel*nl2+.10*metal*pow(sat(dot(reflect(-V,N),sun)),11.));
 highlight+=skyRef*skyRef*(.003+fresnel*.548)*surface*shade*maxN;
 highlight*=mix(.16,1.,daylight);
 vec3 artificial=vec3(0.);
 vec3 bounce=vec3(.007);
 vec3 lampColor=chain>3950.?vec3(1.,.798,.58):chain>2750.?vec3(.71,.929,1.):vec3(1.,.756,.487);
 // Falloff of the nearest tube light, the second track, and indirect wall light.
 float ds=mod(chain-.51+6.,12.)-6.;
 float d=dist;
 if(!fixedObject){
   float height=trackLocal.y-2.65;
   float nearLight=(1.-smoothstep(238.,416.,d));
   vec3 lineDirection=normalize(trackDir);
   vec3 acrossDir=normalize(cross(lineDirection,vec3(0,1,0)));
   float x=clamp(lateral,-12.,12.);
   vec3 crossSection=acrossDir*(x<trackLocal.z*.5?-1.:1.);
   if(cover>.01&&lineEnvironment.z<0.)crossSection=-crossSection;
   mat3 basis=transpose(mat3(crossSection,cross(acrossDir,lineDirection),lineDirection));
   float temp=clamp((abs(lineEnvironment.z)-1.)*2.94,-1.,1.);
   vec3 stationCol=mix(vec3(.978,.949,.907),temp>0.?vec3(.752,.875,1.):vec3(1.,.835,.653),abs(temp));
   if(cover+dark>.001){
      interiorLighting(vec2(sideX,trackLocal.y),basis*N,basis*reflect(-V,N),ds,dist,dark,cover,rough,
          fresnel,lampColor,stationCol,artificial,bounce,highlight);
   }
   if(cover>.01&&platformReflections>.01&&trackLocal.x*platformEdge>1.917&&trackLocal.y<1.188&&dist<22.){
      occ*=mix(1.,stationShadow(P,N),platformReflections*cover);
   }
   if(lineEnvironment.x> -330.&&lineEnvironment.x<0.&&sideX>1.73&&dist<120.){
      // Approach wall luminaires are spaced independently of the bore.
      float dd=mod(chain-3.89+9.,18.)-9.;
      vec3 toLamp=vec3(2.525-sideX,3.12-trackLocal.y,-sign(dd)*max(0.,abs(dd)-.55));
      float d2=dot(toLamp,toLamp)+.09;
      float incidence=sat(dot(basis*N,toLamp*inversesqrt(d2)));
      float weight=smoothstep(-255.,-222.,lineEnvironment.x);
      artificial+=vec3(1.,.776,.52)*weight*(.243+.957*incidence)*.756/(1.05+d2);
   }
   vec3 headlightOrigin=-along*1.25+vec3(0.,-1.,0.);
   vec3 toLight=eye+headlightOrigin-P;
   // Tilt the cone relative to the grade and cut off the upper part of
   // the low beam. The rail bed nearby should still be clearly lit.
   vec3 ray=normalize(-toLight);
   float fy=sat(dot(ray,normalize(along-vec3(0.,mix(.071,.17,dipped),0.))));
   float headlights=(pow(fy,47.)+.167*pow(fy,7.))*smoothstep(.21,4.,longitudinal);
   float fall=along.y*dot(along,ray)-ray.y;
   headlights*=mix(1.,.84*smoothstep(.026,.095,fall),dipped);
   float strength=headlight*(143./(32.+dot(toLight,toLight))+.017)*headlights*nearLight*(max(dark,1.-daylight)+.002)*(1.-cover*.265);
   vec3 beamColor=vec3(.938,.887,.736);
   artificial+=beamColor*strength*(.34+sat(dot(N,-ray)));
   float nearSurface=1.-smoothstep(44.,124.,dist);
   if(rail){
     float polished=1.-smoothstep(.018,.031,abs(tex.x));
     vec3 horizon=env(normalize(reflect(-V,N)+vec3(0.,.105,0.)));
     float glint=pow(sat(dot(normalize(reflect(-V,N)),sun)),89.);
     highlight+=(.165*horizon*horizon+.033+sunColor*glint*.63*vis)*surface*daylight*polished;
     highlight+=lampColor*dark*(.073+.296*pow(.5+.5*cos(ds*.525),4.))*nearLight*polished;
     highlight+=stationCol*.258*cover*polished;
   }
   if(inside>.25&&m==3)highlight+=dark*lampColor*.0112*(.5+pow(.5+.5*cos(ds*.523),3.));
   // Contact under rail shoes, tunnel benches and wall recesses.
   if(abs(height+2.61)<.87&&nearSurface>.01){
      float groove=railDist;
      float floorMask=1.-smoothstep(-2.697,-2.54,height);
      occ*=1.-.633*floorMask*exp(-groove*4.1)*nearSurface;
      if(m==1||m==2||m==32){
        float edge=abs(fract(chain/.6)-.5);
        float contact=(1.-smoothstep(.15,.391+min(fwidth(chain),.12),edge))*(1.-smoothstep(1.17,1.361,abs(sideX)));
        occ*=mix(1.,(.843-.15*noise(detailUV*vec2(1.7,.2)))*(1.-.628*contact),floorMask);
        col*=mix(vec3(1.),vec3(.71,.572,.467),exp(-groove*3.7)*floorMask);
      }
   }
   if(lineEnvironment.x> -450.&&lineEnvironment.x<0.)shade*=1.-.59*smoothstep(-420.,0.,lineEnvironment.x);
   if(m==30){
      vec3 key=normalize(vec3(.525,.727,-.384));
      artificial=.26*vec3(.728,.839,1.)+vec3(1.,.847,.682)*(.655*sat(dot(N,key))+.094*maxN);
      highlight+=vec3(.061,.067,.069)*rim;
   }
 }
 if(snow>.001&&surface>.001&&mode!=4){
    // Cold diffuse daylight. Horizontal roofs and the ballast catch snow;
    // steel running surfaces, heated lamps and covered platforms stay clean.
    float winter=snow*surface;
    float amount=max(0.,1.-cover*1.29);
    float deposition=smoothstep(.31,.94,N.y);
    if((mode==0||mode==6||mode==7)&&amount>0.&&deposition>.001&&
       m!=4&&m!=6&&m!=7&&m!=17&&m!=16&&m!=27&&m!=22&&m!=39){
       float detail=texture(surfaces,vec3(P.xz*.94,1.)).g;
       float lay=m==5?.114:m==51?.234:m==3?.33:m==35?.58:m==13?.79:.74;
       float frost=winter*amount*deposition*lay*(.748+.462*detail);
       col=mix(col,vec3(.916,.961,.989),min(1.,frost));
       rough=mix(rough,.857,frost);metal*=1.-frost;
    }
    diffuse+=winter*vec3(.076,.114,.164);
    direct*=mix(vec3(1.),vec3(.47,.518,.592),winter);
    highlight*=1.-winter*.263;
 }
 // Leave platform tubes, cab screens, signal aspects and tunnel lights on.
 direct*=daylight*mix(vec3(1.),vec3(1.23,.68,.52),twilight);
 diffuse*=mix(vec3(.022,.047,.119),vec3(1.),daylight);
 if(m==73||m==10)lit*=mix(.16,1.,daylight);
 if(mode!=4)bounce*=mix(1.,.19,surface*(1.-daylight)*(1.-cover));
 vec3 res=col*col*(direct*shade*surface+diffuse*shade*surface+artificial+bounce)*occ;
 res+=highlight*occ+lit*shade+col*col*emission;
 // The stainless sides pick up a cool river horizon. A moving highlight
 // follows the curved front glazing while retaining the view of the driver.
 if(mode==1||mode==8){
    vec3 R=reflect(-V,N);
    float facing=sat(dot(N,V));
    float above=smoothstep(-.12,.21,R.y);
    float sweep=exp(-abs(R.y-.11)*7.);
    float unlit=surface*(1.-cover*.85);
    vec4 capture=vec4(0.);
    if(trainReflection>.001&&(m==19||m==3)){
       capture=softMirror(glassMirror,gl_FragCoord.xy/viewport,m==19?vec2(.0016,.0027):vec2(.0041,.0156));
       capture.a*=trainReflection*(1.-smoothstep(25.,73.,dist));
    }
    if(m==19){
       // Parallax between the side pane, the far saloon pillars and the
       // reflected line outside. The glass does not receive diffuse white paint.
       float aim=dot(-V,normalize(trackDir))/max(.14,facing);
       float inner=tex.x+aim*2.71;
       float u=fract(inner*.435);
       float bar=band(u,.04,.091,.019);
       float y=tex.y-V.y*2.78/max(.132,facing);
       float lamp=exp(-abs(y-3.076)*16.)*band(u,.078,.917,.03);
       float seat=1.-smoothstep(1.86,2.155,y);
       float pole=1.-smoothstep(.009,.018,abs(fract((tex.x+aim*.81)*.692)-.5));
       vec3 distant=mix(vec3(.012,.021,.025),vec3(.057,.08,.107),unlit);
       vec3 room=distant*(.612-.315*bar-.27*seat);
       room+=vec3(.274,.299,.292)*lamp+vec3(.063,.068,.074)*pole;
       float glancing=pow(1.-facing,3.);
       vec3 scene=mix(skyRef*skyRef*unlit*.67,capture.rgb*capture.rgb,capture.a);
       float line=pow(sat(dot(sun,R)),31.);
       res=room*.64+scene*vec3(.161,.198,.243)*(.718+1.79*glancing);
       res+=vec3(.009,.015,.023)*sweep*unlit+sunColor*line*.138*light;
       res+=vec3(.019,.031,.042)*glancing;
    }else if(m==29){
       float reflection=.017+.041*above+.121*pow(1.-facing,2.);
       res=res*.283+skyRef*skyRef*reflection*unlit;
       res+=vec3(.014,.021,.03)*sweep*unlit;
       alpha=clamp(alpha+.091,.0,.79);
    }else if(m==3){
       float streak=texture(surfaces,vec3(tex*vec2(.19,4.5),2.)).r;
       float soil=texture(surfaces,vec3(tex*vec2(.417,.061),0.)).r;
       float low=1.-smoothstep(1.008,2.016,tex.y);
       float wear=(.686+.327*soil+.141*streak)*(1.-low*(.18+.24*soil));
       res*=mix(vec3(1.),vec3(.663,.758,.846),unlit)*wear;
       res+=unlit*(.006+.028*rim)*skyRef*occ;
       res+=capture.rgb*capture.rgb*.086*capture.a*unlit;
       res+=vec3(.07,.092,.12)*unlit*(1.-above)*rim*occ;
    }else if(m==0){
       res*=1.-.171*unlit;
       res+=col*vec3(.015,.023,.037)*unlit*occ;
    }
 }
 res*=lightExp;
 if(m==30&&body.z>0.)res=mix(res,passengerLight(P,N,V,col),body.z);
 vec3 graded=film(res);
 if(reflectPass==0&&(floorMaterial(m)||m==16||m==27))graded=reflectedFinish(m,graded,N,V,dist,alpha,rough);
 if(m==6||m==24||m==72)graded=mix(graded,clamp(col*1.22,0.,1.),.633);
 // Atmospheric perspective with a shorter optical path inside the tunnel.
 vec3 air=airLight(-V);
 float fog=1.-exp(-dist*mix(humidity(),.00409,inside));
 air=mix(air,vec3(.058,.083,.096),inside);
 graded=mix(graded,air,fog);
 pixel=vec4(graded,alpha);
}
