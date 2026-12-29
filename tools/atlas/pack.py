"""从现有快照打包地图目录，不下载数据，也不改动底图。"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess

PUBLIC_MAPS = Path(__file__).resolve().parents[2] / 'public' / 'maps'


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf8')


def versioned(directory, name):
    digest = sha256((directory / name).read_bytes()).hexdigest()[:12]
    return f'maps/{name}?v={digest}'


def pack(directory, atlas, redraw=False):
    (directory / 'markers').mkdir(exist_ok=True)
    (directory / 'thumbs').mkdir(exist_ok=True)
    previews = []
    for scene in atlas:
        for entry in [scene, *scene['variants']]:
            key = entry['id']
            if not re.fullmatch('[a-z0-9-]+', key):
                raise ValueError(key)
            name = f'markers/{key}.json'
            if 'markers' in entry:  # 原始快照或从社区数据重建的点位
                write_json(directory / name, {'id': key, 'markers': entry.pop('markers')})
            entry['markersFile'] = versioned(directory, name)
        for floor in scene['floors']:
            name = Path(floor['image'].split('?')[0]).name
            floor['image'] = versioned(directory, name)
        key = scene['id']
        image = scene['floors'][0]['image']
        if redraw or image != scene['image'] or not (directory / 'thumbs' / f'{key}.webp').exists():
            previews.append(key)
        scene['image'] = image
    if previews:
        subprocess.run(['node', Path(__file__).with_name('thumbs.cjs'), directory, *previews], check=True)
    for scene in atlas:
        scene['thumbnail'] = versioned(directory, f"thumbs/{scene['id']}.webp")
    write_json(directory / 'maps.json', atlas)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--thumbnails', action='store_true', help='重新生成全部选图缩略图')
    args = parser.parse_args()
    pack(PUBLIC_MAPS, json.loads((PUBLIC_MAPS / 'maps.json').read_text('utf8')), args.thumbnails)
