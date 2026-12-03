export type TrackingContinent =
  | 'North America'
  | 'South America'
  | 'Europe'
  | 'Africa'
  | 'Asia'
  | 'Oceania';

export type TrackedFlightStatus =
  | 'Takeoff'
  | 'Climbing'
  | 'Cruising'
  | 'Descending'
  | 'Approach'
  | 'On Ground';

export type AircraftDataSourceKind = 'generated' | 'opensky';

export interface TrackingAirport {
  iata: string;
  icao: string;
  name: string;
  city: string;
  country: string;
  continent: TrackingContinent;
  latitude: number;
  longitude: number;
}

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface AircraftFleetDefinition {
  id: string;
  flightNumber: string;
  callsign: string;
  airlineName: string;
  aircraftModel: string;
  registration: string;
  airportA: TrackingAirport;
  airportB: TrackingAirport;
  distanceKm: number;
  cruiseAltitudeFt: number;
  cruiseSpeedKts: number;
  legDurationTrackSec: number;
  initialOffsetTrackSec: number;
  turnSign: 1 | -1;
  microPhaseRad: number;
}

export interface TrackedAircraft {
  id: string;
  dataSource: AircraftDataSourceKind;
  flightNumber: string;
  callsign: string;
  airlineName: string;
  aircraftModel: string;
  registration: string;
  origin: TrackingAirport;
  destination: TrackingAirport;
  flightStatus: TrackedFlightStatus;
  onGround: boolean;
  latitude: number;
  longitude: number;
  altitudeFt: number;
  altitudeM: number;
  groundSpeedKts: number;
  groundSpeedKmh: number;
  headingDeg: number;
  compassDirection: string;
  verticalSpeedFpm: number;
  departureTimeIso: string;
  departureTimeLabel: string;
  estimatedArrivalTimeIso: string;
  estimatedArrivalLabel: string;
  progressPercent: number;
  totalDistanceKm: number;
  remainingDistanceKm: number;
  remainingDistanceNm: number;
  legFraction: number;
  lastUpdated: number;
}

export interface FlightRouteSegments {
  completedSegments: [number, number][][];
  remainingSegments: [number, number][][];
}

export interface AircraftFilterCriteria {
  searchQuery: string;
  aircraftModel: string; // 'ALL' or exact aircraft model
  airportIata: string; // 'ALL' or airport IATA code (matches origin or destination)
  airborneOnly: boolean;
}

export interface AircraftProviderSnapshot {
  source: AircraftDataSourceKind;
  timestamp: number;
  totalCount: number;
  aircraft: TrackedAircraft[];
  error?: string;
}

export interface AircraftDataProvider {
  readonly source: AircraftDataSourceKind;
  readonly label: string;
  getSnapshot(nowMs?: number): Promise<AircraftProviderSnapshot>;
  getSnapshotSync?(nowMs?: number): AircraftProviderSnapshot;
  getFlightRoute(aircraft: TrackedAircraft): FlightRouteSegments | null;
}
