# 제작 자료와 크레딧

[플레이](https://freeboxwork.github.io/seoul-line-2/) · [제작 기록](README.md#astra-63-제작-기록) · [영상](https://freeboxwork.github.io/seoul-line-2/trailer.html?v=firstsnow)

서울 2호선의 운전과 풍경을 체험하는 개인 비상업 프로젝트입니다. 기관과 노선 명칭은 대상을 설명하기 위해 사용했습니다. 게임의 연출, 안내 음성, 운행 결과는 어느 교통기관의 공식 자료나 인증을 뜻하지 않습니다.

## 노선과 시각표

아래 날짜는 프로젝트 제작에 사용한 서울교통공사 파일의 기준일입니다. 포털에 게시된 최신 파일은 달라질 수 있습니다.

| 자료 | 기준일 | 쓰임 |
| --- | --- | --- |
| [서울 도시철도 열차운행시각표](https://www.data.go.kr/data/15098251/fileData.do) | 2026-09-01 | 평일 출발·도착, 반대편 운행 |
| [역간거리](https://www.data.go.kr/data/15044418/fileData.do) | 2026-08-26 | 주행 거리와 정거장 위치 |
| [역사건축정보](https://www.data.go.kr/data/15044258/fileData.do) | 2025-12-31 | 역 형식과 승강장 구조 |
| [역사심도정보](https://www.data.go.kr/data/15071319/fileData.do) | 2025-08-14 | 지상·지하 구분과 높이 추정 |
| [역사 승강장 안전문 설치정보](https://www.data.go.kr/data/15071253/fileData.do) | 2026-01-01 | 승강장 안전문 표현 |

서울 열린데이터광장의 [역간 거리와 소요 시간](https://data.seoul.go.kr/dataList/OA-12034/F/1/datasetView.do) 및 [열차운행시각표](https://data.seoul.go.kr/dataList/OA-22522/F/1/datasetView.do)도 자료 대조에 참고했습니다.

## 지도와 지형

- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). 대한민국 추출본은 [Geofabrik](https://download.geofabrik.de/asia/south-korea.html)에서 받았습니다. 저장한 데이터의 기준 시각은 2026년 12월 12일 21시 21분 21초 UTC입니다.
- OpenStreetMap에서 가져온 선로, 도로, 수변, 건물 윤곽과 그 파생 데이터베이스는 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)으로 제공합니다. 가공 자료는 [본선과 지선](drive/data/network.json), [강변 구간](drive/data/route.json), [지도](drive/data/streets.json), [도시](drive/data/city.json), [주변 권역](drive/data/districts.json)에서 내려받을 수 있습니다. 이 저작자 표시와 데이터베이스 라이선스를 유지해 주세요.
- 국토교통부 [브이월드](https://www.vworld.kr/dev/v4dv_2ddataguide2_s002.do?svcIde=spbd&apiVer=2)와 행정안전부 [도로명주소 건물 자료](https://www.data.go.kr/data/15050424/fileData.do)를 건물 배치와 층수 추정에 사용했습니다. 게임용으로 가공한 건물은 실제 높이와 다를 수 있습니다.
- 지형은 [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/)을 사용했습니다. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA&#59; all rights reserved.

## 모델, 이미지, 소리

| 제작 도구 또는 출처 | 게임에 사용한 결과 |
| --- | --- |
| Blender와 자체 메시 변환 도구 | 운전실, 차량과 객실, 텍스처와 웹용 바이너리 |
| [Tripo Studio](https://www.tripo3d.ai/terms) | 승객 원형 5종의 Smart Mesh와 Smart UV. ORVO로 일부 재질을 보정하고 손가락까지 리깅해 15가지 옷차림과 승하차 동작 적용 |
| [Poly Haven](https://polyhaven.com/license) | [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky), [Gravel Stones](https://polyhaven.com/a/gravel_stones) · CC0 |
| [ambientCG](https://ambientcg.com/index.php) | [Concrete046](https://ambientcg.com/view?id=Concrete046), [Metal032](https://ambientcg.com/view?id=Metal032) · CC0 |
| OpenAI ImageGen | 승객 디자인 시안, 로딩 화면, 노선별 결과 이미지와 앨범 재킷 |
| OpenAI Sound | [일반역 알림음과 환승 음악](drive/data/chimes.mp3), 관제 무전용 한국어 합성 음성과 송수신 효과음 |
| [Gemini 음악 생성](https://support.google.com/gemini/answer/16901237?hl=ko) | [겨울 연주곡 10곡](drive/data/music.json). 첫 곡은 영상에도 사용 |
| [Fish Audio](https://fish.audio/) | 한국어 역 안내, 환승 안내와 문 닫힘 방송에 하윤 음성을 사용하고 짧은 잔향을 적용 |
| [Supertone Supertonic 3](https://huggingface.co/Supertone/supertonic-3) | 영어 F1, 일본어 F2와 중국어 문장에 들어가는 한국어 역명 F4 |
| [MyShell MeloTTS](https://github.com/myshell-ai/MeloTTS) · [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) | 중국어 표준어 안내 문구 합성 |
| Web Audio API | 주행 · 교행 · 제동 · 출입문 · 와이퍼 · 차내 스피커 음색과 공간 잔향 |

옥자님의 제안으로 일반역과 환승역의 시작음을 구분했습니다. 방송 순서는 [서울교통공사의 2호선 차내 안내 예시](https://clik.nanet.go.kr/clikr-collection/policyinfo/77/313/2024/CLIKC1135562658683374_attach_2.pdf)를 참고했습니다. 환승 음악은 [국립국악원의 〈풍년〉 음반 기록](https://archive.gugak.go.kr/portal/detail/searchAudioAiDetail?clipid=A032508&recording_type_code=A&system_id=AI)의 악기 편성을 참고해 게임용으로 새로 작곡했습니다. 피아노와 가야금 선율에 장구 장단을 더하고, 차내 스피커로 들리는 듯한 잔향을 입혔습니다. 제작 과정에서 [Bidrum](https://github.com/cau-overchaos/bidrum)과 [GayageumSynth](https://github.com/dhilowitz/GayageumSynth)를 사용했습니다. 게임에는 완성된 음원만 포함됩니다.

[안내방송 54개](assets/drive/speech/announcements.json)는 게임 대본에 맞춘 AI 합성 음성입니다. 역 안내에는 [서울교통공사 자료](https://clik.nanet.go.kr/clikr-collection/policyinfo/77/313/2023/CLIKC8487156603228457_attach_1.pdf)를 참고했습니다. 게임은 24 kHz 모노 MP3를 재생합니다. 빌드 과정에서 파일의 SHA-256과 [언어별 재생 시점](drive/data/pa-cuts.json)을 확인합니다. [방송 검증 도구](scripts/verify-pa.py)와 [Supertonic 모델 이용 조건](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE)을 참고하세요. 모델 가중치나 API 키 없이 게임을 실행할 수 있습니다.

## 겨울 주행 편의 화면과 소리

[겨울 저녁, 서울을 달리다](https://freeboxwork.github.io/seoul-line-2/trailer.html?v=firstsnow)는 PC판에서 촬영한 주행 장면을 Remotion 4.0.549로 편집한 영상입니다. 타이틀의 손글씨와 엔딩 · 포스터의 한강 원화는 내장 ImageGen으로 만들었습니다. 안내 문구에는 고운바탕과 Noto Sans KR을 사용했습니다.

기존 소개 영상의 한국어 방송은 촬영 당시 [Fish Audio](https://fish.audio/ko/m/ea3a7261951c41938acc73b085f86114/)에서 합성했습니다. 현재 게임의 방송은 위에 적은 새 음성으로 교체했습니다. 성우 본인의 게임 녹음이나 교통기관의 공식 방송은 포함하지 않습니다.

## 서체와 라이브러리

- [Noto Sans CJK KR](https://github.com/notofonts/noto-cjk)에서 게임에 쓰는 문자만 추출한 RailKR 서체를 사용합니다. [SIL Open Font License 1.1](assets/OFL.txt)을 포함합니다.
- 행렬과 벡터 계산은 [gl-matrix](https://github.com/toji/gl-matrix)를 사용합니다. [MIT 라이선스](assets/gl-matrix-LICENSE.md)를 포함합니다.
- 빌드는 esbuild, 브라우저 검증은 Playwright Core, 영상 인코딩은 FFmpeg와 H.264 · AAC를 사용했습니다.

게임 고유의 코드와 에셋에는 [서울 2호선 라이선스](LICENSE.md)가 적용됩니다. 별도 라이선스가 있는 데이터와 자료는 위에 명시한 각 출처의 조건을 따릅니다.
