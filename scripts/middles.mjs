// Places a label on countries too small for the 1:110m outlines, using the finer 1:50m set.
// node scripts/middles.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { geoArea, geoCentroid } from 'd3-geo';
import { feature } from 'topojson-client';
const read = (f) => { const w = JSON.parse(readFileSync(f)); return feature(w, w.objects.countries).features; };
const big = new Set(read('node_modules/world-atlas/countries-110m.json').map((f) => f.id)), fine = read('node_modules/world-atlas/countries-50m.json');
const out = {};
for (const c of JSON.parse(readFileSync('src/lib/countries.json'))) {
  const f = !big.has(c.id) && fine.find((x) => x.id === c.id);
  if (!f) continue;
  const parts = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map((k) => ({ type: 'Polygon', coordinates: k })) : [f.geometry];
  out[c.iso] = geoCentroid(parts.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a))).reverse().map((v) => +v.toFixed(2));
}
writeFileSync('src/lib/middles.json', JSON.stringify(out));
console.log(Object.keys(out).length, out.CK, out.KI);
