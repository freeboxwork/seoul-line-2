// Stable integer window coordinates follow the edge of each map footprint.
// Pixel footprints fade fine blinds and mullions before they can shimmer.
void facade(int type,vec3 P,vec3 V,vec3 N,vec2 uv,vec2 deriv,float dist,
            inout vec3 wall,inout vec3 lightOut,inout float rough,inout float specular){
   bool apartment=type==8,office=type==9;
   float id=floor(uv.x/128.);
   vec2 cell=floor(uv),f=fract(uv);
   float bay=cell.x-128.*id;
   float scheme=hash(vec2(id,57.));
   float panel=hash(vec2(id,floor(bay/3.)));
   float suite=hash(vec2(floor(cell.x/(office?4.:2.)),cell.y));
   float seed=hash(cell);
   float floorTint=hash(vec2(id,cell.y));
   float fuzz=max(deriv.x,deriv.y);
   float near=1.-smoothstep(.11,.59,fuzz);
   vec2 aa=clamp(.54*deriv,.004,.44);
   float bayEdge=min(f.x,1.-f.x);
   float joint=1.-smoothstep(.006,.014+aa.x,bayEdge);
   float slab=1.-smoothstep(.011,.027+aa.y,min(f.y,1.-f.y));
   float sideBand=step(.833,panel);
   vec3 accent=mix(vec3(.614,.667,.719),vec3(.801,.705,.601),scheme);
   wall*=mix(vec3(1.),accent,sideBand*.693);
   wall*=1.-near*(.129*joint+.176*slab);
   wall*=.958+.069*noise(P.xz*.19+P.y*.027);
   float leach=texture(surfaces,vec3(vec2(uv.x*.374,uv.y*.052),0.)).r;
   wall*=1.+near*(leach-.61)*.59;
   if(type==34){
      wall*=1.-.35*band(f.x,.19,.28,aa.x);
      specular=.017;return;
   }
   bool stair=apartment&&panel<.18;
   float margin=office?.027:stair?.291:apartment?.087:.127;
   float sill=office?.045:stair?.377:apartment?mix(.118,.272,step(.76,panel)):.23;
   float head=office?.845:apartment?.906:.887;
   float glass=band(f.x,margin,1.-margin,aa.x)*band(f.y,sill,head,aa.y);
   float target=(1.-2.*margin)*(head-sill);
   vec2 q=(f-vec2(margin,sill))/vec2(1.-margin*2.,head-sill);
   float fixedWidth=office?.023:.012;
   float rail=band(q.x,.5-fixedWidth,.5+fixedWidth,aa.x);
   if(apartment&&!stair){
      if(mod(bay,3.)<1.)rail=max(rail,band(q.x,.22,.246,aa.x));
      rail=max(rail,.937*band(q.y,.306,.339,aa.y));
   }
   if(office){
      float banding=band(f.y,.859,.98,aa.y);
      wall=mix(wall,wall*vec3(.5,.583,.653),.87*banding);
      wall*=.833+.15*floorTint;
      rail*=.21;
   }
   vec3 reveal=wall;
   float recess=band(f.x,margin-.026,1.-margin+.026,aa.x)*band(f.y,sill-.029,head+.031,aa.y);
   reveal*=1.-.421*sat(recess-glass)*near;
   float glassFiltered=mix(glass*(1.-.96*rail),target*.934,smoothstep(.242,.906,fuzz));
   // Project the room onto its back wall or nearest side wall. Light strips
   // remain behind the pane rather than sliding on the outside of the glass.
   vec2 ray=-vec2(dot(V,vec3(N.z,0.,-N.x)),V.y)/max(.103,dot(N,V));
   ray.x*=office?1.87:.88;
   vec2 hit=(step(vec2(0.),ray)-q)/(sign(ray+1e-7)*max(vec2(.001),abs(ray)));
   float back=.456+.25*suite;
   float lengthToWall=max(0.,min(back,min(hit.x,hit.y)));
   vec2 room=q+ray*lengthToWall;
   float ceiling=smoothstep(.92,1.,room.y);
   float side=smoothstep(.405,.501,abs(room.x-.5));
   float curtains=step(.63,suite)*smoothstep(.085,.43,abs(q.x-.5)+seed*.12);
   float blind=band(q.y,.42+.58*seed,1.,aa.y)*step(.502,floorTint);
   float slats=.5+.5*cos(72.*q.y);
   float furniture=band(room.x,.19,.71,.019)*(1.-smoothstep(.182,.226,room.y));
   float shadow=mix(1.,.664,side)*mix(1.,.785,furniture);
   shadow*=.68+.32*smoothstep(0.,.227,1.-q.y);
   float occupancy=smoothstep(mix(office?.62:.39,office?.805:.885,daylight),.996,suite)*(.54+.46*seed);
   float glow=occupancy*(.265+.32*ceiling+.268*room.y);
   vec3 warmth=mix(vec3(1.,.552,.212),vec3(.88,.845,.696),smoothstep(.45,.961,seed));
   vec3 inner=mix(vec3(.135,.175,.228),vec3(.376,.367,.337),seed*.43);
   inner*=mix(.81,1.17,floorTint)*mix(1.,shadow,near);
   inner=mix(inner,vec3(.547,.518,.47),near*curtains*.74);
   inner=mix(inner,vec3(.444,.449,.438),near*blind*(.52+.225*slats*near));
   vec3 R=reflect(-V,N);
   R=normalize(R+vec3(.019*(seed-.5),.018*(floorTint-.5),.005));
   float upper=smoothstep(-.11,.284,R.y);
   float horizon=atan(R.z,R.x)*6.;
   float canyon=step(R.y,.123*noise(vec2(floor(horizon*2.44),id))-.023);
   vec3 reflected=env(normalize(vec3(R.x,max(.014,R.y),R.z)))*vec3(.688,.816,.93);
   reflected=mix(reflected,vec3(.217,.278,.341),canyon*.724);
   reflected*=.604+.396*upper;
   float fresnel=pow(1.-sat(dot(N,V)),3.);
   float tinting=office?.64:.341;
   vec3 glazing=mix(inner,reflected,sat(tinting+.43*fresnel+.307*upper));
   glazing*=.926+.116*panel;
   vec3 anodised=mix(vec3(.355,.362,.372),vec3(.777,.758,.70),scheme);
   reveal=mix(reveal,anodised,rail*glass*near);
   wall=mix(reveal,glazing,glassFiltered);
   // Project a short contact shadow from the concrete lip above each floor.
   wall*=1.-near*.196*smoothstep(.747,.974,f.y);
   float high=smoothstep(12.,88.,P.y);
   float shine=pow(sat(dot(R,sun)),457.);
   lightOut+=glassFiltered*(mix(.057,1.,daylight)*glazing*glazing*(.103+.18*high+.13*fresnel)+
       warmth*glow*mix(.21,1.,near)*mix(1.62,1.,daylight)+sunColor*.516*shine*daylight);
   specular=mix(.014,.052,glassFiltered);
   rough=mix(.682,.216,glassFiltered);
}

