/** Close-up pictures of a place from NASA's public image service (GIBS). The service sees which area is asked for. */
const SERVICE = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi';
export const LIGHTS = 'VIIRS_Black_Marble', LAND = 'BlueMarble_NextGeneration';
/** West, south, east, north: `half` degrees of latitude each way, and the same distance on the ground east and west. */
export function around(lat: number, lon: number, half: number): [number, number, number, number] {
  const wide = Math.min(20, half / Math.max(0.15, Math.cos((lat * Math.PI) / 180))), s = Math.max(-90, Math.min(90 - 2 * half, lat - half)), w = Math.max(-180, Math.min(180 - 2 * wide, lon - wide));
  return [w, s, w + 2 * wide, s + 2 * half];
}
export const picture = (layer: string, [w, s, e, n]: [number, number, number, number], width: number, height = width): string =>
  `${SERVICE}?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=${layer}&CRS=EPSG:4326&BBOX=${[s, w, n, e].map((v) => v.toFixed(3)).join(',')}&WIDTH=${width}&HEIGHT=${height}&FORMAT=image/jpeg`;

export const WAITS = [1500, 5000, 12000]; // ms before each new try
/** Tries again when NASA's service drops or stalls on a picture, for as long as it is still wanted. */
export async function again<T>(get: () => Promise<T>, wanted: () => boolean, waits = WAITS, patience = 25000): Promise<T> {
  for (let i = 0; ; i++) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try { return await Promise.race([get(), new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error('too slow')), patience)))]); }
    catch (e) { if (i >= waits.length || !wanted()) throw e; }
    finally { clearTimeout(timer); }
    await new Promise((k) => setTimeout(k, waits[i]));
    if (!wanted()) throw new Error('no longer needed');
  }
}
