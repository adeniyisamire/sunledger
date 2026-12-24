import { dayOfSun, DAYS, type Climate } from './solar';

export interface Place { name: string; iso: string; lat: number; lon: number; region?: string; zone?: string }
export interface Weather extends Climate { source: string; kind: 'measured' | 'yours' }

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** Turns NASA POWER's answer into plain numbers, checking units and gaps. */
export function readPower(body: any): Climate {
  const sun = body?.properties?.parameter?.ALLSKY_SFC_SW_DWN, temp = body?.properties?.parameter?.T2M;
  const unit = String(body?.parameters?.ALLSKY_SFC_SW_DWN?.units ?? '');
  const factor = /^MJ/i.test(unit) ? 1 / 3.6 : /^W\/?m/i.test(unit) ? 0.024 : /^kW/i.test(unit) ? 1 : NaN;
  const take = (o: any, f: number) => MONTHS.map((m) => (typeof o?.[m] === 'number' && o[m] > -900 ? o[m] * f : NaN));
  const out = { sun: take(sun, factor), temp: take(temp, 1) };
  if ([...out.sun, ...out.temp].some(Number.isNaN)) throw new Error('NASA has no complete record for this spot.');
  return out;
}

export async function fetchWeather(p: Pick<Place, 'lat' | 'lon'>, get: typeof fetch = fetch): Promise<Weather> {
  const url = `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN,T2M&community=RE&latitude=${p.lat.toFixed(3)}&longitude=${p.lon.toFixed(3)}&format=JSON`;
  const res = await get(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error('NASA’s service did not answer.');
  return { ...readPower(await res.json()), kind: 'measured', source: 'NASA POWER long-term monthly averages' };
}

/** Spreads a yearly average over the months in proportion to the sun's height. Used when someone types their own figure. */
export function fromAverage(lat: number, perDay: number, temp = 15): Weather {
  const strength = DAYS.map((_, m) => dayOfSun(lat, m, 1).reduce((t, s) => t + s.toa * s.hours, 0));
  const mean = strength.reduce((t, s, m) => t + s * DAYS[m], 0) / 365;
  return { sun: strength.map((s) => (s / mean) * perDay), temp: DAYS.map(() => temp), kind: 'yours', source: 'the yearly average you entered' };
}

/** Shown before any lookup, so the page works without a connection. */
export const EXAMPLE: { place: Place; weather: Weather } = {
  place: { name: 'Greensboro', iso: 'US', lat: 36.10, lon: -79.95 },
  weather: {
    sun: [2.414, 3.063, 4.251, 5.41, 5.636, 6.251, 6.083, 5.615, 4.427, 3.589, 2.435, 2.243],
    temp: [0.3, 5.0, 11.4, 14.7, 19.0, 23.6, 25.4, 24.8, 20.1, 13.1, 10.8, 4.2], kind: 'measured', source: 'a typical year in the US National Solar Radiation Database',
  },
};
