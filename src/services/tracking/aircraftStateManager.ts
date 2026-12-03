import {
  AircraftFilterCriteria,
  AircraftFleetDefinition,
  FlightRouteSegments,
  TrackedAircraft,
} from './types';
import {
  FLEET_DEFINITION_BY_ID,
  GLOBAL_FLEET_DEFINITIONS,
} from './fleetGenerator';
import {
  buildFlightRouteSegments,
  computeRoutePointWithTurns,
} from './routeCalculator';
import {
  computeInstantaneousHeading,
  getCompassFromHeading,
  initialBearingDeg,
} from './navigationCalculator';
import {
  computeFlightDynamics,
  TRACK_TIME_SCALE,
  TURNAROUND_TRACK_SECONDS,
} from './flightDynamics';

/**
 * Evaluates a single aircraft's position, heading, speed, altitude, departure/arrival times,
 * and journey progress at the given epoch timestamp without random teleportation.
 */
export function evaluateAircraftState(
  def: AircraftFleetDefinition,
  nowMs: number
): TrackedAircraft {
  const halfCycleSec = def.legDurationTrackSec + TURNAROUND_TRACK_SECONDS;
  const fullCycleSec = halfCycleSec * 2;
  const elapsedTrackSec = (nowMs / 1000) * TRACK_TIME_SCALE + def.initialOffsetTrackSec;
  const cyclePosSec = ((elapsedTrackSec % fullCycleSec) + fullCycleSec) % fullCycleSec;

  const isReturnLeg = cyclePosSec >= halfCycleSec;
  const legPosSec = isReturnLeg ? cyclePosSec - halfCycleSec : cyclePosSec;

  const origin = isReturnLeg ? def.airportB : def.airportA;
  const destination = isReturnLeg ? def.airportA : def.airportB;
  const isOnGroundTurnaround = legPosSec >= def.legDurationTrackSec;

  if (isOnGroundTurnaround) {
    const headingDeg =
      Math.round(
        initialBearingDeg(
          origin.latitude,
          origin.longitude,
          destination.latitude,
          destination.longitude
        )
      ) % 360;
    const dynamics = computeFlightDynamics({
      def,
      legFraction: 1,
      isOnGroundTurnaround: true,
      nowMs,
    });

    return {
      id: def.id,
      dataSource: 'generated',
      flightNumber: def.flightNumber,
      callsign: def.callsign,
      airlineName: def.airlineName,
      aircraftModel: def.aircraftModel,
      registration: def.registration,
      origin,
      destination,
      flightStatus: dynamics.flightStatus,
      onGround: dynamics.onGround,
      latitude: destination.latitude,
      longitude: destination.longitude,
      altitudeFt: dynamics.altitudeFt,
      altitudeM: dynamics.altitudeM,
      groundSpeedKts: dynamics.groundSpeedKts,
      groundSpeedKmh: dynamics.groundSpeedKmh,
      headingDeg,
      compassDirection: getCompassFromHeading(headingDeg),
      verticalSpeedFpm: dynamics.verticalSpeedFpm,
      departureTimeIso: dynamics.departureTimeIso,
      departureTimeLabel: dynamics.departureTimeLabel,
      estimatedArrivalTimeIso: dynamics.estimatedArrivalTimeIso,
      estimatedArrivalLabel: dynamics.estimatedArrivalLabel,
      progressPercent: dynamics.progressPercent,
      totalDistanceKm: def.distanceKm,
      remainingDistanceKm: dynamics.remainingDistanceKm,
      remainingDistanceNm: dynamics.remainingDistanceNm,
      legFraction: 1,
      lastUpdated: nowMs,
    };
  }

  const legFraction = Math.min(0.9999, Math.max(0.0001, legPosSec / def.legDurationTrackSec));
  const currentPoint = computeRoutePointWithTurns(
    origin,
    destination,
    legFraction,
    def.turnSign,
    def.distanceKm
  );
  const lookAheadPoint = computeRoutePointWithTurns(
    origin,
    destination,
    Math.min(1, legFraction + 0.0015),
    def.turnSign,
    def.distanceKm
  );

  const headingDeg = computeInstantaneousHeading(currentPoint, lookAheadPoint);
  const dynamics = computeFlightDynamics({
    def,
    legFraction,
    isOnGroundTurnaround: false,
    nowMs,
  });

  return {
    id: def.id,
    dataSource: 'generated',
    flightNumber: def.flightNumber,
    callsign: def.callsign,
    airlineName: def.airlineName,
    aircraftModel: def.aircraftModel,
    registration: def.registration,
    origin,
    destination,
    flightStatus: dynamics.flightStatus,
    onGround: dynamics.onGround,
    latitude: currentPoint.latitude,
    longitude: currentPoint.longitude,
    altitudeFt: dynamics.altitudeFt,
    altitudeM: dynamics.altitudeM,
    groundSpeedKts: dynamics.groundSpeedKts,
    groundSpeedKmh: dynamics.groundSpeedKmh,
    headingDeg,
    compassDirection: getCompassFromHeading(headingDeg),
    verticalSpeedFpm: dynamics.verticalSpeedFpm,
    departureTimeIso: dynamics.departureTimeIso,
    departureTimeLabel: dynamics.departureTimeLabel,
    estimatedArrivalTimeIso: dynamics.estimatedArrivalTimeIso,
    estimatedArrivalLabel: dynamics.estimatedArrivalLabel,
    progressPercent: dynamics.progressPercent,
    totalDistanceKm: def.distanceKm,
    remainingDistanceKm: dynamics.remainingDistanceKm,
    remainingDistanceNm: dynamics.remainingDistanceNm,
    legFraction,
    lastUpdated: nowMs,
  };
}

