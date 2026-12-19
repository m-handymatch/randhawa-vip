#!/usr/bin/env python3
"""Build one metro's 3D-building map file (PMTiles) from the GlobalBuildingAtlas.

    python tools/gba/build_metro.py 41940            # San Jose metro, by its CBSA code
    python tools/gba/build_metro.py 41940 --src DIR  # read atlas tiles already in DIR

Steps: download the atlas tiles the metro needs (5x5-degree Parquet files from
Source Cooperative), keep the buildings whose outline touches the metro's box,
write them with their height, and run tippecanoe to make <cbsa>.pmtiles.

Data: GlobalBuildingAtlas (Zhu et al., Technical University of Munich), CC BY-NC 4.0.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request

import numpy as np
import pyarrow.parquet as pq
import shapely

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get("GBA_BASE", "https://data.source.coop/tge-labs/globalbuildingatlas-lod1/")


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def fetch(name, dest_dir):
    """Download one atlas tile (skips it if already there). Returns its path, or None if the tile doesn't exist."""
    path = os.path.join(dest_dir, name)
    if os.path.exists(path):
        return path
    part = path + ".part"
    for attempt in range(4):
        try:
            log("downloading", name)
            with urllib.request.urlopen(BASE + name, timeout=120) as r, open(part, "wb") as f:
                shutil.copyfileobj(r, f, 8 << 20)
            os.replace(part, path)
            log("  saved", name, f"{os.path.getsize(path) / 1e6:,.0f} MB")
            return path
        except urllib.error.HTTPError as e:
            if e.code == 404:
                log("  no such tile (open water)", name)
                return None
            err = e
        except Exception as e:  # network hiccup: try again
            err = e
        time.sleep(10 * (attempt + 1))
    raise SystemExit(f"could not download {name}: {err}")


def pick_columns(schema):
    """Find the outline column (WKB) and the height column, whatever they are called."""
    names = schema.names
    geom = next((n for n in names if n.lower() in ("geometry", "geom", "wkb_geometry")), None)
    height = next((n for n in names if "height" in n.lower()), None)
    if not geom:
        raise SystemExit(f"no geometry column in {names}")
    if not height:
        log("  warning: no height column in", names, "- buildings will get a default height")
    return geom, height


def buildings(path, bbox, out, stats):
    """Stream one tile, write the buildings inside bbox to `out` as GeoJSON lines."""
    w, s, e, n = bbox
    pf = pq.ParquetFile(path)
    geom_col, h_col = pick_columns(pf.schema_arrow)
    cols = [geom_col] + ([h_col] if h_col else [])
    for batch in pf.iter_batches(batch_size=200_000, columns=cols):
        geoms = shapely.from_wkb(batch.column(geom_col).to_numpy(zero_copy_only=False))
        b = shapely.bounds(geoms)                     # xmin, ymin, xmax, ymax per building
        keep = (b[:, 0] <= e) & (b[:, 2] >= w) & (b[:, 1] <= n) & (b[:, 3] >= s)
        stats["seen"] += len(geoms)
        if not keep.any():
            continue
        g = geoms[keep]
        if h_col:
            h = batch.column(h_col).to_numpy(zero_copy_only=False).astype("float64")[keep]
            h = np.where((h > 0) & (h < 900), h, np.nan)          # -999 means no data
        else:
            h = np.full(len(g), np.nan)
        stats["missing_height"] += int(np.isnan(h).sum())
        h = np.where(np.isnan(h), 6.0, h)                        # no height: draw as a two-storey building
        ok = ~shapely.is_empty(g)                                 # tippecanoe rounds coordinates itself
        g, h = g[ok], h[ok]
        gj = shapely.to_geojson(g)
        for geo, hh in zip(gj, h):
            out.write('{"type":"Feature","properties":{"h":%.1f},"geometry":%s}\n' % (hh, geo))
        stats["kept"] += len(g)
        stats["seen"] += 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cbsa")
    ap.add_argument("--src", default="gba_tiles", help="folder for downloaded atlas tiles")
    ap.add_argument("--out", default="out", help="folder for the finished .pmtiles")
    ap.add_argument("--keep-tiles", action="store_true", help="don't delete atlas tiles afterwards")
    a = ap.parse_args()

    metros = {m["cbsa"]: m for m in json.load(open(os.path.join(HERE, "metros.json")))}
    if a.cbsa not in metros:
        raise SystemExit(f"unknown CBSA {a.cbsa}")
    m = metros[a.cbsa]
    os.makedirs(a.src, exist_ok=True)
    os.makedirs(a.out, exist_ok=True)
    log(f"{m['name']} ({a.cbsa}) box {m['bbox']} tiles {m['tiles']}")

    seq = os.path.join(a.out, f"{a.cbsa}.geojsonl")
    stats = {"seen": 0, "kept": 0, "missing_height": 0}
    with open(seq, "w") as out:
        for t in m["tiles"]:
            p = fetch(t, a.src)
            if p:
                buildings(p, m["bbox"], out, stats)
                log(f"  {t}: kept {stats['kept']:,} of {stats['seen']:,} so far")
                if not a.keep_tiles:
                    os.remove(p)                        # free the disk before the next tile
    log("buildings:", stats)
    if not stats["kept"]:
        raise SystemExit("no buildings found in the box")

    pm = os.path.join(a.out, f"{a.cbsa}.pmtiles")
    cmd = ["tippecanoe", "-o", pm, "--force", "-q", "-P",
           "-l", "b",                                  # layer name the map uses
           "-Z", "12", "-z", "15",                    # full detail at 15; the map zooms in beyond that
           "--drop-densest-as-needed", "--extend-zooms-if-still-dropping",
           "--no-tile-size-limit", "--detect-shared-borders",
           "-n", f"GlobalBuildingAtlas: {m['name']}",
           "-A", "GlobalBuildingAtlas (TUM), CC BY-NC 4.0",
           seq]
    log("tippecanoe:", " ".join(cmd))
    subprocess.run(cmd, check=True)
    os.remove(seq)
    if not a.keep_tiles:
        shutil.rmtree(a.src, ignore_errors=True)
    meta = {"cbsa": a.cbsa, "name": m["name"], "bbox": m["bbox"], "buildings": stats["kept"],
            "missing_height": stats["missing_height"], "bytes": os.path.getsize(pm)}
    json.dump(meta, open(os.path.join(a.out, f"{a.cbsa}.json"), "w"))
    log("done:", meta)


if __name__ == "__main__":
    sys.exit(main())
