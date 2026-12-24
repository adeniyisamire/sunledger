/** Fahrenheit, feet and miles, or Celsius, metres and kilometres. Starts from the browser's language and is remembered here only. */
const KEY = 'sunledger-units';
const first = (): 'us' | 'metric' => {
  try { const v = localStorage.getItem(KEY); if (v === 'us' || v === 'metric') return v; } catch { /* Storage can be blocked. */ }
  return typeof navigator !== 'undefined' && /^en-US|^es-US/i.test(navigator.language) ? 'us' : 'metric';
};
export const units = $state<{ kind: 'us' | 'metric' }>({ kind: first() });
export function setUnits(kind: 'us' | 'metric'): void { units.kind = kind; try { localStorage.setItem(KEY, kind); } catch { /* It still applies until the page closes. */ } }
export const degrees = (c: number): string => `${Math.round(units.kind === 'us' ? c * 1.8 + 32 : c)}°${units.kind === 'us' ? 'F' : 'C'}`;
export const height = (m: number): string => (units.kind === 'us' ? `${Math.round(m * 3.28084).toLocaleString('en')} feet` : `${Math.round(m).toLocaleString('en')} m`);
export const distance = (km: number): string => (units.kind === 'us' ? `${Math.round(km * 0.621371).toLocaleString('en')} miles` : `${Math.round(km).toLocaleString('en')} km`);
