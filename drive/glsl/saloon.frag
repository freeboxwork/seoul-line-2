// View-dependent reflection of the two light strips, overhead luggage
// racks and opposite side in a moving, carriage-relative frame. Independent
// of the direction of travel and stable on curved or sloped track.
uniform vec3 carriage;
uniform vec4 saloonMessage;
uniform sampler2D wallPrints;
uniform float doorLamp;

// The roof shields people from the outdoor cascaded shadow map. Use the
// same long fixtures as the seats with a broad bounce from the aisle.
vec3 passengerLight(vec3 pos,vec3 normal,vec3 view,vec3 albedo){
 mat3 local=transpose(mat3(-along,cross(across,along),across));
 vec3 p=local*(pos-carriage),n=local*normal;
 vec2 l=normalize(vec2(2.28-p.y,-.61-p.z)),r=normalize(vec2(2.28-p.y,.61-p.z));
 float strip=.5*(sat(.46+.54*dot(n.yz,l))+sat(.46+.54*dot(n.yz,r)));
 float fill=sat(.5+.5*dot(n,normalize(vec3(.48,.18,-p.z))));
 float low=1.-smoothstep(.02,.68,p.y);
 vec3 lit=vec3(.505,.497,.48)+vec3(.60,.63,.65)*strip+vec3(.13,.14,.16)*fill;
 float edge=pow(1.-sat(dot(normal,view)),3.);
 return (albedo*albedo*lit+(.016*edge+.002)*strip)*(1.-.285*low);
}

