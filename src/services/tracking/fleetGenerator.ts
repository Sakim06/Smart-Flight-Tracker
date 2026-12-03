import { AircraftFleetDefinition, TrackingAirport } from './types';
import { haversineDistanceKm } from './routeCalculator';
import { KM_PER_NM } from './flightDynamics';

export const GLOBAL_FLEET_COUNT = 160;

// Geographically accurate global airport catalog covering all 6 inhabited continents
export const TRACKING_AIRPORTS: TrackingAirport[] = [
  // North America
  { iata: 'JFK', icao: 'KJFK', name: 'John F. Kennedy International', city: 'New York', country: 'United States', continent: 'North America', latitude: 40.6413, longitude: -73.7781 },
  { iata: 'LAX', icao: 'KLAX', name: 'Los Angeles International', city: 'Los Angeles', country: 'United States', continent: 'North America', latitude: 33.9416, longitude: -118.4085 },
  { iata: 'ORD', icao: 'KORD', name: "O'Hare International", city: 'Chicago', country: 'United States', continent: 'North America', latitude: 41.9742, longitude: -87.9073 },
  { iata: 'ATL', icao: 'KATL', name: 'Hartsfield-Jackson International', city: 'Atlanta', country: 'United States', continent: 'North America', latitude: 33.6407, longitude: -84.4277 },
  { iata: 'DFW', icao: 'KDFW', name: 'Dallas/Fort Worth International', city: 'Dallas', country: 'United States', continent: 'North America', latitude: 32.8998, longitude: -97.0403 },
  { iata: 'SFO', icao: 'KSFO', name: 'San Francisco International', city: 'San Francisco', country: 'United States', continent: 'North America', latitude: 37.6213, longitude: -122.379 },
  { iata: 'MIA', icao: 'KMIA', name: 'Miami International', city: 'Miami', country: 'United States', continent: 'North America', latitude: 25.7959, longitude: -80.287 },
  { iata: 'YYZ', icao: 'CYYZ', name: 'Toronto Pearson International', city: 'Toronto', country: 'Canada', continent: 'North America', latitude: 43.6777, longitude: -79.6248 },
  { iata: 'YVR', icao: 'CYVR', name: 'Vancouver International', city: 'Vancouver', country: 'Canada', continent: 'North America', latitude: 49.1967, longitude: -123.1815 },
  { iata: 'MEX', icao: 'MMMX', name: 'Mexico City International', city: 'Mexico City', country: 'Mexico', continent: 'North America', latitude: 19.4361, longitude: -99.0719 },

  // South America
  { iata: 'GRU', icao: 'SBGR', name: 'São Paulo/Guarulhos International', city: 'São Paulo', country: 'Brazil', continent: 'South America', latitude: -23.4356, longitude: -46.4731 },
  { iata: 'EZE', icao: 'SAEZ', name: 'Ministro Pistarini International', city: 'Buenos Aires', country: 'Argentina', continent: 'South America', latitude: -34.8222, longitude: -58.5358 },
  { iata: 'BOG', icao: 'SKBO', name: 'El Dorado International', city: 'Bogotá', country: 'Colombia', continent: 'South America', latitude: 4.7016, longitude: -74.1469 },
  { iata: 'LIM', icao: 'SPJC', name: 'Jorge Chávez International', city: 'Lima', country: 'Peru', continent: 'South America', latitude: -12.0219, longitude: -77.1143 },
  { iata: 'SCL', icao: 'SCEL', name: 'Arturo Merino Benítez International', city: 'Santiago', country: 'Chile', continent: 'South America', latitude: -33.393, longitude: -70.7858 },
  { iata: 'GIG', icao: 'SBGL', name: 'Rio de Janeiro/Galeão International', city: 'Rio de Janeiro', country: 'Brazil', continent: 'South America', latitude: -22.8099, longitude: -43.2505 },

  // Europe
  { iata: 'LHR', icao: 'EGLL', name: 'London Heathrow', city: 'London', country: 'United Kingdom', continent: 'Europe', latitude: 51.47, longitude: -0.4543 },
  { iata: 'CDG', icao: 'LFPG', name: 'Paris Charles de Gaulle', city: 'Paris', country: 'France', continent: 'Europe', latitude: 49.0097, longitude: 2.5479 },
  { iata: 'FRA', icao: 'EDDF', name: 'Frankfurt Airport', city: 'Frankfurt', country: 'Germany', continent: 'Europe', latitude: 50.0379, longitude: 8.5622 },
  { iata: 'AMS', icao: 'EHAM', name: 'Amsterdam Airport Schiphol', city: 'Amsterdam', country: 'Netherlands', continent: 'Europe', latitude: 52.3105, longitude: 4.7683 },
  { iata: 'MAD', icao: 'LEMD', name: 'Adolfo Suárez Madrid–Barajas', city: 'Madrid', country: 'Spain', continent: 'Europe', latitude: 40.4983, longitude: -3.5676 },
  { iata: 'FCO', icao: 'LIRF', name: 'Rome Fiumicino', city: 'Rome', country: 'Italy', continent: 'Europe', latitude: 41.8003, longitude: 12.2389 },
  { iata: 'IST', icao: 'LTFM', name: 'Istanbul Airport', city: 'Istanbul', country: 'Turkey', continent: 'Europe', latitude: 41.2753, longitude: 28.7519 },
  { iata: 'ZRH', icao: 'LSZH', name: 'Zurich Airport', city: 'Zurich', country: 'Switzerland', continent: 'Europe', latitude: 47.4647, longitude: 8.5492 },
  { iata: 'ARN', icao: 'ESSA', name: 'Stockholm Arlanda', city: 'Stockholm', country: 'Sweden', continent: 'Europe', latitude: 59.6519, longitude: 17.9186 },
  { iata: 'ATH', icao: 'LGAV', name: 'Athens International', city: 'Athens', country: 'Greece', continent: 'Europe', latitude: 37.9364, longitude: 23.9445 },

  // Africa
  { iata: 'CAI', icao: 'HECA', name: 'Cairo International', city: 'Cairo', country: 'Egypt', continent: 'Africa', latitude: 30.1219, longitude: 31.4056 },
  { iata: 'JNB', icao: 'FAOR', name: 'O. R. Tambo International', city: 'Johannesburg', country: 'South Africa', continent: 'Africa', latitude: -26.1367, longitude: 28.2411 },
  { iata: 'ADD', icao: 'HAAB', name: 'Addis Ababa Bole International', city: 'Addis Ababa', country: 'Ethiopia', continent: 'Africa', latitude: 8.9779, longitude: 38.7993 },
  { iata: 'LOS', icao: 'DNMM', name: 'Murtala Muhammed International', city: 'Lagos', country: 'Nigeria', continent: 'Africa', latitude: 6.5774, longitude: 3.3212 },
  { iata: 'CMN', icao: 'GMMN', name: 'Mohammed V International', city: 'Casablanca', country: 'Morocco', continent: 'Africa', latitude: 33.3675, longitude: -7.5899 },
  { iata: 'NBO', icao: 'HKJK', name: 'Jomo Kenyatta International', city: 'Nairobi', country: 'Kenya', continent: 'Africa', latitude: -1.3192, longitude: 36.9278 },
  { iata: 'CPT', icao: 'FACT', name: 'Cape Town International', city: 'Cape Town', country: 'South Africa', continent: 'Africa', latitude: -33.9715, longitude: 18.6021 },

  // Asia & Middle East
  { iata: 'DAC', icao: 'VGHS', name: 'Hazrat Shahjalal International', city: 'Dhaka', country: 'Bangladesh', continent: 'Asia', latitude: 23.8433, longitude: 90.3978 },
  { iata: 'CGP', icao: 'VGEG', name: 'Shah Amanat International', city: 'Chattogram', country: 'Bangladesh', continent: 'Asia', latitude: 22.2496, longitude: 91.8133 },
  { iata: 'DEL', icao: 'VIDP', name: 'Indira Gandhi International', city: 'New Delhi', country: 'India', continent: 'Asia', latitude: 28.5562, longitude: 77.1 },
  { iata: 'BOM', icao: 'VABB', name: 'Chhatrapati Shivaji Maharaj', city: 'Mumbai', country: 'India', continent: 'Asia', latitude: 19.0896, longitude: 72.8656 },
  { iata: 'DXB', icao: 'OMDB', name: 'Dubai International', city: 'Dubai', country: 'United Arab Emirates', continent: 'Asia', latitude: 25.2532, longitude: 55.3657 },
  { iata: 'DOH', icao: 'OTHH', name: 'Hamad International', city: 'Doha', country: 'Qatar', continent: 'Asia', latitude: 25.2731, longitude: 51.6081 },
  { iata: 'SIN', icao: 'WSSS', name: 'Singapore Changi', city: 'Singapore', country: 'Singapore', continent: 'Asia', latitude: 1.3644, longitude: 103.9915 },
  { iata: 'BKK', icao: 'VTBS', name: 'Suvarnabhumi Airport', city: 'Bangkok', country: 'Thailand', continent: 'Asia', latitude: 13.69, longitude: 100.7501 },
  { iata: 'HKG', icao: 'VHHH', name: 'Hong Kong International', city: 'Hong Kong', country: 'China', continent: 'Asia', latitude: 22.308, longitude: 113.9185 },
  { iata: 'HND', icao: 'RJTT', name: 'Tokyo Haneda', city: 'Tokyo', country: 'Japan', continent: 'Asia', latitude: 35.5494, longitude: 139.7798 },
  { iata: 'ICN', icao: 'RKSI', name: 'Incheon International', city: 'Seoul', country: 'South Korea', continent: 'Asia', latitude: 37.4602, longitude: 126.4407 },
  { iata: 'PVG', icao: 'ZSPD', name: 'Shanghai Pudong International', city: 'Shanghai', country: 'China', continent: 'Asia', latitude: 31.1443, longitude: 121.8083 },
  { iata: 'KUL', icao: 'WMKK', name: 'Kuala Lumpur International', city: 'Kuala Lumpur', country: 'Malaysia', continent: 'Asia', latitude: 2.7456, longitude: 101.7072 },
  { iata: 'TPE', icao: 'RCTP', name: 'Taiwan Taoyuan International', city: 'Taipei', country: 'Taiwan', continent: 'Asia', latitude: 25.0797, longitude: 121.2342 },

  // Oceania
  { iata: 'SYD', icao: 'YSSY', name: 'Sydney Kingsford Smith', city: 'Sydney', country: 'Australia', continent: 'Oceania', latitude: -33.9399, longitude: 151.1753 },
  { iata: 'MEL', icao: 'YMML', name: 'Melbourne Airport', city: 'Melbourne', country: 'Australia', continent: 'Oceania', latitude: -37.669, longitude: 144.841 },
  { iata: 'AKL', icao: 'NZAA', name: 'Auckland Airport', city: 'Auckland', country: 'New Zealand', continent: 'Oceania', latitude: -37.0082, longitude: 174.785 },
  { iata: 'BNE', icao: 'YBBN', name: 'Brisbane Airport', city: 'Brisbane', country: 'Australia', continent: 'Oceania', latitude: -27.3942, longitude: 153.1218 },
  { iata: 'PER', icao: 'YPPH', name: 'Perth Airport', city: 'Perth', country: 'Australia', continent: 'Oceania', latitude: -31.9385, longitude: 115.9672 },
];

