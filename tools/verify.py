"""Validate the static files, references and coordinates without network access."""
from pathlib import Path
import json, xml.etree.ElementTree as ET
p=Path(__file__).resolve().parents[1]/'public'
def get(name): return json.loads((p/name).read_text(encoding='utf8'))
for name in ('index.html','app.js','style.css','brand.svg','contour.svg','maps/SOURCES.md'):assert (p/name).stat().st_size>100
atlas=get('maps/maps.json')
maps={}
for m in atlas:
 for f in m['floors']: ET.parse(p/f['image'])
 for v in [m,*m['variants']]:
  assert v['id'] not in maps
  maps[v['id']]=m
  assert all(0<=q['x']<=100 and 0<=q['y']<=100 for q in v['markers'])
  assert len({q['id'] for q in v['markers']})==len(v['markers'])
story=get('data/story.json')
tasks=get('data/tasks.json')['tasks']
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
