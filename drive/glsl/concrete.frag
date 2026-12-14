// The measured roughness and relief sheets are packed in material order.
// A small relief shift is used only on the exposed aggregate. Deeply
// fractured ballast in the foreground is a separate geometric layer.
void concreteFinish(int m,vec3 P,vec3 V,float distanceToEye,float x,vec2 art,inout vec3 N,
                    inout vec3 color,inout float occ,inout float rough,inout float specular,inout float metal){
    bool gravel=m==2||m==25,steel=m==3||m==52,road=m==5||m==51;
    bool horizontal=abs(N.y)>.65,walls=m==49||m==15||m==50;
    float y=trackLocal.y;
    vec2 uv=horizontal?P.xz:vec2(abs(N.z)>abs(N.x)?P.x:P.z,P.y);
    vec3 T=horizontal?vec3(1,0,0):normalize(cross(vec3(0,1,0),N));
    vec3 B=cross(T,N);
    if(walls||m==51){
       // In metres in the track frame. A column end has constant chainage.
       // Its *signed* transverse coordinate runs all the way across the
       // median, unlike distance to the closest rail which folds in half.
       vec3 run=normalize(trackDir);
       vec3 right=normalize(cross(run,vec3(0,1,0)));
       vec3 vertical=cross(right,run);
       vec3 axes=abs(vec3(dot(N,right),dot(N,vertical),dot(N,run)));
       horizontal=axes.y>max(axes.x,axes.z);
       if(horizontal){
          uv=vec2(m==51?x:trackLocal.x,chain);
          T=right;B=run;
       }else if(axes.z>axes.x){
          uv=vec2(trackLocal.x,y);
          T=right;B=vertical;
       }else{
          uv=vec2(chain,y);
          T=run;B=vertical;
       }
       T=normalize(T-N*dot(N,T));
       B=normalize(B-N*dot(N,B)-T*dot(T,B));
    }
    float layer=gravel?1.:steel?2.:0.;
    float freq=gravel?.517:steel?.863:walls?.325:road?.71:.382;
    vec2 tiled=uv*freq;
    float near=1.-smoothstep(41.,163.,distanceToEye);
    vec3 layers=texture(surfaces,vec3(tiled,7.)).rgb;
    float height=gravel?layers.g:steel?layers.b:layers.r;
    if(gravel&&quality==2&&distanceToEye<71.){
        vec2 offset=vec2(dot(V,T),dot(V,B))*(.021/(.21+sat(dot(N,V))));
        vec2 shifted=tiled+offset*(height-.599);
        float other=texture(surfaces,vec3(shifted,7.)).g;
        tiled+=offset*((height+other)*.5-.599)*(1.-smoothstep(32.,71.,distanceToEye));
    }
    vec3 pattern=texture(surfaces,vec3(tiled,layer)).rgb;
    vec3 bump=texture(surfaces,vec3(tiled,layer+3.)).rgb*2.-1.;
    vec3 micro=texture(surfaces,vec3(tiled,6.)).rgb;
    float luma=dot(pattern,vec3(.26,.64,.10));
    float strength=gravel?.853:m==14?.082:steel?.66:walls?.654:.446;
    N=normalize(N+(bump.x*T+bump.y*B)*strength*near);
    if(m==25){
       color*=.455+.86*luma;
       color*=.51+.49*smoothstep(3.42,4.04,P.y);
       rough=.369+.174*(micro.g-.63);
    }else if(m==2){
       color*=clamp(pattern*1.147,0.,1.586);
       occ*=.416+sat((luma-.184)*1.87)*.58;
       occ*=.467+.533*smoothstep(.364,.693,height);
       rough=clamp(micro.g*.829-.18*wet,.278,.878);
       specular=.021+.053*wet;
    }else if(steel){
       float pits=1.-smoothstep(.512,.815,height);
       color*=.754+.34*luma-.171*pits;
       rough=clamp(.324+(micro.b-.41)*1.87+.261*pits,.207,.671);
       metal=.692;specular=.083;
       if(m==52){
          color*=.883+.14*noise(uv*19.3)-.113*noise(uv*vec2(.35,4.76));
          rough+=.102;specular=.056;
       }
    }else if(m==14){
       float seam=joint(uv*vec2(1.71,horizontal?1.71:3.32),vec2(.006));
       color*=(1.-seam*.287)*(.84+.27*luma);
       rough=.264;specular=.084;
    }else{
       float pit=1.-smoothstep(.576,.938,height);
       float n=noise(uv*.456);
       color*=max(.169,.876+(luma-.591)*1.543);
       bool precast=walls||m==1;
       color*=precast?.886+n*.112:.744+n*.444;
       occ*=1.-.443*pit*near;
       rough=clamp(.127+micro.r,.374,.87);
       if(walls){
          // Keep physical grain, form joints and tie holes without projecting
          // long dark runoff or glossy repair patches onto the concrete.
          vec2 size=m==15?vec2(3.,1.53):m==49?vec2(2.4,1.2):vec2(3.,1.31);
          float seam=joint(uv/size,vec2(.0023,.0034));
          color*=1.-.373*seam;
          if(!horizontal){
             vec2 bolts=uv/(size*.5);
             vec2 hole=(fract(bolts)-.5)*size*.5;
             float aa=min(.083,length(fwidth(uv))*.54);
             float disc=1.-smoothstep(.011,.021+aa,length(hole));
             float ring=1.-smoothstep(.005,.014+aa,abs(length(hole-vec2(.0,-.002))-.025));
             float fine=1.-smoothstep(.012,.07,aa);
             color*=1.+fine*(.162*ring-.67*disc);
             if(m==49)occ*=1.-.312*exp(-max(.0,art.y-y)*5.23);
          }
          if(m==15&&horizontal)occ*=.754+.175*smoothstep(0.,.722,abs(x-3.21));
       }
       if(m==18)color*=mix(.741,1.,smoothstep(.1,.16,fract(P.y*7.4)));
       if(road){
          vec3 granules=texture(surfaces,vec3(uv*.311,1.)).rgb;
          color*=.811+granules*.314;
          rough=.537;specular=.061;
          if(m==51){
             float track=min(abs(x-3.33),abs(x-5.37));
             color*=1.-.227*exp(-track*2.43);
             color*=1.-joint(uv/vec2(37.,6.),vec2(.0017,.0035))*.373;
          }
       }
       if(N.y>.45&&m!=18&&!precast){
          float water=sat((n-.339)*2.4)*(.123+.877*wet);
          color*=1.-water*.2;
          rough=mix(rough,.147,water);specular+=.113*water;
       }
    }
}
