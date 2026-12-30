// Shared material library, separate references for every Line 2 platform.
// The last field describes the visual reference for the station guide.
// Profile colours and fitting spacing are art direction, not surveyed values.
import {M} from './mesh.js';
const profiles={
//    upper     wall     soffit    floor     tile      paving    pier      lamp     feature
201:[0x924f3a,0xb1624a,0xc6c2b9,0x909191,'brick', 'band',  'brick',   0,'city',    '적갈색 타일 원기둥과 어두운 회색 바닥 띠'],
202:[0x9b947e,0xcbbf9f,0xb8b3ac,0xc4ac92,'square','small', 'steel',  -1,'map',     '베이지색 격자 바닥과 스테인리스 안내 기둥'],
203:[0xb29b75,0xebdbbb,0xbeb9ae,0xcac2b2,'panel', 'plain', 'square',  0,'panel',   '따뜻한 크림색 벽과 넓은 판석, 매입 조명'],
204:[0x758d80,0xcbd9c9,0xd0cabe,0xa1a197,'brick', 'small', 'square',  1,'tile',    '연녹색 타일 벽과 촘촘한 회색 격자 바닥'],
205:[0x719598,0xd3d9cf,0xb7b7b2,0xc2b49d,'panel', 'band',  'stone',   0,'map',     '연한 청록색 벽과 상아색 기둥, 환승 안내판'],
206:[0xa3925b,0xe6d492,0xb8b4ad,0xd0c7b4,'brick', 'plain', 'square', -1,'tile',    '노란 유약 벽돌과 녹색 역명 띠, 벽 쪽 의자'],
207:[0x9d899b,0xe4d9e4,0xbab6c0,0xb7b0b7,'panel', 'band',  'square',  1,'panel',   '연보라색 대형 패널과 짙은 걸레받이'],
208:[0x787671,0xe3d9c9,0xa9a498,0x858686,'fine',  'band',  'pearl',  -1,'cross',   '미색 원기둥, 짙은 바닥과 가로 유도선'],
209:[0x9e8a54,0xe0ca85,0xc6c3ba,0xc0b198,'brick', 'plain', 'square',  0,'campus',  '황토색 타일 벽과 벤치, 중랑천 쪽 채광창'],
210:[0xb6ad90,0xd4caa5,0x6a6d65,0x9e9687,'square','band',  'beam',   -1,'ridge',   '경사진 철골 지붕과 길게 이어진 채광부'],
211:[0x246a50,0xc6cbbb,0x36594a,0xb5ae99,'panel', 'plaid', 'steel',   0,'twin',    '두 승강장 너머의 안전문과 녹색 철골, 연속 천창'],
212:[0x64695c,0xbfc4b6,0x515452,0xaba59a,'fine',  'band',  'black',   0,'hall',    '검은 안내 기둥과 밝은 측창, 노출 철골'],
213:[0x8d8b76,0xc9cbc3,0x44464a,0xae9e91,'square','plain', 'beam',    1,'gable',   '어두운 박공지붕과 흰 기둥, 긴 창 격자'],
214:[0x486d56,0xc7ccbf,0x454549,0xbeb09e,'panel', 'plain', 'beam',    1,'low',     '낮은 안전문과 매달린 역명판, 녹색 의자'],
215:[0x9da197,0xdedbc9,0x6e6960,0xcac0a9,'panel', 'plain', 'beam',   -1,'fold',    '흰색 굴절 철골과 높은 측창, 낮은 창턱'],
216:[0x915568,0xead8bc,0xbdb8b7,0xc6b89e,'stone', 'plain', 'square', -1,'rose',    '분홍빛 상단 띠와 베이지색 석재, 환승 안내'],
217:[0xb4bcbf,0xe3e1da,0xc4ccd0,0xcdc8c0,'panel', 'small', 'square',  1,'split',   '밝은 벽의 회색 하단과 흰색 상단, 설비함'],
218:[0x774640,0xe2dfda,0xaea69b,0xa99f90,'panel', 'band',  'square', -1,'sport',   '적갈색 상단과 백색 벽 패널, 황색 유도선'],
219:[0x727c7b,0xd6d2bb,0xaaa69b,0xd6cfc1,'square','band',  'steel',   0,'duct',    '노출 배관과 작업등, 검정·노랑 줄무늬 지지대와 역명 기둥'],
220:[0x454547,0xdedbd4,0xbeb8a7,0xbba58f,'panel', 'small', 'black',  -1,'square',  '흰색 사각 기둥과 검은 안내판, 황갈색 바닥'],
221:[0x865047,0xabc5b0,0xb5b4aa,0xc0ae9c,'square','small', 'square',  0,'gallery', '녹색 유리 타일, 적갈색 띠와 벽면 광고함'],
222:[0x939b9e,0xe2e2d9,0xbac1c1,0xb2a69a,'panel', 'small', 'square',  1,'stairs',  '밝은 계단 벽과 노란 출구 표지, 가로 유도선'],
223:[0xad946d,0xebd492,0xb9ae99,0xc8b893,'fine',  'plain', 'stone',  -1,'gallery', '황색 모자이크와 따뜻한 판형 천장, 환승 표지'],
224:[0xa28f70,0xcdbc91,0xbcb196,0xa69c90,'flute', 'plain', 'bronze', -1,'flute',   '모래색 세로 골 벽과 금속 몰딩'],
225:[0x8f9191,0xc4c4be,0xc1beb4,0xada9a2,'stone', 'plain', 'stone',   0,'gallery', '회색 석재와 어두운 하부 광고판, 벽 쪽 벤치'],
226:[0x829296,0xd5d4ca,0xa6aaa7,0xaaa292,'fine',  'plain', 'pearl',   1,'map',     '작은 회색 타일, 둥근 백색 기둥과 검정 하부 띠'],
227:[0x8c8077,0xc3bcac,0xaca393,0x92897d,'stone', 'plain', 'stone',  -1,'spot',    '회갈색 벽과 바닥, 매입형 점 조명'],
228:[0x52635c,0xdad9cf,0xc0bbb3,0xb5aea2,'panel', 'plain', 'square',  0,'kiosk',   '가운데 전광 안내함과 흰 기둥의 녹색 띠'],
229:[0xbec2bc,0xe5e6df,0xc2c4b9,0xb9b5a6,'panel', 'band',  'square',  0,'closet',  '흰 설비실 벽과 긴 선형 조명, 황색 유도선'],
230:[0x979c9e,0xe3dbc9,0xbfb5a1,0xc3b49c,'panel', 'small', 'oval',   -1,'silver',  '은색 마감 안전문 상단과 둥근 모서리의 미색 기둥'],
231:[0x847672,0xe3cfc1,0x6e6556,0xbfbfba,'stone', 'plaid', 'pink',    0,'vault',   '아치형 철골 채광부와 분홍빛 원기둥, 불규칙 판석'],
232:[0x815c47,0xc1ab91,0x5b5044,0x9d9688,'flute', 'band',  'beam',   -1,'amber',   '노란 반투명 천창과 갈색 상단, 바닥 중앙 띠'],
233:[0x7a7160,0xd4c7aa,0x575655,0xc3b5a4,'square','check', 'beam',    0,'lattice', '밝은 줄눈의 바둑판 바닥과 높은 지붕, 측창'],
234:[0xa0a3a0,0xdddcd2,0xb3b4af,0xbab4a9,'fine',  'band',  'tile',    0,'junction','복합 승강장과 흰 타일 기둥, 어두운 바닥 띠'],
235:[0xb6b8b6,0xe4e4de,0xbbbcb9,0xb3aea3,'panel', 'plain', 'square',  1,'panel',   '흰 벽과 넓고 긴 매입 조명, 회색 석재 바닥'],
236:[0x708393,0xabbccc,0xb8b5a7,0xb9ac9f,'panel', 'chevron','steel',  0,'gallery', '청회색 벽 패널, 꺾인 무늬의 바닥'],
237:[0x467960,0xb7c4a9,0x4b5353,0xb9b4a6,'panel', 'plaid', 'green',  -1,'spire',   '높은 경사 천창과 연녹색 기둥, 격자무늬 바닥'],
238:[0x868989,0xd3c6af,0xbcae99,0xc4b394,'stone', 'small', 'steel',  -1,'silver',  '따뜻한 베이지색 판석과 은회색 금속 표지'],
239:[0xc38a85,0xe1d0c2,0xc1b5af,0xd3c3ad,'panel', 'band',  'stone',   0,'aqua',    '분홍빛 상단, 밝은 바닥의 청록색 안내 띠'],
240:[0x796056,0xcebfaa,0xaca599,0xa6a198,'brick', 'plain', 'steel',  -1,'brick',   '둥근 금속 기둥과 적갈색 타일 띠, 벽 쪽 벤치'],
241:[0x9bb84b,0xe2e6df,0xc9cbc2,0xc6c1b2,'panel', 'plain', 'pearl',   1,'arch',    '흰 곡면과 연두색 아치, 안쪽 안내판'],
242:[0x847046,0xe0cb8e,0x605b55,0xb6a78e,'brick', 'small', 'square', -1,'tile',    '짙은 천장과 황토색 벽돌, 녹색 띠'],
243:[0x7a858e,0xc4ccce,0x868c90,0xa5a298,'fine',  'plain', 'tile',    1,'lowline', '회색 타일 기둥과 차가운 선형 조명'],
2111:[0x927f61,0xd8d3c1,0x6f685c,0xb0aea6,'panel','band',  'beam',    0,'shelter', '개방형 철골 처마와 밝은 연속창, 짙은 바닥 띠'],
2112:[0x508583,0xe2e0d4,0x707e7a,0xaba598,'panel','plain', 'pearl',   1,'blue',    '청록빛 반투명 지붕과 흰 원기둥'],
2113:[0x9da4a8,0xe3e5e0,0xbcc1be,0xb1aba3,'panel','plain', 'collar',  1,'closet',  '흰 원기둥과 은색 상부 테두리, 회색 바닥'],
2114:[0xa57274,0xcbd0ce,0xb4b4b1,0xc0b09e,'fine', 'small', 'tile',    0,'tile',    '연분홍 상단과 회백색 작은 타일, 녹색 띠'],
2341:[0x8b9885,0xd2d4c8,0x949893,0xa9a697,'square','plain','tile',   0,'map',     '격자 타일 벽과 원기둥, 회색 판형 천장'],
2342:[0xa9c9bc,0xe1e5df,0xcaccc6,0xd3cec3,'panel','plain', 'oval',    1,'atrium',  '높은 천장과 둥근 대형 벽체, 연녹색 수평 띠'],
2343:[0x9d7370,0xc6d798,0xb3ad94,0xb8ada0,'square','band', 'square', -1,'lime',    '연두색 사각 타일과 분홍색 세로 띠'],
2344:[0x526a78,0xd9d6a1,0x918d80,0xb7aea1,'square','plain','square',  0,'curve',   '옅은 황색 벽 타일, 청색 가로 띠와 곡면 상단']
};
const floors={plain:M.terrazzo,small:M.smallTile,band:M.borderTile,plaid:M.plaid,check:M.check,chevron:M.chevron};
const walls={panel:M.ceramic,brick:M.brick,square:M.squareTile,stone:M.limestone,flute:M.flute,fine:M.mosaic};
const materials=Object.fromEntries(Object.entries(profiles).map(([id,entry])=>{
 const [accent,wall,soffit,floor,cladding,paving,pier,temp,form,note]=entry;
 const bulb=[0xffecd0,0xfff9ee,0xe2f6ff][temp+1];
 return [id,{id:+id,accent,wall,soffit,bulb,floor,pier,form,note,temp,
    colors:[accent,wall,soffit,bulb],tiles:walls[cladding],paving:floors[paving]}]
}));
// Treatments for the view through the leading doors. Locations of small
// furniture and self-designed prints are illustrative. Retain the family
// of finishes, shape of the sign and amount of glazing in the references.
const bays={
 label:[204,206,207,209,214,215,231,240,242,2111,2114,2341,2343],
 window:[210,212,213,232,233,237,2112],
 graphic:[202,221,223,225,235,236,238,2344],
 transfer:[203,205,208,216,218,220,222,226],
 cabinet:[217,227,2113],
 map:[224,2342]
};
const glazing={
 charcoal:[204,207,209,213,216,218,221,222,224,228,231,232,234,235,242,2111,2343],
 nickel:[201,202,205,211,212,219,220,230,233,236,238,239,241,2112,2113,2342],
 pale:[206,214,215,223,225,226,237,243,2341]
};
const frameColors={
 charcoal:[0x595c5a,0x393e40,0xd5d4cf,0x9da29f],
 nickel:[0xb0b4b3,0x999f9e,0xc5cbc9,0x828987],
 pale:[0xb5b7b5,0xe3e1d7,0xe8e6dc,0xcaccc7],
 standard:[0x929897,0x676d69,0xdeddd4,0xb1b5b2]
};
for(const m of Object.values(materials)){
 m.bay=Object.keys(bays).find(k=>bays[k].includes(m.id))||'standard';
 const finish=Object.keys(glazing).find(k=>glazing[k].includes(m.id))||'standard';
 [m.mullion,m.rail,m.housing,m.frame]=frameColors[finish];
 m.seat=({214:0x236046,215:0x506764,231:0x3e5155,232:0x32575a,240:0x966b48,2111:0x365e4b})[m.id]||0x878c8a
}
export const interiorStyles=Object.values(materials);
export const styleFor=stop=>materials[stop?.id]||materials[217];
