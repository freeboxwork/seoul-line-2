// GitHub Pages edition. Data, texture atlases and models are local to the
// site. The media element and the PA ask for a track or stop only on demand.
import files from '../data/files.json' with {type:'json'};

export async function loadAssets(progress){
 const data={},queue=[];
 let done=0;
 for(const file of files){
    const dot=file.lastIndexOf('.'),name=file.slice(0,dot),ext=file.slice(dot+1);
    const asset=new URL('drive/data/'+file,document.baseURI);
    // A new recording must not play from an older, same-named browser cache.
    if(__PA_REVISIONS__[file])asset.searchParams.set('v',__PA_REVISIONS__[file]);
    const url=asset.href;
    const response=async()=>{
       const res=await fetch(url);
       if(!res.ok)throw Error(file+' · HTTP '+res.status);
       return res
    };
    if(ext==='mp3'){
       if(name.startsWith('song'))data[name]=url;
       else data[name.slice(2)]=async()=>(await response()).arrayBuffer();
       continue
    }
    queue.push(async()=>{
       const res=await response();
       if(ext==='json')data[name]=await res.json();
       else if(ext==='bin')data[name]=new Uint8Array(await res.arrayBuffer());
       else if(ext==='woff2'){
          const font=new FontFace('RailKR',await res.arrayBuffer(),{weight:name.endsWith('Bold')?'600 1000':'100 599',display:'swap'});
          await font.load();document.fonts.add(font)
       }else{
          const blob=await res.blob();
          data[name]=name.startsWith('sleeve')?blob:await createImageBitmap(blob,{premultiplyAlpha:'none'})
       }
    })
 }
 const count=queue.length;
 const load=async()=>{
    while(queue.length){
      await queue.shift()();
      progress(++done/count)
    }
 };
 await Promise.all(Array.from({length:8},load));
 return data
}