export const AIRPORT_BY_IATA = new Map<string, TrackingAirport>(
  TRACKING_AIRPORTS.map((airport) => [airport.iata, airport])
);

export const SORTED_TRACKING_AIRPORTS: TrackingAirport[] = [...TRACKING_AIRPORTS].sort((a, b) =>
  a.iata.localeCompare(b.iata)
);

interface CarrierTemplate {
  code: string;
  callsignPrefix: string;
  name: string;
  regPrefix: string;
}

// Professional non-real carrier identities for global traffic demonstration
const CARRIER_TEMPLATES: CarrierTemplate[] = [
  { code: 'AV', callsignPrefix: 'AVS', name: 'Aerovista Global', regPrefix: 'N-AV' },
  { code: 'MR', callsignPrefix: 'MRD', name: 'Meridian Skyways', regPrefix: 'G-MR' },
  { code: 'SL', callsignPrefix: 'SLS', name: 'Solstice Air', regPrefix: 'D-SL' },
  { code: 'PH', callsignPrefix: 'PHZ', name: 'Pacific Horizon', regPrefix: 'JA-PH' },
  { code: 'NC', callsignPrefix: 'NCR', name: 'Nordic Crest Airways', regPrefix: 'SE-NC' },
  { code: 'SH', callsignPrefix: 'SHW', name: 'Sahara Wings', regPrefix: 'SU-SH' },
  { code: 'AD', callsignPrefix: 'ADJ', name: 'Andes Jet Lines', regPrefix: 'PR-AD' },
  { code: 'AU', callsignPrefix: 'AUR', name: 'Aurora Transcontinental', regPrefix: 'C-AU' },
  { code: 'BK', callsignPrefix: 'BSK', name: 'Bengal Sky Express', regPrefix: 'S2-BK' },
  { code: 'SC', callsignPrefix: 'SCR', name: 'Southern Cross Air', regPrefix: 'VH-SC' },
  { code: 'CS', callsignPrefix: 'CST', name: 'Caspian Star Aviation', regPrefix: 'A6-CS' },
  { code: 'VX', callsignPrefix: 'VXR', name: 'Vertex Intercontinental', regPrefix: '9V-VX' },
];