// Insulated curtain wall panels on landmark towers. Average floor bands
// into a single tint once they are smaller than the pixel footprint.
void curtainWall(vec3 view,vec3 normal,vec2 uv,vec2 footprint,inout vec3 face,inout vec3 glow){
   vec2 bay=fract(uv);
   float resolved=1.-smoothstep(.28,.991,max(footprint.x,footprint.y));
   vec2 aa=clamp(footprint*.52,.003,.45);
   vec2 seam=vec2(1.)-smoothstep(vec2(.011),vec2(.019)+aa,min(bay,1.-bay));
   float spandrel=band(bay.y,.751,.984,aa.y);
   vec3 refl=reflect(-view,normal);
   vec3 glass=env(normalize(vec3(refl.x,max(.021,refl.y),refl.z)));
   float facing=pow(1.-sat(dot(view,normal)),3.);
   float suite=hash(floor(uv*vec2(.33,1.)));
   float room=mix(.9,1.069,suite);
   vec3 tint=face;
   float coarse=.877+.136*sat(refl.y*5.+.397);
   face=tint*(.594+.479*glass)*coarse;
   face*=mix(.982,room*(1.-.201*spandrel),resolved);
   face=mix(face,tint*1.23,((seam.x+seam.y)*.465)*resolved);
   float sparkle=pow(sat(dot(refl,sun)),169.);
   glow+=tint*tint*(.08+.29*facing+.182*glass*glass)+.39*sunColor*sparkle;
   glow+=vec3(.33,.191,.076)*smoothstep(.969,1.,suite)*resolved*(1.-spandrel);
}

// Seal bands, silver fins and the two rising edges of the tower. The
// derivative sets the coverage of subpixel mullions at the far bank.
void towerGlass(vec3 p,vec3 v,vec3 n,vec2 uv,vec2 deriv,inout vec3 face,inout vec3 glow){
   float height=smoothstep(65.,545.,p.y);
   vec2 cell=floor(uv),f=fract(uv);
   float seed=hash(cell);
   vec3 R=reflect(-v,n);
   float crown=smoothstep(457.,536.,p.y);
   float reveal=1.-smoothstep(.113,.59,max(deriv.x,deriv.y));
   float shade=hash(vec2(cell.x,3.7));
   float blinds=hash(vec2(floor(cell.x*.33),cell.y));
   vec3 reflected=env(normalize(vec3(R.x,max(.032,R.y*.9),R.z)));
   float shine=pow(sat(dot(normalize(R+vec3(.0,.247,.0)),sun)),43.);
   float curvature=smoothstep(-.059,.94,n.x);
   vec3 cool=mix(vec3(.13,.21,.32),vec3(.421,.561,.674),curvature);
   vec3 glaze=mix(cool,reflected*vec3(.521,.712,.843),.19+.314*height);
   glaze*=.867+.195*shade+.058*hash(vec2(72.,floor(uv.y*.5)));
   glaze=mix(glaze,vec3(.117,.203,.265),.139*(1.-height));
   float seam=min(uv.x,60.-uv.x);
   float split=1.-smoothstep(.07,.611+deriv.x*.59,seam);
   float fin=1.-smoothstep(.025,.12+min(.26,deriv.x*.135),abs(fract(uv.x*.25)-.5));
   fin=mix(fin,.16,smoothstep(.721,1.75,deriv.x));
   float spandrel=1.-smoothstep(.036,.18+min(.27,deriv.y*.47),abs(f.y-.151));
   spandrel=mix(spandrel,.194,smoothstep(.22,.69,deriv.y));
   float bandDist=min(abs(p.y-348.),min(abs(p.y-483.),abs(p.y-228.)));
   float belt=1.-smoothstep(.91,3.7,bandDist);
   glaze=mix(glaze,vec3(.104,.166,.221),.381*spandrel+.591*belt);
   glaze*=.921+.079*seed*reveal;
   glaze+=vec3(.191,.192,.186)*(fin*(.671+.28*crown)+split);
   glaze=mix(glaze,vec3(.654,.727,.76),crown*(.217+.132*shade));
   float lamp=smoothstep(.931,.999,blinds)*(.357+seed*.643);
   glow+=glaze*glaze*(.217+.169*height+.147*curvature)+sunColor*(.214*shine+.116*split);
   glow+=vec3(.597,.324,.147)*lamp*(.094+.395*reveal);
   face=glaze;
}
