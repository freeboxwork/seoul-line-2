import {styleFor} from './architecture.js';
import {Builder,M} from './mesh.js';
import {rand,up,side,forward,cross,unit,sub,vadd} from './path.js';
import {unit as bind} from './gl.js';

// Track-fixed lighting coordinates. Each vertex projects onto the nearest
// sampled tangent, so lamp pools follow the grades and bends on either track.
export function routeField(g,path){
 // Interleave three rows per group to stay within the WebGL 2 minimum
 // texture width. The last row stores distance to daylight and station light.
 const w=2048,n=Math.ceil((path.end+2140)/(w*3))*w,table=new Float32Array(n*12);
 for(let i=0;i<n;i++){
   const s=(i-100)*3;
   if(s>path.end+1710)break;
   const p=path.pose(s),at=4*(i%w+Math.floor(i/w)*3*w);
   table.set([p.p[0],p.p[1],p.p[2],p.op],at);
   table.set([...p.f,0],at+4*w);
   const station=path.station(s);
   const edge=station<0?1:(path.data.stations[station].side||1);
   // Sign identifies the active side. Magnitude carries the fixture colour.
   const warmth=station<0?1:1+.34*styleFor(path.data.stations[station]).temp;
   table.set([path.depth(s),path.fadeStation(s),edge*warmth,station+1],at+8*w)
 }
 const tex=g.createTexture(),type=g.TEXTURE_2D;
 bind(g,12,tex);
 g.texImage2D(type,0,g.RGBA32F,w,3*n/w,0,g.RGBA,g.FLOAT,table);
 g.texParameteri(type,g.TEXTURE_MIN_FILTER,g.NEAREST);
 g.texParameteri(type,g.TEXTURE_MAG_FILTER,g.NEAREST);
 return tex
}

// The rail head, web and foot share their cross section at every joint.
// Retain a continuous contact band even on the lowest distance tier.
export function steel(r,s,t,x,other,detail){
 const plate=(p,q,c,m,occ=1,uv=null)=>{
   const a=r.pos(s,x+p[0],p[1],other),b=r.pos(s,x+q[0],q[1],other);
   r.b.quad(a,b,r.pos(t,x+q[0],q[1],other),r.pos(t,x+p[0],p[1],other),c,m,uv,occ)
 };
 const profile=detail?[[.074,-.16],[.074,-.15],[.025,-.14],[.009,-.13],[.009,-.057],[.032,-.04],[.034,-.017],[.031,-.0055],[.024,-.0011]]:
                     [[.074,-.16],[.012,-.135],[.012,-.048],[.034,-.038],[.024,-.0011]];
 for(const d of [-1,1])for(let j=1;j<profile.length;j++){
    const [lx,ly]=profile[j-1],[rx,ry]=profile[j],polish=ly>=-.017;
    plate([d*lx,ly],[d*rx,ry],polish?0x9d8871:0x8d5940,polish?M.rail:M.alloy,
      ly<-.135?.81:ly<-.048?.73:.96,[d*lx,s,d*rx,t])
 }
 if(detail){
    for(const d of [-1,1])plate([0,.0005],[d*.024,-.0011],0xc4c5c4,M.rail,1,[0,s,d*.024,t])
 }else plate([-.024,.0005],[.024,.0005],0xc4c5c4,M.rail,1,[-.024,s,.024,t])
}

// Sweep one continuous round spring through its bends. Rings shared
// between bends avoid seams in the metal reflection and excess caps.
function spring(b,path,radius,col){
 const slices=6;
 const rows=path.map((p,i)=>{
    const d=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
    const u=unit(cross(d,up)),v=cross(u,d);
    return Array.from({length:slices},(_,j)=>{
       const t=j*Math.PI*2/slices;
       const n=vadd(u.map(x=>x*Math.cos(t)),v,Math.sin(t));
       return [vadd(p,n,radius),n]
    })
 });
 const start=b.n;
 b.reserve(rows.length*slices,(rows.length-1)*slices*6);
 for(let i=0;i<rows.length;i++)for(let j=0;j<slices;j++){
    const [p,n]=rows[i][j];
    b.vertex(p,n,i,j,col,M.clip,.97);
    if(i){
      const a=start+(i-1)*slices+j,k=start+(i-1)*slices+(j+1)%slices;
      b.idx.set([a,k,k+slices,a,k+slices,a+slices],b.t);b.t+=6
    }
 }
}

