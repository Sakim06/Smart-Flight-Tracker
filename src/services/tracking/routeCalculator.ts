import { FlightRouteSegments, GeoPoint, TrackingAirport } from './types';
import { initialBearingDeg } from './navigationCalculator';

const EARTH_RADIUS_KM = 6371.0088;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Computes Haversine great-circle distance in kilometers between two coordinates.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG_TO_RAD) *
      Math.cos(lat2 * DEG_TO_RAD) *
      Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return EARTH_RADIUS_KM * c;
}

/**
 * Spherical linear interpolation along a great-circle arc for fraction f in [0, 1].
 */
export function interpolateGreatCircle(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  f: number
): GeoPoint {
  const clamped = Math.min(1, Math.max(0, f));
  const phi1 = lat1 * DEG_TO_RAD;
  const lam1 = lon1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const lam2 = lon2 * DEG_TO_RAD;

  const cosPhi1 = Math.cos(phi1);
  const cosPhi2 = Math.cos(phi2);

  const x1 = cosPhi1 * Math.cos(lam1);
  const y1 = cosPhi1 * Math.sin(lam1);
  const z1 = Math.sin(phi1);

  const x2 = cosPhi2 * Math.cos(lam2);
  const y2 = cosPhi2 * Math.sin(lam2);
  const z2 = Math.sin(phi2);

  const dot = Math.min(1, Math.max(-1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);

  if (omega < 1e-6) {
    return { latitude: lat1, longitude: lon1 };
  }

  const sinOmega = Math.sin(omega);
  const a = Math.sin((1 - clamped) * omega) / sinOmega;
  const b = Math.sin(clamped * omega) / sinOmega;

  const x = a * x1 + b * x2;
  const y = a * y1 + b * y2;
  const z = a * z1 + b * z2;

  const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD_TO_DEG;
  const lon = Math.atan2(y, x) * RAD_TO_DEG;
  return { latitude: lat, longitude: lon };
}

/**
 * Offsets a geographic point by distanceKm along a given bearing in degrees.
 */
function offsetPointByBearing(
  lat: number,
  lon: number,
  bearingDeg: number,
  distanceKm: number
): GeoPoint {
  if (Math.abs(distanceKm) < 1e-5) {
    return { latitude: lat, longitude: lon };
  }
  const delta = distanceKm / EARTH_RADIUS_KM;
  const theta = bearingDeg * DEG_TO_RAD;
  const phi1 = lat * DEG_TO_RAD;
  const lam1 = lon * DEG_TO_RAD;

  const sinPhi2 =
    Math.sin(phi1) * Math.cos(delta) +
    Math.cos(phi1) * Math.sin(delta) * Math.cos(theta);
  const phi2 = Math.asin(Math.min(1, Math.max(-1, sinPhi2)));

  const y = Math.sin(theta) * Math.sin(delta) * Math.cos(phi1);
  const x = Math.cos(delta) - Math.sin(phi1) * Math.sin(phi2);
  let lam2 = lam1 + Math.atan2(y, x);
  lam2 = ((lam2 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;

  return {
    latitude: phi2 * RAD_TO_DEG,
    longitude: lam2 * RAD_TO_DEG,
  };
}

/**
 * Computes position along a great-circle route with smooth curved SID/STAR departure
 * and approach turns near airports so heading transitions look natural.
 */
export function computeRoutePointWithTurns(
  origin: TrackingAirport,
  destination: TrackingAirport,
  f: number,
  turnSign: 1 | -1,
  totalDistanceKm: number
): GeoPoint {
  const base = interpolateGreatCircle(
    origin.latitude,
    origin.longitude,
    destination.latitude,
    destination.longitude,
    f
  );

  let lateralKm = 0;
  const maxTurnKm = Math.min(75, Math.max(12, totalDistanceKm * 0.032));

  if (f > 0 && f < 0.14) {
    const t = f / 0.14;
    lateralKm = Math.sin(t * Math.PI) * maxTurnKm * turnSign;
  } else if (f > 0.86 && f < 1) {
    const t = (f - 0.86) / 0.14;
    lateralKm = -Math.sin(t * Math.PI) * (maxTurnKm * 0.85) * turnSign;
  }

  if (Math.abs(lateralKm) < 0.1) {
    return base;
  }

  const ahead = interpolateGreatCircle(
    origin.latitude,
    origin.longitude,
    destination.latitude,
    destination.longitude,
    Math.min(1, f + 0.004)
  );
  const trackBearing = initialBearingDeg(
    base.latitude,
    base.longitude,
    ahead.latitude,
    ahead.longitude
  );
  const perpBearing = (trackBearing + (lateralKm >= 0 ? 90 : 270)) % 360;
  return offsetPointByBearing(base.latitude, base.longitude, perpBearing, Math.abs(lateralKm));
}

/**
 * Splits a polyline wherever consecutive points cross the antimeridian (+/-180 deg)
 * so Leaflet draws trans-Pacific tracks without horizontal wrap-around artifacts.
 */
export function splitAcrossAntimeridian(points: [number, number][]): [number, number][][] {
  if (points.length === 0) return [];
  const segments: [number, number][][] = [];
  let current: [number, number][] = [points[0]];

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (Math.abs(curr[1] - prev[1]) > 180) {
      if (current.length > 1) segments.push(current);
      current = [curr];
    } else {
      current.push(curr);
    }
  }
  if (current.length > 0) segments.push(current);
  return segments;
}

/**
 * Generates completed and remaining route polyline segments for a tracked aircraft.
 */
export function buildFlightRouteSegments(params: {
  origin: TrackingAirport;
  destination: TrackingAirport;
  currentLatitude: number;
  currentLongitude: number;
  legFraction: number;
  turnSign: 1 | -1;
  totalDistanceKm: number;
  steps?: number;
}): FlightRouteSegments {
  const {
    origin,
    destination,
    currentLatitude,
    currentLongitude,
    legFraction,
    turnSign,
    totalDistanceKm,
    steps = 52,
  } = params;

  const fCurrent = Math.min(1, Math.max(0, legFraction));
  const completedPoints: [number, number][] = [];
  const remainingPoints: [number, number][] = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const pt = computeRoutePointWithTurns(origin, destination, f, turnSign, totalDistanceKm);
    const tuple: [number, number] = [pt.latitude, pt.longitude];

    if (f < fCurrent) {
      completedPoints.push(tuple);
    } else {
      remainingPoints.push(tuple);
    }
  }

  const currentTuple: [number, number] = [currentLatitude, currentLongitude];
  completedPoints.push(currentTuple);
  remainingPoints.unshift(currentTuple);

  return {
    completedSegments: splitAcrossAntimeridian(completedPoints),
    remainingSegments: splitAcrossAntimeridian(remainingPoints),
  };
}
