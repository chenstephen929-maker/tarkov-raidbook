"""Rebuild the map data and assets from public sources archived by download.py."""
from atlas import *
from names import tr
from pack import PUBLIC_MAPS, pack
from statistics import mean
from collections import Counter
def center(positions):
    avgs={k:mean(p[k] for p in positions) for k in 'xyz'}
    return min(positions,key=lambda p:sum((p[k]-avgs[k])**2 for k in 'xyz'))
def item_name(i,en=False):
    key=i+' Name'
    return EN.get(key,'') if en else tr(ZH.get(key) or EN.get(key,''))
def item_short(i):
    return {'59faff1d86f7746c51718c9c':'比特币','57347ca924597744596b4e71':'显卡','5c0530ee86f774697952d952':'LEDX','5c12613b86f7743bbe2c3f76':'情报文件夹','5c05308086f7746b2101e90b':'Virtex','5c05300686f7746dce784e5d':'VPX','5c052f6886f7746b1e3db148':'COFDM','6389c8c5dbfd5e4b95197e6b':'蓝色文件夹','5c12620d86f7743f8b198b72':'Tetriz'}.get(i,item_name(i))
PRIORITY='5c1d0efb86f7744baf2e7b7b 5c1d0dc586f7744baf2e7b79 5c1d0f4986f7744bb01837fa 5c1d0c5f86f7744bb2683cf0 5c1e495a86f7743109743dfb 5c1d0d6d86f7744bb2683e1f 5c0530ee86f774697952d952 59faff1d86f7746c51718c9c 57347ca924597744596b4e71 6389c8c5dbfd5e4b95197e6b 5c12613b86f7743bbe2c3f76 5c05308086f7746b2101e90b 5c05300686f7746dce784e5d 5c052f6886f7746b1e3db148 5d0378d486f77420421a5ff4 5c12620d86f7743f8b198b72'.split()
VALUE_IDS={i for m in DATASETS.values() for s in m['lootLoose'] for i in s['items'] if i in PRIORITY or re.search('符号钥匙|钥匙卡·|实验室访问钥匙卡|注射器收纳盒|钥匙收纳器|显卡|私酒|热成像瞄准|钥匙卡收纳盒|微控制器电路板|军用热成像模块|便携式除颤器|青铜狮雕|黄金骷髅指环|加密磁带盒|金公鸡塑像|金腕表',item_name(i))}
EXTRA={'terminal':{'Zone1BD1PortAmbush1':'港区入口','Zone1ScavHangarStorm14':'机库','Zone2CivGate36':'大门','Zone2CivShip34':'船舶','Zone2BDWarehouse18':'仓库','Zone2CivPump35':'泵站','Zone2ScavContainers25':'集装箱区'},
       'icebreaker':{'BotZoneKitchen':'厨房','BotZoneStern':'船尾','BotZoneEngineCenter':'轮机舱','BotZoneRoomsThird':'三层舱室','BotZoneRoomsFour':'四层舱室','BotZoneFront':'前舱'},
       'end-of-the-line':{'BotZoneDepotParapet2':'车库护墙','BotZoneDepotTopLadder1':'上层梯口','BotZoneUpperLiving':'上层生活区','BotZoneUpperLabs':'上层实验区','BotZoneDepotEnter3':'车库入口','BotZoneDepotAmbushCrate':'补给箱区'}}
