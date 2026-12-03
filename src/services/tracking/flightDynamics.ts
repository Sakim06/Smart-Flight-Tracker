import { AircraftFleetDefinition, TrackedFlightStatus } from './types';

export const TRACK_TIME_SCALE = 18;
export const TURNAROUND_TRACK_SECONDS = 360;
export const KM_PER_NM = 1.852;
export const FEET_PER_METER = 3.28084;

export interface FlightKinematicsResult {
  flightStatus: TrackedFlightStatus;
  onGround: boolean;
  altitudeFt: number;
  altitudeM: number;
  groundSpeedKts: number;
  groundSpeedKmh: number;
  verticalSpeedFpm: number;
  progressPercent: number;
  remainingDistanceKm: number;
  remainingDistanceNm: number;
  departureTimeIso: string;
  departureTimeLabel: string;
  estimatedArrivalTimeIso: string;
  estimatedArrivalLabel: string;
}

export function formatClockLabel(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Computes realistic multi-phase altitude, ground speed, vertical speed, departure time,
 * estimated arrival time, remaining distance, and flight progress along a leg.
 */
export function computeFlightDynamics(params: {
  def: AircraftFleetDefinition;
  legFraction: number;
  isOnGroundTurnaround: boolean;
  nowMs: number;
}): FlightKinematicsResult {
  const { def, legFraction, isOnGroundTurnaround, nowMs } = params;

  const nominalCruiseSpeedKmh = Math.max(300, def.cruiseSpeedKts * KM_PER_NM);
  const nominalRealFlightDurationMs = (def.distanceKm / nominalCruiseSpeedKmh) * 3600 * 1000;

  if (isOnGroundTurnaround) {
    const depDate = new Date(nowMs - nominalRealFlightDurationMs);
    const arrDate = new Date(nowMs);
    return {
      flightStatus: 'On Ground',
      onGround: true,
      altitudeFt: 0,
      altitudeM: 0,
      groundSpeedKts: 0,
      groundSpeedKmh: 0,
      verticalSpeedFpm: 0,
      progressPercent: 100,
      remainingDistanceKm: 0,
      remainingDistanceNm: 0,
      departureTimeIso: depDate.toISOString(),
      departureTimeLabel: formatClockLabel(depDate),
      estimatedArrivalTimeIso: arrDate.toISOString(),
      estimatedArrivalLabel: 'Arrived · Gate Turnaround',
    };
  }

  const f = Math.min(0.9999, Math.max(0.0001, legFraction));
  const microWave = Math.sin((nowMs / 1000) * 0.25 + def.microPhaseRad);
  const microWaveSlow = Math.cos((nowMs / 1000) * 0.11 + def.microPhaseRad);

  let flightStatus: TrackedFlightStatus;
  let altitudeFt: number;
  let groundSpeedKts: number;
  let verticalSpeedFpm: number;

  if (f < 0.03) {
    const u = f / 0.03;
    flightStatus = 'Takeoff';
    altitudeFt = Math.round(250 + u * 4750);
    groundSpeedKts = Math.round(145 + u * 105);
    verticalSpeedFpm = Math.round(2100 + microWave * 350);
  } else if (f < 0.14) {
    const u = (f - 0.03) / 0.11;
    const eased = 1 - Math.pow(1 - u, 1.8);
    flightStatus = 'Climbing';
    altitudeFt = Math.round(5000 + eased * (def.cruiseAltitudeFt - 5000));
    groundSpeedKts = Math.round(250 + eased * (def.cruiseSpeedKts - 250));
    verticalSpeedFpm = Math.round(1850 * (1 - u * 0.45) + microWave * 180);
  } else if (f < 0.85) {
    flightStatus = 'Cruising';
    altitudeFt = Math.round(def.cruiseAltitudeFt + microWaveSlow * 240 + microWave * 60);
    groundSpeedKts = Math.round(def.cruiseSpeedKts + microWaveSlow * 12 + microWave * 4);
    verticalSpeedFpm = Math.round(microWave * 95);
  } else if (f < 0.96) {
    const u = (f - 0.85) / 0.11;
    const eased = Math.pow(u, 1.3);
    flightStatus = 'Descending';
    altitudeFt = Math.round(def.cruiseAltitudeFt - eased * (def.cruiseAltitudeFt - 3600));
    groundSpeedKts = Math.round(def.cruiseSpeedKts - eased * (def.cruiseSpeedKts - 235));
    verticalSpeedFpm = Math.round(-1650 + microWave * 210);
  } else {
    const u = (f - 0.96) / 0.04;
    flightStatus = 'Approach';
    altitudeFt = Math.round(Math.max(150, 3600 * (1 - u)));
    groundSpeedKts = Math.round(235 - u * 90);
    verticalSpeedFpm = Math.round(-820 + microWave * 110);
  }

  const remainingDistanceKm = Math.max(0, Math.round(def.distanceKm * (1 - f)));
  const remainingDistanceNm = Math.max(0, Math.round(remainingDistanceKm / KM_PER_NM));
  const progressPercent = Math.min(99, Math.max(1, Math.round(f * 100)));

  const elapsedDistanceKm = def.distanceKm * f;
  const elapsedRealMs = (elapsedDistanceKm / nominalCruiseSpeedKmh) * 3600 * 1000;
  const depDate = new Date(nowMs - elapsedRealMs);

  const effectiveSpeedKmh = Math.max(260, groundSpeedKts * KM_PER_NM);
  const remainingRealMs = (remainingDistanceKm / effectiveSpeedKmh) * 3600 * 1000;
  const etaDate = new Date(nowMs + remainingRealMs);

  return {
    flightStatus,
    onGround: false,
    altitudeFt,
    altitudeM: Math.round(altitudeFt / FEET_PER_METER),
    groundSpeedKts,
    groundSpeedKmh: Math.round(groundSpeedKts * KM_PER_NM),
    verticalSpeedFpm,
    progressPercent,
    remainingDistanceKm,
    remainingDistanceNm,
    departureTimeIso: depDate.toISOString(),
    departureTimeLabel: formatClockLabel(depDate),
    estimatedArrivalTimeIso: etaDate.toISOString(),
    estimatedArrivalLabel: formatClockLabel(etaDate),
  };
}
