"""Build a non-commercial, offline atlas. Run download.py first. No browser or tokens required."""
import json, re, math, shutil, collections, copy
from pathlib import Path
import xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parent
SRC=ROOT/'sources'
OUT=ROOT/'maps'
OUT.mkdir(exist_ok=True)
def read(name):return json.loads((SRC/(name+'.json')).read_text('utf8'))
DATA=read('maps')['data']
DATASETS={m['normalizedName']:m for m in DATA['maps'].values()}
ZH=read('zh')['data']|read('items-zh')['data']
EN=read('en')['data']|read('items-en')['data']
META={l['key']:l for m in read('meta') for l in m['maps'] if l.get('projection')=='interactive'}
META['the-lab'].update(svgPath='Labs.svg',svgLayer='First_Level',svgBounds=[[-88,-477],[-291,-192]])
for l,k in zip(META['the-lab']['layers'],['Second_Level','Technical_Level']):l['svgLayer']=k
META['end-of-the-line']=dict(key='end-of-the-line',bounds=[[101,-111],[-205,233]],coordinateRotation=180,layers=[])
ORDER='customs woods factory ground-zero shoreline reserve interchange streets-of-tarkov lighthouse the-lab the-labyrinth terminal icebreaker end-of-the-line'.split()
ALT={'factory':['night-factory'],'ground-zero':['ground-zero-21','ground-zero-tutorial'],'the-lab':['the-lab-dark']}
ET.register_namespace('','http://www.w3.org/2000/svg')
ET.register_namespace('xlink','http://www.w3.org/1999/xlink')
FLOOR_NAMES={'Ground_Level':'地面','First_Level':'一层','Ground_Floor':'一层','First_Floor':'商场一层','Second_Level':'二层','Technical_Level':'技术层','Second_Floor':'二层','Third_Floor':'三层','Fourth_Floor':'四层','Fifth_Floor':'五层','Underground_Level':'地下','Basement':'地下通道','Bunkers':'地下掩体'}
def make_transform(meta):
    r=meta['coordinateRotation']
    (x0,z0),(x1,z1)=meta.get('svgBounds',meta['bounds'])
    sx,sz=100/abs(x1-x0),100/abs(z1-z0)
    return {180:[-sx,0,max(x0,x1)*sx,0,sz,-min(z0,z1)*sz],
            90:[0,-sz,max(z0,z1)*sz,-sx,0,max(x0,x1)*sx],
            270:[0,sz,-min(z0,z1)*sz,sx,0,-min(x0,x1)*sx]}[r]
def project(t,p):
    a,b,c,d,e,f=t
    return round(p['x']*a+p['z']*b+c,4),round(p['x']*d+p['z']*e+f,4)
def save_svg(k,meta):
    root=ET.parse(SRC/meta['svgPath'].split('/')[-1]).getroot()
    for el in root.iter():
        assert el.tag.split('}')[-1] not in ['script','foreignObject','image','iframe']
        for attr,v in el.attrib.items():
            assert not attr.lower().startswith('on')
            if attr.endswith('href'):assert v.startswith('#')
    w,h=map(float,root.get('viewBox').split()[2:4])
    base=meta['svgLayer']
    ids=[base]+[l['svgLayer'] for l in meta.get('layers',[]) if l.get('svgLayer')]
    floors=[]
    for i,ident in enumerate(ids):
        doc=copy.deepcopy(root)
        active=None
        under=[]
        for el in list(doc):
            if not el.tag.endswith('}g'):continue
            if el.get('id')==base or el.get('data-keep-with-group')==base:
                under.append(el)
            elif el.get('id')==ident:
                active=el
            doc.remove(el)
        if i:
            assert active is not None,(k,ident)
            layer=ET.SubElement(doc,'{http://www.w3.org/2000/svg}g',{'opacity':'0.32' if k not in ('the-lab','factory') else '0.16'})
            layer.extend(under)
            doc.append(active)
        else:doc.extend(under)
        # A handful of inherited <use> elements in Customs and Streets reference
        # missing source IDs. Drop only the non-rendering references.
        available={el.get('id') for el in doc.iter() if el.get('id')}
        for group in list(doc.iter()):
            for el in list(group):
                if el.tag.endswith('}use') and any(attr.endswith('href') and v[1:] not in available for attr,v in el.attrib.items()):
                    group.remove(el)
        name=FLOOR_NAMES[ident]
        if k=='interchange':name=['地面车库','商场一层','商场二层'][i]
        if k=='ground-zero' and ident=='Underground_Level':name='地下车库'
        path=OUT/((k if not i else k+'-'+str(i))+'.svg')
        title=ET.Element('{http://www.w3.org/2000/svg}title')
        title.text=f"{k} · {name} · Shebuka & Tarkov.dev SVG Maps contributors · CC BY-NC-SA 4.0 · layer export"
        doc.insert(0,title)
        ET.ElementTree(doc).write(path,encoding='utf-8')
        floors.append(dict(name=name,image='maps/'+path.name))
    return w,h,floors
