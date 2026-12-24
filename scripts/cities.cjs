// Builds src/lib/cities.json: places with 100,000 people or more, from GeoNames (CC BY 4.0) through the all-the-cities package.
// npm i --no-save all-the-cities && node scripts/cities.cjs
const fs = require('fs');
const names = new Intl.DisplayNames('en', { type: 'region' });
const rows = require(process.argv[2] || 'all-the-cities').filter((c) => c.population >= 100000).sort((a, b) => b.population - a.population)
  .map((c) => [c.name, c.country, +c.loc.coordinates[1].toFixed(2), +c.loc.coordinates[0].toFixed(2)]);
fs.writeFileSync('src/lib/cities.json', JSON.stringify(rows));
console.log(rows.length, rows.slice(0, 3), names.of('US'), fs.statSync('src/lib/cities.json').size);