/**
 * Evaluates all tracked global aircraft at the given timestamp.
 */
export function evaluateGlobalFleetSnapshot(nowMs = Date.now()): TrackedAircraft[] {
  return GLOBAL_FLEET_DEFINITIONS.map((def) => evaluateAircraftState(def, nowMs));
}

/**
 * Evaluates a single aircraft by ID at the given timestamp.
 */
export function evaluateAircraftById(
  id: string,
  nowMs = Date.now()
): TrackedAircraft | null {
  const def = FLEET_DEFINITION_BY_ID.get(id);
  if (!def) return null;
  return evaluateAircraftState(def, nowMs);
}

/**
 * Computes completed and remaining antimeridian-safe flight path segments for a tracked aircraft.
 */
export function getTrackedAircraftRoute(aircraft: TrackedAircraft): FlightRouteSegments {
  const def = FLEET_DEFINITION_BY_ID.get(aircraft.id);
  return buildFlightRouteSegments({
    origin: aircraft.origin,
    destination: aircraft.destination,
    currentLatitude: aircraft.latitude,
    currentLongitude: aircraft.longitude,
    legFraction: aircraft.legFraction,
    turnSign: def?.turnSign ?? 1,
    totalDistanceKm: aircraft.totalDistanceKm,
  });
}

/**
 * Applies multi-criteria user input filters (flight/callsign search, model, airport, airborne-only).
 */
export function matchesAircraftFilters(
  aircraft: TrackedAircraft,
  criteria: AircraftFilterCriteria
): boolean {
  if (criteria.airborneOnly && aircraft.onGround) {
    return false;
  }

  if (criteria.aircraftModel !== 'ALL' && aircraft.aircraftModel !== criteria.aircraftModel) {
    return false;
  }

  if (
    criteria.airportIata !== 'ALL' &&
    aircraft.origin.iata !== criteria.airportIata &&
    aircraft.destination.iata !== criteria.airportIata
  ) {
    return false;
  }

  const term = criteria.searchQuery.trim().toLowerCase();
  if (!term) return true;

  return (
    aircraft.flightNumber.toLowerCase().includes(term) ||
    aircraft.callsign.toLowerCase().includes(term) ||
    aircraft.registration.toLowerCase().includes(term) ||
    aircraft.airlineName.toLowerCase().includes(term) ||
    aircraft.aircraftModel.toLowerCase().includes(term) ||
    aircraft.origin.iata.toLowerCase().includes(term) ||
    aircraft.origin.city.toLowerCase().includes(term) ||
    aircraft.destination.iata.toLowerCase().includes(term) ||
    aircraft.destination.city.toLowerCase().includes(term)
  );
}

export function filterTrackedAircraft(
  fleet: ReadonlyArray<TrackedAircraft>,
  criteria: AircraftFilterCriteria
): TrackedAircraft[] {
  return fleet.filter((ac) => matchesAircraftFilters(ac, criteria));
}