interface AircraftModelSpec {
  model: string;
  minRangeKm: number;
  maxRangeKm: number;
  cruiseAltMinFt: number;
  cruiseAltMaxFt: number;
  cruiseSpeedMinKts: number;
  cruiseSpeedMaxKts: number;
}

const AIRCRAFT_MODELS: AircraftModelSpec[] = [
  {
    model: 'Boeing 737',
    minRangeKm: 200,
    maxRangeKm: 4200,
    cruiseAltMinFt: 33000,
    cruiseAltMaxFt: 37000,
    cruiseSpeedMinKts: 438,
    cruiseSpeedMaxKts: 462,
  },
  {
    model: 'Airbus A320',
    minRangeKm: 200,
    maxRangeKm: 4400,
    cruiseAltMinFt: 33000,
    cruiseAltMaxFt: 36000,
    cruiseSpeedMinKts: 435,
    cruiseSpeedMaxKts: 455,
  },
  {
    model: 'Airbus A321',
    minRangeKm: 400,
    maxRangeKm: 6200,
    cruiseAltMinFt: 34000,
    cruiseAltMaxFt: 38000,
    cruiseSpeedMinKts: 445,
    cruiseSpeedMaxKts: 470,
  },
  {
    model: 'Boeing 787',
    minRangeKm: 1800,
    maxRangeKm: 15000,
    cruiseAltMinFt: 37000,
    cruiseAltMaxFt: 41000,
    cruiseSpeedMinKts: 482,
    cruiseSpeedMaxKts: 506,
  },
  {
    model: 'Boeing 777',
    minRangeKm: 2000,
    maxRangeKm: 16500,
    cruiseAltMinFt: 36000,
    cruiseAltMaxFt: 39000,
    cruiseSpeedMinKts: 485,
    cruiseSpeedMaxKts: 512,
  },
  {
    model: 'Airbus A350',
    minRangeKm: 2200,
    maxRangeKm: 17500,
    cruiseAltMinFt: 38000,
    cruiseAltMaxFt: 41000,
    cruiseSpeedMinKts: 488,
    cruiseSpeedMaxKts: 515,
  },
];

