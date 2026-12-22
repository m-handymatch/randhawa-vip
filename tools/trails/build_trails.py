#!/usr/bin/env python3
"""Hiking trails for one metro (plus 50 miles around it) as a PMTiles file, for the mylocalcircle.us hike planner.

Trails come from OpenStreetMap through the Overpass API, fetched in 0.5-degree squares with pauses and retries
(Overpass is shared and often busy). Kept: paths, bridleways and dirt/fire roads (track), plus footways whose name
sounds like a trail; sidewalks, crossings and private ways are left out. tippecanoe turns them into vector tiles
(layer "trails", zoom 7 to 14) so the map can show every trail at any zoom.

  python3 build_trails.py 41940 --out out
"""
import argparse, json, math, os, subprocess, sys, time, urllib.parse, urllib.request

HOSTS = ['https://overpass-api.de/api/interpreter', 'https://lz4.overpass-api.de/api/interpreter', 'https://z.overpass-api.de/api/interpreter']
TRAILY = ('trail', 'loop', 'path', 'ridge', 'creek', 'canyon', 'fire road', 'fireroad', 'spur', 'connector', 'cutoff',
          'switchback', 'grade', 'vista', 'lake', 'falls', 'peak', 'summit', 'meadow', 'hollow', 'overlook')
MARGIN = 50 * 1.609344 / 111.32          # 50 miles, in degrees of latitude


def overpass(q, tries=10):
    data = urllib.parse.urlencode({'data': q}).encode()
    for k in range(tries):
        host = HOSTS[k % len(HOSTS)]
        try:
            req = urllib.request.Request(host, data=data, headers={'User-Agent': 'mylocalcircle.us trail builder (GitHub Actions)'})
            with urllib.request.urlopen(req, timeout=200) as r:
                return json.loads(r.read())
        except Exception as e:  # busy (429/504), timeout or a bad gateway: wait and try again
            wait = min(300, 30 * (k + 1))
            print(f'  {host}: {e}; retry in {wait}s', flush=True)
            time.sleep(wait)
    return None                    # this square is skipped; the run fails only if many are


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('cbsa'); ap.add_argument('--out', default='out')
    a = ap.parse_args()
    here = os.path.dirname(os.path.abspath(__file__))
    m = next(x for x in json.load(open(os.path.join(here, '..', 'gba', 'metros.json'))) if x['cbsa'] == a.cbsa)
    w, s, e, n = m['bbox']
    dlon = MARGIN / math.cos(math.radians((s + n) / 2))
    w, e, s, n = w - dlon, e + dlon, s - MARGIN, n + MARGIN
    os.makedirs(a.out, exist_ok=True)
    seq = os.path.join(a.out, f'{a.cbsa}.geojsonl')
    seen, kept, skipped, total = set(), 0, [], 0
    with open(seq, 'w') as f:
        la = math.floor(s * 2) / 2
        while la < n:
            lo = math.floor(w * 2) / 2
            while lo < e:
                bb = f'{la},{lo},{la + 0.5},{lo + 0.5}'
                q = (f'[out:json][timeout:180];way["highway"~"^(path|track|bridleway|footway)$"]["footway"!~"sidewalk|crossing|access_aisle"]'
                     f'["access"!~"^(private|no)$"]["area"!="yes"]({bb});out tags geom;')
                t0 = time.time()
                total += 1
                res = overpass(q)
                if res is None:
                    skipped.append(bb); print(f'square {bb}: SKIPPED (Overpass kept failing)', flush=True)
                    lo += 0.5; continue
                els = res.get('elements', [])
                n_sq = 0
                for el in els:
                    if el['id'] in seen or len(el.get('geometry') or []) < 2:
                        continue
                    t = el.get('tags', {}); hw = t.get('highway'); name = t.get('name', '')
                    if hw == 'footway' and not any(k in name.lower() for k in TRAILY):
                        continue          # unnamed or street-named footways are mostly sidewalks and plazas
                    if hw == 'track' and t.get('tracktype') in ('grade1',) and not name:
                        continue          # paved farm and service tracks
                    seen.add(el['id'])
                    props = {'n': name, 'k': hw, 'sf': t.get('surface', ''), 'sac': t.get('sac_scale', ''),
                             'bk': t.get('bicycle', ''), 'dg': t.get('dog', ''), 'hs': t.get('horse', ''), 'id': el['id']}
                    coords = [[round(p['lon'], 6), round(p['lat'], 6)] for p in el['geometry']]
                    f.write(json.dumps({'type': 'Feature', 'properties': props, 'geometry': {'type': 'LineString', 'coordinates': coords}}) + '\n')
                    kept += 1; n_sq += 1
                print(f'square {bb}: {n_sq} trails ({time.time() - t0:.0f}s)', flush=True)
                time.sleep(4)               # be gentle with the shared server
                lo += 0.5
            la += 0.5
    print(f'{kept} trails in total; {len(skipped)} of {total} squares skipped', flush=True)
    if total and len(skipped) > total * 0.2:
        raise SystemExit(f'Too many squares failed: {skipped}')
    pm = os.path.join(a.out, f'{a.cbsa}.pmtiles')
    subprocess.run(['tippecanoe', '-o', pm, '--force', '-l', 'trails', '-Z', '7', '-z', '14', '--drop-densest-as-needed',
                    '--extend-zooms-if-still-dropping', '--simplification=4', '-n', f'Trails {m["name"]}',
                    '-A', 'Trails © OpenStreetMap contributors (ODbL)', seq], check=True)
    json.dump({'cbsa': a.cbsa, 'name': m['name'], 'bbox': [round(w, 3), round(s, 3), round(e, 3), round(n, 3)], 'trails': kept,
               'built': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}, open(os.path.join(a.out, f'{a.cbsa}.json'), 'w'))


if __name__ == '__main__':
    sys.exit(main())
