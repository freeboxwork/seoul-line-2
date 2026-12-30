// Compact batched meshes. Lighting, material and rail chainage travel with
// each vertex so an entire section can share a single draw call.
import {unit,cross,vadd,sub,len,up,side,forward} from './path.js';
export const M={paint:0,concrete:1,stone:2,metal:3,rail:4,road:5,light:6,sign:7,
 flat:8,office:9,tower:10,tree:11,river:12,grass:13,tile:14,tunnel:15,glass:16,
 display:17,rib:18,wind:19,reflect:20,person:21,fence:22,wire:23,head:24,dirt:25,strip:26,door:27,grassBlade:28,contact:31,
 shop:33,endWall:34,tie:35,alloy:36,clip:37,duct:38,grate:39,
 terrazzo:40,tactile:41,ceramic:42,fascia:43,ceiling:44,vent:45,brushed:46,diffuser:47,curb:48,
 retaining:49,parapet:50,cycle:51,galvanized:52,
 smallTile:53,borderTile:54,plaid:55,check:56,chevron:57,brick:58,squareTile:59,
 limestone:60,flute:61,mosaic:62,skylight:63,
 vinyl:64,cushion:65,chrome:66,next:67,indicator:68,lining:69,perforated:70,strap:71,led:72,curtain:73,signal:74};
export const tint=(col,amount)=>((Math.min(255,(col>>16)*amount)|0)<<16)|
 ((Math.min(255,((col>>8)&255)*amount)|0)<<8)|(Math.min(255,(col&255)*amount)|0);
