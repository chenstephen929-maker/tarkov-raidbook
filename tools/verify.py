"""Validate the static files, references and coordinates without network access."""
from hashlib import sha256
from pathlib import Path
import json, math, re, xml.etree.ElementTree as ET
from task_maps import verify_indexes
p=Path(__file__).resolve().parents[1]/'public'
def get(name): return json.loads((p/name).read_text(encoding='utf8'))
for name in ('index.html','app.js','style.css','tracking.js','tracking.css','brand.svg','contour.svg','maps/SOURCES.md'):assert (p/name).stat().st_size>100
def asset(url, expected):
    path, _, version = url.partition('?v=')
    assert path == expected, (url, expected)
    body = (p / path).read_bytes()
    assert version == sha256(body).hexdigest()[:12], f'资源版本不匹配，请运行 tools/atlas/pack.py: {path}'
    return body

atlas = get('maps/maps.json')
maps = {}
game_ids = set()
svg_paths = set()
marker_count = 0
for m in atlas:
    assert re.fullmatch('[a-z0-9-]+', m['id'])
    assert m['width'] > 0 and m['height'] > 0 and len(m['transform']) == 6
    assert all(math.isfinite(n) for n in m['transform'])
    assert m['image'] == m['floors'][0]['image']
    thumb = asset(m['thumbnail'], f"maps/thumbs/{m['id']}.webp")
    assert thumb[:4] == b'RIFF' and thumb[8:12] == b'WEBP'
    assert int.from_bytes(thumb[4:8], 'little') + 8 == len(thumb)
    if thumb[12:16] == b'VP8X':
        assert int.from_bytes(thumb[24:27], 'little') + 1 <= 288
        assert int.from_bytes(thumb[27:30], 'little') + 1 <= 160
    for i, f in enumerate(m['floors']):
        path = 'maps/' + m['id'] + (f'-{i}' if i else '') + '.svg'
        root = ET.fromstring(asset(f['image'], path))
        assert root.tag == '{http://www.w3.org/2000/svg}svg' and f['name']
        width, height = map(float, root.get('viewBox').split()[2:])
        # 示意图 viewBox 保留三位小数，目录保留两位。
        tolerance = 0.005 if m['schematic'] else 0
        assert math.isclose(width, m['width'], abs_tol=tolerance), path
        assert math.isclose(height, m['height'], abs_tol=tolerance), path
        svg_paths.add(p / path)
    for v in [m, *m['variants']]:
        key = v['id']
        if v is not m:
            assert not {'image', 'thumbnail', 'floors', 'transform'}.intersection(v), key
        assert re.fullmatch('[a-z0-9-]+', key) and key not in maps and 'markers' not in v
        assert v['name'] and v['gameId'] and v['gameId'] not in game_ids
        game_ids.add(v['gameId'])
        maps[key] = m
        data = json.loads(asset(v['markersFile'], f'maps/markers/{key}.json'))
        assert data['id'] == key
        markers = data['markers']
        assert len({q['id'] for q in markers}) == len(markers)
        for q in markers:
            assert q['id'].startswith(key + '-') and q['name']
            assert 0 <= q['x'] <= 100 and 0 <= q['y'] <= 100, q['id']
            assert q['floor'] is None or 0 <= q['floor'] < len(m['floors']), q['id']
        marker_count += len(markers)
assert svg_paths == set((p/'maps').glob('*.svg'))
assert {m['id'] for m in atlas} == {f.stem for f in (p/'maps/thumbs').glob('*.webp')}
assert set(maps) == {f.stem for f in (p/'maps/markers').glob('*.json')}
print(f'OK: {len(atlas)} scenes and previews, {len(svg_paths)} floors, {marker_count} markers.')
story=get('data/story.json')
tasks=get('data/tasks.json')['tasks']
verify_indexes(story,tasks,atlas)
prices=get('data/items.json')['items']
n=0
for t in story+tasks:
 assert t['name'] and t['guide']
 for obj in t['objectives']:
  assert obj['text']
  for pos in obj['points']:
   a,b,c,d,e,f=maps[pos['map']]['transform']
   x=a*pos['x']+b*pos['z']+c
   y=d*pos['x']+e*pos['z']+f
   assert 0<=x<=100 and 0<=y<=100,(t['name'],pos)
   n+=1
for mode in ('pvp','pve'):
 assert sum(bool((x[mode] or {}).get('last')) for x in prices)>300
 assert not any(x[mode] and x[mode]['noFlea'] and x[mode]['last'] for x in prices)
print(f'OK: {len(maps)} maps and variants, {len(story)} chapters, {len(tasks)} trader tasks, {n} positions, {len(prices)} items.')
