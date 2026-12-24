/** Estimates what a fixed solar array produces from monthly averages of sunlight.
 *
 *  For each month's representative day the model splits daily sunlight into direct
 *  and scattered parts, spreads it over the hours, and works out what reaches the
 *  tilted panel. Losses for heat, reflection, wiring and the inverter follow.
 *  Sources for each step are in METHOD.md. Angles are degrees unless noted.
 */
export interface Climate { /** kWh per square metre per day on flat ground, 12 months */ sun: number[]; /** mean air temperature, °C, 12 months */ temp: number[] }
export interface Array_ { /** degrees from flat */ tilt: number; /** compass bearing the panel faces: 0 north, 90 east, 180 south */ facing: number; kw: number; /** share lost to dirt, wiring, shade and ageing, 0 to 1 */ losses: number }
export interface Output { /** kWh per month */ monthly: number[]; annual: number; /** kWh per square metre per year reaching the panel */ onPanel: number }

export const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** The day of each month whose sun path best matches the month's average (Klein, 1977). */
const TYPICAL_DAY = [17, 47, 75, 105, 135, 162, 198, 228, 258, 288, 318, 344];
const SOLAR_CONSTANT = 1.361;
const GROUND = 0.2;
const INVERTER = 0.96; // efficiency at its rating
const DC_PER_AC = 1.2; // panel size over inverter size
const DIM = 0.005; // output lost at a fifth of full sun, as a share of the panel's rating
const HEAT = -0.0035; // output change per °C above 25
const NOCT = 48; // cell temperature in standard mild conditions, roof mounted
const STEP = 0.25; // hours
const RAD = Math.PI / 180;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

interface Slice { cosZ: number; sinZ: number; cosA: number; sinA: number; beam: number; sky: number; total: number; toa: number; hours: number }

/** Sunlight through the typical day of a month, in slices of STEP hours. */
export function dayOfSun(lat: number, month: number, daily: number): Slice[] {
  const n = TYPICAL_DAY[month], phi = clamp(lat, -89.9, 89.9) * RAD;
  const dec = 23.45 * RAD * Math.sin((2 * Math.PI * (284 + n)) / 365);
  const reach = SOLAR_CONSTANT * (1 + 0.033 * Math.cos((2 * Math.PI * n) / 365));
  const sunset = Math.acos(clamp(-Math.tan(phi) * Math.tan(dec), -1, 1)); // radians from noon
  const above = (24 / Math.PI) * reach * (Math.cos(phi) * Math.cos(dec) * Math.sin(sunset) + sunset * Math.sin(phi) * Math.sin(dec));
  if (above < 0.05 || daily <= 0) return [];

  // Erbs et al. (1982): scattered share of a month's sunlight, from how clear the sky was.
  const k = clamp(daily / above, 0.3, 0.8);
  const scattered = sunset <= 81.4 * RAD ? 1.391 - 3.56 * k + 4.189 * k ** 2 - 2.137 * k ** 3 : 1.311 - 3.022 * k + 3.427 * k ** 2 - 1.821 * k ** 3;

  // Collares-Pereira and Rabl (1979): how the day's light spreads over the hours.
  const a = 0.409 + 0.5016 * Math.sin(sunset - Math.PI / 3), b = 0.6609 - 0.4767 * Math.sin(sunset - Math.PI / 3);
  const raw: { w: number; total: number; sky: number }[] = [];
  const count = Math.max(1, Math.round((2 * sunset) / (STEP * 15 * RAD))), dw = (2 * sunset) / count;
  let sumTotal = 0, sumSky = 0;
  for (let i = 0; i < count; i++) {
    const w = -sunset + (i + 0.5) * dw, shape = Math.max(0, Math.cos(w) - Math.cos(sunset));
    const total = shape * Math.max(0, a + b * Math.cos(w));
    raw.push({ w, total, sky: shape }); sumTotal += total; sumSky += shape;
  }
  const hours = dw / (15 * RAD);
  return raw.map(({ w, total, sky }) => {
    const cosZ = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(w);
    const sinZ = Math.sqrt(Math.max(0, 1 - cosZ * cosZ));
    const t = (daily * total) / sumTotal / hours, s = Math.min(t, (daily * scattered * sky) / sumSky / hours);
    // Compass direction of the sun, as cosine and sine of its bearing from north.
    const north = Math.cos(phi) * Math.sin(dec) - Math.sin(phi) * Math.cos(dec) * Math.cos(w), east = -Math.cos(dec) * Math.sin(w);
    return { cosZ, sinZ, cosA: sinZ > 1e-6 ? north / sinZ : 1, sinA: sinZ > 1e-6 ? east / sinZ : 0, beam: t - s, sky: s, total: t, toa: Math.max(0.001, reach * cosZ), hours };
  });
}

