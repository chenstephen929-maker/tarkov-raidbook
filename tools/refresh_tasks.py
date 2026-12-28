#!/usr/bin/env python3
"""Build a Chinese/English offline trader-task index from Tarkov.dev's JSON API.
Python 3.9+. Run with --offline to rebuild using previously downloaded raw/ files.
"""
import argparse, gzip, json, math, os, re, tempfile, time, urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
BASE = "https://json.tarkov.dev/regular/"
SOURCES = [k + suffix for k in ("tasks", "items", "maps", "traders")
           for suffix in ("", "_zh", "_en")]
TRADERS = {
    "prapor": "普拉波尔", "therapist": "治疗师", "skier": "滑雪者",
    "peacekeeper": "维和商", "mechanic": "机械师", "ragman": "服装商",
    "jaeger": "猎人", "lightkeeper": "灯塔看守人", "ref": "竞技场裁判",
    "btr-driver": "BTR 司机", "fence": "黑商",
}
MAPS = {"ground-zero-tutorial": "中心区教程", "end-of-the-line": "终点站", "the-lab-dark": "实验室（黑暗）"}
ATTRS = {"ergonomics": "人机工效", "recoil": "总后坐力", "weight": "重量",
         "durability": "耐久", "width": "宽度", "height": "高度",
         "effectiveDistance": "有效射程", "magazineCapacity": "弹匣容量",
         "muzzleVelocity": "初速", "accuracy": "精度"}
UNITS = {"weight": " kg", "effectiveDistance": " 米", "width": " 格", "height": " 格"}
SYMBOL = {">=": "≥", "<=": "≤", "==": "="}
STATUS = {"active": "进行中", "complete": "已完成", "failed": "已失败"}

# Use these only where the Chinese source still contains English.
ZH_FALLBACK = {
    "6a763e19bd8de85aeadb9ae9": "穿着 Kirasa-N 或 NFM THOR CRV 防弹衣，通过灯塔的装甲列车撤离",
    "6a763f75f576e81b8e6b8f67": "在灯塔走私者火车站台安装第一台无线摄像头",
    "6a763f7f1ededcaf200ca692": "在灯塔走私者火车站台安装第二台无线摄像头",
    "6a763f8ad239ab959b01b406": "在灯塔通往森林的转移点安装第三台无线摄像头",
    "6a7644d7cd5859d2bae67b94": "用 MS2000 标记灯塔废弃海岛村的第一处游荡者藏匿点",
    "6a7644e7e4bd2d87892d3cfb": "用 MS2000 标记灯塔废弃海岛村的第二处游荡者藏匿点",
    "6a7644f49281c8eb4d773659": "用 MS2000 标记灯塔岩洞的游荡者藏匿点",
    "683db86c1090d855fb0f2c23": "找到 6-STEN-140-M 军用电池",
    "5ae448bf86f7744d733e55ee name": "让 ULTRA 再次伟大",
    **{k: "任务进行期间，不要在灯塔击杀游荡者或三人组（The Goons）" for k in (
        "6a82cd4e1b6419afe449763a", "6a8467a29862ad5aa577d78a", "6a8467953e97ee5e84f9d7fe")},
}
ROUTES = {
    "first-in-line": "从中心区 Skyside 大楼旁的 EMERCOM 医疗站切入，进入帐篷区确认探索目标已勾选。顺路检查医疗包与担架。",
    "shooting-cans": "在 Empire 二层靠窗处找机枪，再到 Capital Insight 二层找榴弹发射器。靠近各自的炮位，看到任务提示后再走。",
    "burning-rubber": "进局前带足卢布。先确认警方封锁线的车还在，按现场报价支付，并在倒计时结束时留在撤离范围内。",
    "saving-the-mole": "从 TerraGroup 停车场进大厅，在标志后方的科学家身上找钥匙。上二楼开 4 号办公室，检查电脑桌面和右侧架子。",
    "background-check": "先搜海关三层宿舍 205 室的蓝夹克拿机械钥匙。去建筑工地打开橙色油罐车驾驶室，在驾驶座前的地板找怀表。",
    "delivery-from-the-past": "先到海关大红仓的主管办公室取件并撤离。进入工厂前确认包裹仍在随身任务栏，再去 3 号门旁的二楼铁皮休息室藏匿。",
    "introduction": "以森林的坠机残骸为地标，搜索附近架高的木制狩猎台。低头检查平台下方，拿到信件后再离开。",
    "shortage": "优先查医疗站的医疗包与散落补给，撤离后把带战局标记的 Salewa 留给治疗师。寻找和上交可以使用同一批急救包。",
    "operation-aquarius": "前往海关两层宿舍 206 室，进门确认找到水源的提示。交付用的饮用水可另外收集。",
    "pharmacist": "重点搜海关两层宿舍 114 室。拿到装有设备的手提箱后再撤离，找到急救员的车属于可选目标。",
    "debut": "可与中心区新手任务一起完成。这个目标限定为 Scav，别把其他阵营的击杀算进去。",
    "search-mission": "把失踪车队与 USEC 营地作为两个独立检查点，分别核对探索提示。进营地优先沿已有道路走，留意外围雷区。",
    "the-guide": "每组二选一，先跑你最难稳定撤离的一组。每局结束看结算状态，避免把匆忙逃离当作幸存。",
    "collector": "按清单逐一比对仓库中的收藏品，先交已有的稀有物，缺哪件再针对性搜索。",
    "sanitary-standards": "把上交用和藏匿用的气体分析仪分开保管，留一台随身带进日间工厂的医学实验室。",
    "the-extortionist": "先在海关信使尸体处找钥匙，再去上锁的小屋检查地面藏匿物。若已有钥匙，可直接优先找货。",
}

