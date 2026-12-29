"""Create a standalone, portable copy of the website from the tracked snapshots."""
import base64
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=root/'build'
out.mkdir(exist_ok=True)
dst=root/'public'
html=(dst/'index.html').read_text('utf8')
html=html.replace('<link rel="preload" href="maps/maps.json" as="fetch" crossorigin>','')
js=';\n'.join((dst/name).read_text('utf8') for name in ('relief.js','tracking.js','app.js'))
css=(dst/'style.css').read_text('utf8')+'\n'+(dst/'tracking.css').read_text('utf8')
def image(name,kind='svg+xml'):
 return f'data:image/{kind};base64,'+base64.b64encode((dst/name).read_bytes()).decode()
data={f.relative_to(dst).as_posix():json.loads(f.read_text('utf8')) for f in dst.rglob('*.json')}
svgfiles={f.relative_to(dst).as_posix():f.read_text('utf8') for f in (dst/'maps').glob('*.svg')}
for scene in data['maps/maps.json']:
 for entry in [scene,*scene['variants']]:
  assert data[entry['markersFile'].split('?')[0]]['id']==entry['id']
 for floor in scene['floors']:
  floor['image']=floor['image'].split('?')[0]
  assert floor['image'] in svgfiles
 scene['thumbnail']=image(scene['thumbnail'].split('?')[0],'webp')
def dump(x):
 return json.dumps(x,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('\u2028','\\u2028').replace('\u2029','\\u2029')
credits='\n\n'.join(f.read_text('utf8') for f in sorted((dst/'maps').glob('*')) if f.suffix in ('.txt','.md'))
pre='const bundles='+dump(data)+';\nconst rawSvg='+dump(svgfiles)+';\nconst originText=URL.createObjectURL(new Blob(['+dump(credits)+'],{type:"text/plain;charset=utf-8"}));\n'
pre+='''const svgPaths=Object.fromEntries(Object.entries(rawSvg).map(([k,s])=>[k,URL.createObjectURL(new Blob([s],{type:"image/svg+xml"}))]));
for(const m of bundles['maps/maps.json']){
 for(const f of m.floors) f.image=svgPaths[f.image];
 m.image=m.floors[0].image;
}
globalThis.raidbookOffline={data:bundles,credits:originText};
'''
html=html.replace('brand.svg',image('brand.svg')).replace('<link rel="stylesheet" href="style.css">','<style>'+css.replace('url(contour.svg)','url('+image('contour.svg')+')')+'</style>')
html=html.replace('<script src="app.js"></script>','<script>\n'+pre+js+'</script>')
assert html.count('</script>')==1
(out/'Raidbook.html').write_text(html,encoding='utf8')
print('Ready:', (out/'Raidbook.html').stat().st_size, 'bytes')
