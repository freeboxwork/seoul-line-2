// Loopback only. The same relative URLs are used by GitHub Pages.
import {createReadStream,statSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('..',import.meta.url));
const port=Number(process.env.PORT||4176);
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',
 json:'application/json; charset=utf-8',mp3:'audio/mpeg',mp4:'video/mp4',webp:'image/webp',jpg:'image/jpeg',svg:'image/svg+xml',woff2:'font/woff2',vtt:'text/vtt; charset=utf-8'};
createServer((req,res)=>{
 const empty=status=>{res.writeHead(status);res.end()};
 if(!['HEAD','GET'].includes(req.method))return empty(405);
 let name;
 try{name=decodeURIComponent(new URL(req.url,'http://127.0.0.1/').pathname).slice(1)||'index.html'}
 catch{return empty(400)}
 if(!/^(?:index\.html|trailer\.html|play\.js|favicon\.svg|drive\/src\/ui\.css|media\/trailer\.ko\.vtt|(?:media|drive\/(?:data|art))\/[a-zA-Z0-9_-]+\.[a-z0-9]+)$/.test(name))return empty(404);
 const path=resolve(base,name);
 if(!path.startsWith(resolve(base)+sep))return empty(404);
 const file=statSync(path,{throwIfNoEntry:false});
 if(!file?.isFile())return empty(404);
 res.setHeader('Content-Type',types[extname(path).slice(1)]||'application/octet-stream');
 res.setHeader('Cache-Control','no-cache');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Accept-Ranges','bytes');
 let start=0,end=file.size-1;
 const range=req.headers.range;
 if(range){
    const parts=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(!parts||!parts[1]&&!parts[2])return empty(416);
    if(!parts[1])start=Math.max(0,file.size-Number(parts[2]));
    else {start=Number(parts[1]);if(parts[2])end=Math.min(end,Number(parts[2]))}
    if(start>end){res.setHeader('Content-Range','bytes */'+file.size);return empty(416)}
    res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+file.size)
 }
 res.writeHead(range?206:200,{'Content-Length':end-start+1});
 if(req.method==='HEAD')return res.end();
 const stream=createReadStream(path,{start,end});
 res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res)
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));
