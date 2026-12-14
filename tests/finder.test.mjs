import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stationMatches} from '../drive/src/stop-search.js';
import net from '../drive/data/network.json' with {type:'json'};

const stations=[...new Map(net.services.flatMap(r=>r.stations.map(o=>[o.id,o]))).values()];
const search=q=>stationMatches(stations,q).map(s=>s.name);

test('all 51 stations can be found by Korean name, Romanized name and displayed or numeric ID',()=>{
 assert.equal(search('').length,51);
 for(const {id,name,code,en} of stations){
    for(const key of [name,name+'역',id,code,en])assert.equal(search(key)[0],name,String(key));
 }
});
test('Hangul initials, partial names and punctuation, exact station names first',()=>{
 assert.equal(search('ㅈㅅ')[0],'잠실');
 assert.equal(search('잠실')[0],'잠실');
 assert.equal(search('ㅈㅅㄴㄹ')[0],'잠실나루');
 assert.equal(search('DDP')[0],'동대문역사문화공원');
 assert.equal(search(' 211 - 4 ')[0],'신설동');
 assert.equal(search('kkachiSan')[0],'까치산');
 assert.equal(search('city hall')[0],'시청');
 assert.equal(search('구청').includes('영등포구청'),true);
 assert.deepEqual(search('없는역'),[]);
 assert.deepEqual(search('q<script>'),[]);
});
