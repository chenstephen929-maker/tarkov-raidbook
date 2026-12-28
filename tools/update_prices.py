#!/usr/bin/env python3
"""Build compact, bilingual EFT price snapshots. Python 3.9+, no dependencies."""

import argparse
import gzip
import json
import os
import re
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = 'https://json.tarkov.dev/'
MODES = {'pvp': 'regular', 'pve': 'pve'}


def get_json(path):
    request = Request(ROOT + path, headers={
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip',
        'User-Agent': 'TarkovRookieHelper/1.0 (static data sync)',
    })
    for attempt in range(3):
        try:
            with urlopen(request, timeout=40) as r:
                stream = gzip.GzipFile(fileobj=r) if r.headers.get('Content-Encoding') == 'gzip' else r
                body = stream.read(40_000_001)
                if len(body) > 40_000_000:
                    raise ValueError(f'Unexpectedly large response for {path}')
            return json.loads(body)['data']
        except (ValueError, OSError, KeyError, EOFError):
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def value(x):
    return x if type(x) in (int, float) and 0 < x < 1e13 else None


def iso(dt):
    return dt.astimezone(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z')


def category(item, zh):
    groups = item.get('handbookCategories') or []
    label = zh.get(groups[-1]) if groups else None
    if label:
        return label.replace('[!]', '').strip() or '其他'
    if 'keys' in item['types']:
        return '钥匙'
    if 'ammo' in item['types']:
        return '弹药'
    if 'preset' in item['types']:
        return '预设'
    return '其他'


def read_mode(mode, fetch=get_json):
    prefix = MODES[mode] + '/'
    catalog = fetch(prefix + 'items')
    zh = fetch(prefix + 'items_zh')
    en = fetch(prefix + 'items_en')
    traders = fetch(prefix + 'traders_zh')
    prices = fetch(prefix + 'prices')['prices']
    flea = catalog['fleaMarket']
    if len(catalog['items']) < 2000 or len(prices) < 300:
        raise ValueError('Incomplete item catalogue or price feed')
    result = {}
    for key, item in catalog['items'].items():
        if key != item['id'] or not re.fullmatch('[a-z0-9]{24}', key):
            raise ValueError(f'Invalid item ID {key!r}')
        # /prices is keyed by native currency. Do not treat EUR or USD as RUB.
        blocked = 'noFlea' in item['types'] or not flea['enabled']
        rub = {} if blocked else prices.get(key, {}).get('RUB', {})
        last, avg = value(rub.get('lastLowPrice')), value(rub.get('avg24hPrice'))
        updated = rub.get('lastScan')
        if updated:
            updated = iso(datetime.fromisoformat(updated.replace('Z', '+00:00')))
        # sellToTrader means what the player can get, after currency conversion.
        offers = (offer for offer in item['sellToTrader'] if value(offer.get('priceRUB')))
        best = max(offers, key=lambda x: x['priceRUB'], default={})
        name_en = en.get(item['name']) or item.get('normalizedName') or key
        name_zh = zh.get(item['name']) or name_en
        short_en = en.get(item['shortName']) or name_en
        icon = item.get('iconLink') or ''
        result[key] = {
            'id': key, 'name': name_zh, 'en': name_en,
            'short': zh.get(item['shortName']) or short_en, 'shortEn': short_en,
            'category': category(item, zh),
            'icon': icon if icon.startswith('https://assets.tarkov.dev/') else '',
            'slots': item['height'] * item['width'], 'stack': item.get('stackMaxSize') or 1,
            mode: {
                'last': last, 'avg': avg, 'offers': rub.get('lastOfferCount'),
                'trader': best.get('priceRUB'),
                'traderName': traders.get(best['trader'] + ' Nickname') if best else None,
                'updated': updated, 'noFlea': blocked,
                'level': None if blocked else max(flea['minPlayerLevel'], item.get('minLevelForFlea') or 0),
            },
        }
    rows = list(result.values())
    for keyset in (zh, en):
        if sum(bool(keyset.get(i['name'])) for i in catalog['items'].values()) < len(rows) * .9:
            raise ValueError('Missing item translations')
    if sum(bool(i[mode]['traderName']) for i in rows) < len(rows) * .5:
        raise ValueError('Incomplete trader data')
    if sum(bool(i[mode]['last']) for i in rows) < 300:
        raise ValueError('Incomplete RUB flea data')
    return result, max(i[mode]['updated'] for i in rows if i[mode]['updated'])


def atomic_save(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile('w', encoding='utf-8', dir=path.parent, delete=False) as file:
        tmp = Path(file.name)
        try:
            json.dump(payload, file, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
            file.flush()
            os.fsync(file.fileno())
            file.close()
            if os.name == 'posix':
                tmp.chmod((path.stat().st_mode & 0o777) if path.exists() else 0o644)
            os.replace(tmp, path)
        finally:
            file.close()
            if tmp.exists():
                tmp.unlink()


def refresh(path, selected='all', fetch=get_json):
    """Preserve the other mode on refresh or upstream failure."""
    current = json.loads(path.read_bytes()) if path.exists() else {}
    rows = {row['id']: row for row in current.get('items', [])}
    latest = dict.fromkeys(MODES)
    latest.update(current.get('updated', {}))
    fetched = dict.fromkeys(MODES)
    fetched.update(current.get('fetched', {}))
    failures, successes = [], 0
    for mode in MODES if selected == 'all' else (selected,):
        other = 'pve' if mode == 'pvp' else 'pvp'
        try:
            new, mark = read_mode(mode, fetch)
            if latest[mode] and mark < latest[mode]:
                raise ValueError('Upstream snapshot older than local snapshot')
            old_count = sum(row.get(mode) is not None for row in rows.values())
            if len(new) < old_count * .85:
                raise ValueError('Unusually large catalogue shrinkage')
        except Exception as e:
            failures.append(mode)
            print(f'{mode}: {e}. Keeping previous snapshot.', file=sys.stderr)
            continue
        for key in rows.keys() - new.keys():
            rows[key][mode] = None
            if rows[key].get(other) is None:
                del rows[key]
        for key, row in new.items():
            row[other] = rows.get(key, {}).get(other)
            rows[key] = row
        latest[mode], fetched[mode] = mark, iso(datetime.now(timezone.utc))
        successes += 1
        print(f'{mode}: {len(new)} items, {sum(bool(i[mode]["last"]) for i in new.values())} RUB flea quotes, latest scan {mark}')
    if successes:
        atomic_save(path, {
            'source': 'https://tarkov.dev/api/', 'updated': latest, 'fetched': fetched,
            'items': sorted(rows.values(), key=lambda i: i['id']),
        })
    return 1 if failures else 0


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--mode', choices=['all', *MODES], default='all')
    parser.add_argument('--out', type=Path, default=Path(__file__).with_name('items.json'))
    args = parser.parse_args()
    sys.exit(refresh(args.out, args.mode))
