"""Builds the world record the site ships with. Runs on GitHub: Actions > NASA record.

public/nasa.png   NASA POWER long-term monthly averages on a one-degree grid, twelve months stacked from January.
                  Red: sunlight on flat ground with real cloud, 0.04 kWh/m2 a day per step (CERES SYN1deg).
                  Green: air temperature, half a degree C per step, starting at -70 (MERRA-2, averaged to one degree).
                  Blue: cloud cover, half a percent per step (CERES SYN1deg).
src/lib/cities.json  Cities of 50,000 people or more, from GeoNames (CC BY 4.0).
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
for name, a, o in [("Skyline", 47.6, -122.03), ("Phoenix", 33.45, -112.07), ("London", 51.51, -.13), ("Ile-Ife", 7.48, 4.56), ("Sydney", -33.87, 151.21), ("Delhi", 28.61, 77.21), ("Denver", 39.74, -104.99), ("Quito", -.18, -78.47)]:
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
zones = sorted({r[7] for r in rows})
json.dump({"made": datetime.date.today().isoformat(), "zones": zones, "rows": [[*r[:7], zones.index(r[7])] for r in rows]}, open("src/lib/cities.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("CITIES", len(rows), sum(r[4] >= 100000 for r in rows), rows[:2], [r for r in rows if r[0] in ("Sammamish", "Ile-Ife", "Ife")])

# Close-up pictures from NASA's image service, to see which are worth showing.
W = "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi"
import os; os.makedirs("look", exist_ok=True)
for layer in ["BlueMarble_NextGeneration", "BlueMarble_ShadedRelief", "VIIRS_Black_Marble", "Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual", "HLS_S30_Nadir_BRDF_Adjusted_Reflectance"]:
    for name, a, o in [("seattle", 47.61, -122.33), ("lagos", 6.45, 3.39)]:
        h = 1.5; r = requests.get(W, params=dict(SERVICE="WMS", REQUEST="GetMap", VERSION="1.3.0", LAYERS=layer, CRS="EPSG:4326", BBOX=f"{a-h},{o-h},{a+h},{o+h}", WIDTH=512, HEIGHT=512, FORMAT="image/jpeg"), headers={"Origin": "https://example.org"}, timeout=90)
        print("GIBS", layer, name, r.status_code, r.headers.get("content-type"), r.headers.get("access-control-allow-origin"), len(r.content))
        if "image" in r.headers.get("content-type", ""): open(f"look/{layer}-{name}.jpg", "wb").write(r.content)
