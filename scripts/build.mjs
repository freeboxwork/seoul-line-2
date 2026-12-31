// Ship one same-origin browser bundle plus a manifest of static data.
import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as write,readdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {mobileTextures} from '../drive/src/graphics.js';

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const inventory=/^(?:(?:map[0-7]|outfit(?:[0-9]|1[0-4]))\.webp|(?:instruments|instruments-night|sky)\.jpg|(?:train|cab|coach|waves|irradiance|rider[0-4])\.bin|park\.webp|(?:city|network|districts|music|streets)\.json|sleeve(?:0[1-9]|10)\.webp|(?:song(?:0[1-9]|10)|radio|chimes|paclose|pa(?:211|234)end|pa2(?:[0-3]\d|4[0-3]|11[1-4]|34[1-4]))\.mp3|RailKR(?:Bold)?\.woff2)$/;
const paths=readdirSync('drive/data').filter(f=>inventory.test(f)).sort();
const voices=JSON.parse(read('assets/drive/speech/announcements.json','utf8'));
assert.equal(voices.engine,'Fish Audio + Supertonic 3 + MeloTTS');
assert.deepEqual(voices.voices,{ko:'Hayoon',en:'F1',ja:'F2'});
assert.match(voices.zh,/MeloTTS/);
assert.equal(voices.aiGenerated,true);
assert.equal(Object.keys(voices.clips).length,54);
const revisions={},cuts={};
// Pin the exact model, texture and data revisions used by this bundle.
// Keep unchanged music URLs stable for streaming and repeat visits.
for(const file of paths)if(!file.endsWith('.mp3')||file==='radio.mp3'||file==='chimes.mp3'){
  revisions[file]=createHash('sha256').update(read('drive/data/'+file)).digest('hex').slice(0,12);
  if(Object.hasOwn(mobileTextures,file.split('.')[0])){
    const small='mobile-'+file;
    revisions[small]=createHash('sha256').update(read('drive/data/'+small)).digest('hex').slice(0,12)
  }
}
for(const [key,meta] of Object.entries(voices.clips)){
  const file='pa'+key+'.mp3';
  assert(paths.includes(file),file);
  assert.equal(createHash('sha256').update(read('drive/data/'+file)).digest('hex'),meta.sha256,file);
  revisions[file]=meta.sha256.slice(0,12);
  if(key!=='close'){
    const c=meta.cues;
    assert(c.short>0&&c.short<=c.ko&&c.ko<c.en&&c.en<c.zh&&c.zh<meta.seconds,file);
    assert.equal(c.major,meta.major,file);
    assert.equal(c.short<c.ko,!!meta.transfer,file);
    assert.ok(meta.speech&&meta.english&&meta.chinese&&meta.japanese,file);
    cuts[key]=c;
  }else assert.ok(meta.seconds<1.57,file);
}
assert.deepEqual(JSON.parse(read('drive/data/pa-cuts.json','utf8')),cuts);
assert(paths.includes('radio.mp3')&&paths.includes('chimes.mp3'));
assert.equal(paths.length,120);
write('drive/data/files.json',JSON.stringify(paths,null,2)+'\n');
const bundled=await build({absWorkingDir:process.cwd(),entryPoints:['drive/src/main.js'],bundle:true,write:false,minify:true,format:'iife',
  target:['chrome109','safari17','firefox120'],loader:{'.vert':'text','.frag':'text'},legalComments:'inline',
  define:{__TEST__:'false',__ASSET_REVISIONS__:JSON.stringify(revisions)}});
const source=bundled.outputFiles[0].contents;
const digest=data=>createHash('sha256').update(data).digest('hex').slice(0,12);
write('play.js',source);
const policy="default-src 'none'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
const license=file=>read(file,'utf8').replaceAll('&','&amp;').replaceAll('<','&lt;');
const art={opening:'BlueHour',panorama:'Homeward',outer:'outer',seongsu:'seongsu',sinseol:'sinseol',sinjeong:'sinjeong',kkachi:'kkachi'};
const scenes=Object.entries(art).map(([key,name])=>{
  const url='drive/art/'+name+'.webp';
  assert(existsSync(url));
  return '--'+(key===name?'scene-'+key:key)+":url('"+url+"')"
});
const css='drive/src/ui.css';
const html=read('drive/src/layout.html','utf8')
   .replace('@@POLICY@@',()=>'<meta http-equiv="Content-Security-Policy" content="'+policy+'">')
   .replace('@@ROUTE_ART@@',()=>scenes.join(';'))
   .replace('@@FONT@@',()=>license('assets/OFL.txt'))
   .replace('@@MATRIX@@',()=>license('assets/gl-matrix-LICENSE.md'))
   .replace('@@CSS@@',()=>'<style>'+read(css,'utf8')+'</style>')
   .replace('@@SCRIPT@@',()=>'<script src="play.js?v='+digest(source)+'"></script>');
assert(!html.includes('@@'));
assert(html.includes('Fish Audio 하윤 · Supertonic 3 · MeloTTS (AI 합성)')&&html.includes('id="paLanguage"'));
write('index.html',html);
console.log('Pages ·',paths.length,'assets,',source.length,'bytes JS,',Buffer.byteLength(html),'bytes HTML')
