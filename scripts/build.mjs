// Ship one same-origin browser bundle plus a manifest of static data.
import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as write,readdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const inventory=/^(?:map[0-7]\.webp|(?:instruments|instruments-night|sky)\.jpg|(?:train|cab|coach|waves|irradiance|clay[0-2][0-2])\.bin|park\.webp|(?:city|network|districts|music|streets)\.json|sleeve(?:0[1-9]|10)\.webp|(?:song(?:0[1-9]|10)|paclose|pa(?:211|234)end|pa2(?:[0-3]\d|4[0-3]|11[1-4]|34[1-4]))\.mp3|RailKR(?:Bold)?\.woff2)$/;
const paths=readdirSync('drive/data').filter(f=>inventory.test(f)).sort();
const voices=JSON.parse(read('assets/drive/speech/announcements.json','utf8'));
assert.equal(voices.model,'Supertonic 3');
assert.equal(voices.voice,'F3');
assert.equal(Object.keys(voices.clips).length,54);
for(const [key,meta] of Object.entries(voices.clips)){
  const file='pa'+key+'.mp3';
  assert(paths.includes(file),file);
  assert.equal(createHash('sha256').update(read('drive/data/'+file)).digest('hex'),meta.sha256,file)
}
assert.equal(paths.length,107);
write('drive/data/files.json',JSON.stringify(paths,null,2)+'\n');
const bundled=await build({entryPoints:['drive/src/main.js'],bundle:true,write:false,minify:true,format:'iife',
  target:['chrome109','safari17','firefox120'],loader:{'.vert':'text','.frag':'text'},legalComments:'inline',
  define:{__TEST__:'false'}});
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
write('index.html',html);
console.log('Pages ·',paths.length,'assets,',source.length,'bytes JS,',Buffer.byteLength(html),'bytes HTML')
