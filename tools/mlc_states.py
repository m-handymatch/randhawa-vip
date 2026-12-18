# Builds public/assets/mlc/states.json: one entry per state (lower 48, DC and Hawaii) for the
# mylocalcircle.us facts panel, from the map's own data files (public/data/map).
#   python3 tools/mlc_states.py
import json, collections

D = 'public/data/map/'
zips = json.load(open(D + 'zips.json'))        # [zip, lat, lon, pop, value, own, commute, bb, county, name]
counties = json.load(open(D + 'counties.json'))  # [geoid, name, state, pop, value, own, commute, bb, cbsa, rings]
misc = json.load(open(D + 'misc.json'))          # towns, poi, disasters, metros, hazards

st_of = {c[0]: c[2] for c in counties}
S = collections.defaultdict(lambda: {'zips': 0, 'pop': 0, 'counties': 0, 'w': collections.defaultdict(float), 'n': collections.defaultdict(float), 'vals': []})
for c in counties:
    S[c[2]]['counties'] += 1
for z in zips:
    st = st_of.get(z[8])
    if not st:
        continue
    s, p = S[st], z[3] or 0
    s['zips'] += 1
    s['pop'] += p
    for k, i in (('own', 5), ('commute', 6), ('bb', 7)):
        if z[i] is not None and p > 0:
            s['w'][k] += z[i] * p
            s['n'][k] += p
    if z[4] is not None and p > 0:
        s['vals'].append((z[4], p))

def wmedian(v):
    v = sorted(v)
    half, acc = sum(p for _, p in v) / 2, 0
    for x, p in v:
        acc += p
        if acc >= half:
            return x

out = {}
for st, s in S.items():
    out[st] = {
        'pop': s['pop'], 'zips': s['zips'], 'counties': s['counties'],
        'value': wmedian(s['vals']) if s['vals'] else None,
        'own': round(s['w']['own'] / s['n']['own'], 1) if s['n']['own'] else None,
        'commute': round(s['w']['commute'] / s['n']['commute'], 1) if s['n']['commute'] else None,
        'bb': round(s['w']['bb'] / s['n']['bb'], 1) if s['n']['bb'] else None,
    }

# ranks among the states here (1 = most people, highest value, most owners, shortest commute, most broadband)
def rank(key, reverse=True):
    order = sorted([st for st in out if out[st][key] is not None], key=lambda st: out[st][key], reverse=reverse)
    for i, st in enumerate(order):
        out[st].setdefault('rank', {})[key] = i + 1
for key, rev in (('pop', True), ('value', True), ('own', True), ('commute', False), ('bb', True)):
    rank(key, rev)

# largest cities (top 5 by population)
towns = collections.defaultdict(list)
for name, st, pop in misc['towns']:
    towns[st].append((pop, name))
for st in out:
    out[st]['cities'] = [[n, p] for p, n in sorted(towns.get(st, []), reverse=True)[:5]]

# FEMA declarations since 2000, all counties in the state, by type
dis = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, '']))
for geoid, kind, n, last in misc['disasters']:
    st = st_of.get(geoid)
    if not st:
        continue
    d = dis[st][kind]
    d[0] += n
    d[1] = max(d[1], last or '')
for st in out:
    rows = sorted(([k, v[0], v[1]] for k, v in dis[st].items()), key=lambda r: -r[1])
    out[st]['dis_total'] = sum(r[1] for r in rows)
    out[st]['dis'] = rows[:5]

# NOAA billion-dollar disasters 1980-2024 touching the state, by hazard
haz = collections.defaultdict(list)
for st, h, events, cost in misc['hazards']:
    haz[st].append([h, events, cost])
for st in out:
    rows = sorted(haz.get(st, []), key=lambda r: -r[2])
    out[st]['haz'] = rows[:5]
    out[st]['haz_total'] = [sum(r[1] for r in haz.get(st, [])), round(sum(r[2] for r in haz.get(st, [])), 1)]

out = {st: out[st] for st in sorted(out)}
json.dump({'states': out, 'of': len(out)}, open('public/assets/mlc/states.json', 'w'), separators=(',', ':'))
print(len(out), 'states;', 'CA:', json.dumps(out.get('CA'))[:400])
