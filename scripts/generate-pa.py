"""Master the public edition's original PA scripts with a stock Korean voice.
Optional tool: Python 3.12, supertonic==1.3.1, FFmpeg with libmp3lame.
Only pre-rendered audio is played by the game. No inference in the browser.
"""
from pathlib import Path
import json, os, subprocess, hashlib
import numpy as np
from supertonic import TTS

base = Path(__file__).resolve().parents[1]
data = base / 'drive/data'
catalog = base / 'assets/drive/speech/announcements.json'
clips = json.loads(catalog.read_text('utf8'))['clips']
data.mkdir(parents=True, exist_ok=True)
ff = os.environ.get('FFMPEG_BINARY', 'ffmpeg')
tts = TTS(model='supertonic-3', model_dir=os.environ.get('VOICE_MODEL_DIR'), intra_op_num_threads=6)
speaker = tts.get_voice_style(voice_name='F3')
sr = tts.sample_rate
cuts = {}
def say(words, seed, max_length):
    for speed in [1.0, 1.05, 1.1, 1.15, 1.2]:
        np.random.seed(seed)
        speech, _ = tts.synthesize(words, voice_style=speaker, lang='ko', speed=speed, total_steps=14)
        x = speech.reshape(-1)
        active = np.flatnonzero(abs(x) > 0.006)
        x = x[max(0, active[0]-int(.066*sr)):active[-1]+int(.11*sr)].copy()
        n = int(.015*sr)
        x[:n] *= np.linspace(0,1,n)
        x[-n:] *= np.linspace(1,0,n)
        if len(x)/sr < max_length: break
    x *= .093/np.sqrt(np.mean(x*x))
    return x

def encode(x, name):
    cmd=[ff,'-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','pipe:0',
         '-af','highpass=f=84,loudnorm=I=-21.5:LRA=7:TP=-3:linear=false,aresample=24000',
         '-map_metadata','-1','-c:a','libmp3lame','-b:a','56k',str(name)]
    subprocess.run(cmd,input=x.astype('<f4').tobytes(),check=True)
    pcm=subprocess.check_output([ff,'-v','error','-i',str(name),'-f','s16le','-ac','1','-ar','24000','-'])
    return round(len(pcm)/48000,4)

for number,(key,meta) in enumerate(clips.items()):
    mp3 = data / f'pa{key}.mp3'
    if mp3.is_file() and meta.get('sha256') == hashlib.sha256(mp3.read_bytes()).hexdigest():
        if meta.get('cut'): cuts[key]=meta['cut']
        continue
    seed=meta.get('seed',200+number)
    main=say(meta['speech'],seed,meta['budget'])
    if meta['transfer']:
        transfer=say(meta['transfer'],seed+101,7.2)
        meta['cut']=cuts[key]=round(len(main)/sr+.19,3)
        main=np.concatenate([main,np.zeros(round(.38*sr)),transfer])
    else: meta['cut']=None
    meta['seconds']=encode(main,mp3)
    meta['sha256']=hashlib.sha256(mp3.read_bytes()).hexdigest()
    print(key,meta.get('station','닫힘'),meta['cut'],meta['seconds'],flush=True)
    catalog.write_text(json.dumps({'model':'Supertonic 3','voice':'F3','aiGenerated':True,'clips':clips},ensure_ascii=False,indent=2)+'\n','utf8')
(data/'pa-cuts.json').write_text(json.dumps(cuts,indent=2)+'\n','utf8')
