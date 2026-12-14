uniform sampler2D tilesMirror,glassMirror;
uniform highp int reflectPass;
uniform float platformReflections;
uniform vec4 gateLeft,gateRight;
// Filter grout, screw heads and tactile dots toward their mean coverage
// when their projected widths are less than a pixel.
float joint(vec2 p,vec2 radius){
    vec2 edge=abs(fract(p+.5)-.5);
    vec2 dx=max(vec2(.0001),fwidth(p));
    vec2 line=1.-smoothstep(max(vec2(0.),radius-dx*.38),radius+dx*.53,edge);
    line*=min(vec2(1.),2.*radius/dx);
    return max(line.x,line.y);
}
bool floorMaterial(int m){return m==40||(m>=53&&m<=57);}
void stationFinish(int m,vec2 p,vec2 local,vec3 view,inout vec3 n,inout vec3 albedo,
                   inout float occ,inout float rough,inout float metal,inout float specular,
                   inout float glow){
    vec2 uv=abs(n.y)>.65?vec2(p.x,chain):vec2(chain,p.y);
    vec2 t=uv*.519;
    vec3 concrete=texture(surfaces,vec3(t,0.)).rgb;
    vec3 grain=texture(surfaces,vec3(t*vec2(2.38,2.07),1.)).rgb;
    float patina=dot(concrete,vec3(.3,.55,.15));
    vec3 tangent=normalize(trackDir);
    vec3 right=normalize(cross(tangent,vec3(0.,1.,0.)));
    if(floorMaterial(m)){
       vec2 cell=uv/(m==53?.286:m==56?.337:.603);
       float fade=1.-smoothstep(.13,.66,length(fwidth(uv)));
       if(m==54){
          vec2 mask=abs(fract(uv/vec2(3.615,9.645))-.5);
          float bands=1.-smoothstep(.025,.032,min(mask.x,mask.y*2.668));
          albedo*=1.-bands*.37*fade;
       }else if(m==55){
          cell=uv/vec2(.476,.686);
          vec2 c=floor(cell);
          float groups=hash(vec2(c.y+floor(c.x*.79)*.329,1.525));
          float accent=step(.77,groups);
          albedo*=1.-fade*accent*.307;
       }else if(m==56){
          float frame=1.-joint(cell,vec2(.057));
          albedo*=1.-frame*fade*.33;
       }else if(m==57){
          float f=mod(uv.x,2.414);
          cell=vec2(uv.x,uv.y-abs(f-1.207))/vec2(1.207,.208);
          float p=mod(floor(cell.y),4.);
          albedo*=1.-fade*(.063*p+.054*mod(floor(cell.x),2.));
       }
       float seed=hash(floor(cell));
       float seam=joint(cell,vec2(.0036));
       vec2 offset=texture(surfaces,vec3(t*2.71,3.)).xy*2.-1.;
       float dust=dot(grain,vec3(.259,.612,.129));
       n=normalize(n+.051*(tangent*offset.y+right*offset.x));
       albedo*=mix(.648,1.,1.-seam)*(.789+seed*.057+.123*patina+.211*dust);
       albedo*=mix(vec3(1.),vec3(.859,.814,.727),smoothstep(.88,.99,seed)*.21);
       occ*=.72+.28*smoothstep(.04,.483,min(abs(p.x-1.84),abs(p.x-7.619)));
       rough=.24+.082*dust+.037*seed+.22*seam;
       specular=.071;
    }else if(m==41){
       // 300 mm unit with 5 x 5 raised warning studs.
       vec2 cell=vec2(p.x-2.127,chain)/.3;
       vec2 d=fract(cell*5.)-.5;
       float dist=length(d),smoothR=max(.012,length(fwidth(cell))*2.);
       float fade=1.-smoothstep(.079,.417,smoothR);
       float cap=1.-smoothstep(.194-smoothR,.213+smoothR,dist);
       vec2 slope=d*cap*(3.047*fade);
       n=normalize(n+right*slope.x+tangent*slope.y);
       float shadow=1.-smoothstep(.059,.257+smoothR,length(d-vec2(.091,.061)));
       albedo*=.886+.181*patina+.148*cap*fade-.26*shadow*fade;
       albedo*=1.-joint(cell,vec2(.011))*.365;
       rough=.399;specular=.061;
    }else if(m==42){
       vec2 cell=vec2(chain/.61,(p.y-1.161)/.296);
       vec2 f=fract(cell);
       float rim=joint(cell,vec2(.0041,.0073));
       float seed=hash(floor(cell));
       float bead=band(f.y,.014,.042,.013)*(1.-smoothstep(.023,.16,fwidth(cell.y)));
       albedo*=.831+.089*seed+.202*patina-.339*rim+.061*bead;
       occ*=.64+.36*smoothstep(.0,.51,min(abs(p.y-1.15),abs(p.y-4.28)));
       rough=.294+seed*.088;specular=.062;
    }else if(m>=58&&m<=62){
       // Use the solid axis on end faces too, including cylindrical piers.
       float front=abs(dot(n,tangent));
       float u=front>.705?p.x:chain;
       if(m==58||m==62)u=abs(dot(n,right))>.7?chain:p.x;
       vec2 size=m==58?vec2(.232,.091):m==59?vec2(.158):m==60?vec2(.807,.411):m==61?vec2(.063,1.86):vec2(.092,.066);
       vec2 cell=vec2(u,p.y-1.161)/size;
       if(m==58)cell.x+=.5*mod(floor(cell.y),2.);
       float seed=hash(floor(cell));
       float seam=joint(cell,vec2(m==61?.107:.0022/size.x,.002/size.y));
       float variation=(seed-.5)*(m==58?.127:m==60?.04:.079);
       albedo*=.914+variation+.137*patina-(m==61?.321:.46)*seam;
       if(m==60)albedo*=.911+.124*grain.g+.062*noise(vec2(u*1.913,p.y*.569));
       if(m==61)albedo*=.926+.074*cos(cell.x*6.283)*(1.-smoothstep(.06,.43,fwidth(cell.x)));
       specular=m==61?.127:.084;
       rough=.251+.112*seed+.19*seam;
       metal=m==61?.71:.081;
       occ*=.736+.264*smoothstep(.0,.397,abs(p.y-1.153));
    }else if(m==63){
       // Translucent roof sheets diffuse daylight across a fine rib pattern.
       float jointing=joint(vec2(uv.x/.446,chain/2.865),vec2(.018,.011));
       glow=(.99+.126*grain.r)*(1.-jointing*.64);
       rough=.342;specular=.071;
    }else if(m==43){
       vec2 t=vec2(chain*.5,p.y*.16667);
       float panel=joint(t,vec2(.0025,.0));
       albedo*=.877+.149*patina+.041*hash(vec2(floor(t.x),0.))-.439*panel;
       occ*=.824+.176*smoothstep(3.301,3.51,p.y);
       rough=.294;specular=.082;metal=.337;
    }else if(m==44){
       vec2 grid=uv/vec2(.706,1.21);
       float slot=joint(grid,vec2(.006,.003));
       vec2 holes=fract(uv/.018)-.5;
       float perforation=(1.-smoothstep(.06,.184,length(holes)))*(1.-smoothstep(.002,.022,length(fwidth(uv))));
       albedo*=.931+.079*hash(floor(grid))-.493*slot-.292*perforation;
       float cavity=min(abs(p.x-2.784),abs(p.x-5.612));
       occ*=.62+.38*smoothstep(.08,.447,cavity);
       rough=.51;metal=.21;
    }else if(m==45){
       float a=chain< -450.?pWorld.y:abs(n.y)>.65?uv.y:p.y;
       float d=abs(fract(a*37.)-.5);
       float f=1.-smoothstep(.196,.343,d);
       float fade=1.-smoothstep(.17,.85,fwidth(a)*37.);
       albedo*=.32+1.096*mix(.515,f,fade);
       metal=.691;rough=.36;specular=.079;
    }else if(m==46){
       vec2 line=abs(n.y)>.65?uv.yx:vec2(p.y,abs(n.z)>.77?p.x:chain);
       float scratches=texture(surfaces,vec3(line*vec2(.34,7.26),2.)).g;
       albedo*=.737+.269*scratches+.137*patina;
       metal=.803;rough=.269+.141*scratches;specular=.118;
    }else if(m==47){
       float divider=joint(vec2(chain/3.01,p.x/16.),vec2(.006,.0));
       float fine=cos(chain*225.)*(1.-smoothstep(.01,.027,fwidth(chain)));
       glow=2.15+.165*fine-.754*divider;
    }else if(m==48){
       float soot=noise(vec2(chain*.94,p.y*.34));
       albedo*=.563+.488*patina+.168*soot-.33*joint(vec2(chain,p.y)*.844,vec2(.005,.001));
       occ*=.46+.54*smoothstep(.815,1.142,p.y);
       rough=.608;
    }
}
void glazing(vec2 t,vec3 n,vec3 view,int m,inout vec3 albedo,inout float alpha,
             inout float specular,inout float rough,inout float metal,inout float glow){
    vec2 f=min(t,1.-t);
    float facing=abs(dot(n,view));
    float fresnel=pow(1.-facing,3.);
    float smear=texture(surfaces,vec3(vec2(chain*.421,trackLocal.y*.127),2.)).r;
    float film=texture(surfaces,vec3(vec2(chain*.147,trackLocal.y*.214),0.)).g;
    alpha=.105+.475*fresnel+.071*smear+.024*film;
    specular=.131;rough=.121;metal=.22;
    bool leaf=m==27;
    if(leaf&&(f.x<.047||t.y<.069||t.y>.954)){
       float seal=f.x<.016||t.y<.013||t.y>.982?1.:0.;
       albedo=mix(vec3(.476,.526,.533),vec3(.103,.133,.151),seal)*(.792+.346*smear);
       alpha=.997;specular=.095;rough=.337;metal=.761;
    }else if(leaf){
       float h=trackLocal.y;
       float hi=1.-smoothstep(.032,.038,abs(h-2.233));
       float lo=1.-smoothstep(.001,.007,abs(h-2.172));
       if(hi+lo>.02){
          albedo=mix(albedo,vec3(.789,.834,.828),max(hi,lo));
          alpha=mix(alpha,.816,max(hi,lo));metal=.13;rough=.491;
       }
       // The two push-direction labels follow the leaf as it opens.
       float flip=sign(lineEnvironment.z);
       float panelU=flip<0.?1.-t.x:t.x;
       vec2 uv=vec2((.754-panelU)/.508,(h-2.169)/.121);
       if(min(uv.x,uv.y)>.0&&max(uv.x,uv.y)<1.){
           vec4 box=leafSide*flip>0.?gateLeft:gateRight;
           albedo=textureLod(labels,mix(box.xy,box.zw,uv),clamp(log2(max(1.,length(fwidth(t))*361.)),0.,5.)).rgb;
           alpha=.979;rough=.469;specular=.032;glow=.264;
       }
       float inner=leafSide>0.?t.x:1.-t.x;
       if(inner>.048&&inner<.068&&h>1.371&&h<2.61){
          albedo=vec3(.93,.634,.019);alpha=.91;
       }
    }
}
vec4 softMirror(sampler2D image,vec2 uv,vec2 spread){
    vec2 d=spread*vec2(.21,.79);
    vec2 c=spread*vec2(.88,-.34);
    return (texture(image,uv)*2.+texture(image,uv+d)+texture(image,uv-d)
       +texture(image,uv+c)+texture(image,uv-c))*.1666667;
}
vec3 reflectedFinish(int m,vec3 c,vec3 n,vec3 v,float d,float alpha,float rough){
   float fadeMirror=platformReflections*(1.-smoothstep(11.,37.,d));
   if(fadeMirror<.001)return c;
   vec2 uv=gl_FragCoord.xy/viewport;
   float angle=1.-sat(dot(n,v));
   if(floorMaterial(m)){
      vec4 floorImage=softMirror(tilesMirror,uv,vec2(.0016,.0046)*(1.+.13*d));
      float strength=(.092+.359*pow(angle,3.))*fadeMirror*(1.-smoothstep(.337,.469,rough));
      c=mix(c,floorImage.rgb,strength*floorImage.a);
   }else if((m==27||m==16)&&abs(trackLocal.x*platformEdge-1.84)<.085&&alpha<.72){
      vec4 image=softMirror(glassMirror,uv,vec2(.00094,.00133));
      float sheen=pow(angle,2.);
      c=mix(c,image.rgb*vec3(.914,.991,1.03),(.491+.391*sheen)*image.a*fadeMirror);
   }
   return c;
}
