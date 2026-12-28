// iPadOS can request a desktop site and report a Mac user agent. Touch
// support alone would also select Windows convertibles and Android devices.
export function appleTouchDevice({userAgent='',platform='',maxTouchPoints=0}){
 return /iPhone|iPad|iPod/i.test(userAgent+' '+platform)||
   (maxTouchPoints>1&&(/Macintosh/i.test(userAgent)||/^Mac/.test(platform)))
}

// Logical asset names remain identical in the offline and Pages builds.
// The latter ships pre-sized files so the decoder never needs the full
// 6144 px sky or both 4608 px desks on a mobile device.
export const mobileTextures={
 sky:[2048,1024],instruments:[2048,768],'instruments-night':[2048,768],park:[1536,384],
 ...Object.fromEntries(Array.from({length:8},(_,i)=>['map'+i,[512,512]])),
 ...Object.fromEntries(Array.from({length:15},(_,i)=>['outfit'+i,[384,384]]))
};

export function graphicsProfile(device,extent,search='',interrupted=false){
 const requested=new URLSearchParams(search).get('graphics');
 const mobile=appleTouchDevice(device)||extent<6144||requested==='mobile'||requested==='safe';
 const safe=mobile&&(interrupted||requested==='safe');
 return {mobile,safe,atlasScale:safe?.375:mobile?.5:1,textureScale:safe?.5:1}
}

// A killed WebContent process cannot run the loss handler. A tab that was
// re-created before producing its first frame should not repeat that work
// indefinitely. This marker is tab-local, optional and has no user ID.
export function launchGuard(){
 const key='seoul-line-2.starting';
 const attempts=()=>{try{return Number(sessionStorage.getItem(key))||0}catch{return 0}};
 const set=n=>{try{if(n)sessionStorage.setItem(key,String(n));else sessionStorage.removeItem(key)}catch{}};
 const clear=()=>set(0);
 return {
   begin(){
     const n=attempts();
     if(n>=2)return 'stop';
     set(n+1);
     window.addEventListener('pagehide',clear,{once:true});
     return n?'safe':'start'
   },
   retry(){
     window.removeEventListener('pagehide',clear);
     set(1);
     return attempts()===1
   },
   clear
 }
}

// Clip the pixel budget before allocating the first render targets. An
// iPad in landscape can have far more physical pixels than the cab needs.
export function mobileFrameSize(width,height,dpr,limit,mode,scale,safe){
 const w=Math.max(1,width),h=Math.max(1,height);
 const budget=safe?450000:mode>0?1280000:850000;
 const k=Math.min(Math.sqrt(budget/(w*h)),Math.max(1,Math.min(2,dpr)),limit/Math.max(w,h))*scale;
 return [Math.max(12,Math.round(w*k)),Math.max(12,Math.round(h*k)),0]
}

// Release each image as soon as it has been uploaded. Older WebKit versions
// ignore bitmap resize options, including on the self-contained build.
export async function uploadImage(blob,name,profile,upload){
 const size=profile.mobile&&mobileTextures[name];
 const [width,height]=size?size.map(n=>n*profile.textureScale):[];
 const options={premultiplyAlpha:'none'};
 if(size)Object.assign(options,{resizeWidth:width,resizeHeight:height,resizeQuality:'high'});
 let image,url,small;
 try{
   try{image=await createImageBitmap(blob,options)}
   catch{
      image=new Image();
      image.src=url=URL.createObjectURL(blob);
      await image.decode()
   }
   if(size&&(image.width!==width||image.height!==height)){
      small=document.createElement('canvas');small.width=width;small.height=height;
      small.getContext('2d').drawImage(image,0,0,width,height)
   }
   return upload(small||image)
 }finally{
   image?.close?.();
   if(url)URL.revokeObjectURL(url);
   if(small)small.width=small.height=0
 }
}
