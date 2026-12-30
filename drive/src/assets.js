// GitHub Pages edition. Data, texture atlases and models are local to the
// site. The media element and the PA ask for a track or stop only on demand.
import files from '../data/files.json' with {type:'json'};
import {mobileTextures} from './graphics.js';

// A dropped connection can leave a response open after the headers have
// arrived. Bound the whole read. Only retry the affected startup file.
async function readStartupFile(url,ext){
 for(let attempt=0;attempt<2;attempt++){
   const ctrl=new AbortController();
   const timer=setTimeout(()=>ctrl.abort(),25000);
   try{
     const res=await fetch(url,{signal:ctrl.signal});
     if(!res.ok)throw Error('HTTP '+res.status);
     if(ext==='json')return await res.json();
     if(ext==='bin'||ext==='woff2')return await res.arrayBuffer();
     return await res.blob()
   }catch{
     if(attempt)throw new DOMException('운행 자료를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.','NetworkError')
   }finally{clearTimeout(timer)}
 }
}

export async function loadAssets(progress,{mobile}){
 const data={},queue=[];
 let done=0;
 for(const file of files){
    const dot=file.lastIndexOf('.'),name=file.slice(0,dot),ext=file.slice(dot+1);
    const path=mobile&&Object.hasOwn(mobileTextures,name)?'mobile-'+file:file;
    const asset=new URL('drive/data/'+path,document.baseURI);
    // Keep same-named assets in step with the loaded game.
    if(__ASSET_REVISIONS__[path])asset.searchParams.set('v',__ASSET_REVISIONS__[path]);
    const url=asset.href;
    if(ext==='mp3'){
       if(name.startsWith('song'))data[name]=url;
       else data[name==='radio'?name:name.slice(2)]=async()=>{
          const res=await fetch(url);
          if(!res.ok)throw Error(file+' · HTTP '+res.status);
          return res.arrayBuffer()
       };
       continue
    }
    queue.push(async()=>{
       const source=await readStartupFile(url,ext);
       if(ext==='bin')data[name]=new Uint8Array(source);
       else if(ext==='woff2'){
          const font=new FontFace('RailKR',source,{weight:name.endsWith('Bold')?'600 1000':'100 599',display:'swap'});
          await font.load();document.fonts.add(font)
       }else{
          // Images stay compressed until the renderer uploads them.
          data[name]=source
       }
    })
 }
 const count=queue.length;
 const load=async()=>{
    while(queue.length){
      try{await queue.shift()()}catch(e){queue.length=0;throw e}
      progress(++done/count)
    }
 };
 await Promise.all(Array.from({length:mobile?3:8},load));
 return data
}
