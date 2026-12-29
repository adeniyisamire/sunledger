"""Builds the world record the site ships with. Runs on GitHub: Actions > NASA record.

public/nasa.png   NASA POWER long-term monthly averages on a one-degree grid, twelve months stacked from January.
                  Red: sunlight on flat ground with real cloud, 0.04 kWh/m2 a day per step (CERES SYN1deg).
                  Green: air temperature, half a degree C per step, starting at -70 (MERRA-2, averaged to one degree).
                  Blue: cloud cover, half a percent per step (CERES SYN1deg).
src/lib/cities.json  Cities of 50,000 people or more, from GeoNames (CC BY 4.0). The last number is how much warmer, in tenths of
                  a degree, NASA's own half-degree cell is than the one-degree average. It matters in mountains.

public/towns.json    US places of 500 to 50,000 people, from GeoNames, in the same shape.

Then run: npx tsx scripts/citysun.ts
"""
import csv, datetime, io, json, zipfile
import numpy as np, requests, xarray as xr
from PIL import Image

S3 = "s3://nasa-power/"
def record(path):
    d = xr.open_zarr(S3 + path, storage_options={"anon": True}, consolidated=True)
    return d
sun = record("syn1deg/temporal/power_syn1deg_climatology_temporal_lst.zarr")
air = record("merra2/temporal/power_merra2_climatology_temporal_lst.zarr")
print("SUNSET", dict(sun.sizes), list(sun.coords), [v for v in sun.data_vars if "SFC_SW_DWN" in v or "CLOUD" in v])
print("AIR", dict(air.sizes), list(air.coords), "T2M" in air)
for d in (sun, air):
    for c in d.coords: print("COORD", c, d[c].values[:14], d[c].values[-2:])
    print("ATTR", {k: str(v)[:160] for k, v in d.attrs.items()})
print("UNITS", sun.ALLSKY_SFC_SW_DWN.attrs, sun.CLOUD_AMT.attrs, air.T2M.attrs)

def months(v):
    t = [x for x in v.dims if x not in ("lat", "lon")][0]
    return v.isel({t: slice(0, 12)}).transpose(t, "lat", "lon").load()
S, C, T = months(sun.ALLSKY_SFC_SW_DWN), months(sun.CLOUD_AMT), months(air.T2M)
lat, lon = np.arange(89.5, -90, -1), np.arange(-179.5, 180, 1)
unit = str(sun.ALLSKY_SFC_SW_DWN.attrs.get("units", ""))
factor = 1 / 3.6 if unit.upper().startswith("MJ") else 0.024 if unit.upper().startswith("W") else 1
S1 = S.sel(lat=lat, lon=lon, method="nearest").values * factor
C1 = C.sel(lat=lat, lon=lon, method="nearest").values
T1 = sum(T.interp(lat=np.clip(lat + a, -90, 90), lon=np.clip(lon + b, -180, 179.375)).values for a in (-.25, .25) for b in (-.25, .25)) / 4
print("RANGE", unit, np.nanmin(S1), np.nanmax(S1), np.isnan(S1).sum(), np.nanmin(T1), np.nanmax(T1), np.isnan(T1).sum(), np.nanmin(C1), np.nanmax(C1), np.isnan(C1).sum())
byte = lambda v: np.clip(np.nan_to_num(np.round(v)), 0, 255).astype("uint8")
rgb = np.stack([byte(S1 / .04), byte((T1 + 70) * 2), byte(C1 * 2)], -1).reshape(12 * 180, 360, 3)
Image.fromarray(rgb).save("public/nasa.png", optimize=True)

# The bundled numbers must match what NASA's own service answers.
N = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"]
for name, a, o in [("Sammamish", 47.6, -122.03), ("Phoenix", 33.45, -112.07), ("London", 51.51, -.13), ("Ile-Ife", 7.48, 4.56), ("Sydney", -33.87, 151.21), ("Delhi", 28.61, 77.21), ("Denver", 39.74, -104.99), ("Quito", -.18, -78.47)]:
    p = requests.get("https://power.larc.nasa.gov/api/temporal/climatology/point", params=dict(parameters="ALLSKY_SFC_SW_DWN,T2M,CLOUD_AMT", community="RE", latitude=a, longitude=o, format="JSON"), timeout=60).json()
    q = p["properties"]["parameter"]; r, c = int(90 - a), int(o + 180)
    print("CHECK", name, p["parameters"]["ALLSKY_SFC_SW_DWN"]["units"], "sun", [round(q["ALLSKY_SFC_SW_DWN"][m] - S1[i, r, c], 3) for i, m in enumerate(N)], "air", round(np.mean([q["T2M"][m] - T1[i, r, c] for i, m in enumerate(N)]), 2), "cloud", round(np.mean([q["CLOUD_AMT"][m] - C1[i, r, c] for i, m in enumerate(N)]), 2), p["header"].get("range") or p["header"].get("start"))

