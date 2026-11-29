"""Build the market snapshot data for agent pages from Zillow Research's public CSVs.

Data: Zillow Research, https://www.zillow.com/research/data/ (credited on every page that shows it).

ZIP code level (required): Zillow Home Value Index (ZHVI), last 25 months, for the trend line.
ZIP code level (optional): Zillow Observed Rent Index (ZORI), latest typical rent and 12-month change.
Metro level (optional):    Market Heat Index, mean days to pending, homes for sale (inventory).

Writes public/data/market/<first 3 digits of ZIP>.json, e.g. 945.json:
  {"month": "2026-10",
   "zips":   {"94538": {"v": [1462, ..., 1490], "rent": [3400, 2.1], "metro": "San Jose, CA"}},
   "metros": {"San Jose, CA": {"heat": 62, "dtp": [18, 21], "inv": [1234, 1300]}}}
"v" is typical home value in $ thousands, oldest month first (last = "month").
Pairs are [latest, 12 months earlier] except rent, which is [latest $/month, % change over 12 months].
Optional files that fail to download are skipped; the page shows what it has.
"""
import csv, io, json, os, re, sys, urllib.error, urllib.request
from collections import defaultdict

BASE = os.environ.get("ZILLOW_BASE", "https://files.zillowstatic.com/research/public_csvs/")
ZHVI_ZIP = "zhvi/Zip_zhvi_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv"
ZORI_ZIP = ["zori/Zip_zori_uc_sfrcondomfr_sm_month.csv", "zori/Zip_zori_uc_sfrcondomfr_sm_sa_month.csv"]
METRO = {
    "heat": ["market_temp_index/Metro_market_temp_index_uc_sfrcondo_month.csv"],
    "dtp": ["mean_doz_pending/Metro_mean_doz_pending_uc_sfrcondo_sm_month.csv",
            "med_doz_pending/Metro_med_doz_pending_uc_sfrcondo_sm_month.csv"],
    "inv": ["invt_fs/Metro_invt_fs_uc_sfrcondo_sm_month.csv", "invt_fs/Metro_invt_fs_uc_sfrcondo_month.csv"],
}
MONTHS = 25
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "data", "market")


def rows(name):
    req = urllib.request.Request(BASE + name, headers={"User-Agent": "localconnect.site market data (GitHub Actions)"})
    res = urllib.request.urlopen(req, timeout=300)
    return csv.reader(io.TextIOWrapper(res, encoding="utf-8", newline=""))


def open_first(names, required=False):
    for n in names:
        try:
            it = rows(n)
            header = next(it)
            print(f"using {n}", file=sys.stderr)
            return it, header
        except (urllib.error.URLError, StopIteration, OSError) as e:
            print(f"skip {n}: {e}", file=sys.stderr)
    if required:
        sys.exit("Required file unavailable; leaving data unchanged")
    return None, None


def date_cols(header):
    return [i for i, h in enumerate(header) if re.match(r"^\d{4}-\d{2}-\d{2}$", h)]


def num(s):
    try:
        return float(s) if s not in ("", None) else None
    except ValueError:
        return None


def last_k(cells, idx):
    """Index (into idx) of the latest month with a value."""
    for k in range(len(idx) - 1, -1, -1):
        if num(cells[idx[k]]) is not None:
            return k
    return None


def metro_key(name):
    """'San Jose-Sunnyvale-Santa Clara, CA' and 'San Jose, CA' both become 'san jose, ca'."""
    if not name or "," not in name:
        return None
    city, st = name.rsplit(",", 1)
    return (city.split("-")[0].strip() + ", " + st.strip()[:2]).lower()


def main():
    zips, metro_names, month = {}, {}, None

    it, header = open_first([ZHVI_ZIP], required=True)
    col = {h: i for i, h in enumerate(header)}
    idx = date_cols(header)
    for cells in it:
        z = cells[col["RegionName"]].strip().zfill(5)
        if not re.match(r"^\d{5}$", z):
            continue
        k = last_k(cells, idx)
        if k is None or k < 12:
            continue
        series = [num(cells[i]) for i in idx[max(0, k - MONTHS + 1):k + 1]]
        # Fill small gaps with the previous value so the trend line has no holes.
        out, prev = [], None
        for v in series:
            prev = v if v is not None else prev
            out.append(None if prev is None else int(round(prev / 1000)))
        while out and out[0] is None:
            out.pop(0)
        if len(out) < 13:
            continue
        month = max(month or "", header[idx[k]][:7])
        mk = metro_key(cells[col["Metro"]]) if "Metro" in col else None
        if mk:
            metro_names[mk] = cells[col["Metro"]].strip()
        zips[z] = {"v": out, "m": mk}
    print(f"ZHVI: {len(zips)} ZIPs, month {month}", file=sys.stderr)
    if not zips:
        sys.exit("No ZIP data parsed; leaving data unchanged")

    it, header = open_first(ZORI_ZIP)
    if it:
        col = {h: i for i, h in enumerate(header)}
        idx = date_cols(header)
        n = 0
        for cells in it:
            z = cells[col["RegionName"]].strip().zfill(5)
            if z not in zips:
                continue
            k = last_k(cells, idx)
            if k is None:
                continue
            v = num(cells[idx[k]])
            then = num(cells[idx[k - 12]]) if k >= 12 else None
            zips[z]["rent"] = [int(round(v, -1)), round((v / then - 1) * 100, 1) if then else None]
            n += 1
        print(f"ZORI: {n} ZIPs", file=sys.stderr)

    metros = defaultdict(dict)
    for key, names in METRO.items():
        it, header = open_first(names)
        if not it:
            continue
        col = {h: i for i, h in enumerate(header)}
        idx = date_cols(header)
        for cells in it:
            if cells[col.get("RegionType", 0)].strip().lower() not in ("msa", "metro"):
                continue
            mk = metro_key(cells[col["RegionName"]])
            k = last_k(cells, idx)
            if not mk or k is None:
                continue
            v = num(cells[idx[k]])
            if key == "heat":
                metros[mk]["heat"] = int(round(v))
            else:
                then = num(cells[idx[k - 12]]) if k >= 12 else None
                metros[mk][key] = [int(round(v)), int(round(then)) if then is not None else None]
        print(f"{key}: {sum(1 for m in metros.values() if key in m)} metros", file=sys.stderr)

    groups = defaultdict(lambda: {"zips": {}, "metros": {}})
    for z, d in zips.items():
        g = groups[z[:3]]
        mk = d.pop("m")
        if mk and mk in metros:
            label = metro_names.get(mk, mk)
            d["metro"] = label
            g["metros"][label] = metros[mk]
        g["zips"][z] = d

    os.makedirs(OUT, exist_ok=True)
    for name in os.listdir(OUT):
        if name.endswith(".json") and name[:3] not in groups:
            os.remove(os.path.join(OUT, name))
    for z3, g in groups.items():
        with open(os.path.join(OUT, f"{z3}.json"), "w") as f:
            json.dump({"month": month, "source": "Zillow Research", **g}, f, separators=(",", ":"), sort_keys=True)
    print(f"wrote {len(groups)} files", file=sys.stderr)


if __name__ == "__main__":
    main()