FAIL_HINTS = {
    "the-survivalist-path-tough-guy": "在森林的目标战局使用受限医疗物品会导致失败。",
    "to-great-heights-part-4-pvp-zone": "存在额外失败条件，数据源未标明区域。开始前核对竞技场任务面板。",
    "create-a-distraction-part-2-pvp-zone": "在塔科夫街区击中 Kaban 或 Kollontay 会触发失败。",
    "bullshit": "在灯塔击杀游荡者或三人组成员会触发失败。",
    "a-difficult-choice": "在海岸线击杀 Sanitar 会触发失败。",
    "friend-among-strangers": "本任务期间避免击杀 Scav 或相关阵营成员。",
    "small-business-part-2": "只处理保镖，击杀任务指定范围内的首领会触发失败。",
    "hot-wheels": "任务另有标记器相关的失败判定，请按游戏内时限及时完成。",
}

def unique(values):
    return list(dict.fromkeys(v for v in values if v))

def clean(text):
    return re.sub(r"\s+", " ", str(text or "")).strip()

def cmpstr(op):
    return SYMBOL.get(op, op)

def duration(sec):
    return f"{sec // 3600} 小时" if sec % 3600 == 0 else f"{sec / 60:g} 分钟"

def download(name):
    req = urllib.request.Request(BASE + name, headers={
        "Accept": "application/json", "Accept-Encoding": "gzip", "User-Agent": "EFT-local-quest-index/1.0"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=45) as response:
                raw = response.read()
                if response.headers.get("Content-Encoding") == "gzip":
                    raw = gzip.decompress(raw)
            if not json.loads(raw).get("data"):
                raise ValueError("empty feed: " + name)
            return name, raw
        except (OSError, ValueError):
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)

