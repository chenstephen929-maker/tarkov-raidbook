"""Download only public JSON data and openly licensed SVGs. Run from this directory."""
import json, base64, requests, time, concurrent.futures, argparse
from pathlib import Path
ROOT=Path(__file__).resolve().parent
SRC=ROOT/'sources'
SRC.mkdir(exist_ok=True)
def get(url):
    response=requests.get(url,headers={'User-Agent':'EFT-community-atlas-local-build/1.0'},timeout=(8,30))
    response.raise_for_status()
    return response.content
def fetch(pair):
    name,url=pair
    dest=SRC/name
    if dest.exists() and not REFRESH:return
    for retry in range(3):
        try:
            if isinstance(url,str):content=get(url)
            else:
                content=base64.b64decode(json.loads(get(url['url']))['content'])
                if len(content)!=url['size']:raise ValueError('length mismatch')
            if dest.suffix=='.json':json.loads(content)
            temp=dest.with_suffix(dest.suffix+'.part')
            temp.write_bytes(content)
            temp.replace(dest)
            print(name,len(content),flush=True)
            return
        except Exception as e:
            print(name,str(e)[:180],flush=True)
            time.sleep(0.4)
    raise RuntimeError('Could not fetch '+name)
def load():
    pulls={local+'.json':'https://json.tarkov.dev/regular/'+endpoint for local,endpoint in [('maps','maps'),('zh','maps_zh'),('en','maps_en'),('items-zh','items_zh'),('items-en','items_en')]}
    versions={'dev':'e8f91c132bb6004e00247a7039826ee08971c2a6','svg':'5a8b6115d1c0cf56f2ebaac1a96fa5ae3074d178'}
    for prefix,repo in [('svg','tarkov-dev-svg-maps'),('dev','tarkov-dev')]:
        tree=ROOT/(prefix+'-tree.json')
        if not tree.exists():tree.write_bytes(get('https://api.github.com/repos/the-hideout/'+repo+'/git/trees/'+versions[prefix]+'?recursive=1'))
        for ent in json.loads(tree.read_text())['tree']:
            path=ent['path']
            if prefix=='svg' and '/' not in path and (path.endswith('.svg') or path.endswith('.md')):
                pulls[path]=ent
            elif prefix=='dev':
                names={'src/data/maps.json':'meta.json','LICENSE':'LICENSE-dev.txt'}
                if path in names:pulls[names[path]]=ent
    with concurrent.futures.ThreadPoolExecutor(6) as pool:list(pool.map(fetch,pulls.items()))
REFRESH=False
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--refresh',action='store_true')
    REFRESH=parser.parse_args().refresh
    load()