// Prestressed concrete tie in local X,Y,Z. Width, crown height and the
// chamfer change together as the casting tapers toward the centre.
export function sleeper(lod){
 const b=new Builder(2200),col=0xc5bbab;
 if(!lod){
   b.card([0,-.185,0],2.48,.254,side,forward,col,M.tie);
   b.card([0,-.248,.127],2.48,.126,side,up,col,M.tie,null,.69);
   return b
 }
 const spans=[[-1.245,-.203,.129],[-1.216,-.182,.134],[-.537,-.182,.134],
              [-.29,-.221,.112],[.29,-.221,.112],[.537,-.182,.134],[1.216,-.182,.134],[1.245,-.203,.129]];
 const bands=spans.map(([x,h,w])=>[[x,-.323,w+.012],[x,h-.019,w],[x,h,w-.021],[x,h,-w+.021],[x,h-.019,-w],[x,-.323,-w-.012]]);
 for(let i=1;i<bands.length;i++){
   const a=bands[i-1],c=bands[i];
   for(let j=0;j<5;j++)b.quad(a[j],c[j],c[j+1],a[j+1],col,M.tie,null,j===0?[.37,.37,.88,.88]:j===4?[.86,.86,.37,.37]:1)
 }
 for(const dir of [-1,1]){
   const xx=.751*dir;
   const c=bands[dir<0?0:bands.length-1];
   b.quad(c[0],c[1],c[4],c[5],col,M.tie,null,.71);
   b.quad(c[1],c[2],c[3],c[4],col,M.tie,null,.86);
   b.box([xx,-.172,0],.405,.028,.218,0x35322b,M.paint,side,up,forward,.78,14);
   for(const d of [-1,1]){
     const p=(x,y,z=0)=>[xx+d*x,y,z];
     b.box(p(.142,-.143),.115,.036,.172,0x7f624f,M.alloy,side,up,forward,.92,14);
     if(lod===1){
       b.box(p(.126,-.113),.126,.046,.089,0x895339,M.clip,side,up,forward,.95,14);
       b.box(p(.144,-.081),.046,.022,.045,0xa18f79,M.clip,side,up,forward,1,14);
       continue
     }
     b.box(p(.079,-.137),.03,.03,.16,0xaaa086,M.paint,side,up,forward,.91,14);
     b.pipe(p(.143,-.13),p(.143,-.079),.038,0x524c44,M.clip,10,true);
     b.pipe(p(.143,-.08),p(.143,-.073),.038,0xa28c75,M.clip,10,true);
     for(let j=0;j<6;j++){
       const v=(t,y)=>p(.143+Math.cos(t*Math.PI/3)*.025,y,Math.sin(t*Math.PI/3)*.025);
       b.quad(v(j,-.073),v(j+1,-.073),v(j+1,-.049),v(j,-.049),0x816a55,M.clip);
       b.tri(v(j,-.049),v(j+1,-.049),p(.143,-.049),0xb09f89,M.clip)
     }
     b.pipe(p(.143,-.049),p(.143,-.042),.011,0x655744,M.clip,7,true);
     spring(b,[p(.055,-.133,-.04),p(.073,-.112,-.066),p(.121,-.091,-.079),
        p(.172,-.089,-.071),p(.192,-.105,-.052),p(.191,-.106,-.034),
        p(.166,-.101,-.025),p(.106,-.101,-.025),p(.094,-.1,-.014),
        p(.094,-.1,.014),p(.106,-.101,.025),p(.166,-.101,.025),
        p(.191,-.106,.034),p(.192,-.105,.052),p(.172,-.089,.071),
        p(.121,-.091,.079),p(.073,-.112,.066),p(.055,-.133,.04)],.01,0xa96643)
   }
 }
 return b
}

// Both tracks share a single immutable stream of frames. Draw contiguous
// distance bands without rebuilding hundreds of individual meshes per block.
export function ties(g,path){
 const start=-240,step=.6;
 const horizon=Math.min(path.end+1670,path.data.start+path.data.ds*(path.data.path.length-3));
 const n=Math.ceil((horizon-start)/step),buffer=new Float32Array(n*16),rng=rand(257369);
 for(let i=0;i<n;i++){
   const s=start+(i+.5)*step,k=path.pose(s);
   for(let line=0;line<=1;line++){
     const at=(2*i+line)*8;
     buffer.set(k.point(line*k.op,0),at);buffer.set(k.f,at+4);
     buffer[at+7]=rng(.792,1.031)*(.99+.033*Math.sin(s*.216))
   }
 }
 const v=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,v);
 g.bufferData(g.ARRAY_BUFFER,buffer,g.STATIC_DRAW);
 const meshes=[0,1,2].map(tier=>{
   const mesh=sleeper(tier).upload(g);
   g.bindVertexArray(mesh.vao);
   for(let j=4;j<=5;j++){
     g.enableVertexAttribArray(j);g.vertexAttribDivisor(j,1)
   }
   return mesh
 });
 g.bindVertexArray(null);
 const draw=(s,q,shadow,pan)=>{
   const idx=d=>Math.max(0,Math.min(n,Math.ceil((s+d-start)/step-.5)));
   const near=shadow?0:[0,12,21][q],mid=shadow?46:[38,77,103][q];
   const end=shadow?86:path.depth(s)>180?363:612;
   let first=idx(pan?-18:-3);
   g.bindBuffer(g.ARRAY_BUFFER,v);
   for(let lod=2;lod>=0;lod--){
     if(lod===2&&near===0)continue;
     const last=idx(lod===2?near:lod===1?mid:end);
     if(last<=first)continue;
     const mesh=meshes[lod];
     g.bindVertexArray(mesh.vao);
     g.vertexAttribPointer(4,4,g.FLOAT,false,32,first*64);
     g.vertexAttribPointer(5,4,g.FLOAT,false,32,first*64+16);
     g.drawElementsInstanced(g.TRIANGLES,mesh.count,g.UNSIGNED_INT,0,(last-first)*2);
     first=last
   }
 }
 draw.free=()=>{for(const m of meshes)m.free();g.deleteBuffer(v)};
 return draw
}