CUSTOM={'end-of-the-line':'终点线','ground-zero-tutorial':'中心区教程','the-lab-dark':'实验室（暗区）'}
OMITTED=[]
def details(k,base):
    m=DATASETS[k]; key=base['id']; meta=META[key]; result=[]
    def add(kind,p,name,en,detail,**kw):
        x,y=project(base['transform'],p)
        if x<0 or x>100 or y<0 or y>100:
            if (kind=='extract' or (kind=='landmark' and name.startswith('前往'))) and k!='ground-zero' and -3.5<x<103.5 and -3.5<y<103.5:
                x=max(0.35,min(99.65,x));y=max(.35,min(99.65,y));detail+=' · 实际位置略超底图，以图边标示'
            else:
                OMITTED.append((k,kind,name,x,y));return
        idx=f"{k}-{kind}-{len(result)+1}"
        result.append(dict(id=idx,type=kind,name=name,nameEn=en,detail=detail,x=x,y=y,floor=get_floor(meta,p),**kw))
    for e in m['extracts']:
        name=tr(ZH[e['name']]);en={'ex_customs_pmc_crossroads':'Crossroads','ex_interchange_pmc_emercom':'Emercom Checkpoint','Road to Customs':'Road to Customs'}.get(e['name'],EN[e['name']])
        if k=='ground-zero' and 'Pinewood' in name:continue
        info=[{'pmc':'PMC','scav':'Scav','shared':'PMC / Scav'}.get(e.get('faction'),'阵营待核实')]
        if e.get('transferItem'):
            v=e['transferItem'];info.append('交付 '+item_name(v['item'])+' × '+str(v['count']))
        info.append('开放条件以本局为准')
        add('extract',e['position'],name,en,' · '.join(info))
    for e in m['locks']:
        i=e['key']; info='需 '+item_name(i)
        if e.get('needsPower'):info+=' · 需供电'
        if e['lockType']=='trunk':info+=' · 车辆门锁'
        add('key',e['position'],item_name(i),item_name(i,True),info,itemIds=[i])
    bosszones=collections.defaultdict(list); unfixed=set()
    for b in m['bosses']:
        mob=b['mob']
        if not (mob.startswith('boss') or mob=='sectantPriest'):continue
        if mob in ['bossBullyBlackDiv']:continue
        if not b['spawnLocations']:unfixed.add(ZH[mob])
        for loc in b['spawnLocations']:
            if not loc['positions']:continue
            # For a large dispersed area, use a single real position as a reference
            # and disclose the extent. Some bosses share one location.
            p=center(loc['positions']);zone=tr(ZH.get(loc['name'],loc['name']))
            ref=(round(p['x'],1),round(p['y'],1),round(p['z'],1),zone)
            if not any(a[0]==mob for a in bosszones[ref]):bosszones[ref].append((mob,p,len(loc['positions'])))
    for (*_,zone),entries in bosszones.items():
        title=' / '.join(ZH[entry[0]] for entry in entries)
        en=' / '.join(EN[entry[0]] for entry in entries)
        info=f'{zone} · {entries[0][2]} 个候选位置的区域参考点 · 非必刷'
        add('boss',entries[0][1],title,en,info)
    for l in meta.get('labels',[]):
        x,z,*ys=l['position'];p=dict(x=x,z=z)
        if ys:p['y']=ys[0]
        elif l.get('top',1e4)<100 and l.get('bottom',-1e4)>-100:p['y']=(l['top']+l['bottom'])/2
        add('landmark',p,tr(l['text']),l['text'],'社区地标 · '+l['text'])
    for link in m.get('transits',[]):
        target=DATA['maps'].get(link['map'])
        if target:
            to=CUSTOM.get(target['normalizedName'],ZH[target['name']])
            add('landmark',link['position'],'前往'+to,'Transit to '+EN[target['name']],'跨地图转移点 · 不属于普通撤离点')
    for zone,label in EXTRA.get(k,{}).items():
        pos=[p['position'] for p in m['spawns'] if p.get('zoneName')==zone]
        if pos:add('landmark',center(pos),label,zone,'依区域内生成点估算')
    if k=='the-labyrinth':
        for i,s in enumerate(m['switches']):
            add('landmark',s['position'],tr(ZH[s['name']]),EN[s['name']],'场景交互位置')
    for e in m['lootContainers']:
        keyname=DATA['lootContainers'][e['lootContainer']]['normalizedName']
        if keyname not in ['safe','bank-safe','shturmans-stash']:continue
        label={'safe':'保险箱','bank-safe':'银行保险箱','shturmans-stash':'Shturman 的储物箱'}[keyname]
        add('loot',e['position'],label,keyname,'可搜索容器 · 内容随机')
    groups=[]
    for s in m['lootLoose']:
        p=s['position'];hits=VALUE_IDS.intersection(s['items']);floor=get_floor(meta,p)
        if not hits:continue
        for group in groups:
            q=group[0][0]
            if group[2]==floor and abs(p['y']-q['y'])<2.3 and math.hypot(p['x']-q['x'],p['z']-q['z'])<4:
                group[0].append(p); group[1].update(hits);break
        else:groups.append(([p],set(hits),floor))
    for points,hits,_ in groups:
        ids=sorted(hits,key=lambda i:(PRIORITY.index(i) if i in PRIORITY else len(PRIORITY),i))
        names=[item_short(i) for i in ids];name='、'.join(names[:2])+('等' if len(ids)>2 else '')
        info='可能出现 '+'、'.join(names)
        if len(points)>1:info+=f' · 附近 {len(points)} 个候选点'
        info+=' · 非必刷'
        add('loot',center(points),name,', '.join(item_name(i,True) for i in ids),info,itemIds=ids)
    note=[]
    if base['schematic']:note.append('坐标分布示意，不表示墙体或通路')
    if key=='the-lab':note.append('实验室为近似投影，部分位置有偏差')
    if key=='terminal':note.append('剧情地图暂无常规撤离点数据')
    if k=='end-of-the-line':note.append('暂无高价值物资坐标')
    if k=='the-lab-dark':note.append('未提供独立撤离与房锁坐标')
    if k=='ground-zero-tutorial':note.append('教程场景数据有限')
    if unfixed:note.append('、'.join(sorted(unfixed))+' 未提供固定坐标')
    return dict(id=k,gameId=m['id'],name=CUSTOM.get(k,ZH[m['name']]),nameEn=EN[m['name']],players=m['players'],duration=m['raidDuration'],markers=result,note='。'.join(note))
