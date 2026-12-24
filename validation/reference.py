"""Compares the browser model with pvlib, using hour-by-hour weather records.

pvlib ships two typical-year weather files (TMY3, from the US National Solar
Radiation Database). For each, this runs a full hourly simulation and writes the
answer beside the monthly averages that Sunledger would have been given.

pip install pvlib && python validation/reference.py
"""
import json, os
import numpy as np, pandas as pd, pvlib

DATA = os.path.join(os.path.dirname(pvlib.__file__), "data")
out = []
for file, name in (("723170TYA.CSV", "Greensboro, North Carolina"), ("703165TY.csv", "Sand Point, Alaska")):
    df, meta = pvlib.iotools.read_tmy3(os.path.join(DATA, file), coerce_year=2001, map_variables=True)
    lat, lon = meta["latitude"], meta["longitude"]
    mid = df.index - pd.Timedelta("30min")  # records are hour-ending averages
    sun = pvlib.solarposition.get_solarposition(mid, lat, lon, meta["altitude"], temperature=df.temp_air.values)
    sun.index = df.index
    extra = pd.Series(pvlib.irradiance.get_extra_radiation(mid).values, df.index)
    air = pvlib.atmosphere.get_relative_airmass(sun.apparent_zenith)
    month = np.array(mid.month)
    days = np.array([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31])
    case = dict(name=name, lat=round(lat, 3), sun=(df.ghi.groupby(month).sum().values / 1000 / days).round(3).tolist(), temp=df.temp_air.groupby(month).mean().round(2).tolist(), runs=[])
    for tilt, facing in ((0, 180), (20, 180), (40, 180), (60, 180), (30, 90), (30, 270), (30, 0), (90, 180)):
        p = pvlib.irradiance.get_total_irradiance(tilt, facing, sun.apparent_zenith, sun.azimuth, df.dni, df.ghi, df.dhi, extra, air, albedo=0.2, model="perez")
        aoi = pvlib.irradiance.aoi(tilt, facing, sun.apparent_zenith, sun.azimuth)
        useful = p.poa_direct * pvlib.iam.ashrae(aoi) + p.poa_diffuse * 0.95
        cell = pvlib.temperature.noct_sam(p.poa_global.clip(lower=0), df.temp_air, df.wind_speed, noct=48, module_efficiency=0.20, array_height=1, mount_standoff=4)
        dc = pvlib.pvsystem.pvwatts_dc(useful, cell.fillna(df.temp_air), pdc0=1, gamma_pdc=-0.0035, k=0.005, cap_adjustment=True).fillna(0).clip(lower=0) * 0.86
        ac = pd.Series(pvlib.inverter.pvwatts(dc.values, pdc0=1 / 1.2 / 0.96, eta_inv_nom=0.96), df.index).groupby(month).sum()
        case["runs"].append(dict(tilt=tilt, facing=facing, annual=round(float(ac.sum()), 1), monthly=ac.round(2).tolist(), onPanel=round(float(p.poa_global.fillna(0).sum() / 1000), 1)))
    out.append(case)
json.dump(out, open("tests/reference.json", "w"), indent=1)