def save_atomic(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(data)
    try:
        os.replace(tmp.name, path)
    finally:
        Path(tmp.name).unlink(missing_ok=True)

class Catalog:
    def __init__(self, raw):
        d = {key: json.loads(value)["data"] for key, value in raw.items()}
        self.tasks = d["tasks"]["tasks"]
        self.maps = d["maps"]["maps"]
        self.traders = d["traders"]
        self.items = {**d["items"]["items"], **d["items"]["itemCategories"], **d["tasks"]["questItems"]}
        self.en = {k: v for key in SOURCES if key.endswith("_en") for k, v in d[key].items()}
        self.zh = {k: v for key in SOURCES if key.endswith("_zh") for k, v in d[key].items()}
        self.prestige = {p["id"]: self.name(p["name"]) for p in d["tasks"]["prestige"]}

    def name(self, key):
        value = self.zh.get(key)
        if not value or value == self.en.get(key):
            value = ZH_FALLBACK.get(key) or value or self.en.get(key)
        return clean(value)

    def trader(self, key):
        row = self.traders[key]
        return TRADERS.get(row["normalizedName"]) or self.name(row["name"])

    def item(self, key):
        row = self.items.get(key) or {}
        return {"id": key, "name": self.name(row.get("name", key + " Name")) or "未命名物品"}

    def map_fields(self, ids):
        rows = [self.maps[key] for key in unique(ids) if key in self.maps]
        return {"maps": [MAPS.get(r["normalizedName"]) or self.name(r["name"]) for r in rows],
                "mapIds": [r["normalizedName"] for r in rows]}

    def objective(self, o):
        locations = []
        for zone in o.get("zones", []):
            if zone.get("position"):
                locations.append((zone["map"], zone["position"], "zone"))
        for group in o.get("possibleLocations", []):
            for point in group.get("positions", []):
                locations.append((group["map"], point, "spawn"))
        points = []
        for mid, p, kind in locations:
            if mid in self.maps and all(math.isfinite(p.get(k, math.nan)) for k in "xyz"):
                points.append({"map": self.maps[mid]["normalizedName"], "kind": kind,
                               **{k: round(p[k], 3) for k in "xyz"}})
        ids = unique([*o.get("items", []), *o.get("useAny", []),
                      o.get("markerItem"), o.get("questItem"), o.get("item")])
        # Four "sell any" goals can enumerate several thousand items each.
        # Keep a bounded preview as well as the full count.
        keys = [[self.item(k) for k in group] for group in o.get("requiredKeys", [])]
        key = o["description"]
        text = self.name(key)
        if text in ("上交物品", "上交该物品", "上交物品给商人") and len(ids) == 1:
            text = "上交" + self.item(ids[0])["name"]
        result = {"id": o["id"], "text": text, "en": clean(self.en.get(key)),
                  "type": o["type"], "count": o.get("count") or 1, "optional": bool(o["optional"]),
                  "fir": bool(o.get("foundInRaid")), "points": points,
                  "items": [self.item(i) for i in ids[:120]], "itemOptions": len(ids),
                  **self.map_fields([*o.get("maps", []), *(m for m, _, _ in locations)])}
        if keys:
            result["keyOptions"] = keys
        if o.get("exitName"):
            result["exit"] = self.name(o["exitName"])
        if o.get("task"):
            result["relatedTaskId"] = o["task"]
        if o.get("buildAttributes"):
            result["specs"] = [f"{ATTRS.get(a, a)} {cmpstr(v['compareMethod'])} {v['value']}{UNITS.get(a, '')}"
                               for a, v in o["buildAttributes"].items() if v.get("value")]
            result["parts"] = [self.item(k) for k in o.get("containsAll", []) + o.get("containsCategory", [])]
        return result

    def conditions(self, t):
        ret = []
        for r in t.get("traderRequirements", []):
            label = "忠诚度等级" if r["requirementType"] == "level" else "声望"
            ret.append(f"{self.trader(r['trader'])}{label} {cmpstr(r['compareMethod'])} {r['value']}")
        lo, hi = t.get("availableDelaySecondsMin") or 0, t.get("availableDelaySecondsMax") or 0
        if lo or hi:
            ret.append("满足前置后等待 " + (duration(lo) if lo == hi else duration(lo) + " 至 " + duration(hi)))
        if t.get("requiredPrestige"):
            ret.append("需要 " + self.prestige.get(t["requiredPrestige"], "指定转生等级"))
        for r in t.get("otherRequirements", []):
            if r["type"] == "dialogue":
                ret.append("先与" + "、".join(self.trader(i) for i in r["traders"]) + "对话")
            elif r["type"] == "globalVariable":
                ret.append("另有进度要求，数据源未标明具体名称，请以游戏内解锁状态为准。")
        return unique(ret)

    def fail(self, t):
        hints = []
        for f in t.get("failConditions", []):
            if f["type"] == "taskStatus" and f["task"] in self.tasks:
                name = self.name(self.tasks[f["task"]]["name"])
                hints.append("《" + name + "》变为" + "或".join(STATUS.get(s, s) for s in f["status"]) + "时，本任务失败。")
            elif f["type"] == "extract":
                n = f.get("count") or 1
                hints.append(f"任务期间被击杀、中途离开或失踪累计达到 {n} 次会触发失败。")
            else:
                hints.append(FAIL_HINTS.get(t["normalizedName"], "存在额外失败条件，请先核对游戏内任务面板。"))
        return unique(hints)

    def guide(self, t, objectives, keys):
        hints = []
        route = ROUTES.get(t["normalizedName"])
        if route:
            hints.append(route)
        if keys:
            hints.append("出发前核对相关钥匙或门卡，部分房间有替代入口。" + "、".join(k["name"] for k in keys))
        core = [o for o in objectives if not o["optional"]]
        types = {o["type"] for o in core}
        places = Counter()
        for o in core:
            if o["type"] in ("mark", "plantItem") and len(o["items"]) == 1:
                places[o["items"][0]["name"]] += o["count"]
            if o.get("specs"):
                hints.append("交枪前逐项核对数值，" + "，".join(o["specs"]) + "。")
                if o.get("parts"):
                    hints.append("检查指定配件或类别，" + "、".join(i["name"] for i in o["parts"]) + "。")
            if o.get("exit") and not route:
                hints.append("出发前确认可用撤离点中有“" + o["exit"] + "”。")
        if places:
            hints.append("若想一局完成所有必做布置，备好" +
                         "、".join(f"{k} × {v}" for k, v in places.items()) + "。每处完成后核对任务勾选。")
        if "findQuestItem" in types:
            if any(len([p for p in o["points"] if p["kind"] == "spawn" and p["map"] == m]) > 1
                   for o in core for m in o["mapIds"]):
                hints.append("任务物品有多个可能刷新点。第一处没看到时，继续检查同地图的其他候选点。")
            if "giveQuestItem" in types:
                hints.append("拿到任务物品后优先撤离，回到仓库就交付，避免下局携带时遗失。")
        if any(o["fir"] for o in core):
            hints.append("提交前查看物品的战局标记。市场购买的普通物品不能替代要求在战局中找到的物品。")
        if "shoot" in types:
            for o in t["objectives"]:
                if o["type"] != "shoot" or o["optional"]:
                    continue
                if o.get("timeFromHour") or o.get("timeUntilHour"):
                    hints.append(f"按游戏内时间安排进局，计数时段为 {o.get('timeFromHour', 0):02d}:00 至 {o.get('timeUntilHour', 0):02d}:00。")
                dist = o.get("distance") or {}
                if dist.get("value"):
                    hints.append(f"距离判定为 {cmpstr(dist['compareMethod'])} {dist['value']} 米。首个目标完成后查看计数。")
            if not hints:
                hits = [o for o in core if o["type"] == "shoot"]
                hints.append("先完成一次符合条件的行动并核对进度。" +
                             ("不同目标分别计数，可按清单分配路线。" if len(hits) > 1 else
                              f"该项需要累计 {hits[0]['count']} 次，先核对地图、目标阵营和装备限制。"))
        if "extract" in types and not hints:
            hints.append("先核对撤离方式和结算状态，再规划最后一个行动点。若要求幸存，匆忙逃离无法计入。")
        if not hints:
            if "visit" in types:
                visits = [o for o in core if o["type"] == "visit"]
                hints.append(f"共有 {len(visits)} 个必到检查点。从最近一处进入触发区，确认任务更新后再转场。")
            elif "giveItem" in types or "sellItem" in types:
                hints.append("先在仓库核对物品名称和数量。注意清单中出售与上交走不同的商人界面。")
            else:
                hints.append("先核对“" + core[0]["text"] + "”的完成状态，再返回商人任务页确认进度。" if core else
                             "此任务只列出可选目标，交付前请核对当前商人对话。")
        return unique(hints)

    def task(self, t):
        trader = self.traders[t["trader"]]
        objectives = [self.objective(o) for o in t["objectives"]]
        maps = [t.get("map")] + [m for o in t["objectives"] for m in o.get("maps", [])]
        maps.extend(g.get("map") for o in t["objectives"] for k in ("zones", "possibleLocations") for g in o.get(k, []))
        keys = unique([i for g in t.get("neededKeys", []) for i in g["keys"]] +
                      [i for o in t["objectives"] for group in o.get("requiredKeys", []) for i in group])
        key_list = [self.item(i) for i in keys]
        reward = t["finishRewards"]
        return {"id": t["id"], "slug": t["normalizedName"], "name": self.name(t["name"]),
                "en": clean(self.en.get(t["name"])), "trader": self.trader(t["trader"]),
                "traderEn": self.en.get(trader["name"]), "traderId": trader["normalizedName"],
                "level": t["minPlayerLevel"], "xp": t["experience"], "faction": t["factionName"],
                "kappa": t["kappaRequired"], "lightkeeper": t["lightkeeperRequired"],
                "wiki": t["wikiLink"], "restartable": t["restartable"], **self.map_fields(maps),
                "requires": [{"id": r["task"], "name": self.name(self.tasks[r["task"]]["name"]),
                              "status": r["status"]} for r in t["taskRequirements"]],
                "conditions": self.conditions(t), "fail": self.fail(t), "keys": key_list,
                "objectives": objectives,
                "rewards": [{**self.item(r["item"]), "count": r["count"]} for r in reward["items"]],
                "standing": [{"trader": self.trader(s["trader"]), "value": s["standing"]}
                             for s in reward.get("traderStanding", [])],
                "offers": [{**self.item(a["item"]), "trader": self.trader(a["trader"]), "level": a["level"]}
                           for a in reward.get("offerUnlock", [])],
                "guide": self.guide(t, objectives, key_list)}

def build(raw, fetched_at):
    catalog = Catalog(raw)
    tasks = [catalog.task(t) for t in catalog.tasks.values()]
    objectives = [o for t in tasks for o in t["objectives"]]
    if len(tasks) < 400 or any(not t["name"] or not t["en"] or not t["objectives"] or not t["guide"] for t in tasks):
        raise ValueError("Data incomplete. Existing output left intact.")
    if any(not o["text"] or not o["en"] for o in objectives):
        raise ValueError("Incomplete objective localization. Existing output left intact.")
    meta = {"source": "Tarkov.dev", "url": BASE + "tasks", "mode": "regular",
            "updated": fetched_at, "tasks": len(tasks), "objectives": len(objectives),
            "withPoints": sum(bool(o["points"]) for o in objectives),
            "points": sum(len(o["points"]) for o in objectives),
            "requires": sum(len(t["requires"]) for t in tasks),
            "notes": "常规商人任务。0 表示未列最低等级。区域中心和候选刷新点使用游戏世界坐标，部分解锁进度未命名。"}
    return {"meta": meta, "tasks": tasks}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true", help="Reuse existing raw data.")
    parser.add_argument("--cache", type=Path, default=HERE / "raw")
    parser.add_argument("--output", type=Path, default=HERE / "tasks.json")
    args = parser.parse_args()
    files = {key: args.cache / (key + ".json") for key in SOURCES}
    if args.offline:
        raw = {k: p.read_bytes() for k, p in files.items()}
        dt = datetime.fromtimestamp(files["tasks"].stat().st_mtime, timezone.utc)
    else:
        with ThreadPoolExecutor(max_workers=4) as pool:
            raw = dict(pool.map(download, SOURCES))
        dt = datetime.now(timezone.utc)
    data = build(raw, dt.isoformat(timespec="seconds").replace("+00:00", "Z"))
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")
    if not args.offline:
        for key, path in files.items():
            save_atomic(path, raw[key])
    save_atomic(args.output, payload)
    print(json.dumps(data["meta"], ensure_ascii=True), len(payload), "bytes")

if __name__ == "__main__":
    main()
