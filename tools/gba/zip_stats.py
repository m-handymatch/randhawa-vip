#!/usr/bin/env python3
"""Building figures per ZIP code from the GlobalBuildingAtlas (lower 48 states).

    python tools/gba/zip_stats.py shapes --out zips.geojsonl          # ZIP outlines from the site's database
    python tools/gba/zip_stats.py tile w125_n40_w120_n35.parquet --zips zips.geojsonl --out part.json
    python tools/gba/zip_stats.py merge parts/ --out zip_stats.json

Each building is counted in the ZIP its centre falls in. Per ZIP we keep sums that add up across
tiles: buildings, footprint area, floor area (footprint x floors, 3 m a floor), buildings with
4+ floors and 10+ floors, and buildings with a footprint of 5,000 m2 or more.
Data: GlobalBuildingAtlas (Zhu et al., TUM), CC BY-NC 4.0. Runs on GitHub: .github/workflows/gba-zipstats.yml.
"""
import argparse
import glob
import json
import math
import os
import shutil
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get("GBA_BASE", "https://data.source.coop/tge-labs/globalbuildingatlas-lod1/")
SB = "https://pipzvzxcfvsxyiwmqpyv.supabase.co/rest/v1/"
SBK = "sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN"      # public read-only key (also in the site's pages)
FIELDS = ["buildings", "footprint_m2", "floor_m2", "n_4plus", "n_10plus", "n_large"]


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def shapes(out):
    """Every ZIP outline (public table map_zip_shapes), one GeoJSON feature per line."""
    n, start = 0, 0
    with open(out, "w") as f:
        while True:
            req = urllib.request.Request(SB + "map_zip_shapes?select=geoid,coords&order=geoid",
                                         headers={"apikey": SBK, "Authorization": "Bearer " + SBK, "Range": f"{start}-{start + 999}"})
            rows = json.load(urllib.request.urlopen(req, timeout=120))
            for r in rows:
                c = r["coords"]
                depth, x = 0, c
                while isinstance(x, list):
                    depth, x = depth + 1, x[0]
                geom = {"type": "MultiPolygon", "coordinates": c if depth == 4 else [c]}
                f.write(json.dumps({"zip": r["geoid"].lstrip("Z"), "geometry": geom}) + "\n")
            n += len(rows)
            if len(rows) < 1000:
                break
            start += 1000
    log("ZIP outlines:", n)


def fetch(name, dest_dir):
    path = os.path.join(dest_dir, name)
    if os.path.exists(path):
        return path
    part = path + ".part"
    for attempt in range(4):
        try:
            with urllib.request.urlopen(BASE + name, timeout=180) as r, open(part, "wb") as f:
                shutil.copyfileobj(r, f, 8 << 20)
            os.replace(part, path)
            return path
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            err = e
        except Exception as e:
            err = e
        time.sleep(10 * (attempt + 1))
    raise SystemExit(f"could not download {name}: {err}")