/** Share of rated DC power lost because panels are less efficient in weak light (Marion, 2008). */
const dimness = (g: number) => (g >= 1 ? 0 : g > 0.2 ? DIM * ((1 - g) / 0.8) : DIM * (1 - (1 - g / 0.2) ** 4));
/** AC out for DC in, both as a share of the panels' rating. Inverters waste more at part load (PVWatts version 5). */
function convert(dc: number): number {
  const limit = 1 / DC_PER_AC / INVERTER, z = dc / limit;
  if (z <= 0.0001) return 0;
  return Math.max(0, Math.min(1 / DC_PER_AC, (INVERTER / 0.9637) * (-0.0162 * z - 0.0059 / z + 0.9858) * dc));
}

/** Monthly output for one kilowatt, from ready-made days. Split out so many angles can be tried quickly. */
function run(days: Slice[][], temp: number[], tilt: number, facing: number, losses: number): { monthly: number[]; onPanel: number } {
  const cosT = Math.cos(tilt * RAD), sinT = Math.sin(tilt * RAD), cosF = Math.cos(facing * RAD), sinF = Math.sin(facing * RAD);
  let onPanel = 0;
  const monthly = days.map((slices, m) => {
    let kwh = 0, light = 0;
    for (const s of slices) {
      const cosI = Math.max(0, s.cosZ * cosT + s.sinZ * sinT * (s.cosA * cosF + s.sinA * sinF));
      const ratio = cosI / Math.max(s.cosZ, 0.087);
      // Hay and Davies (1980): light near the sun behaves like direct light.
      const near = clamp(s.beam / s.toa, 0, 1);
      const direct = (s.beam + s.sky * near) * ratio;
      const other = s.sky * (1 - near) * ((1 + cosT) / 2) + s.total * GROUND * ((1 - cosT) / 2);
      const kept = cosI > 0.05 ? clamp(1 - 0.05 * (1 / cosI - 1), 0, 1) : 0; // ASHRAE reflection loss
      const g = direct + other, useful = direct * kept + other * 0.95;
      const heat = 1 + HEAT * (temp[m] + ((NOCT - 20) / 0.8) * g - 25);
      kwh += convert(Math.max(0, useful * heat - dimness(useful)) * (1 - losses)) * s.hours; light += g * s.hours;
    }
    onPanel += light * DAYS[m];
    return kwh * DAYS[m];
  });
  return { monthly, onPanel };
}

export function produce(lat: number, climate: Climate, array: Array_): Output {
  const r = run(climate.sun.map((h, m) => dayOfSun(lat, m, h)), climate.temp, array.tilt, array.facing, array.losses);
  const monthly = r.monthly.map((x) => x * array.kw);
  return { monthly, annual: monthly.reduce((a, b) => a + b, 0), onPanel: r.onPanel };
}

export interface Angles { tilts: number[]; facings: number[]; /** yearly output per kW after losses, [tilt][facing] */ grid: number[][]; best: { tilt: number; facing: number; value: number } }

/** Yearly output for every direction a roof could face. */
export function everyAngle(lat: number, climate: Climate, losses = 0.14): Angles {
  const days = climate.sun.map((h, m) => dayOfSun(lat, m, h));
  const tilts = Array.from({ length: 10 }, (_, i) => i * 10), facings = Array.from({ length: 24 }, (_, i) => i * 15);
  const value = (t: number, f: number) => run(days, climate.temp, t, f, losses).monthly.reduce((a, b) => a + b, 0);
  const grid = tilts.map((t) => facings.map((f) => value(t, f)));
  const start = lat >= 0 ? 180 : 0;
  let best = { tilt: 0, facing: start, value: 0 };
  for (let t = 0; t <= 90; t += 1) { const v = value(t, start); if (v > best.value) best = { tilt: t, facing: start, value: v }; }
  return { tilts, facings, grid, best };
}
