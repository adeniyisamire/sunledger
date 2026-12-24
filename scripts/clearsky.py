"""Builds public/clearsky.png: sunlight each month if there were never a cloud.

Ineichen and Perez clear-sky model over a 2-degree world grid, with the monthly haze
(Linke turbidity) and elevation maps that ship with pvlib. Twelve 180x90 maps are
stacked top to bottom, January first. A grey level of 1 is 0.04 kWh per m2 per day.

pip install pvlib h5py pillow && python scripts/clearsky.py
"""
import os
import h5py, numpy as np, pvlib
from PIL import Image

D = os.path.join(os.path.dirname(pvlib.__file__), "data")
haze = h5py.File(os.path.join(D, "LinkeTurbidities.h5"))["LinkeTurbidity"]          # 2160 x 4320 x 12, times 20
high = h5py.File(os.path.join(D, "Altitude.h5"))["Altitude"]                          # 2160 x 4320, coded
lat, lon = 89 - 2 * np.arange(90), -179 + 2 * np.arange(180)
r, c = ((90 - lat) * 12).astype(int).clip(0, 2159), ((lon + 180) * 12).astype(int).clip(0, 4319)
code = np.asarray(high)[np.ix_(r, c)].astype(float)
alt = np.where(code == 255, 0, code * 28 - 450).clip(0, 6000)                        # metres; 255 means no data, usually sea
turb = np.asarray(haze)[np.ix_(r, c, np.arange(12))].astype(float) / 20
phi = np.radians(lat)[:, None, None]
hours = np.radians((np.arange(0, 24, .5) + .25 - 12) * 15)[None, None, :]
rows = []
for m, n in enumerate((17, 47, 75, 105, 135, 162, 198, 228, 258, 288, 318, 344)):
    dec = np.radians(23.45) * np.sin(2 * np.pi * (284 + n) / 365)
    cosz = np.sin(phi) * np.sin(dec) + np.cos(phi) * np.cos(dec) * np.cos(hours)
    z = np.degrees(np.arccos(cosz.clip(-1, 1)))
    am = pvlib.atmosphere.get_relative_airmass(np.where(z < 90, z, np.nan))
    ama = np.nan_to_num(am * np.exp(-alt[:, :, None] / 8434.5), nan=99)
    ghi = pvlib.clearsky.ineichen(np.broadcast_to(z, ama.shape), ama, turb[:, :, m][:, :, None], alt[:, :, None], 1361 * (1 + .033 * np.cos(2 * np.pi * n / 365)))["ghi"]
    day = np.nan_to_num(ghi).sum(2) * .5 / 1000
    above = (cosz.clip(0) * 1.361 * (1 + .033 * np.cos(2 * np.pi * n / 365))).sum(2) * .5
    # The formula runs high on mountains, so no day may pass the FAO clear-sky share (0.75 + 0.00002 per metre) by more than 0.05.
    rows.append(np.minimum(day, above * (.80 + 2e-5 * alt)))
grid = np.stack(rows)
Image.fromarray((np.concatenate(grid) / .04).round().clip(0, 255).astype(np.uint8), "L").save("public/clearsky.png", optimize=True)
at = lambda la, lo: grid[:, int((90 - la) // 2), int((lo + 180) // 2)].round(2).tolist()
print("max", grid.max(), "Greensboro", at(36.1, -79.95), "Sand Point", at(55.3, -160.5), "Lhasa", at(29.6, 91.1))