export const AIRCRAFT_MODEL_LIST: string[] = AIRCRAFT_MODELS.map((m) => m.model).sort();

// Curated global corridor pairs covering all 6 continents + intercontinental hubs
const GLOBAL_ROUTE_CORRIDORS: ReadonlyArray<[string, string]> = [
  // Asia & South Asia
  ['DAC', 'DXB'], ['DAC', 'SIN'], ['DAC', 'BKK'], ['DAC', 'DEL'], ['DAC', 'DOH'],
  ['DAC', 'KUL'], ['DAC', 'HKG'], ['DAC', 'CGP'], ['DAC', 'LHR'], ['DAC', 'IST'],
  ['DEL', 'BOM'], ['DEL', 'SIN'], ['DEL', 'DXB'], ['DEL', 'HND'], ['DEL', 'FRA'],
  ['BOM', 'DXB'], ['BOM', 'SIN'], ['BOM', 'LHR'], ['BOM', 'DOH'], ['BOM', 'HKG'],
  ['DXB', 'LHR'], ['DXB', 'SIN'], ['DXB', 'SYD'], ['DXB', 'JFK'], ['DXB', 'JNB'],
  ['DXB', 'CDG'], ['DXB', 'HND'], ['DXB', 'CAI'], ['DOH', 'LHR'], ['DOH', 'BKK'],
  ['DOH', 'MEL'], ['DOH', 'ORD'], ['DOH', 'NBO'], ['SIN', 'HND'], ['SIN', 'SYD'],
  ['SIN', 'LHR'], ['SIN', 'HKG'], ['SIN', 'ICN'], ['SIN', 'BKK'], ['SIN', 'PER'],
  ['BKK', 'HND'], ['BKK', 'ICN'], ['BKK', 'HKG'], ['BKK', 'KUL'], ['BKK', 'TPE'],
  ['HKG', 'HND'], ['HKG', 'PVG'], ['HKG', 'SYD'], ['HKG', 'SFO'], ['HKG', 'TPE'],
  ['HND', 'ICN'], ['HND', 'PVG'], ['HND', 'LAX'], ['HND', 'SFO'], ['HND', 'SYD'],
  ['ICN', 'PVG'], ['ICN', 'TPE'], ['ICN', 'YVR'], ['ICN', 'FRA'], ['PVG', 'LAX'],
  ['KUL', 'SYD'], ['KUL', 'DEL'], ['KUL', 'TPE'], ['TPE', 'SFO'],

  // Europe
  ['LHR', 'JFK'], ['LHR', 'CDG'], ['LHR', 'FRA'], ['LHR', 'MAD'], ['LHR', 'IST'],
  ['LHR', 'LAX'], ['LHR', 'YYZ'], ['LHR', 'JNB'], ['LHR', 'GRU'], ['LHR', 'ATH'],
  ['CDG', 'JFK'], ['CDG', 'FCO'], ['CDG', 'AMS'], ['CDG', 'CMN'], ['CDG', 'HND'],
  ['CDG', 'GRU'], ['CDG', 'CAI'], ['FRA', 'ORD'], ['FRA', 'ZRH'], ['FRA', 'ARN'],
  ['FRA', 'IST'], ['FRA', 'JNB'], ['FRA', 'SIN'], ['AMS', 'ATL'], ['AMS', 'MAD'],
  ['AMS', 'NBO'], ['AMS', 'LIM'], ['MAD', 'BOG'], ['MAD', 'EZE'], ['MAD', 'MEX'],
  ['MAD', 'MIA'], ['MAD', 'FCO'], ['FCO', 'ATH'], ['FCO', 'CAI'], ['FCO', 'JFK'],
  ['IST', 'CAI'], ['IST', 'ADD'], ['IST', 'DEL'], ['IST', 'ARN'], ['IST', 'JFK'],
  ['ZRH', 'ARN'], ['ZRH', 'ATH'], ['ZRH', 'JFK'], ['ZRH', 'DXB'],

  // North America
  ['JFK', 'LAX'], ['JFK', 'ORD'], ['JFK', 'MIA'], ['JFK', 'SFO'], ['JFK', 'YYZ'],
  ['JFK', 'ATL'], ['JFK', 'GRU'], ['JFK', 'BOG'], ['JFK', 'MEX'], ['LAX', 'SFO'],
  ['LAX', 'DFW'], ['LAX', 'ORD'], ['LAX', 'ATL'], ['LAX', 'YVR'], ['LAX', 'MEX'],
  ['LAX', 'SYD'], ['LAX', 'AKL'], ['LAX', 'LIM'], ['ORD', 'DFW'], ['ORD', 'ATL'],
  ['ORD', 'SFO'], ['ORD', 'YYZ'], ['ORD', 'MEX'], ['ATL', 'MIA'], ['ATL', 'DFW'],
  ['ATL', 'BOG'], ['ATL', 'LIM'], ['DFW', 'MIA'], ['DFW', 'MEX'], ['DFW', 'SCL'],
  ['SFO', 'YVR'], ['SFO', 'AKL'], ['MIA', 'BOG'], ['MIA', 'GRU'], ['MIA', 'EZE'],
  ['MIA', 'SCL'], ['YYZ', 'YVR'], ['YYZ', 'MEX'],

  // South America
  ['GRU', 'EZE'], ['GRU', 'SCL'], ['GRU', 'BOG'], ['GRU', 'LIM'], ['GRU', 'GIG'],
  ['GRU', 'JNB'], ['EZE', 'SCL'], ['EZE', 'LIM'], ['EZE', 'BOG'], ['EZE', 'GIG'],
  ['BOG', 'LIM'], ['BOG', 'MEX'], ['LIM', 'SCL'], ['SCL', 'AKL'], ['GIG', 'MAD'],

  // Africa
  ['CAI', 'JNB'], ['CAI', 'ADD'], ['CAI', 'LOS'], ['CAI', 'CMN'], ['CAI', 'NBO'],
  ['JNB', 'CPT'], ['JNB', 'NBO'], ['JNB', 'ADD'], ['JNB', 'LOS'], ['JNB', 'PER'],
  ['ADD', 'NBO'], ['ADD', 'LOS'], ['ADD', 'DXB'], ['ADD', 'BOM'], ['LOS', 'CMN'],
  ['LOS', 'LHR'], ['CMN', 'MAD'], ['CMN', 'JFK'], ['CPT', 'LHR'], ['CPT', 'DXB'],

  // Oceania
  ['SYD', 'MEL'], ['SYD', 'AKL'], ['SYD', 'BNE'], ['SYD', 'PER'], ['MEL', 'AKL'],
  ['MEL', 'BNE'], ['MEL', 'PER'], ['MEL', 'SIN'], ['BNE', 'AKL'], ['BNE', 'PER'],
  ['AKL', 'SIN'], ['PER', 'SIN'], ['PER', 'DXB'],
];

