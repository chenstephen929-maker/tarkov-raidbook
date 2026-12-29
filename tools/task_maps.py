"""从本地任务快照生成各地图的追踪清单，无须联网。"""
from collections import Counter
import json
from pathlib import Path
from tempfile import NamedTemporaryFile


PUBLIC = Path(__file__).resolve().parents[1] / "public"
DATA = PUBLIC / "data"


def read_json(path):
    return json.loads(path.read_text("utf-8"))


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")


def save_atomic(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(data)
    try:
        Path(tmp.name).replace(path)
    finally:
        Path(tmp.name).unlink(missing_ok=True)


def map_ids(atlas):
    return [v["id"] for m in atlas for v in (m, *m["variants"])]


def build_indexes(tasks, atlas):
    """Keep every original point, including duplicates. Deduplication belongs to display."""
    indexes = {mid: {"map": mid, "tasks": []} for mid in map_ids(atlas)}
    catalog = {}
    for task in tasks:
        tid = task["id"]
        if tid in catalog or not tid or not task["name"]:
            raise ValueError(f"任务编号重复或资料不完整 {tid}")
        groups = {}
        section = ""
        for step, obj in enumerate(task["objectives"]):
            if obj["type"] == "section":
                section = obj["text"]
                continue
            points = obj["points"]
            places = dict.fromkeys([p["map"] for p in points] + obj["mapIds"])
            for mid in places:
                row = {"step": step, "text": obj["text"], "optional": obj["optional"],
                       "points": [p for p in points if p["map"] == mid]}
                if section:
                    row["section"] = section
                for key in ("items", "keyOptions", "fir"):
                    if obj.get(key):
                        row[key] = obj[key]
                for key in ("count", "itemOptions"):
                    if obj.get(key, 0) > 1:
                        row[key] = obj[key]
                groups.setdefault(mid, []).append(row)
        # A task-level map is only a hint. Never attach an unlocated hand-in to it.
        if not groups:
            groups = {mid: [] for mid in task["mapIds"]}
        # The source also rolls step-specific keys into task.keys. Do not show
        # another map's keys (or a completed step's keys) as general supplies.
        assigned = {key["id"] for o in task["objectives"]
                    for group in o.get("keyOptions", []) for key in group}
        general_keys = [key for key in task.get("keys", []) if key["id"] not in assigned]
        for mid, objectives in groups.items():
            if mid not in indexes:
                raise ValueError(f"任务 {tid} 的地图未收录 {mid}")
            entry = {"id": tid, "name": task["name"], "objectives": objectives}
            if general_keys:
                entry["keys"] = general_keys
            if task.get("fail"):
                entry["fail"] = task["fail"]
            indexes[mid]["tasks"].append(entry)
        catalog[tid] = {"name": task["name"], "maps": list(groups)}
    # Only needed when opening the complete tracking list without the full task library.
    return {**indexes, "catalog": catalog}


def prepare_indexes(trade, data_dir=DATA):
    story = data_dir / "story.json"
    tasks = read_json(story if story.exists() else DATA / "story.json") + trade
    indexes = build_indexes(tasks, read_json(PUBLIC / "maps/maps.json"))
    return {data_dir / "task-maps" / f"{name}.json": encode(data) for name, data in indexes.items()}


def write_indexes(files):
    for path, data in files.items():
        if not path.is_file() or path.read_bytes() != data:
            save_atomic(path, data)


def verify_indexes(story, trade, atlas, data_dir=DATA):
    """Check completeness against the source as well as reproducibility of each file."""
    tasks = story + trade
    source = {t["id"]: t for t in tasks}
    expected = build_indexes(tasks, atlas)
    seen = Counter()
    steps = set()
    hints = set()
    for mid, index in expected.items():
        path = data_dir / "task-maps" / f"{mid}.json"
        actual = read_json(path)
        assert actual == index, f"{path} 已过期，请执行 python3 tools/task_maps.py"
        if mid == "catalog":
            continue
        for t in actual["tasks"]:
            tid = t["id"]
            if not t["objectives"]:
                hints.add((tid, mid))
            for row in t["objectives"]:
                step = row["step"]
                obj = source[tid]["objectives"][step]
                assert obj["type"] != "section" and obj["text"] == row["text"]
                assert obj["optional"] == row["optional"]
                assert (tid, step, mid) not in steps
                steps.add((tid, step, mid))
                for p in row["points"]:
                    assert p["map"] == mid
                    seen[tid, step, encode(p)] += 1
    original = Counter()
    for task in tasks:
        tid = task["id"]
        maps = set()
        for i, obj in enumerate(task["objectives"]):
            if obj["type"] == "section":
                continue
            places = set(obj["mapIds"]) | {p["map"] for p in obj["points"]}
            maps.update(places)
            for mid in places:
                steps.remove((tid, i, mid))
            for p in obj["points"]:
                original[tid, i, encode(p)] += 1
        if not maps:
            maps = set(task["mapIds"])
            for mid in maps:
                hints.remove((tid, mid))
        assert maps == set(expected["catalog"][tid]["maps"])
    assert not steps and not hints and seen == original, "任务步骤或坐标与原始资料不符"
    located = sum(any(o["points"] for o in t["objectives"]) for t in trade)
    loose = sum(not expected["catalog"][t["id"]]["maps"] for t in trade)
    print(f"OK: {len(expected)-1} task maps, {seen.total()} source positions. "
          f"Trader tasks: {located} located, {len(trade)-located-loose} map only, {loose} unassigned.")


if __name__ == "__main__":
    files = prepare_indexes(read_json(DATA / "tasks.json")["tasks"])
    write_indexes(files)
    print(f"已生成 {len(files)-1} 份地图任务索引和追踪目录。")
