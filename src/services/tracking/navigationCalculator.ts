import { GeoPoint } from './types';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

const COMPASS_POINTS = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
] as const;

/**
 * Converts a compass bearing in degrees [0, 360) into a 16-point cardinal label.
 */
export function getCompassFromHeading(deg: number): string {
  if (!Number.isFinite(deg)) return 'N';
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 22.5) % 16;
  return COMPASS_POINTS[idx];
}

/**
 * Computes initial great-circle bearing in degrees [0, 360) from point 1 to point 2.
 */
export function initialBearingDeg(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const dLambda = (lon2 - lon1) * DEG_TO_RAD;

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);

  const theta = Math.atan2(y, x);
  return ((theta * RAD_TO_DEG) % 360 + 360) % 360;
}

/**
 * Computes instantaneous heading along a smooth trajectory between current and look-ahead points.
 */
export function computeInstantaneousHeading(current: GeoPoint, lookAhead: GeoPoint): number {
  const raw = initialBearingDeg(
    current.latitude,
    current.longitude,
    lookAhead.latitude,
    lookAhead.longitude
  );
  return Math.round(raw) % 360;
}
