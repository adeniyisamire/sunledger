/** Published local figures to hold an estimate against. Add one only with a public source. */
export interface Local { who: string; url: string; area: string; lat: number; lon: number; /** km */ within: number; /** kWh a year for each kW, unshaded */ perKw: number; read: string }

export const LOCAL: Local[] = [
  { who: 'Seattle City Light', url: 'https://seattle.gov/city-light/business-solutions/renewable-energy-services/solar-programs-for-businesses', area: 'the Seattle area', lat: 47.61, lon: -122.33, within: 60, perKw: 1000, read: '23 December 2026' },
];

export function nearby(lat: number, lon: number): Local | undefined {
  const r = Math.PI / 180, km = (a: Local) => 12742 * Math.asin(Math.sqrt(Math.sin(((a.lat - lat) * r) / 2) ** 2 + Math.cos(lat * r) * Math.cos(a.lat * r) * Math.sin(((a.lon - lon) * r) / 2) ** 2));
  return LOCAL.find((l) => km(l) <= l.within);
}
/** How far the estimate sits from the local figure, as a share. */
export const against = (perKw: number, l: Local): number => perKw / l.perKw - 1;