def tile(name, zips_file, out, src):
    import numpy as np
    import pyarrow.parquet as pq
    import shapely
    from shapely import STRtree

    # tile box from the name: w125_n40_w120_n35 -> lon -125..-120, lat 35..40
    p = name.replace(".parquet", "").split("_")
    lon = lambda s: -int(s[1:]) if s[0] == "w" else int(s[1:])
    w, e, n, s_ = lon(p[0]), lon(p[2]), int(p[1][1:]), int(p[3][1:])
    box = shapely.box(w - 0.5, s_ - 0.5, e + 0.5, n + 0.5)
    zips, geoms = [], []
    with open(zips_file) as f:
        for line in f:
            r = json.loads(line)
            g = shapely.geometry.shape(r["geometry"])
            if g.intersects(box):
                zips.append(r["zip"]); geoms.append(g)
    result = {"tile": name, "zips": {}, "buildings_seen": 0, "unassigned": 0}
    if not zips:
        log("no ZIPs near", name); json.dump(result, open(out, "w")); return
    tree = STRtree(geoms)
    os.makedirs(src, exist_ok=True)
    path = fetch(name, src)
    if not path:
        log("no such tile", name); json.dump(result, open(out, "w")); return
    pf = pq.ParquetFile(path)
    names = pf.schema_arrow.names
    gcol = next(c for c in names if c.lower() in ("geometry", "geom", "wkb_geometry"))
    hcol = next((c for c in names if "height" in c.lower()), None)
    acc = np.zeros((len(zips), len(FIELDS)))
    for batch in pf.iter_batches(batch_size=250_000, columns=[gcol] + ([hcol] if hcol else [])):
        g = shapely.from_wkb(batch.column(gcol).to_numpy(zero_copy_only=False))
        ok = ~shapely.is_empty(g)
        g = g[ok]
        h = batch.column(hcol).to_numpy(zero_copy_only=False).astype("float64")[ok] if hcol else np.full(len(g), np.nan)
        h = np.where((h > 0) & (h < 900), h, np.nan)
        c = shapely.centroid(g)
        lat = shapely.get_y(c)
        area = shapely.area(g) * (111320.0 ** 2) * np.cos(np.radians(lat))      # m2, good enough at building scale
        floors = np.where(np.isnan(h), 1, np.maximum(1, np.round(h / 3.0)))
        pairs = tree.query(c, predicate="intersects")                        # (building, zip) pairs
        result["buildings_seen"] += len(g)
        if pairs.shape[1] == 0:
            result["unassigned"] += len(g); continue
        bi, zi = pairs
        first = np.unique(bi, return_index=True)[1]                         # a centre on a shared edge counts once
        bi, zi = bi[first], zi[first]
        result["unassigned"] += len(g) - len(bi)
        vals = np.stack([np.ones(len(bi)), area[bi], area[bi] * floors[bi], (floors[bi] >= 4), (floors[bi] >= 10), (area[bi] >= 5000)], axis=1)
        np.add.at(acc, zi, vals)
    os.remove(path)
    for k, z in enumerate(zips):
        if acc[k, 0] > 0:
            result["zips"][z] = [int(acc[k, 0]), round(float(acc[k, 1])), round(float(acc[k, 2])), int(acc[k, 3]), int(acc[k, 4]), int(acc[k, 5])]
    json.dump(result, open(out, "w"))
    log(name, "buildings", result["buildings_seen"], "in ZIPs", result["buildings_seen"] - result["unassigned"], "ZIPs", len(result["zips"]))


def merge(folder, out):
    tot, tiles, seen, unassigned = {}, [], 0, 0
    for pth in sorted(glob.glob(os.path.join(folder, "**", "*.json"), recursive=True)):
        r = json.load(open(pth))
        if "tile" not in r:
            continue
        tiles.append(r["tile"]); seen += r["buildings_seen"]; unassigned += r["unassigned"]
        for z, v in r["zips"].items():
            t = tot.setdefault(z, [0] * len(FIELDS))
            for i in range(len(FIELDS)):
                t[i] += v[i]
    json.dump({"source": "GlobalBuildingAtlas (TUM), CC BY-NC 4.0", "fields": FIELDS, "tiles": len(tiles),
               "buildings": seen, "unassigned": unassigned, "zips": tot}, open(out, "w"), separators=(",", ":"))
    log("merged", len(tiles), "tiles,", len(tot), "ZIPs,", seen, "buildings,", unassigned, "outside any ZIP")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["shapes", "tile", "merge", "tiles"])
    ap.add_argument("arg", nargs="?")
    ap.add_argument("--zips", default="zips.geojsonl")
    ap.add_argument("--out", default="out.json")
    ap.add_argument("--src", default="gba_tiles")
    a = ap.parse_args()
    if a.mode == "shapes":
        shapes(a.out)
    elif a.mode == "tile":
        tile(a.arg, a.zips, a.out, a.src)
    elif a.mode == "merge":
        merge(a.arg, a.out)
    elif a.mode == "tiles":                         # the 5x5-degree tiles covering the lower 48
        names = []
        for w_lon in range(125, 65, -5):
            for n_lat in range(25, 55, 5):
                names.append(f"w{w_lon:03d}_n{n_lat:02d}_w{w_lon - 5:03d}_n{n_lat - 5:02d}.parquet")
        print(json.dumps(names))


if __name__ == "__main__":
    sys.exit(main())
