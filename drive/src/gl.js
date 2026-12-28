import {uploadImage} from './graphics.js';

// Pixel budget, minimum scene samples per CSS pixel on each axis, and
// the shading/geometry tier. Ultra shares the high-detail shaders and
// meshes. It increases the sampling grid without duplicating any assets.
const budgets=[
 [1_100_000,1,0],
 [2_360_000,1,1],
 [4_400_000,1.33,2],
 [3840*2160,2,2]
];
export function frameSize(width,height,dpr,limit,mode,scale=1){
 const [pixels,ratio,quality]=budgets[mode]||budgets[1];
 const w=Math.max(1,width),h=Math.max(1,height);
 const k=Math.min(Math.sqrt(pixels/(w*h)),Math.max(Math.min(2,dpr),ratio),limit/Math.max(w,h))*scale;
 return [Math.max(12,Math.round(w*k)),Math.max(12,Math.round(h*k)),quality]
}

// Submit every link before waiting for the first one. Reading COMPILE_STATUS
// synchronously after each shader can stall the loading UI for seconds.
export async function shaders(g,sources,check){
 const ext=g.getExtension('KHR_parallel_shader_compile');
 const programs={},pending=[];
 for(const [name,[vertex,pixel]] of Object.entries(sources)){
   const program=g.createProgram();
   for(const [src,type] of [[vertex,g.VERTEX_SHADER],[pixel,g.FRAGMENT_SHADER]]){
     const part=g.createShader(type);
     g.shaderSource(part,src);g.compileShader(part);
     g.attachShader(program,part);g.deleteShader(part)
   }
   g.linkProgram(program);pending.push([name,program])
 }
 let polls=0;
 for(const [name,program] of pending){
   check();
   while(ext&&!g.getProgramParameter(program,ext.COMPLETION_STATUS_KHR)){
     if(++polls>1800)throw Error('그래픽 준비가 오래 걸리고 있어요. 다른 탭을 닫고 다시 시도해 주세요.');
     await new Promise(resolve=>setTimeout(resolve,16));
     check()
   }
   if(!g.getProgramParameter(program,g.LINK_STATUS)){
     const logs=g.getAttachedShaders(program).map(part=>g.getShaderInfoLog(part));
     throw Error([name,g.getProgramInfoLog(program),...logs].filter(Boolean).join(' / '))
   }
   programs[name]=uniforms(g,program)
 }
 return programs
}
function uniforms(g,program){
 const loc={},size=g.getProgramParameter(program,g.ACTIVE_UNIFORMS);
 for(let i=0;i<size;i++){
    let u=g.getActiveUniform(program,i);
    loc[u.name]=[g.getUniformLocation(program,u.name),u.type]
 }
 function set(k,v){
   if(!loc[k])return;
   const [l,t]=loc[k];
   switch(t){
     case g.FLOAT_MAT4:g.uniformMatrix4fv(l,false,v);break;
     case g.FLOAT_VEC3:g.uniform3fv(l,v);break;
     case g.FLOAT_VEC2:g.uniform2fv(l,v);break;
     case g.FLOAT_VEC4:g.uniform4fv(l,v);break;
     case g.FLOAT:g.uniform1f(l,v);break;
     default:g.uniform1i(l,v)
   }
 }
 return {use(vals){
   g.useProgram(program);for(const k in vals)set(k,vals[k]);return this
 },set}
}
export function unit(g,i,tex,target=g.TEXTURE_2D){
 g.activeTexture(g.TEXTURE0+i);g.bindTexture(target,tex)
}
export function field(g,slot,width,height,bytes){
 if(bytes.length!==width*height*4)throw Error('Invalid field size');
 const t=g.createTexture(),d=g.TEXTURE_2D;
 unit(g,slot,t);
 g.texImage2D(d,0,g.RGBA8,width,height,0,g.RGBA,g.UNSIGNED_BYTE,bytes);
 g.texParameteri(d,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
 g.texParameteri(d,g.TEXTURE_MAG_FILTER,g.LINEAR);
 g.generateMipmap(d);
 const e=g.getExtension('EXT_texture_filter_anisotropic');
 if(e)g.texParameterf(d,e.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,g.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 return t
}
export function texture(g,slot,image,{clamp=true,aniso=0,mip=true}={}){
 const t=g.createTexture(),d=g.TEXTURE_2D;unit(g,slot,t);
 g.texImage2D(d,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,image);
 g.texParameteri(d,g.TEXTURE_MIN_FILTER,mip?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);
 g.texParameteri(d,g.TEXTURE_MAG_FILTER,g.LINEAR);
 if(clamp){
   g.texParameteri(d,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(d,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
 }
 if(mip)g.generateMipmap(d);
 if(aniso){
   const ext=g.getExtension('EXT_texture_filter_anisotropic');
   if(ext)g.texParameterf(d,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(aniso,g.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
 }
 return t
}
export async function maps(g,slot,data,prefix,count,profile,check,progress){
 const t=g.createTexture(),d=g.TEXTURE_2D_ARRAY;unit(g,slot,t,d);
 // Only small, equal-sized layers overlap. Never queue the whole atlas,
 // and keep the original layer index even when decode order changes.
 let width,height,index=0,done=0;
 async function layer(){
   while(index<count){
     const i=index++,name=prefix+i;
     await uploadImage(data[name],name,profile,image=>{
       check();
       if(!width){
          width=image.width;height=image.height;
          g.texStorage3D(d,1+Math.floor(Math.log2(Math.max(width,height))),g.RGBA8,width,height,count)
       }
       if(image.width!==width||image.height!==height)throw Error('Texture array dimensions');
       g.texSubImage3D(d,0,0,0,i,width,height,1,g.RGBA,g.UNSIGNED_BYTE,image);
       progress(++done/count)
     })
   }
 }
 await Promise.all(Array.from({length:4},layer));
 check();
 g.texParameteri(d,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.texParameteri(d,g.TEXTURE_MAG_FILTER,g.LINEAR);
 g.generateMipmap(d);
 const e=g.getExtension('EXT_texture_filter_anisotropic');if(e)g.texParameterf(d,e.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,g.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 return t
}
const valid=g=>{
 if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('그래픽 버퍼 초기화에 실패했습니다.')
}
export function depthTarget(g,size,compare=true){
 const map=g.createTexture(),fb=g.createFramebuffer(),d=g.TEXTURE_2D;
 unit(g,15,map);g.texImage2D(d,0,g.DEPTH_COMPONENT24,size,size,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null);
 g.texParameteri(d,g.TEXTURE_MIN_FILTER,compare?g.LINEAR:g.NEAREST);
 g.texParameteri(d,g.TEXTURE_MAG_FILTER,compare?g.LINEAR:g.NEAREST);
 g.texParameteri(d,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(d,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
 if(compare){
   g.texParameteri(d,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE);
   g.texParameteri(d,g.TEXTURE_COMPARE_FUNC,g.LEQUAL);
 }
 g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,d,map,0);
 g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);valid(g);g.bindFramebuffer(g.FRAMEBUFFER,null);
 return {map,size,bind(){
    g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,size,size);g.clear(g.DEPTH_BUFFER_BIT)
 }}
}
export function target(g,w,h,depth=false,samples=0){
 const tx=g.createTexture(),resolve=g.createFramebuffer(),fb=samples?g.createFramebuffer():resolve;
 const bufs=[],d=g.TEXTURE_2D;
 unit(g,15,tx);g.texStorage2D(d,1,g.RGBA8,w,h);
 for(let axis of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(d,axis,g.CLAMP_TO_EDGE);
 for(let fil of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(d,fil,g.LINEAR);
 g.bindFramebuffer(g.FRAMEBUFFER,resolve);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,d,tx,0);valid(g);
 function attach(type,f){
   const rb=g.createRenderbuffer();bufs.push(rb);
   g.bindRenderbuffer(g.RENDERBUFFER,rb);
   g.renderbufferStorageMultisample(g.RENDERBUFFER,samples,type,w,h);
   g.framebufferRenderbuffer(g.FRAMEBUFFER,f,g.RENDERBUFFER,rb)
 }
 let depthMap;
 if(depth){
   depthMap=g.createTexture();unit(g,15,depthMap);
   g.texStorage2D(d,1,g.DEPTH_COMPONENT24,w,h);
   for(let axis of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(d,axis,g.CLAMP_TO_EDGE);
   for(let fil of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(d,fil,g.NEAREST);
   g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,d,depthMap,0);valid(g)
 }
 if(samples){
   g.bindFramebuffer(g.FRAMEBUFFER,fb);attach(g.RGBA8,g.COLOR_ATTACHMENT0)
 }
 if(depth&&samples)attach(g.DEPTH_COMPONENT24,g.DEPTH_ATTACHMENT);
 valid(g);
 return {tx,depthMap,w,h,bind(){
   g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,w,h)
 },finish(){
    if(samples){
      g.bindFramebuffer(g.READ_FRAMEBUFFER,fb);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,resolve);
      g.blitFramebuffer(0,0,w,h,0,0,w,h,g.COLOR_BUFFER_BIT|(depth?g.DEPTH_BUFFER_BIT:0),g.NEAREST)
    }
 },free(){
    if(samples)g.deleteFramebuffer(fb);g.deleteFramebuffer(resolve);
    g.deleteTexture(tx);if(depthMap)g.deleteTexture(depthMap);for(const v of bufs)g.deleteRenderbuffer(v)
 }}
}
