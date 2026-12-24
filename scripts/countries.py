"""Builds src/lib/countries.json from Our World in Data's energy dataset.

python scripts/countries.py owid-energy-data.csv
Source: https://github.com/owid/energy-data (Ember and the Energy Institute, processed by OWID).
"""
import csv, json, sys
import pycountry

NUMERIC = {c.alpha_3: c.numeric for c in pycountry.countries} 
num = lambda r, k, d: round(float(r[k]), d) if r[k] else None
by = {}
for r in csv.DictReader(open(sys.argv[1], encoding="utf-8")):
    if r["iso_code"] in NUMERIC and int(r["year"]) >= 2000:
        by.setdefault(r["iso_code"], []).append(r)
ISO2 = {c.alpha_3: c.alpha_2 for c in pycountry.countries}
out = []
for iso, rows in by.items():
    share = {r["year"]: num(r, "solar_share_elec", 3) for r in rows if r["solar_share_elec"]}
    if not share:
        continue
    y = max(share)
    last = next(r for r in rows if r["year"] == y)
    carbon = [r for r in rows if r["carbon_intensity_elec"]]
    out.append(dict(id=NUMERIC[iso], iso=ISO2[iso], name=last["country"], year=int(y), share=share[y], solarPerPerson=num(last, "solar_elec_per_capita", 1), usePerPerson=num(last, "per_capita_electricity", 0),
                    solarTwh=num(last, "solar_electricity", 3), carbon=num(carbon[-1], "carbon_intensity_elec", 0) if carbon else None, carbonYear=int(carbon[-1]["year"]) if carbon else None,
                    history=[share.get(str(k)) for k in range(2000, int(max(share)) + 1)]))
out.sort(key=lambda c: c["name"])
json.dump(out, open("src/lib/countries.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(out), max(c["year"] for c in out), sorted(((c["share"], c["name"], c["year"]) for c in out), reverse=True)[:6])
