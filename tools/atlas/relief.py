"""从已调色的 SVG 导出立体视图的轮廓和三角形。生成步骤可选，见 BUILD.md。"""
from collections import defaultdict
import hashlib
import json
import math
from pathlib import Path
import xml.etree.ElementTree as ET

import shapely as geo
import svgelements as svg


MAPS = Path(__file__).resolve().parents[2] / "public" / "maps"


def material(groups, shape, scene):
    """只选原图实际绘制的图层。使用组名识别特殊室内图。"""
    ids = [g.id or "" for g in groups]
    classes = set(" ".join(g.values.get("class", "") for g in groups).split())
    if scene == "the-lab":
        if "Rooms" in ids and shape.values.get("fill") in ("black", "#000"):
            return "wall"
        return None
    if "wall" in classes or "Wall-b" in ids:
        return "wall"
    if any(name.startswith("Obstacles") for name in ids):
        return "crate"
    if "Powerline_Towers" in ids:
        return "tower"
    if "building" in classes:
        if scene == "factory":
            return "crate"
        if any(name.startswith("Structure") for name in ids):
            return "slab"
        return "building"
    if "floor" in classes:
        if "locked" in classes:
            return "locked"
        return "slab" if scene in ("factory", "interchange") else "floor"
    for key in ("stairs", "trees", "rock", "fence", "structure"):
        if key in classes:
            return key
    return None


def features(group, scene, parents=()):
    for child in group:
        if isinstance(child, (svg.Group, svg.Use)):
            # 上层或地下图中的淡化地面只作参照，不能重复建模。
            if child.values.get("opacity") not in ("0.16", "0.32"):
                yield from features(child, scene, (*parents, child))
        elif isinstance(child, svg.Shape):
            kind = material(parents, child, scene)
            if kind:
                yield kind, child


def paths(shape, tolerance):
    """把 SVG 曲线离散为短线段，保留各子路径的边界。"""
    for sub in svg.Path(shape).as_subpaths():
        points = []
        for segment in sub:
            if isinstance(segment, (svg.Move, svg.Line, svg.Close)):
                points.append(tuple(segment.end))
            else:
                # 只用于选择采样步长，无需对每条短曲线计算精确弧长。
                samples = [segment.point(t / 4) for t in range(5)]
                length = sum(abs(b - a) for a, b in zip(samples, samples[1:]))
                steps = max(3, min(96, math.ceil(length / (tolerance * 5))))
                points.extend(tuple(segment.point(i / steps)) for i in range(1, steps + 1))
        if len(points) >= 2:
            yield geo.LineString(points)


def pieces(shape, kind, unit, bounds):
    tol = unit * (0.12 if kind in ("trees", "rock") else 0.025)
    lines = list(paths(shape, tol))
    if not lines:
        return
    if kind == "fence" or shape.values.get("fill") == "none":
        if kind not in ("wall", "fence"):
            return
        width = 0.15 * unit if kind == "fence" else float(shape.stroke_width) / 2
        geometry = geo.MultiLineString(lines).buffer(width, cap_style="flat", join_style="mitre")
    else:
        # 闭合复合路径，保留庭院、门洞和楼梯井。
        rings = [geo.LineString([*line.coords, line.coords[0]]) for line in lines if len(line.coords) >= 3]
        geometry = geo.build_area(geo.union_all(rings))
    geometry = geo.set_precision(geometry.simplify(tol).intersection(bounds), 0.01)
    for polygon in geo.get_parts(geometry):
        if polygon.area > 0.005 * unit ** 2:
            yield geo.orient_polygons(polygon)


def encode(poly):
    # 共用同一组顶点生成顶面和侧墙，坐标单位为 SVG viewBox 的百分之一。
    vertices = {}
    def index(point):
        key = tuple(round(value * 100) for value in point)
        return vertices.setdefault(key, len(vertices))
    rings = [[index(p) for p in list(r.coords)[:-1]] for r in [poly.exterior, *poly.interiors]]
    triangles = [index(p) for t in geo.constrained_delaunay_triangles(poly).geoms
                 for p in list(t.exterior.coords)[:3]]
    return [[v for point in vertices for v in point], rings, triangles]


def layer_data(scene, layer):
    source = MAPS.parent / layer["image"].split("?")[0]
    body = source.read_bytes()
    data = {"svg": hashlib.sha256(body).hexdigest()[:12]}
    if scene.get("schematic"):
        # 原图的网格透明度就是点位聚集程度，无房间和地形信息。
        cells = ET.fromstring(body).findall('./{*}rect[@fill="#467972"]')
        data["cellSize"] = int(cells[0].get("width"))
        data["cells"] = [[int(c.get("x")), int(c.get("y")), round(float(c.get("opacity")) * 100)]
                         for c in cells]
    else:
        parts = defaultdict(list)
        unit = max(scene["width"], scene["height"]) / 900
        bounds = geo.box(0, 0, scene["width"], scene["height"])
        for kind, shape in features(svg.SVG.parse(str(source)), scene["id"]):
            for p in pieces(shape, kind, unit, bounds):
                parts[kind].append(encode(p))
        assert parts, source
        data["parts"] = parts
    return data


def main():
    output = MAPS / "relief"
    output.mkdir(exist_ok=True)
    for scene in json.loads((MAPS / "maps.json").read_text(encoding="utf-8")):
        data = {"id": scene["id"], "layers": [layer_data(scene, f) for f in scene["floors"]]}
        path = output / (scene["id"] + ".json")
        path.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
        print(path.name, path.stat().st_size)


if __name__ == "__main__":
    main()