const white=0xffffff;
export class Builder {
 constructor(cap=4096){
   this.data=new ArrayBuffer(cap*32);this.f=new Float32Array(this.data);
   this.b=new Uint8Array(this.data);this.idx=new Uint32Array(cap*3);
   this.n=0;this.t=0;this.mult=1;this.clear=[];
 }
 reserve(v,i){
   if((this.n+v)*8>this.f.length){
     const aux=new Uint8Array(this.b.length*2+v*32);
     aux.set(this.b);this.data=aux.buffer;this.f=new Float32Array(this.data);this.b=aux;
   }
   if(this.t+i>this.idx.length){
     const a=new Uint32Array(this.idx.length*2+i);a.set(this.idx);this.idx=a;
   }
 }
 vertex(p,n,u,v,col,m,occ=1){
   let j=this.n++*8;
   const f=this.f,b=this.b;
   f[j]=p[0];f[j+1]=p[1];f[j+2]=p[2];
   f[j+3]=u;f[j+4]=v;f[j+5]=p[3]??-600;
   j=j*4+24;
   b[j]=(127.5+n[0]*126.9);b[j+1]=(127.5+n[1]*126.9);b[j+2]=(127.5+n[2]*126.9);b[j+3]=m;
   b[j+4]=col>>16;b[j+5]=col>>8&255;b[j+6]=col&255;
   b[j+7]=Math.min(255,occ*255*this.mult);
 }
 // Corner order is lower left, lower right, upper right, upper left.
 quad(a,b,c,d,col=white,m=0,uv=null,ao=1,normal=null){
    this.reserve(4,6);
    const j=this.n,k=this.t,t=this.idx;
    const n=normal||unit(cross(sub(b,a),sub(d,a)));
    let u0=0,v0=0,u1=1,v1=1;
    if(uv){u0=uv[0];v0=uv[1];u1=uv[2];v1=uv[3]}
    const gradient=typeof ao!=='number';
    this.vertex(a,n,u0,v0,col,m,gradient?ao[0]:ao);
    this.vertex(b,n,u1,v0,col,m,gradient?ao[1]:ao);
    this.vertex(c,n,u1,v1,col,m,gradient?ao[2]:ao);
    this.vertex(d,n,u0,v1,col,m,gradient?ao[3]:ao);
    t[k]=j;t[k+1]=j+1;t[k+2]=j+2;t[k+3]=j;t[k+4]=j+2;t[k+5]=j+3;
    if(m===M.glass||m===M.door||m===M.contact)this.clear.push(j,j+1,j+2,j,j+2,j+3);
    else this.t=k+6;
 }
 tri(a,b,c,col,m=0,ao=1){
   this.reserve(3,3);const n=unit(cross(sub(b,a),sub(c,a)));
   this.idx[this.t++]=this.n;this.vertex(a,n,0,0,col,m,ao);
   this.idx[this.t++]=this.n;this.vertex(b,n,1,0,col,m,ao);
   this.idx[this.t++]=this.n;this.vertex(c,n,0,1,col,m,ao);
 }
 // Filled section between two rectangular rings, ordered around the section.
 shell(a,b,col,m=0,caps=true,ao=1,mask=15){
    for(let i=0;i<4;i++){
      if(!(mask&(1<<i)))continue;
      let j=(i+1)&3;this.quad(a[i],a[j],b[j],b[i],col,m,null,ao)
    }
    if(caps){
      this.quad(a[3],a[2],a[1],a[0],col,m,null,ao);
      this.quad(b[0],b[1],b[2],b[3],col,m,null,ao);
    }
 }
 box(p,w,h,d,col,m=0,r=side,u=up,f=forward,ao=1,mask=15){
   const corners=k=>{
     const o=vadd(p,f,k);
     const left=vadd(o,r,-w/2),right=vadd(o,r,w/2);
     return [vadd(left,u,-h/2),vadd(right,u,-h/2),vadd(right,u,h/2),vadd(left,u,h/2)]
   }
   this.shell(corners(-d/2),corners(d/2),col,m,true,ao,mask)
 }
 beam(a,b,w,col,m=0,h=w,axis=null,ao=1,caps=true){
   const f=unit(sub(b,a)),r=unit(cross(f,axis||(Math.abs(f[1])<.96?up:forward))),u=unit(cross(r,f));
   const ring=o=>{const l=vadd(o,r,-w/2),t=vadd(o,r,w/2);
     return [vadd(l,u,-h/2),vadd(t,u,-h/2),vadd(t,u,h/2),vadd(l,u,h/2)]};
   this.shell(ring(a),ring(b),col,m,caps,ao);
 }
 // A wrapped label runs along the pipe in U and once around it in V.
 pipe(a,b,r,col,m=3,n=8,caps=false,uv=null){
   const z=unit(sub(b,a)),x=unit(cross(z,Math.abs(z[1])<.96?up:side)),y=cross(z,x);
   this.reserve(2*(n+1),6*n);
   for(let j=0;j<=n;j++){
     const ang=2*Math.PI*j/n,dir=vadd(x.map(e=>e*Math.cos(ang)),y,Math.sin(ang)),
        p=vadd(a,dir,r),q=vadd(b,dir,r),k=this.n,i=this.t,t=this.idx;
     const v=uv?uv[1]+(uv[3]-uv[1])*j/n:j/n;
     this.vertex(p,dir,uv?uv[0]:0,v,col,m);this.vertex(q,dir,uv?uv[2]:1,v,col,m);
     if(j){
        t[i]=k-2;t[i+1]=k;t[i+2]=k+1;t[i+3]=k-2;t[i+4]=k+1;t[i+5]=k-1;this.t+=6;
     }
   }
   if(caps){
     for(let j=0;j<n;j++){
        const point=(o,k)=>vadd(vadd(o,x,Math.cos(Math.PI*2*k/n)*r),y,Math.sin(Math.PI*2*k/n)*r);
        this.tri(a,point(a,j),point(a,j+1),col,m);this.tri(b,point(b,j+1),point(b,j),col,m)
     }
   }
 }
 // Sheet centred about p. Axis r follows increasing U and axis u faces upwards.
 card(p,w,h,r,u,col,m,uv=null,ao=1){
   const l=vadd(p,r,-w*.5),q=vadd(p,r,w*.5);
   this.quad(vadd(l,u,-h*.5),vadd(q,u,-h*.5),vadd(q,u,h*.5),vadd(l,u,h*.5),col,m,uv,ao)
 }
 upload(gl,sector=0){
   if(!this.n)return null;
   this.reserve(0,this.clear.length);
   this.idx.set(this.clear,this.t);
   let ranges=null;
   if(sector<0&&this.t>0){
      // A railway section is already one batch. Scanning each vertex once
      // avoids sorting its triangles into a single bucket at streaming time.
      let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
      const f=this.f;
      for(let j=0;j<this.n*8;j+=8){
         x0=Math.min(x0,f[j]);y0=Math.min(y0,f[j+1]);z0=Math.min(z0,f[j+2]);
         x1=Math.max(x1,f[j]);y1=Math.max(y1,f[j+1]);z1=Math.max(z1,f[j+2])
      }
      ranges=[{start:0,count:this.t,x0,y0,z0,x1,y1,z1}]
   }else if(sector>0&&this.t>0){
      const groups=new Map(),bins=new Int32Array(this.t/3);
      for(let i=0;i<this.t;i+=3){
         const j=this.idx[i]*8;
         const k=(Math.floor(this.f[j]/sector)+1951)*8192+Math.floor(this.f[j+2]/sector);
         const o=groups.get(k)||{count:0,start:0,w:0,x0:Infinity,y0:Infinity,z0:Infinity,x1:-Infinity,y1:-Infinity,z1:-Infinity};
         if(!o.count)groups.set(k,o);
         o.count+=3;bins[i/3]=k;
      }
      let offset=0;
      ranges=[...groups.values()];
      for(const o of ranges){o.start=offset;o.w=offset;offset+=o.count}
      const sorted=new Uint32Array(this.t);
      for(let i=0;i<this.t;i+=3){
         const o=groups.get(bins[i/3]);
         for(let h=0;h<3;h++){
            const id=this.idx[i+h],j=id*8,x=this.f[j],y=this.f[j+1],z=this.f[j+2];
            sorted[o.w++]=id;
            o.x0=Math.min(x,o.x0);o.x1=Math.max(x,o.x1);
            o.y0=Math.min(y,o.y0);o.y1=Math.max(y,o.y1);
            o.z0=Math.min(z,o.z0);o.z1=Math.max(z,o.z1);
         }
      }
      this.idx.set(sorted)
   }
   return makeVAO(gl,this.b.subarray(0,this.n*32),this.idx.subarray(0,this.t+this.clear.length),false,this.clear.length,ranges)
 }
}
export function frustum(m){
 const planes=[];
 for(let i=0;i<3;i++)for(let s of [-1,1]){
    planes.push([m[3]+s*m[i],m[7]+s*m[i+4],m[11]+s*m[i+8],m[15]+s*m[i+12]])
 }
 return o=>{
   for(let p of planes){
      const t=p[0]*(p[0]>0?o.x1:o.x0)+p[1]*(p[1]>0?o.y1:o.y0)+p[2]*(p[2]>0?o.z1:o.z0)+p[3];
      if(t<-.018)return false
   }
   return true
 }
}
export function makeVAO(gl,v,i,packed=false,transparent=0,ranges=null,skinned=false){
 const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,i,gl.STATIC_DRAW);
 const attr=(num,size,type,offset,normalized=false)=>{
    gl.enableVertexAttribArray(num);gl.vertexAttribPointer(num,size,type,normalized,skinned?40:packed?20:32,offset)
 };
 attr(0,3,gl.FLOAT,0);
 if(!packed)attr(1,3,gl.FLOAT,12);
 attr(2,4,gl.UNSIGNED_BYTE,packed?12:24);
 attr(3,4,gl.UNSIGNED_BYTE,packed?16:28,true);
 if(skinned){
   attr(4,4,gl.UNSIGNED_BYTE,32);
   attr(5,4,gl.UNSIGNED_BYTE,36,true)
 }
 gl.bindVertexArray(null);
 const count=i.length,bytes=i.byteLength+v.byteLength;
 return {vao,count,bytes,transparent,draw(blend=false,visible=null){
   const n=blend?transparent:count-transparent;if(!n)return 0;
   gl.bindVertexArray(vao);
   if(visible&&ranges&&!blend){
     let start=0,span=0,total=0;
     for(let range of ranges){
       if(visible(range)){
          if(span===0)start=range.start;
          span+=range.count;
       }else if(span){
          gl.drawElements(gl.TRIANGLES,span,gl.UNSIGNED_INT,start*4);
          total+=span;span=0;
       }
     }
     if(span)gl.drawElements(gl.TRIANGLES,span,gl.UNSIGNED_INT,start*4);
     return total+span
   }
   gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,blend?4*(count-transparent):0);return n
 },free(){
   gl.deleteBuffer(vbo);gl.deleteBuffer(ibo);gl.deleteVertexArray(vao)
 }};
}
export function model(gl,bytes,glassTag=0){
 const head=new Uint32Array(bytes.buffer,bytes.byteOffset,2);
 if(8+head[0]*20+head[1]*4!==bytes.byteLength)throw Error('모델 데이터 길이가 잘못되었습니다.');
 const verts=bytes.subarray(8,8+head[0]*20),ids=new Uint32Array(bytes.buffer,bytes.byteOffset+8+head[0]*20,head[1]);
 if(glassTag){
   const group=new Uint32Array(ids.length);
   let left=0,right=ids.length;
   for(let i=0;i<ids.length;i+=3){
     const window=verts[ids[i]*20+15]===glassTag;
     if(window)right-=3;
     const at=window?right:left;
     for(let j=0;j<3;j++)group[at+j]=ids[i+j];
     if(!window)left+=3;
   }
   return makeVAO(gl,verts,group,true,ids.length-right)
 }
 return makeVAO(gl,verts,ids,true)
}
