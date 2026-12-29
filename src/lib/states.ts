/** The 50 states and Washington, D.C.: what panels make there, and what homes pay for electricity. Built by scripts/citysun.ts. */
import { cities, towns, type City } from './geo';
import data from './states.json';

export interface State { code: string; name: string; places: number; perKw: number; least: number; leastNear: string; most: number; mostNear: string; cents: number }
export const states = data.rows as State[], PRICE_MONTH = data.month;
export const PRICE_SOURCE = 'https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_6_a';
export const inUS = states.reduce((n, s) => n + s.places, 0);
/** Dollars a year from one kilowatt if every kilowatt-hour replaces one the home would have bought. */
export const worth = (s: State): number => Math.round((s.perKw * s.cents) / 100);
const area = (s: State) => (s.code === 'DC' ? 'District of Columbia' : s.name);
export const stateOf = (p: { iso: string; region?: string }): State | undefined => (p.iso === 'US' && p.region ? states.find((s) => s.name === p.region || area(s) === p.region) : undefined);
/** Every listed place in a state, largest first. Smaller ones appear once loadTowns has finished. */
export const placesIn = (s: State): City[] => [...cities.filter((c) => c.iso === 'US' && c.region === area(s)), ...towns.filter((c) => c.region === area(s))];