def preserve_palette(backgrounds):
    # 社区底图版本固定。更新点位时沿用已审阅的配色，示意图仍按新数据绘制。
    catalog = PUBLIC_MAPS / 'maps.json'
    if not catalog.exists():
        return
    published = {m['id']: m for m in json.loads(catalog.read_text('utf8'))}
    for scene in backgrounds:
        old = published.get(scene['id'])
        if not old or scene['schematic']:
            continue
        if (any(old[k] != scene[k] for k in ('width', 'height', 'transform')) or
                [f['name'] for f in old['floors']] != [f['name'] for f in scene['floors']]):
            raise ValueError(f"{scene['id']} 底图参数有变，请先核对楼层、变换和调色")
        for floor in scene['floors']:
            name = Path(floor['image']).name
            shutil.copyfile(PUBLIC_MAPS / name, OUT / name)


def main():
    backgrounds=make_backgrounds()
    preserve_palette(backgrounds)
    for bg in backgrounds:
        bg.update(details(bg['id'],bg))
        bg['variants']=[details(k,bg) for k in ALT.get(bg['id'],[])]
        for m in [bg]+bg['variants']:
            print(m['id'],dict(Counter(a['type'] for a in m['markers'])))
            assert all(0<=a['x']<=100 and 0<=a['y']<=100 and a['name'] and (a['floor'] is None or a['floor']<len(bg['floors'])) for a in m['markers'])
        assert all((ROOT/l['image']).exists() for l in bg['floors'])
    print('Omitted',len(OMITTED),OMITTED[:8])
    pack(OUT, backgrounds)
    shutil.copyfile(SRC/'LICENSE.md',OUT/'LICENSE-CC-BY-NC-SA-4.0.md')
    shutil.copyfile(SRC/'LICENSE-dev.txt',OUT/'LICENSE-tarkov-dev.txt')
    shutil.copyfile(SRC/'README.md',OUT/'SVG-README.md')
    shutil.copyfile(ROOT/'SOURCES.md',OUT/'SOURCES.md')
if __name__=='__main__':main()