function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickModelForRange(distanceKm: number, rng: () => number): AircraftModelSpec {
  const candidates = AIRCRAFT_MODELS.filter(
    (m) => distanceKm >= m.minRangeKm && distanceKm <= m.maxRangeKm
  );
  const pool = candidates.length > 0 ? candidates : AIRCRAFT_MODELS;
  return pool[Math.floor(rng() * pool.length)];
}

function buildDeterministicFleet(): AircraftFleetDefinition[] {
  const rng = createSeededRandom(20261119);
  const fleet: AircraftFleetDefinition[] = [];
  const usedFlightNumbers = new Set<string>();
  const usedRegistrations = new Set<string>();

  for (let i = 0; i < GLOBAL_FLEET_COUNT; i++) {
    const corridor = GLOBAL_ROUTE_CORRIDORS[i % GLOBAL_ROUTE_CORRIDORS.length];
    const swapDir = i >= GLOBAL_ROUTE_CORRIDORS.length || rng() > 0.5;
    const rawA = AIRPORT_BY_IATA.get(swapDir ? corridor[1] : corridor[0])!;
    const rawB = AIRPORT_BY_IATA.get(swapDir ? corridor[0] : corridor[1])!;

    const distanceKm = Math.max(
      260,
      Math.round(haversineDistanceKm(rawA.latitude, rawA.longitude, rawB.latitude, rawB.longitude))
    );
    const modelSpec = pickModelForRange(distanceKm, rng);
    const carrier = CARRIER_TEMPLATES[i % CARRIER_TEMPLATES.length];

    let num = 100 + Math.floor(rng() * 889);
    let flightNumber = `${carrier.code} ${num}`;
    while (usedFlightNumbers.has(flightNumber)) {
      num = (num + 7) % 990 + 10;
      flightNumber = `${carrier.code} ${num}`;
    }
    usedFlightNumbers.add(flightNumber);

    const callsign = `${carrier.callsignPrefix}${num}`;

    let regSuffix = 100 + ((i * 19 + Math.floor(rng() * 90)) % 899);
    let registration = `${carrier.regPrefix}${regSuffix}`;
    while (usedRegistrations.has(registration)) {
      regSuffix = (regSuffix + 3) % 899 + 100;
      registration = `${carrier.regPrefix}${regSuffix}`;
    }
    usedRegistrations.add(registration);

    const cruiseSpeedKts = Math.round(
      modelSpec.cruiseSpeedMinKts +
        rng() * (modelSpec.cruiseSpeedMaxKts - modelSpec.cruiseSpeedMinKts)
    );
    const cruiseAltRaw =
      modelSpec.cruiseAltMinFt +
      rng() * (modelSpec.cruiseAltMaxFt - modelSpec.cruiseAltMinFt);
    const cruiseAltitudeFt = Math.round(cruiseAltRaw / 1000) * 1000;

    const avgBlockSpeedKmh = Math.max(420, cruiseSpeedKts * KM_PER_NM * 0.88);
    const legDurationTrackSec = Math.max(2400, Math.round((distanceKm / avgBlockSpeedKmh) * 3600));
    const initialOffsetTrackSec = Math.floor(rng() * (legDurationTrackSec * 2));

    fleet.push({
      id: `trk-${String(i + 1).padStart(3, '0')}`,
      flightNumber,
      callsign,
      airlineName: carrier.name,
      aircraftModel: modelSpec.model,
      registration,
      airportA: rawA,
      airportB: rawB,
      distanceKm,
      cruiseAltitudeFt,
      cruiseSpeedKts,
      legDurationTrackSec,
      initialOffsetTrackSec,
      turnSign: rng() > 0.5 ? 1 : -1,
      microPhaseRad: rng() * Math.PI * 2,
    });
  }

  return fleet;
}

export const GLOBAL_FLEET_DEFINITIONS: ReadonlyArray<AircraftFleetDefinition> =
  buildDeterministicFleet();

export const FLEET_DEFINITION_BY_ID = new Map<string, AircraftFleetDefinition>(
  GLOBAL_FLEET_DEFINITIONS.map((def) => [def.id, def])
);