def draw_schematic(k,meta,t):
    # The open SVG set has no matching floor plan. Use only world positions
    # to draw an occupancy diagram. Never infer traversable walls or routes.
    m=DATASETS[k]
    (x0,z0),(x1,z1)=meta['bounds']
    w,h=abs(x0-x1)*6,abs(z0-z1)*6
    if meta['coordinateRotation']!=180:w,h=h,w
    unit={'icebreaker':10,'the-labyrinth':14,'end-of-the-line':44}[k]
    coords=[]
    for key in ['locks','spawns','extracts','lootLoose','lootContainers','transits','switches']:
        for p in m[key]:
            x,y=project(t,p['position'])
            if 0<x<100 and 0<y<100:coords.append((x*w/100,y*h/100))
    parts=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.3f} {h:.3f}"><title>{k} · 点位分布示意</title>',
           f'<defs><pattern id="g" width="{unit}" height="{unit}" patternUnits="userSpaceOnUse"><path d="M{unit} 0H0V{unit}" stroke="#8099a2" stroke-opacity=".15" stroke-width="{unit*.055}" fill="none"/></pattern></defs>',
           '<rect width="100%" height="100%" fill="#1a2c32"/>']
    if k=='icebreaker':
        parts.append('<path d="M 60 33 Q 132 15 204 33 Q 235 48 231 208 L 225 814 Q 225 919 132 1059 Q 39 919 39 814 L 33 208 Q 29 48 60 33Z" stroke="#84a8ac" stroke-dasharray="8 4" fill="#294c4c" stroke-width="2"/><circle cx="130" cy="148" r="65" stroke="#829ba0" stroke-width="2" fill="none"/><path d="M110 121v54m40 0v-54m-40 27h40" fill="none" stroke="#829ba0" stroke-width="6"/>')
    for i in range(math.ceil(w/unit)):
        for j in range(math.ceil(h/unit)):
            x,y=i*unit,j*unit
            dist=min(math.hypot(x+unit/2-a,y+unit/2-b)/unit for a,b in coords)
            opacity=0.72*math.exp(-dist**2/6)
            if opacity>0.04:
                parts.append(f'<rect x="{x}" y="{y}" width="{unit}" height="{unit}" fill="#467972" opacity="{opacity:.2f}"/>')
    parts.append('<rect width="100%" height="100%" fill="url(#g)"/>')
    for group,color in [('hazards','#e18b66'),('extracts','#88e3bc')]:
        for z in m.get(group,[]):
            outline=[project(t,p) for p in z.get('outline',[])]
            if len(outline)<3:continue
            points=' '.join(f'{x*w/100:.1f},{y*h/100:.1f}' for x,y in outline)
            parts.append(f'<polygon points="{points}" fill="{color}" fill-opacity=".22" stroke="{color}" stroke-width="{unit*.08}" stroke-opacity=".8"/>')
    for x,y in coords:
        parts.append(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{unit*.095}" fill="#bfdbcc" opacity=".53"/>')
    parts.append('</svg>')
    path=OUT/(k+'.svg')
    path.write_text(''.join(parts),'utf-8')
    return round(w,2),round(h,2),[dict(name='点位示意',image='maps/'+path.name)]
def get_floor(meta,p):
    if 'y' not in p:return None
    x,y,z=p['x'],p['y'],p['z']
    floor=0
    for layer in meta.get('layers',[]):
        if not layer.get('svgLayer'):continue
        floor+=1
        for ex in layer.get('extents',[]):
            lo,hi=ex['height']
            if not lo<=y<hi:continue
            if not ex.get('bounds'):return floor
            for (x0,z0),(x1,z1),*_ in ex['bounds']:
                if min(x0,x1)<=x<=max(x0,x1) and min(z0,z1)<=z<=max(z0,z1):return floor
    return 0
def make_backgrounds():
    result=[]
    for k in ORDER:
        meta=META[k]
        t=make_transform(meta)
        schematic=not meta.get('svgPath')
        w,h,floors=draw_schematic(k,meta,t) if schematic else save_svg(k,meta)
        url='https://tarkov.dev/map/'+k if k!='end-of-the-line' else DATASETS[k]['wiki']
        result.append(dict(id=k,width=w,height=h,image=floors[0]['image'],floors=floors,schematic=schematic,url=url,transform=t))
    return result
if __name__=='__main__':print([(m['id'],len(m['floors'])) for m in make_backgrounds()])
