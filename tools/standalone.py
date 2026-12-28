"""Create a standalone, portable copy of the website from the tracked snapshots."""
import base64
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=root/'build'
out.mkdir(exist_ok=True)
dst=root/'public'
html=(dst/'index.html').read_text('utf8')
js=(dst/'app.js').read_text('utf8')
css=(dst/'style.css').read_text('utf8')
def svg(name):
 return 'data:image/svg+xml;base64,'+base64.b64encode((dst/name).read_bytes()).decode()
data={f.relative_to(dst).as_posix():json.loads(f.read_text('utf8')) for f in dst.rglob('*.json')}
svgfiles={f.relative_to(dst).as_posix():f.read_text('utf8') for f in (dst/'maps').glob('*.svg')}
def dump(x):
 return json.dumps(x,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('\u2028','\\u2028').replace('\u2029','\\u2029')
credits='\n\n'.join(f.read_text('utf8') for f in sorted((dst/'maps').glob('*')) if f.suffix in ('.txt','.md'))
pre='const bundles='+dump(data)+';\nconst rawSvg='+dump(svgfiles)+';\nconst originText=URL.createObjectURL(new Blob(['+dump(credits)+'],{type:"text/plain;charset=utf-8"}));\n'
pre+='''const svgPaths=Object.fromEntries(Object.entries(rawSvg).map(([k,s])=>[k,URL.createObjectURL(new Blob([s],{type:"image/svg+xml"}))]));
for(const m of bundles['maps/maps.json']){
 m.image=svgPaths[m.image];
 for(const f of m.floors) f.image=svgPaths[f.image];
}
'''
js=js.replace("const json=async url=>{const r=await fetch(url);","const json=async url=>{if(bundles[url])return bundles[url];const r=await fetch(url);")
js=js.replace('href="maps/SOURCES.md"','href="$'+'{originText}"')
js=js.replace('x.icon?','x.icon&&navigator.onLine?')
html=html.replace('brand.svg',svg('brand.svg')).replace('<link rel="stylesheet" href="style.css">','<style>'+css.replace('url(contour.svg)','url('+svg('contour.svg')+')')+'</style>')
html=html.replace('<script src="app.js"></script>','<script>\n'+pre+js+'</script>')
assert html.count('</script>')==1
(out/'Raidbook.html').write_text(html,encoding='utf8')
print('Ready:', (out/'Raidbook.html').stat().st_size, 'bytes')