vec4 interior(int mat, vec3 pos, vec3 worldView, vec3 worldN, float dist){
 mat3 local=transpose(mat3(-along,cross(across,along),across));
 vec3 p=local*(pos-carriage);
 vec3 n=local*worldN,v=local*worldView;
 vec3 r=reflect(-v,n);
 float horizon=1.-sat(dot(n,v));
 float edge=sq(horizon);
 float width=abs(p.z);
 float top=abs(2.27-p.y);
 float seam=abs(p.x-4.603*clamp(floor(p.x/4.603+.5),0.,3.));
 float bench=smoothstep(.72,1.02,seam);
 float xend=max(0.,min(p.x+1.071,16.371-p.x));
 float weather=1.-smoothstep(-5.,14.,lineEnvironment.x);
 float day=weather*(1.-lineEnvironment.y*.82);
 float bottom=1.-smoothstep(.09,.6,p.y);
 float lip=smoothstep(1.17,1.448,width);
 float softWall=1.-.34*lip*bottom-.13*lip*(1.-smoothstep(.02,.27,top));
 softWall*=1.-.22*exp(-xend*8.)*(.38+.62*max(abs(n.y),abs(n.z)));
 float underSeat=1.-bottom*bench*smoothstep(.67,1.394,width)*.81;
 float shade=base.w*softWall*underSeat;
 vec3 albedo=base.rgb;
 vec3 lamps=vec3(.933,.99,1.);
 // The cove lights are long enough to evaluate as two extended sources.
 vec2 vl=vec2(2.257-p.y,-.604-p.z),vr=vec2(2.257-p.y,.604-p.z);
 float spill=sat(dot(n.yz,normalize(vl)))*(.184+.36/(1.+dot(vl,vl)))+
             sat(dot(n.yz,normalize(vr)))*(.184+.36/(1.+dot(vr,vr)));
 float shelf=bench*lip*(1.-smoothstep(.016,.471,abs(p.y-1.909)));
 float lit=.362+.189*smoothstep(.22,2.14,p.y)+spill*.81-.174*shelf;
 vec3 energy=lamps*lit+vec3(.045,.064,.049)*(1.-sat(n.y));
 energy+=vec3(.118,.148,.173)*day*smoothstep(.32,1.41,width);
 float t=(2.236-p.y)/max(.014,r.y);
 float rz=abs(p.z+r.z*t);
 float acrossLight=abs(rz-.606);
 float roof=smoothstep(.001,.196,r.y)*smoothstep(-.291,.063,t);
 float a=p.x+t*r.x;
 float joints=abs(fract((a+1.107)*.687)-.5);
 float segment=1.-.34*smoothstep(.426,.496,joints);
 float projected=roof*segment*(1.-smoothstep(4.,21.,abs(a-6.94)));
 float bounced=exp(-acrossLight*3.1)*projected;
 float line=projected*(1.-smoothstep(.038,.143,acrossLight));
 float crossBeam=exp(-sq((abs(r.y)-.57)*4.));
 float sparkle=smoothstep(.642,.933,abs(r.z))*smoothstep(.154,.277,r.y)*(1.-smoothstep(.31,.65,r.y));
 vec3 reflection=lamps*(.019+.238*bounced+line*.621+sparkle*.22);
 reflection+=vec3(.024,.079,.073)*sat(-r.y);
 vec3 spec=vec3(0.);
 float opacity=1.;
 if(mat==6)return vec4(.981,.999,1.,1.);
 if(mat==67){
    // The same LCD faces in both directions. Only mirror its arrow,
    // so it always points to the actual opening and the text stays upright.
    vec2 lcd=tex;
    if(v.x<0.&&lcd.x>.799&&lcd.y>.44)lcd.x=1.792-lcd.x;
    vec2 uv=mix(saloonMessage.xy,saloonMessage.zw,lcd);
    return vec4(texture(labels,uv).rgb*1.082,1.);
 }
 if(mat==68)return vec4(doorLamp*p.z>.008?vec3(1.,.222,.033):vec3(.613,.955,.783),1.);
 if(mat==7||mat==17){
    albedo*=tex.x>1.5?texture(wallPrints,tex-vec2(2.,0.)).rgb:texture(labels,tex).rgb;
    energy=mix(energy,vec3(.954),.64);
    shade=mix(shade,1.,.59);
    spec=reflection*.044;
 }else if(mat==16){
    // Clean glazing. Only the broad reflection of the cove lights and a
    // grazing-angle tint move across the actual scenery behind the glass.
    float glint=max(.49*line,.32*bounced);
    vec3 tint=mix(vec3(.21,.28,.31),vec3(.52,.60,.63),smoothstep(-.55,.72,r.y));
    opacity=.052+.13*edge+.28*glint;
    return vec4(mix(tint,lamps,glint),opacity);
 }else if(mat==64){
    // Inlaid green centre roll, welded side courses and a muted satin sheen.
    float pix=max(fwidth(width),.003);
    float stripe=1.-smoothstep(.374-pix,.374+pix,width);
    float lipLine=1.-smoothstep(.006,.006+pix,abs(width-.382));
    albedo=mix(vec3(.496,.542,.593),vec3(.021,.599,.333),stripe);
    albedo*=1.-.079*lipLine;
    float grain=texture(surfaces,vec3(p.xz*1.83,2.)).g;
    albedo*=.954+.083*grain;
    float breakUp=texture(surfaces,vec3(p.xz*vec2(.293,3.1),2.)).g-.5;
    float d=abs(rz-.605+.084*breakUp);
    float sheen=(.165*exp(-d*6.)+(.253+.21*edge)*exp(-sq(d*7.9)))*projected;
    spec=lamps*(.01+.018*edge+sheen*(.736+.48*grain))*shade;
    spec+=vec3(.013,.022,.025)*bench*band(width,.44,.75,.17);
    shade*=1.-.415*bench*smoothstep(.64,1.072,width);
    shade*=1.-.32*exp(-xend*6.);
    shade*=1.-.34*exp(-max(0.,1.41-width)*10.);
 }else if(mat==65){
    vec2 uv=vec2(p.x,p.y+p.z);
    float yarn=texture(surfaces,vec3(uv*4.71,2.)).g;
    float threads=1.-smoothstep(.045,.254,dist-1.);
    albedo*=.921+.15*yarn+.022*threads*cos(p.x*878.)*cos(uv.y*839.);
    spec=lamps*(.019*edge+.036*bounced+.019*line);
    shade*=1.-.224*exp(-sq((p.y-.514)/.085))*smoothstep(1.084,1.249,width);
    shade*=1.-.163*exp(-sq((seam-.829)/.18));
    energy+=.15*vec3(.337,.587,.917)*sat(dot(n,normalize(vec3(.39,1.,-.23))));
 }else if(mat==66){
    // Satin steel. Broad strips relative to the viewer stay continuous
    // along a rail, even when the tube is just a few pixels across.
    float sideLight=dot(cross(n,v),vec3(.21,-.96,.16))+.71*n.y;
    float detail=1.-smoothstep(1.5,6.5,dist);
    float key=exp(-sq((sideLight-.27)*4.1));
    float fill=exp(-sq((sideLight+.62)*4.6));
    float sky=smoothstep(-.6,.9,r.y);
    vec3 room=mix(vec3(.205,.253,.31),vec3(.535,.576,.6),sky);
    vec3 sheen=lamps*mix(.14,.84*key+.33*fill,detail);
    energy*=.163;
    spec=(albedo*albedo*(room+sheen)+lamps*.089*edge)*shade;
 }else if(mat==3){
    vec2 brushed=vec2(abs(n.x)>.72?p.z:p.x,p.y);
    float grain=texture(surfaces,vec3(brushed*vec2(.174,8.261),2.)).g;
    float striation=.174*exp(-sq((r.y-.41)*9.))+.128*exp(-sq((r.y+.38)*6.))+
       .35*exp(-sq((r.z+.72)*13.))+.23*exp(-sq((r.z-.849)*14.));
    float ambient=.13+.32*smoothstep(-.35,.24,r.y)+.26*crossBeam+.31*abs(r.x);
    energy*=.361*(.72+.21*smoothstep(.2,1.894,p.y)+.17*sin(p.y*4.719+r.z*3.));
    vec3 gloss=lamps*(ambient*.243+striation*.513);
    gloss+=vec3(.011,.05,.081)*band(r.y,-.61,-.06,.061);
    spec=albedo*albedo*(gloss+reflection*.991);
    spec+=vec3(.03,.047,.053)*edge;
    spec*=shade*(.753+.52*grain);
    albedo*=.896+.203*grain;
 }else if(mat==70){
    vec2 uv=vec2(p.x,p.y+p.z)*138.;
    float holes=1.-smoothstep(.218,.366,length(fract(uv)-.5));
    albedo*=.88-.44*holes*(1.-smoothstep(.5,1.,fwidth(uv.x)));
 }else{
    spec=reflection*(mat==69?.072:.036)+lamps*.014*edge;
 }
 vec3 result=albedo*albedo*energy*shade+spec;
 return vec4(film(result),opacity);
}
