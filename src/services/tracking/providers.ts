import {
  AircraftDataProvider,
  AircraftProviderSnapshot,
  FlightRouteSegments,
  TrackedAircraft,
  TrackingAirport,
} from './types';
import { GLOBAL_FLEET_COUNT } from './fleetGenerator';
import {
  evaluateGlobalFleetSnapshot,
  getTrackedAircraftRoute,
} from './aircraftStateManager';
import { getCompassFromHeading } from './navigationCalculator';
import { fetchOpenSkyStates, MapBoundingBox } from '../liveAviationService';

/**
 * Default global aircraft provider backed by the deterministic great-circle tracking engine.
 * Works offline without external aviation API keys and tags every record with `dataSource: 'generated'`.
 */
export class GeneratedGlobalAircraftProvider implements AircraftDataProvider {
  public readonly source = 'generated' as const;
  public readonly label = 'Global Aircraft Tracking';

  public getSnapshotSync(nowMs = Date.now()): AircraftProviderSnapshot {
    const aircraft = evaluateGlobalFleetSnapshot(nowMs);
    return {
      source: this.source,
      timestamp: nowMs,
      totalCount: GLOBAL_FLEET_COUNT,
      aircraft,
    };
  }

  public async getSnapshot(nowMs = Date.now()): Promise<AircraftProviderSnapshot> {
    return this.getSnapshotSync(nowMs);
  }

  public getFlightRoute(aircraft: TrackedAircraft): FlightRouteSegments | null {
    if (aircraft.dataSource !== 'generated') return null;
    return getTrackedAircraftRoute(aircraft);
  }
}

const UNKNOWN_AIRPORT: TrackingAirport = {
  iata: '---',
  icao: '----',
  name: 'Not available',
  city: 'Unknown',
  country: 'Unknown',
  continent: 'Europe',
  latitude: 0,
  longitude: 0,
};

/**
 * Standby verified external ADS-B provider backed exclusively by the server-side OpenSky OAuth2 proxy
 * (`/api/opensky/states`). Credentials remain strictly on the server; this provider never falls back
 * to or mixes generated aircraft with verified OpenSky API responses.
 */
export class OpenSkyAircraftProvider implements AircraftDataProvider {
  public readonly source = 'opensky' as const;
  public readonly label = 'OpenSky Network ADS-B';

  private currentBbox?: MapBoundingBox;

  public setBoundingBox(bbox?: MapBoundingBox): void {
    this.currentBbox = bbox;
  }

  public async getSnapshot(nowMs = Date.now()): Promise<AircraftProviderSnapshot> {
    const res = await fetchOpenSkyStates(this.currentBbox, 350, false);

    if (!res.configured || res.error) {
      return {
        source: this.source,
        timestamp: res.fetchedAt || nowMs,
        totalCount: 0,
        aircraft: [],
        error: res.error || 'OpenSky Network API is not configured on the server.',
      };
    }

    const mapped: TrackedAircraft[] = res.aircraft.map((ac) => {
      const headingDeg =
        typeof ac.trueTrack === 'number' && Number.isFinite(ac.trueTrack)
          ? Math.round(((ac.trueTrack % 360) + 360) % 360)
          : 0;
      const altitudeFt = ac.altitudeFt ?? 0;
      const altitudeM = Math.round(ac.baroAltitudeM ?? ac.geoAltitudeM ?? 0);
      const speedKts = ac.velocityKts ?? 0;
      const speedKmh = ac.velocityKmh ?? 0;
      const vRate = ac.verticalRateFpm ?? 0;
      const flightStatus = ac.onGround
        ? 'On Ground'
        : vRate > 300
        ? 'Climbing'
        : vRate < -300
        ? 'Descending'
        : 'Cruising';

      return {
        id: ac.icao24,
        dataSource: 'opensky',
        flightNumber: ac.callsign || ac.icao24.toUpperCase(),
        callsign: ac.callsign || ac.icao24.toUpperCase(),
        airlineName: ac.originCountry || 'Unknown Carrier',
        aircraftModel: 'ADS-B Transponder',
        registration: ac.icao24.toUpperCase(),
        origin: UNKNOWN_AIRPORT,
        destination: UNKNOWN_AIRPORT,
        flightStatus,
        onGround: ac.onGround,
        latitude: ac.latitude,
        longitude: ac.longitude,
        altitudeFt,
        altitudeM,
        groundSpeedKts: speedKts,
        groundSpeedKmh: speedKmh,
        headingDeg,
        compassDirection: getCompassFromHeading(headingDeg),
        verticalSpeedFpm: vRate,
        departureTimeIso: '',
        departureTimeLabel: 'Not available',
        estimatedArrivalTimeIso: '',
        estimatedArrivalLabel: 'Not available',
        progressPercent: 0,
        totalDistanceKm: 0,
        remainingDistanceKm: 0,
        remainingDistanceNm: 0,
        legFraction: 0,
        lastUpdated: ac.lastContact ? ac.lastContact * 1000 : res.fetchedAt || nowMs,
      };
    });

    return {
      source: this.source,
      timestamp: res.fetchedAt || nowMs,
      totalCount: res.totalInBounds,
      aircraft: mapped,
    };
  }

  public getFlightRoute(): FlightRouteSegments | null {
    return null;
  }
}

// Single shared active tracking provider instance to prevent duplicate engines
export const defaultAircraftTrackingProvider = new GeneratedGlobalAircraftProvider();
export const standbyOpenSkyProvider = new OpenSkyAircraftProvider();
