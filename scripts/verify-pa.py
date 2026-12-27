"""Validate the finished on-board announcements and playback cues offline."""
from pathlib import Path
import hashlib, json

BASE = Path(__file__).resolve().parents[1]
RATE = 24000
STYLE = {"ko": "Hayoon", "en": "F1", "ja": "F2"}
ZH_NAMES = "F4"  # Keep the station-name recording in the Mandarin segment.
# Scenario selection, not a claim about every trainset in the real fleet.
MAJOR = {201, 202, 205, 216, 219, 222, 239, 241}
KOLINES = {str(i): s+" 호선" for i, s in enumerate("일이삼사오육칠팔구", 1)}
KOLINES.update({"성수지선": "성수 지선", "신정지선": "신정 지선", "신림": "신림선",
    "경의중앙": "경의 중앙선", "수인분당": "수인 분당선", "신분당": "신분당선",
    "우이신설": "우이 신설선", "공항": "공항 철도", "순환": "이 호선 순환선"})
ENLINES = {str(i): "Line "+str(i) for i in range(1,10)}
ENLINES.update({"성수지선":"the Seongsu branch", "신정지선":"the Sinjeong branch",
    "신림":"the Sillim Line", "경의중앙":"the Gyeongui Jungang Line",
    "수인분당":"the Suin Bundang Line", "신분당":"the Shin Bundang Line",
    "우이신설":"the Ui Sinseol Line", "공항":"the Airport Railroad", "순환":"the circle line"})
JA = dict(enumerate((
    "シチョン ウルチロイプク ウルチロサムガ ウルチロサガ トンデムンヨクサムナゴンウォン シンダン サンワンシムニ ワンシムニ ハニャンデ トゥクソム "
    "ソンス コンデイプク クイ カンビョン チャムシルナル チャムシル チャムシルセネ チョンハブンドンジャン サムソン ソンヌン "
    "ヨクサム カンナム キョデ ソチョ パンベ サダン ナクソンデ ソウルデイプク ポンチョン シルリム "
    "シンデバン クロデジタルダンジ テリム シンドリム ムンレ ヨンドゥンポグチョン タンサン ハプチョン ホンデイプク シンチョン イデ アヒョン チュンジョンノ").split(),201))
JA.update(enumerate("ヨンダプ シンダプ ヨンドゥ シンソルドン".split(),2111))
JA.update(enumerate("トリムチョン ヤンチョングチョン シンジョンネゴリ カチサン".split(),2341))
EN = {202:"Euljiro il ga",203:"Euljiro sam ga",204:"Euljiro sa ga",
      212:"Konkuk University",223:"Seoul National University of Education",
      228:"Seoul National University",239:"Hongik University",241:"Ewha Womans University",
      209:"Hanyang University"}
def read(p):
    return json.loads(p.read_text(encoding="utf-8"))

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def scripts():
    catalog = {}
    for route in read(BASE/"drive/data/network.json")["services"]:
        for stop in route["stations"][1:]:
            number=stop["id"]
            key=str(stop.get("pa") or number)
            last=key.endswith("end") or number in (2114,2344)
            name=stop["name"].replace("3가","삼가").replace("4가","사가")
            side="왼쪽" if stop.get("side")==-1 else "오른쪽"
            end="이 열차의 종착역인 " if last else ""
            korean=f"이번 역은, {end}{name}, {name}역입니다. 내리실 문은, {side}입니다."
            lines=[i for i in stop.get("transfer","").split("·") if i]
            lines={"211end":["순환"],"234end":["1","순환"]}.get(key,lines)
            transfer=""
            if lines:
                labels=", ".join(KOLINES[i] for i in lines)
                particle="로" if labels.endswith("철도") else "으로"
                transfer=f"{labels}{particle} 갈아타실 고객께서는, 이번 역에서 내리시기 바랍니다."
            station=EN.get(number,stop["en"]).replace("&","and")
            door="left" if side=="왼쪽" else "right"
            english=("The last stop is " if last else "This stop is ")+station+"."
            english+=f" The doors are on your {door}."
            if lines:
                names=[ENLINES[i] for i in lines]
                english+=" You can transfer to "+(", ".join(names[:-1])+" and " if len(names)>1 else "")+names[-1]+"."
            zh="前方到站是本次列车的终点站，" if last else "前方到站是，"
            japanese="まもなく、"+("終点、" if last else "")+JA[number]+"駅です。"
            item=dict(station=stop["name"],side=side,speech=korean,transfer=transfer,english=english,
                      chinese=zh+name+"。",japanese=japanese,major=last or number in MAJOR)
            assert catalog.setdefault(key,item)==item,key
    catalog["close"]=dict(speech="출입문 닫습니다.",transfer="")
    assert len(catalog)==54
    return catalog

def check(root=BASE):
    meta=read(root/"assets/drive/speech/announcements.json")
    assert meta["voices"]==STYLE and meta["aiGenerated"] and meta["sampleRate"]==RATE
    data=root/"drive/data"
    cuts=read(data/"pa-cuts.json")
    records=meta["clips"]
    prompts=scripts()
    assert set(prompts)==set(records)==set(cuts)|{"close"} and "close" not in cuts
    for key,item in prompts.items():
        clip=records[key]
        raw=(data/f"pa{key}.mp3").read_bytes()
        assert all(clip[k]==v for k,v in item.items()),key
        assert clip["sha256"]==sha(raw) and len(raw)==clip["bytes"],key
        if key=="close":
            assert .7<clip["seconds"]<1.57
            continue
        cue=cuts[key]
        assert cue==clip["cues"] and cue["major"]==item["major"]
        assert 2.5<cue["short"]<=cue["ko"]<cue["en"]<cue["zh"]<clip["seconds"]<50,key
        assert bool(item["transfer"])==(cue["short"]<cue["ko"]),key
    print("Verified",len(records),"announcements,",sum(c["major"] for c in cuts.values()),"four-language calls by default")

if __name__ == "__main__":
    check()