get = lambda f: requests.get("https://download.geonames.org/export/dump/" + f, timeout=120)
areas = {x[0]: x[1] for x in (l.split("\t") for l in get("admin1CodesASCII.txt").text.splitlines()) if len(x) > 1}
rows = []
with zipfile.ZipFile(io.BytesIO(get("cities15000.zip").content)) as z:
    for x in csv.reader(io.TextIOWrapper(z.open("cities15000.txt"), "utf8"), delimiter="\t", quoting=csv.QUOTE_NONE):
        if int(x[14]) >= 50000 and x[7] not in ("PPLX", "PPLH", "PPLQ", "PPLW", "PPLCH"):
            rows.append([x[1], x[8], round(float(x[4]), 2), round(float(x[5]), 2), int(x[14]), int(x[16]), areas.get(f"{x[8]}.{x[10]}", ""), x[17]])
rows.sort(key=lambda r: -r[4])
near = T.sel(lat=xr.DataArray([r[2] for r in rows], dims="c"), lon=xr.DataArray([r[3] for r in rows], dims="c"), method="nearest").mean(T.dims[0]).values
wide = T1.mean(0)
warm = [int(round(10 * (near[i] - wide[min(179, int(90 - r[2])), min(359, int(r[3] + 180))]))) for i, r in enumerate(rows)]
print("CHECK city warmth", max(warm), min(warm), sum(abs(w) > 10 for w in warm), [(r[0], w) for r, w in zip(rows, warm) if r[0] in ("Quito", "Denver", "Seattle")])
zones = sorted({r[7] for r in rows})
json.dump({"made": datetime.date.today().isoformat(), "zones": zones, "rows": [[*r[:7], zones.index(r[7]), w] for r, w in zip(rows, warm)]}, open("src/lib/cities.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("CITIES", len(rows), sum(r[4] >= 100000 for r in rows), rows[:2], [r for r in rows if r[0] in ("Sammamish", "Ile-Ife", "Ife")])

# Smaller places in the 50 states and Washington, D.C.: 500 people or more, below the 50,000 of the main list. Loaded only when needed.
towns = []
with zipfile.ZipFile(io.BytesIO(get("cities500.zip").content)) as z:
    for x in csv.reader(io.TextIOWrapper(z.open("cities500.txt"), "utf8"), delimiter="\t", quoting=csv.QUOTE_NONE):
        if x[8] == "US" and 500 <= int(x[14]) < 50000 and x[7] not in ("PPLX", "PPLH", "PPLQ", "PPLW", "PPLCH") and f"US.{x[10]}" in areas and "(historical)" not in x[1] and "Mobile Home" not in x[1]:
            towns.append([x[1], x[10], round(float(x[4]), 2), round(float(x[5]), 2), int(x[14]), int(x[16]), x[17]])
towns.sort(key=lambda r: -r[4])
near = T.sel(lat=xr.DataArray([r[2] for r in towns], dims="c"), lon=xr.DataArray([r[3] for r in towns], dims="c"), method="nearest").mean(T.dims[0]).values
warm = [int(round(10 * (near[i] - wide[min(179, int(90 - r[2])), min(359, int(r[3] + 180))]))) for i, r in enumerate(towns)]
zones = sorted({r[6] for r in towns})
states = {k[3:]: v for k, v in areas.items() if k.startswith("US.")}
json.dump({"made": datetime.date.today().isoformat(), "zones": zones, "states": states, "rows": [[*r[:6], zones.index(r[6]), w] for r, w in zip(towns, warm)]}, open("public/towns.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("TOWNS", len(towns), len(states), {s: sum(r[1] == s for r in towns) for s in states})

# Six city-light pictures for the front page, from NASA's Black Marble.
import os; os.makedirs("public/lights", exist_ok=True)
for name, a, o in [("seattle", 47.61, -122.33), ("lagos", 6.52, 3.38), ("phoenix", 33.45, -112.07), ("london", 51.51, -.13), ("delhi", 28.65, 77.2), ("chengdu", 30.66, 104.07)]:
    h, w = .55, .55 / np.cos(np.radians(a))
    r = requests.get("https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi", params=dict(SERVICE="WMS", REQUEST="GetMap", VERSION="1.3.0", LAYERS="VIIRS_Black_Marble", CRS="EPSG:4326", BBOX=f"{a-h},{o-w},{a+h},{o+w}", WIDTH=480, HEIGHT=480, FORMAT="image/jpeg"), timeout=90)
    r.raise_for_status(); open(f"public/lights/{name}.jpg", "wb").write(r.content)
