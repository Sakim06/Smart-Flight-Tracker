import { FlightRecord, FlightStatus, FirestoreFlightDoc } from '../types/flight';

/**
 * Strict Airline Flight Number Regex:
 * 2 to 3 alphabetical characters for the carrier code, optional single space,
 * followed by 1 to 4 digits, and optional single letter suffix.
 */
export const FLIGHT_FORMAT_REGEX = /^[A-Z]{2,3}\s?[0-9]{1,4}[A-Z]?$/i;

/**
 * Helper to compute dynamic target Date objects relative to now:
 * dayOffset 0 = Today, 1 = Tomorrow, 2 = Day After Tomorrow
 */
export function getRelativeDate(dayOffset: number, hours = 0, minutes = 0): Date {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hours, minutes, 0, 0);
  return d;
}

export function formatDateString(date: Date): string {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatFullDateString(date: Date): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${days[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * Deterministic hash algorithm (djb2 variant) for date and flight-based variations
 */
export function hashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return Math.abs(hash >>> 0);
}

/**
 * Deterministic PRNG (FNV-1a 32-bit hash -> Mulberry32) keyed on a string seed
 * such as an ISO calendar date ("YYYY-MM-DD"). Guarantees adjacent dates produce
 * independent, well-distributed counts and flight permutations while staying
 * 100% reproducible whenever the same date is re-selected.
 */
export function createDateSeededRng(seedKey: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedKey.length; i++) {
    h ^= seedKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function formatTimeString(hours: number, minutes: number): string {
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  const displayMinutes = minutes < 10 ? `0${minutes}` : `${minutes}`;
  return `${displayHours}:${displayMinutes} ${period}`;
}

export interface RawFlightBlueprint {
  flightNumber: string;
  airlineName: string;
  iata: string;
  icao: string;
  callsign: string;
  accentColor: string;
  origin: {
    iata: string;
    icao: string;
    name: string;
    city: string;
    country: string;
    terminal: string;
    gate: string;
  };
  destination: {
    iata: string;
    icao: string;
    name: string;
    city: string;
    country: string;
    terminal: string;
    gate: string;
  };
  aircraftModel: string;
  registration: string;
  departureHour: number;
  departureMinute: number;
  durationMinutes: number;
  routeType: 'domestic' | 'international';
  distanceKm: number;
  typicalDelayMinutes?: number;
  cancelledOnDay?: number; // e.g. 1 for tomorrow
}

export const BLUEPRINTS: RawFlightBlueprint[] = [
  // --- A. Bangladesh Domestic Routes (DAC Hub) ---
  {
    flightNumber: 'BS 161',
    airlineName: 'US-Bangla Airlines',
    iata: 'BS',
    icao: 'UBG',
    callsign: 'BANGLASTAR',
    accentColor: '#174A84',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 6',
    },
    destination: {
      iata: 'RJH',
      icao: 'VGRJ',
      name: 'Shah Makhdum Airport',
      city: 'Rajshahi',
      country: 'Bangladesh',
      terminal: 'Main Terminal',
      gate: 'Gate 1',
    },
    aircraftModel: 'ATR 72-600',
    registration: 'S2-AKG',
    departureHour: 10,
    departureMinute: 0,
    durationMinutes: 50,
    routeType: 'domestic',
    distanceKm: 210,
  },
  {
    flightNumber: 'BS 105',
    airlineName: 'US-Bangla Airlines',
    iata: 'BS',
    icao: 'UBG',
    callsign: 'BANGLASTAR',
    accentColor: '#174A84',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 8',
    },
    destination: {
      iata: 'CGP',
      icao: 'VGEG',
      name: 'Shah Amanat International Airport',
      city: 'Chattogram',
      country: 'Bangladesh',
      terminal: 'Domestic Arrivals',
      gate: 'Gate 2',
    },
    aircraftModel: 'Boeing 737-800',
    registration: 'S2-AJA',
    departureHour: 10,
    departureMinute: 30,
    durationMinutes: 50,
    routeType: 'domestic',
    distanceKm: 228,
  },
  {
    flightNumber: 'BG 601',
    airlineName: 'Biman Bangladesh Airlines',
    iata: 'BG',
    icao: 'BBC',
    callsign: 'BANGLADESH',
    accentColor: '#006A4E',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 11',
    },
    destination: {
      iata: 'ZYL',
      icao: 'VGSY',
      name: 'Osmani International Airport',
      city: 'Sylhet',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal',
      gate: 'Gate 3',
    },
    aircraftModel: 'De Havilland Dash 8-400',
    registration: 'S2-AJU',
    departureHour: 10,
    departureMinute: 50,
    durationMinutes: 55,
    routeType: 'domestic',
    distanceKm: 200,
  },
  {
    flightNumber: 'BG 591',
    airlineName: 'Biman Bangladesh Airlines',
    iata: 'BG',
    icao: 'BBC',
    callsign: 'BANGLADESH',
    accentColor: '#006A4E',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 12',
    },
    destination: {
      iata: 'SPD',
      icao: 'VGSD',
      name: 'Saidpur Airport',
      city: 'Saidpur',
      country: 'Bangladesh',
      terminal: 'Passenger Terminal',
      gate: 'Gate 1',
    },
    aircraftModel: 'De Havilland Dash 8-400',
    registration: 'S2-AKD',
    departureHour: 11,
    departureMinute: 0,
    durationMinutes: 60,
    routeType: 'domestic',
    distanceKm: 310,
  },
  {
    flightNumber: 'BS 107',
    airlineName: 'US-Bangla Airlines',
    iata: 'BS',
    icao: 'UBG',
    callsign: 'BANGLASTAR',
    accentColor: '#174A84',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 7',
    },
    destination: {
      iata: 'CGP',
      icao: 'VGEG',
      name: 'Shah Amanat International Airport',
      city: 'Chattogram',
      country: 'Bangladesh',
      terminal: 'Domestic Arrivals',
      gate: 'Gate 4',
    },
    aircraftModel: 'Boeing 737-800',
    registration: 'S2-AJB',
    departureHour: 12,
    departureMinute: 0,
    durationMinutes: 50,
    routeType: 'domestic',
    distanceKm: 228,
  },
  {
    flightNumber: 'BS 143',
    airlineName: 'US-Bangla Airlines',
    iata: 'BS',
    icao: 'UBG',
    callsign: 'BANGLASTAR',
    accentColor: '#174A84',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 9',
    },
    destination: {
      iata: 'CXB',
      icao: 'VGCB',
      name: "Cox's Bazar Airport",
      city: "Cox's Bazar",
      country: 'Bangladesh',
      terminal: 'Arrivals Concourse',
      gate: 'Gate 2',
    },
    aircraftModel: 'Boeing 737-800',
    registration: 'S2-AKB',
    departureHour: 13,
    departureMinute: 15,
    durationMinutes: 65,
    routeType: 'domestic',
    distanceKm: 300,
  },
  {
    flightNumber: 'VQ 925',
    airlineName: 'Novoair',
    iata: 'VQ',
    icao: 'NVQ',
    callsign: 'NOVO AIR',
    accentColor: '#E65100',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 5',
    },
    destination: {
      iata: 'JSR',
      icao: 'VGJR',
      name: 'Jashore Airport',
      city: 'Jashore',
      country: 'Bangladesh',
      terminal: 'Main Terminal',
      gate: 'Gate 1',
    },
    aircraftModel: 'ATR 72-500',
    registration: 'S2-AHL',
    departureHour: 14,
    departureMinute: 30,
    durationMinutes: 45,
    routeType: 'domestic',
    distanceKm: 140,
  },
  {
    flightNumber: '2A 411',
    airlineName: 'Air Astra',
    iata: '2A',
    icao: 'AWA',
    callsign: 'AIR ASTRA',
    accentColor: '#00838F',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 4',
    },
    destination: {
      iata: 'BZL',
      icao: 'VGBR',
      name: 'Barishal Airport',
      city: 'Barishal',
      country: 'Bangladesh',
      terminal: 'Domestic Concourse',
      gate: 'Gate 1',
    },
    aircraftModel: 'ATR 72-600',
    registration: 'S2-STB',
    departureHour: 16,
    departureMinute: 0,
    durationMinutes: 40,
    routeType: 'domestic',
    distanceKm: 120,
  },

  // --- B. Major International Routes (DAC Hub) ---
  {
    flightNumber: 'EK 585',
    airlineName: 'Emirates',
    iata: 'EK',
    icao: 'UAE',
    callsign: 'EMIRATES',
    accentColor: '#D71921',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'International Terminal 1',
      gate: 'Gate 3',
    },
    destination: {
      iata: 'DXB',
      icao: 'OMDB',
      name: 'Dubai International Airport',
      city: 'Dubai',
      country: 'United Arab Emirates',
      terminal: 'Terminal 3',
      gate: 'Gate B12',
    },
    aircraftModel: 'Boeing 777-300ER',
    registration: 'A6-EPU',
    departureHour: 1,
    departureMinute: 40,
    durationMinutes: 285, // 4h 45m
    routeType: 'international',
    distanceKm: 3540,
    typicalDelayMinutes: 45,
  },
  {
    flightNumber: 'SQ 447',
    airlineName: 'Singapore Airlines',
    iata: 'SQ',
    icao: 'SIA',
    callsign: 'SINGAPORE',
    accentColor: '#1A365D',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'International Terminal 1',
      gate: 'Gate 4',
    },
    destination: {
      iata: 'SIN',
      icao: 'WSSS',
      name: 'Singapore Changi Airport',
      city: 'Singapore',
      country: 'Singapore',
      terminal: 'Terminal 3',
      gate: 'Gate B2',
    },
    aircraftModel: 'Airbus A350-900',
    registration: '9V-SMG',
    departureHour: 0,
    departureMinute: 5,
    durationMinutes: 255, // 4h 15m
    routeType: 'international',
    distanceKm: 2890,
  },
  {
    flightNumber: 'MH 197',
    airlineName: 'Malaysia Airlines',
    iata: 'MH',
    icao: 'MAS',
    callsign: 'MALAYSIAN',
    accentColor: '#002970',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'International Terminal 1',
      gate: 'Gate 2',
    },
    destination: {
      iata: 'KUL',
      icao: 'WMKK',
      name: 'Kuala Lumpur International Airport',
      city: 'Kuala Lumpur',
      country: 'Malaysia',
      terminal: 'Terminal 1',
      gate: 'Gate G4',
    },
    aircraftModel: 'Boeing 737-800',
    registration: '9M-MXB',
    departureHour: 12,
    departureMinute: 15,
    durationMinutes: 230, // 3h 50m
    routeType: 'international',
    distanceKm: 2630,
  },
  {
    flightNumber: 'QR 643',
    airlineName: 'Qatar Airways',
    iata: 'QR',
    icao: 'QTR',
    callsign: 'QATARI',
    accentColor: '#5C0632',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'International Terminal 1',
      gate: 'Gate 5',
    },
    destination: {
      iata: 'DOH',
      icao: 'OTHH',
      name: 'Hamad International Airport',
      city: 'Doha',
      country: 'Qatar',
      terminal: 'Main Terminal',
      gate: 'Concourse C',
    },
    aircraftModel: 'Boeing 787-8 Dreamliner',
    registration: 'A7-BCX',
    departureHour: 20,
    departureMinute: 0,
    durationMinutes: 315, // 5h 15m
    routeType: 'international',
    distanceKm: 3910,
  },
  {
    flightNumber: 'BG 201',
    airlineName: 'Biman Bangladesh Airlines',
    iata: 'BG',
    icao: 'BBC',
    callsign: 'BANGLADESH',
    accentColor: '#006A4E',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'International Terminal 1',
      gate: 'Gate 6',
    },
    destination: {
      iata: 'LHR',
      icao: 'EGLL',
      name: 'London Heathrow Airport',
      city: 'London',
      country: 'United Kingdom',
      terminal: 'Terminal 4',
      gate: 'Gate 22',
    },
    aircraftModel: 'Boeing 787-9 Dreamliner',
    registration: 'S2-AJX',
    departureHour: 9,
    departureMinute: 30,
    durationMinutes: 670, // 11h 10m
    routeType: 'international',
    distanceKm: 7990,
  },
  {
    flightNumber: 'TG 322',
    airlineName: 'Thai Airways',
    iata: 'TG',
    icao: 'THA',
    callsign: 'THAI',
    accentColor: '#4A148C',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'International Terminal 1',
      gate: 'Gate 1',
    },
    destination: {
      iata: 'BKK',
      icao: 'VTBS',
      name: 'Suvarnabhumi Airport',
      city: 'Bangkok',
      country: 'Thailand',
      terminal: 'Main Terminal',
      gate: 'Concourse D',
    },
    aircraftModel: 'Boeing 777-200ER',
    registration: 'HS-TJW',
    departureHour: 13,
    departureMinute: 35,
    durationMinutes: 150, // 2h 30m
    routeType: 'international',
    distanceKm: 1550,
  },

  // --- C. Legacy & Cross-Continent Flagship Routes ---
  {
    flightNumber: 'BG 001',
    airlineName: 'Biman Bangladesh Airlines',
    iata: 'BG',
    icao: 'BBC',
    callsign: 'BANGLADESH',
    accentColor: '#006A4E',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Terminal 2',
      gate: 'Gate 14',
    },
    destination: {
      iata: 'LHR',
      icao: 'EGLL',
      name: 'London Heathrow Airport',
      city: 'London',
      country: 'United Kingdom',
      terminal: 'Terminal 4',
      gate: 'Gate B32',
    },
    aircraftModel: 'Boeing 787-9 Dreamliner',
    registration: 'S2-AJX',
    departureHour: 10,
    departureMinute: 30,
    durationMinutes: 645, // 10h 45m
    routeType: 'international',
    distanceKm: 7990,
  },
  {
    flightNumber: 'SQ 308',
    airlineName: 'Singapore Airlines',
    iata: 'SQ',
    icao: 'SIA',
    callsign: 'SINGAPORE',
    accentColor: '#1A365D',
    origin: {
      iata: 'SIN',
      icao: 'WSSS',
      name: 'Singapore Changi Airport',
      city: 'Singapore',
      country: 'Singapore',
      terminal: 'Terminal 3',
      gate: 'Gate B2',
    },
    destination: {
      iata: 'LHR',
      icao: 'EGLL',
      name: 'London Heathrow Airport',
      city: 'London',
      country: 'United Kingdom',
      terminal: 'Terminal 2',
      gate: 'Gate B42',
    },
    aircraftModel: 'Boeing 777-300ER',
    registration: '9V-SWB',
    departureHour: 9,
    departureMinute: 0,
    durationMinutes: 875,
    routeType: 'international',
    distanceKm: 10880,
  },
  {
    flightNumber: 'AA 100',
    airlineName: 'American Airlines',
    iata: 'AA',
    icao: 'AAL',
    callsign: 'AMERICAN',
    accentColor: '#0078D2',
    origin: {
      iata: 'JFK',
      icao: 'KJFK',
      name: 'John F. Kennedy International Airport',
      city: 'New York',
      country: 'United States',
      terminal: 'Terminal 8',
      gate: 'Gate 12',
    },
    destination: {
      iata: 'LHR',
      icao: 'EGLL',
      name: 'London Heathrow Airport',
      city: 'London',
      country: 'United Kingdom',
      terminal: 'Terminal 3',
      gate: 'Gate 18',
    },
    aircraftModel: 'Boeing 777-300ER',
    registration: 'N718AN',
    departureHour: 18,
    departureMinute: 25,
    durationMinutes: 425,
    routeType: 'international',
    distanceKm: 5540,
  },
  {
    flightNumber: 'BA 117',
    airlineName: 'British Airways',
    iata: 'BA',
    icao: 'BAW',
    callsign: 'SPEEDBIRD',
    accentColor: '#075AAA',
    origin: {
      iata: 'LHR',
      icao: 'EGLL',
      name: 'London Heathrow Airport',
      city: 'London',
      country: 'United Kingdom',
      terminal: 'Terminal 5',
      gate: 'Gate A10',
    },
    destination: {
      iata: 'JFK',
      icao: 'KJFK',
      name: 'John F. Kennedy International Airport',
      city: 'New York',
      country: 'United States',
      terminal: 'Terminal 8',
      gate: 'Gate 4',
    },
    aircraftModel: 'Boeing 777-200ER',
    registration: 'G-YMMB',
    departureHour: 8,
    departureMinute: 30,
    durationMinutes: 475,
    routeType: 'international',
    distanceKm: 5540,
  },
  {
    flightNumber: 'DL 890',
    airlineName: 'Delta Air Lines',
    iata: 'DL',
    icao: 'DAL',
    callsign: 'DELTA',
    accentColor: '#E01933',
    origin: {
      iata: 'ATL',
      icao: 'KATL',
      name: 'Hartsfield-Jackson Atlanta International Airport',
      city: 'Atlanta',
      country: 'United States',
      terminal: 'Terminal S',
      gate: 'Gate F4',
    },
    destination: {
      iata: 'CDG',
      icao: 'LFPG',
      name: 'Paris Charles de Gaulle Airport',
      city: 'Paris',
      country: 'France',
      terminal: 'Terminal 2E',
      gate: 'Gate K32',
    },
    aircraftModel: 'Airbus A350-900',
    registration: 'N502DN',
    departureHour: 19,
    departureMinute: 40,
    durationMinutes: 515,
    routeType: 'international',
    distanceKm: 7060,
    cancelledOnDay: 0,
  },
  {
    flightNumber: 'BS 147',
    airlineName: 'US-Bangla Airlines',
    iata: 'BS',
    icao: 'UBG',
    callsign: 'BANGLASTAR',
    accentColor: '#174A84',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 9',
    },
    destination: {
      iata: 'CXB',
      icao: 'VGCB',
      name: "Cox's Bazar Airport",
      city: "Cox's Bazar",
      country: 'Bangladesh',
      terminal: 'Arrivals Concourse',
      gate: 'Gate 1',
    },
    aircraftModel: 'Boeing 737-800',
    registration: 'S2-AJC',
    departureHour: 17,
    departureMinute: 30,
    durationMinutes: 65,
    routeType: 'domestic',
    distanceKm: 300,
  },
  {
    flightNumber: 'BS 111',
    airlineName: 'US-Bangla Airlines',
    iata: 'BS',
    icao: 'UBG',
    callsign: 'BANGLASTAR',
    accentColor: '#174A84',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 5',
    },
    destination: {
      iata: 'SPD',
      icao: 'VGSD',
      name: 'Saidpur Airport',
      city: 'Saidpur',
      country: 'Bangladesh',
      terminal: 'Passenger Terminal',
      gate: 'Gate 2',
    },
    aircraftModel: 'ATR 72-600',
    registration: 'S2-AKH',
    departureHour: 8,
    departureMinute: 30,
    durationMinutes: 55,
    routeType: 'domestic',
    distanceKm: 310,
  },
  {
    flightNumber: 'BS 121',
    airlineName: 'US-Bangla Airlines',
    iata: 'BS',
    icao: 'UBG',
    callsign: 'BANGLASTAR',
    accentColor: '#174A84',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 7',
    },
    destination: {
      iata: 'JSR',
      icao: 'VGJR',
      name: 'Jashore Airport',
      city: 'Jashore',
      country: 'Bangladesh',
      terminal: 'Main Terminal',
      gate: 'Gate 2',
    },
    aircraftModel: 'ATR 72-600',
    registration: 'S2-AKE',
    departureHour: 11,
    departureMinute: 30,
    durationMinutes: 45,
    routeType: 'domestic',
    distanceKm: 140,
  },
  {
    flightNumber: 'BS 131',
    airlineName: 'US-Bangla Airlines',
    iata: 'BS',
    icao: 'UBG',
    callsign: 'BANGLASTAR',
    accentColor: '#174A84',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 6',
    },
    destination: {
      iata: 'BZL',
      icao: 'VGBR',
      name: 'Barishal Airport',
      city: 'Barishal',
      country: 'Bangladesh',
      terminal: 'Domestic Concourse',
      gate: 'Gate 2',
    },
    aircraftModel: 'ATR 72-600',
    registration: 'S2-AKF',
    departureHour: 15,
    departureMinute: 15,
    durationMinutes: 40,
    routeType: 'domestic',
    distanceKm: 120,
  },
  {
    flightNumber: 'BG 603',
    airlineName: 'Biman Bangladesh Airlines',
    iata: 'BG',
    icao: 'BBC',
    callsign: 'BANGLADESH',
    accentColor: '#006A4E',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 10',
    },
    destination: {
      iata: 'ZYL',
      icao: 'VGSY',
      name: 'Osmani International Airport',
      city: 'Sylhet',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal',
      gate: 'Gate 1',
    },
    aircraftModel: 'De Havilland Dash 8-400',
    registration: 'S2-AKC',
    departureHour: 16,
    departureMinute: 45,
    durationMinutes: 55,
    routeType: 'domestic',
    distanceKm: 200,
  },
  {
    flightNumber: 'BG 433',
    airlineName: 'Biman Bangladesh Airlines',
    iata: 'BG',
    icao: 'BBC',
    callsign: 'BANGLADESH',
    accentColor: '#006A4E',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 12',
    },
    destination: {
      iata: 'CXB',
      icao: 'VGCB',
      name: "Cox's Bazar Airport",
      city: "Cox's Bazar",
      country: 'Bangladesh',
      terminal: 'Arrivals Concourse',
      gate: 'Gate 3',
    },
    aircraftModel: 'Boeing 737-800',
    registration: 'S2-AHV',
    departureHour: 9,
    departureMinute: 15,
    durationMinutes: 65,
    routeType: 'domestic',
    distanceKm: 300,
  },
  {
    flightNumber: 'BG 411',
    airlineName: 'Biman Bangladesh Airlines',
    iata: 'BG',
    icao: 'BBC',
    callsign: 'BANGLADESH',
    accentColor: '#006A4E',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 11',
    },
    destination: {
      iata: 'CGP',
      icao: 'VGEG',
      name: 'Shah Amanat International Airport',
      city: 'Chattogram',
      country: 'Bangladesh',
      terminal: 'Domestic Arrivals',
      gate: 'Gate 1',
    },
    aircraftModel: 'Boeing 737-800',
    registration: 'S2-AHW',
    departureHour: 14,
    departureMinute: 30,
    durationMinutes: 50,
    routeType: 'domestic',
    distanceKm: 228,
  },
  {
    flightNumber: 'BG 491',
    airlineName: 'Biman Bangladesh Airlines',
    iata: 'BG',
    icao: 'BBC',
    callsign: 'BANGLADESH',
    accentColor: '#006A4E',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 8',
    },
    destination: {
      iata: 'RJH',
      icao: 'VGRJ',
      name: 'Shah Makhdum Airport',
      city: 'Rajshahi',
      country: 'Bangladesh',
      terminal: 'Main Terminal',
      gate: 'Gate 2',
    },
    aircraftModel: 'De Havilland Dash 8-400',
    registration: 'S2-AKB',
    departureHour: 19,
    departureMinute: 15,
    durationMinutes: 50,
    routeType: 'domestic',
    distanceKm: 210,
  },
  {
    flightNumber: 'VQ 931',
    airlineName: 'Novoair',
    iata: 'VQ',
    icao: 'NVQ',
    callsign: 'NOVO AIR',
    accentColor: '#E65100',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 3',
    },
    destination: {
      iata: 'CXB',
      icao: 'VGCB',
      name: "Cox's Bazar Airport",
      city: "Cox's Bazar",
      country: 'Bangladesh',
      terminal: 'Arrivals Concourse',
      gate: 'Gate 2',
    },
    aircraftModel: 'ATR 72-500',
    registration: 'S2-AHM',
    departureHour: 10,
    departureMinute: 30,
    durationMinutes: 65,
    routeType: 'domestic',
    distanceKm: 300,
  },
  {
    flightNumber: 'VQ 907',
    airlineName: 'Novoair',
    iata: 'VQ',
    icao: 'NVQ',
    callsign: 'NOVO AIR',
    accentColor: '#E65100',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 5',
    },
    destination: {
      iata: 'CGP',
      icao: 'VGEG',
      name: 'Shah Amanat International Airport',
      city: 'Chattogram',
      country: 'Bangladesh',
      terminal: 'Domestic Arrivals',
      gate: 'Gate 3',
    },
    aircraftModel: 'ATR 72-500',
    registration: 'S2-AHN',
    departureHour: 18,
    departureMinute: 25,
    durationMinutes: 50,
    routeType: 'domestic',
    distanceKm: 228,
  },
  {
    flightNumber: '2A 441',
    airlineName: 'Air Astra',
    iata: '2A',
    icao: 'AWA',
    callsign: 'AIR ASTRA',
    accentColor: '#00838F',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'Domestic Terminal 2',
      gate: 'Gate 4',
    },
    destination: {
      iata: 'CXB',
      icao: 'VGCB',
      name: "Cox's Bazar Airport",
      city: "Cox's Bazar",
      country: 'Bangladesh',
      terminal: 'Arrivals Concourse',
      gate: 'Gate 4',
    },
    aircraftModel: 'ATR 72-600',
    registration: 'S2-STA',
    departureHour: 8,
    departureMinute: 30,
    durationMinutes: 65,
    routeType: 'domestic',
    distanceKm: 300,
  },
  {
    flightNumber: 'EK 587',
    airlineName: 'Emirates',
    iata: 'EK',
    icao: 'UAE',
    callsign: 'EMIRATES',
    accentColor: '#D71921',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'International Terminal 1',
      gate: 'Gate 3',
    },
    destination: {
      iata: 'DXB',
      icao: 'OMDB',
      name: 'Dubai International Airport',
      city: 'Dubai',
      country: 'United Arab Emirates',
      terminal: 'Terminal 3',
      gate: 'Gate B18',
    },
    aircraftModel: 'Boeing 777-300ER',
    registration: 'A6-ENQ',
    departureHour: 22,
    departureMinute: 15,
    durationMinutes: 285,
    routeType: 'international',
    distanceKm: 3540,
  },
  {
    flightNumber: 'QR 639',
    airlineName: 'Qatar Airways',
    iata: 'QR',
    icao: 'QTR',
    callsign: 'QATARI',
    accentColor: '#5C0632',
    origin: {
      iata: 'DAC',
      icao: 'VGHS',
      name: 'Hazrat Shahjalal International Airport',
      city: 'Dhaka',
      country: 'Bangladesh',
      terminal: 'International Terminal 1',
      gate: 'Gate 5',
    },
    destination: {
      iata: 'DOH',
      icao: 'OTHH',
      name: 'Hamad International Airport',
      city: 'Doha',
      country: 'Qatar',
      terminal: 'Main Terminal',
      gate: 'Concourse B',
    },
    aircraftModel: 'Boeing 787-8 Dreamliner',
    registration: 'A7-BDH',
    departureHour: 6,
    departureMinute: 30,
    durationMinutes: 315,
    routeType: 'international',
    distanceKm: 3910,
  },
];

const BLUEPRINT_BY_NORMALIZED_CODE: Map<string, RawFlightBlueprint> = new Map(
  BLUEPRINTS.map((bp) => [bp.flightNumber.toUpperCase().replace(/\s+/g, ''), bp])
);

const DAILY_DELAY_OPTIONS = [15, 25, 40] as const;

/**
 * Determines whether a Firestore flight record was created or manually modified
 * by an Admin (compared to the seeded default blueprint). Admin-created and
 * Admin-modified records are always included on every calendar date so CRUD
 * operations and status overrides remain immediately visible.
 */
function isAdminCustomizedFlightDoc(docData: FirestoreFlightDoc): boolean {
  const bp = BLUEPRINT_BY_NORMALIZED_CODE.get(docData.normalizedCode);
  if (!bp) return true; // Custom flight created by Admin

  if (docData.statusOverride && docData.statusOverride !== 'AUTO') return true;
  if ((docData.delayMinutes || 0) > 0) return true;
  if ((docData.disruptionReason || '').trim().length > 0) return true;

  if (
    docData.airlineName !== bp.airlineName ||
    docData.originIata !== bp.origin.iata ||
    docData.destinationIata !== bp.destination.iata ||
    docData.originTerminal !== bp.origin.terminal ||
    docData.originGate !== bp.origin.gate ||
    docData.destinationTerminal !== bp.destination.terminal ||
    docData.destinationGate !== bp.destination.gate ||
    docData.aircraftModel !== bp.aircraftModel ||
    docData.registration !== bp.registration ||
    docData.departureHour !== bp.departureHour ||
    docData.departureMinute !== bp.departureMinute ||
    docData.durationMinutes !== bp.durationMinutes ||
    docData.routeType !== bp.routeType
  ) {
    return true;
  }

  return false;
}

/**
 * Generate a dynamic flight record strictly bound to an exact calendar date.
 * Features realistic date-sensitive status determination and deterministic daily variations.
 */
export function buildFlightRecordForDate(
  bp: RawFlightBlueprint,
  targetDateInput: Date | string,
  options?: { preserveExactTime?: boolean }
): FlightRecord {
  let targetDate: Date;
  if (typeof targetDateInput === 'string') {
    const parts = targetDateInput.split('-').map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      targetDate = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    } else {
      targetDate = new Date(targetDateInput);
    }
  } else {
    targetDate = new Date(targetDateInput.getFullYear(), targetDateInput.getMonth(), targetDateInput.getDate(), 0, 0, 0, 0);
  }

  const targetYear = targetDate.getFullYear();
  const targetMonth = targetDate.getMonth();
  const targetDay = targetDate.getDate();
  const isoDateStr = toIsoDateString(targetDate);

  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const targetMidnight = new Date(targetYear, targetMonth, targetDay, 0, 0, 0, 0);
  const diffMs = targetMidnight.getTime() - todayMidnight.getTime();
  const dayOffset = Math.round(diffMs / (1000 * 60 * 60 * 24));

  const isPast = dayOffset < 0;
  const isToday = dayOffset === 0;

  // Deterministic PRNG for this flight on this specific date
  const flightRng = createDateSeededRng(`flight_day_${isoDateStr}_${bp.flightNumber}`);
  const timeRoll = flightRng();
  const statusRoll = Math.floor(flightRng() * 100);
  const delayRoll = flightRng();
  const gateRoll = flightRng();
  const destGateRoll = flightRng();
  const regRoll = flightRng();
  const beltRoll = flightRng();

  // Noticeable deterministic departure minute variation per day (-20m to +25m in 5m steps)
  // Skipped when Admin explicitly customized the flight's scheduled time.
  const minuteVariation = options?.preserveExactTime ? 0 : (Math.floor(timeRoll * 10) - 4) * 5;
  let depHour = bp.departureHour;
  let depMin = bp.departureMinute + minuteVariation;
  if (depMin < 0) {
    depMin += 60;
    depHour = (depHour - 1 + 24) % 24;
  } else if (depMin >= 60) {
    depMin -= 60;
    depHour = (depHour + 1) % 24;
  }

  // Exact departure and arrival Date objects bound to the user's picked day
  const depDate = new Date(targetYear, targetMonth, targetDay, depHour, depMin, 0, 0);
  const arrDate = new Date(depDate.getTime() + bp.durationMinutes * 60000);

  const depTimeMs = depDate.getTime();
  const arrTimeMs = arrDate.getTime();
  const nowMs = now.getTime();

  let status: FlightStatus = 'SCHEDULED';
  let statusLabel = 'Scheduled · On Time';
  let progressPercent = 0;
  let elapsedDuration: string | null = null;
  let remainingDuration: string | null = null;
  let actualDepTime: string | null = null;
  let estimatedDepTime: string | null = null;
  let actualArrTime: string | null = null;
  let estimatedArrTime: string | null = null;
  let delayMinutes = 0;
  let isCancelled = false;
  let reason: string | null = null;

  const hoursDuration = Math.floor(bp.durationMinutes / 60);
  const minsDuration = bp.durationMinutes % 60;
  const flightDurationFormatted = `${hoursDuration}h ${minsDuration < 10 ? '0' : ''}${minsDuration}m`;

  const pickDailyDelay = () =>
    DAILY_DELAY_OPTIONS[Math.floor(delayRoll * DAILY_DELAY_OPTIONS.length)];

  // Realistic, Date-Sensitive Status Logic (when Status Mode is AUTO)
  if (isPast) {
    // 1. Past Dates (Before Today)
    // ~85% Arrived / Landed, ~10% historical Delayed, ~5% Cancelled.
    // Strictly ZERO "Scheduled" and ZERO "Active / Departed".
    if (statusRoll < 5) {
      // ~5% Cancelled
      status = 'CANCELLED';
      statusLabel = 'Cancelled';
      isCancelled = true;
      delayMinutes = 0;
      reason = 'Historical schedule cancellation due to severe adverse weather & airspace limits';
      progressPercent = 0;
    } else if (statusRoll < 15) {
      // ~10% Historical Delayed
      status = 'DELAYED';
      delayMinutes = pickDailyDelay(); // +15m, +25m, +40m
      statusLabel = `Delayed (+${delayMinutes}m)`;
      isCancelled = false;
      reason = 'Historical arrival delay: Late inbound aircraft turnaround';
      progressPercent = 100;
      actualDepTime = formatTimeString(depHour, depMin);
      const adjustedArr = new Date(arrTimeMs + delayMinutes * 60000);
      actualArrTime = formatTimeString(adjustedArr.getHours(), adjustedArr.getMinutes());
      estimatedArrTime = actualArrTime;
      elapsedDuration = flightDurationFormatted;
      remainingDuration = '0m';
    } else {
      // ~85% Arrived / Landed
      status = 'ARRIVED';
      statusLabel = 'Landed · Arrived';
      progressPercent = 100;
      isCancelled = false;
      delayMinutes = 0;
      actualDepTime = formatTimeString(depHour, depMin);
      actualArrTime = formatTimeString(arrDate.getHours(), arrDate.getMinutes());
      elapsedDuration = flightDurationFormatted;
      remainingDuration = '0m';
    }
  } else if (isToday) {
    // 2. Current Date (Today)
    // Dynamic real-time distribution relative to the current clock:
    // Arrived / Landed, Active / Departed, On Time / Scheduled, Delayed, and Cancelled.
    if (nowMs > arrTimeMs) {
      // Flights completed earlier today
      if (statusRoll < 4) {
        status = 'CANCELLED';
        statusLabel = 'Cancelled';
        isCancelled = true;
        delayMinutes = 0;
        reason = 'Carrier schedule cancellation due to operational disruption';
        progressPercent = 0;
      } else if (statusRoll < 12) {
        status = 'DELAYED';
        delayMinutes = pickDailyDelay();
        statusLabel = `Delayed (+${delayMinutes}m)`;
        isCancelled = false;
        reason = 'Arrival delay due to late inbound aircraft turnaround';
        progressPercent = 100;
        actualDepTime = formatTimeString(depHour, depMin);
        const adjustedArr = new Date(arrTimeMs + delayMinutes * 60000);
        actualArrTime = formatTimeString(adjustedArr.getHours(), adjustedArr.getMinutes());
        estimatedArrTime = actualArrTime;
        elapsedDuration = flightDurationFormatted;
        remainingDuration = '0m';
      } else {
        status = 'ARRIVED';
        statusLabel = 'Landed · Arrived';
        progressPercent = 100;
        isCancelled = false;
        delayMinutes = 0;
        actualDepTime = formatTimeString(depHour, depMin);
        actualArrTime = formatTimeString(arrDate.getHours(), arrDate.getMinutes());
        elapsedDuration = flightDurationFormatted;
        remainingDuration = '0m';
      }
    } else if (nowMs >= depTimeMs && nowMs <= arrTimeMs) {
      // Flights currently airborne: Active / Departed
      status = 'DEPARTED';
      statusLabel = 'En Route · In Flight';
      isCancelled = false;
      delayMinutes = 0;
      const elapsedMs = nowMs - depTimeMs;
      progressPercent = Math.min(96, Math.max(8, Math.round((elapsedMs / (arrTimeMs - depTimeMs)) * 100)));
      actualDepTime = formatTimeString(depHour, depMin);
      estimatedArrTime = formatTimeString(arrDate.getHours(), arrDate.getMinutes());
      const elHours = Math.floor(elapsedMs / 3600000);
      const elMins = Math.floor((elapsedMs % 3600000) / 60000);
      elapsedDuration = `${elHours}h ${elMins < 10 ? '0' : ''}${elMins}m`;
      const remMs = arrTimeMs - nowMs;
      const remHours = Math.floor(remMs / 3600000);
      const remMins = Math.floor((remMs % 3600000) / 60000);
      remainingDuration = `${remHours}h ${remMins < 10 ? '0' : ''}${remMins}m`;
    } else {
      // Flights not yet departed today
      const minsUntilDep = Math.round((depTimeMs - nowMs) / 60000);
      progressPercent = 0;
      remainingDuration = flightDurationFormatted;

      if (minsUntilDep >= 0 && minsUntilDep <= 90) {
        // Near departure window: Delayed or Boarding
        if (statusRoll < 30) {
          status = 'DELAYED';
          delayMinutes = pickDailyDelay();
          statusLabel = `Delayed (+${delayMinutes}m)`;
          isCancelled = false;
          const adjustedDep = new Date(depTimeMs + delayMinutes * 60000);
          const adjustedArr = new Date(arrTimeMs + delayMinutes * 60000);
          estimatedDepTime = formatTimeString(adjustedDep.getHours(), adjustedDep.getMinutes());
          estimatedArrTime = formatTimeString(adjustedArr.getHours(), adjustedArr.getMinutes());
          reason = 'Late inbound aircraft turnaround due to air traffic control congestion';
        } else {
          status = 'SCHEDULED';
          statusLabel = 'Boarding · Gate Closing';
          isCancelled = false;
          delayMinutes = 0;
          estimatedDepTime = formatTimeString(depHour, depMin);
          estimatedArrTime = formatTimeString(arrDate.getHours(), arrDate.getMinutes());
        }
      } else {
        // Later departures today
        if (statusRoll < 5) {
          status = 'CANCELLED';
          statusLabel = 'Cancelled';
          isCancelled = true;
          delayMinutes = 0;
          reason = 'Carrier schedule cancellation due to severe adverse weather';
        } else if (statusRoll < 16) {
          status = 'DELAYED';
          delayMinutes = pickDailyDelay();
          statusLabel = `Delayed (+${delayMinutes}m)`;
          isCancelled = false;
          const adjustedDep = new Date(depTimeMs + delayMinutes * 60000);
          const adjustedArr = new Date(arrTimeMs + delayMinutes * 60000);
          estimatedDepTime = formatTimeString(adjustedDep.getHours(), adjustedDep.getMinutes());
          estimatedArrTime = formatTimeString(adjustedArr.getHours(), adjustedArr.getMinutes());
          reason = 'Air traffic slot congestion delay notice';
        } else {
          status = 'SCHEDULED';
          statusLabel = 'Scheduled · On Time';
          isCancelled = false;
          delayMinutes = 0;
          estimatedDepTime = formatTimeString(depHour, depMin);
          estimatedArrTime = formatTimeString(arrDate.getHours(), arrDate.getMinutes());
        }
      }
    }
  } else {
    // 3. Future Dates (Tomorrow and beyond)
    // Majority (~85%) On Time / Scheduled, ~10% advance notice Delayed, ~5% advance Cancelled.
    // Strictly ZERO "Active / Departed" and ZERO "Arrived / Landed".
    if (statusRoll < 5) {
      status = 'CANCELLED';
      statusLabel = 'Cancelled (Advance Notice)';
      isCancelled = true;
      delayMinutes = 0;
      reason = 'Advance operational cancellation due to carrier network schedule change';
      progressPercent = 0;
    } else if (statusRoll < 15) {
      status = 'DELAYED';
      delayMinutes = pickDailyDelay(); // +15m, +25m, +40m
      statusLabel = `Delayed (+${delayMinutes}m Notice)`;
      isCancelled = false;
      reason = 'Anticipated slot congestion delay notice';
      progressPercent = 0;
      const adjustedDep = new Date(depTimeMs + delayMinutes * 60000);
      const adjustedArr = new Date(arrTimeMs + delayMinutes * 60000);
      estimatedDepTime = formatTimeString(adjustedDep.getHours(), adjustedDep.getMinutes());
      estimatedArrTime = formatTimeString(adjustedArr.getHours(), adjustedArr.getMinutes());
    } else {
      status = 'SCHEDULED';
      statusLabel = 'Scheduled · On Time';
      isCancelled = false;
      delayMinutes = 0;
      progressPercent = 0;
      estimatedDepTime = formatTimeString(depHour, depMin);
      estimatedArrTime = formatTimeString(arrDate.getHours(), arrDate.getMinutes());
    }
    actualDepTime = null;
    actualArrTime = null;
    remainingDuration = flightDurationFormatted;
  }

  // Varied gates (Gate 1–Gate 8 origin) and aircraft tail registration per day based on deterministic date seed
  const originGateNum = Math.floor(gateRoll * 8) + 1;
  const destGateNum = Math.floor(destGateRoll * 12) + 1;
  const originGate = `Gate ${originGateNum}`;
  const destGate = `Gate ${destGateNum}`;
  const regSuffixList = ['A', 'B', 'C', 'G', 'K', 'J', 'M', 'R', 'T', 'V'];
  const regSuffix = regSuffixList[Math.floor(regRoll * regSuffixList.length)];
  const registration = bp.registration.slice(0, -1) + regSuffix;

  const dateTag = dayOffset === 0 ? 'today' : dayOffset === 1 ? 'tomorrow' : dayOffset === 2 ? 'day_after' : isoDateStr;

  return {
    flightNumber: bp.flightNumber,
    normalizedCode: bp.flightNumber.toUpperCase().replace(/\s+/g, ''),
    airline: {
      name: bp.airlineName,
      iata: bp.iata,
      icao: bp.icao,
      callsign: bp.callsign,
      accentColor: bp.accentColor,
    },
    status,
    statusLabel,
    progressPercent,
    origin: {
      ...bp.origin,
      gate: originGate,
      baggageClaim: null,
      weather: {
        condition: isPast ? 'Clear, Vis 10km' : 'Fair, Vis 10km',
        temperatureC: 28,
        windKmh: 14,
      },
    },
    destination: {
      ...bp.destination,
      gate: destGate,
      baggageClaim: status === 'ARRIVED' ? `Belt ${Math.floor(beltRoll * 6) + 1}` : null,
      weather: {
        condition: 'Clear Sky',
        temperatureC: 22,
        windKmh: 12,
      },
    },
    departure: {
      scheduledTime: formatTimeString(depHour, depMin),
      estimatedTime: estimatedDepTime,
      actualTime: actualDepTime,
      timezone: bp.origin.iata === 'DAC' ? 'BST (UTC+6)' : 'Local Time',
      date: formatDateString(depDate),
      gateCloseTime: formatTimeString(
        depMin >= 20 ? depHour : (depHour - 1 + 24) % 24,
        (depMin - 20 + 60) % 60
      ),
    },
    arrival: {
      scheduledTime: formatTimeString(arrDate.getHours(), arrDate.getMinutes()),
      estimatedTime: estimatedArrTime,
      actualTime: actualArrTime,
      timezone: bp.destination.country === 'Bangladesh' ? 'BST (UTC+6)' : 'Local Time',
      date: formatDateString(arrDate),
      gateCloseTime: null,
    },
    flightDuration: flightDurationFormatted,
    elapsedDuration,
    remainingDuration,
    aircraft: {
      model: bp.aircraftModel,
      registration,
      operator: bp.airlineName,
      cruisingAltitudeFt: status === 'DEPARTED' ? (bp.routeType === 'domestic' ? 24000 : 38000) : null,
      groundSpeedKnots: status === 'DEPARTED' ? (bp.routeType === 'domestic' ? 320 : 495) : null,
      currentLocationDesc:
        status === 'DEPARTED'
          ? `Airborne along ${bp.origin.iata} → ${bp.destination.iata} air corridor`
          : status === 'ARRIVED'
          ? `Arrived at ${bp.destination.name}`
          : `At ${bp.origin.iata} ${originGate}`,
      totalDistanceKm: bp.distanceKm,
      elapsedDistanceKm: Math.round((bp.distanceKm * progressPercent) / 100),
    },
    disruption: {
      isDelayed: delayMinutes > 0,
      delayMinutes,
      isCancelled,
      reason,
      disruptionType: isCancelled ? 'weather' : delayMinutes > 0 ? 'air_traffic' : null,
    },
    lastUpdated: Date.now() - 30000,
    dayOffset,
    dateTag,
    scheduledDepartureIso: depDate.toISOString(),
    estimatedDepartureIso: estimatedDepTime
      ? new Date(depDate.getTime() + delayMinutes * 60000).toISOString()
      : depDate.toISOString(),
    scheduledArrivalIso: arrDate.toISOString(),
    estimatedArrivalIso: estimatedArrTime
      ? new Date(arrDate.getTime() + delayMinutes * 60000).toISOString()
      : arrDate.toISOString(),
    routeType: bp.routeType,
  };
}

function buildFlightRecord(bp: RawFlightBlueprint, dayOffset: number): FlightRecord {
  return buildFlightRecordForDate(bp, getRelativeDate(dayOffset));
}

/**
 * Generate the master schedule dataset:
 * Keyed by normalized flight code (e.g. "BS161", "BG601", "EK585").
 * Each entry has multiDaySchedules for days 0, 1, and 2.
 */
function generateMasterCatalog(): Record<string, FlightRecord> {
  const catalog: Record<string, FlightRecord> = {};

  BLUEPRINTS.forEach((bp) => {
    const code = bp.flightNumber.toUpperCase().replace(/\s+/g, '');
    const day0 = buildFlightRecord(bp, 0);
    const day1 = buildFlightRecord(bp, 1);
    const day2 = buildFlightRecord(bp, 2);

    // Multi-day schedules dictionary attached to each day's record
    const multiDayMap: Record<number, FlightRecord> = {
      0: day0,
      1: day1,
      2: day2,
    };

    day0.multiDaySchedules = multiDayMap;
    day1.multiDaySchedules = multiDayMap;
    day2.multiDaySchedules = multiDayMap;

    // Default active entry is today (day 0)
    catalog[code] = day0;
  });

  return catalog;
}

export function normalizeFlightCode(input: string): string {
  return input.toUpperCase().replace(/\s+/g, '');
}

export function validateFlightQuery(rawInput: string): { isValid: boolean; error: string | null } {
  const trimmed = rawInput.trim();

  if (!trimmed) {
    return {
      isValid: false,
      error: 'Invalid flight number format. Please enter a valid airline code and number (e.g., BG 001, EK 585, SQ 308).',
    };
  }

  if (trimmed.toUpperCase() === 'ERROR_TEST') {
    return { isValid: true, error: null };
  }

  if (!FLIGHT_FORMAT_REGEX.test(trimmed)) {
    return {
      isValid: false,
      error: 'Invalid flight number format. Please enter a valid airline code and number (e.g., BG 001, EK 585, SQ 308).',
    };
  }

  return { isValid: true, error: null };
}

export interface FetchFlightResult {
  status: 'success' | 'not-found' | 'error';
  data?: FlightRecord;
  errorMessage?: string;
}

/**
 * Query flight database strictly by normalized code.
 * Accepts optional dayOffset or explicit calendar date.
 */
export async function searchFlightStatus(
  rawInput: string,
  dayOffset = 0,
  targetDateInput?: Date | string
): Promise<FetchFlightResult> {
  const normalized = normalizeFlightCode(rawInput);

  // Simulated radar query delay (200ms - 400ms)
  const delay = Math.floor(Math.random() * 200) + 200;
  await new Promise((resolve) => setTimeout(resolve, delay));

  if (normalized === 'ERROR_TEST') {
    return {
      status: 'error',
      errorMessage: 'Flight information service is temporarily unavailable. Upstream air traffic data gateway timed out after multiple attempts.',
    };
  }

  const bp = BLUEPRINTS.find((b) => b.flightNumber.toUpperCase().replace(/\s+/g, '') === normalized);

  if (!bp) {
    // Strictly No Fallback!
    return {
      status: 'not-found',
    };
  }

  const targetDate = targetDateInput
    ? (typeof targetDateInput === 'string'
        ? new Date(targetDateInput + 'T00:00:00')
        : targetDateInput)
    : getRelativeDate(dayOffset);

  const targetFlight = buildFlightRecordForDate(bp, targetDate);

  // Provide multiDay map
  const multiDayMap: Record<number, FlightRecord> = {
    0: buildFlightRecordForDate(bp, getRelativeDate(0)),
    1: buildFlightRecordForDate(bp, getRelativeDate(1)),
    2: buildFlightRecordForDate(bp, getRelativeDate(2)),
  };
  if (targetFlight.dayOffset !== undefined) {
    multiDayMap[targetFlight.dayOffset] = targetFlight;
  }
  targetFlight.multiDaySchedules = multiDayMap;
  targetFlight.lastUpdated = Date.now();

  return {
    status: 'success',
    data: targetFlight,
  };
}

/**
 * Returns all available flights for reference or quick inspection
 */
export function getAllAvailableFlights(): FlightRecord[] {
  const catalog = generateMasterCatalog();
  return Object.values(catalog);
}

export function toIsoDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface DailyScheduleResponse {
  date: Date;
  dateString: string;
  fullDateString: string;
  isoDateString: string;
  dayOffset: number;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  isOutOfRange: boolean;
  flights: FlightRecord[];
  totalAvailable: number;
}

/**
 * Deterministically selects a realistic subset of flights (between 12 and 25 flights)
 * for a specific calendar date, balanced between domestic and international routes.
 * Re-selecting a previously chosen date returns the identical subset.
 */
export function getFlightSubsetForDate(targetDateInput: Date | string): RawFlightBlueprint[] {
  let targetDate: Date;
  if (typeof targetDateInput === 'string') {
    const parts = targetDateInput.split('-').map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      targetDate = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    } else {
      targetDate = new Date(targetDateInput);
    }
  } else {
    targetDate = new Date(targetDateInput.getFullYear(), targetDateInput.getMonth(), targetDateInput.getDate(), 0, 0, 0, 0);
  }

  const isoDateStr = toIsoDateString(targetDate);
  const rng = createDateSeededRng(`schedule_roster_date_${isoDateStr}`);

  // Determine daily flight count: strictly between 12 and 25, guaranteed distinct on adjacent dates
  const minCount = Math.min(12, BLUEPRINTS.length);
  const maxCount = Math.min(25, BLUEPRINTS.length);
  const rangeSize = maxCount - minCount + 1;
  const daySerial = Math.floor(
    Date.UTC(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()) / 86400000
  );
  const targetCount =
    rangeSize >= 6
      ? minCount + ((((daySerial * 5 + Math.floor(rng() * 4)) % rangeSize) + rangeSize) % rangeSize)
      : minCount + Math.floor(rng() * rangeSize);

  const domesticPool = shuffleWithRng(
    BLUEPRINTS.filter((bp) => bp.routeType === 'domestic'),
    rng
  );
  const internationalPool = shuffleWithRng(
    BLUEPRINTS.filter((bp) => bp.routeType === 'international'),
    rng
  );

  const domRatio = 0.42 + rng() * 0.18;
  let targetDomestic = Math.min(
    domesticPool.length,
    Math.max(Math.min(4, domesticPool.length), Math.round(targetCount * domRatio))
  );
  let targetInternational = Math.min(
    internationalPool.length,
    Math.max(0, targetCount - targetDomestic)
  );

  if (targetDomestic + targetInternational < targetCount) {
    const remaining = targetCount - (targetDomestic + targetInternational);
    if (domesticPool.length - targetDomestic >= remaining) {
      targetDomestic += remaining;
    } else {
      targetInternational = Math.min(internationalPool.length, targetInternational + remaining);
    }
  }

  return [
    ...domesticPool.slice(0, targetDomestic),
    ...internationalPool.slice(0, targetInternational),
  ];
}

/**
 * Generates all flights operating on an exact chosen calendar date (YYYY-MM-DD or Date object).
 * Fully dynamic, date-bound timestamps with realistic statuses and seeded flight variations.
 * Returns a date-specific dynamic subset (8-16 flights) with deterministic reproducibility.
 */
export function getFlightsForDate(dateInput: Date | string): FlightRecord[] {
  let targetDate: Date;
  if (typeof dateInput === 'string') {
    const parts = dateInput.split('-').map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      targetDate = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    } else {
      targetDate = new Date(dateInput);
    }
  } else {
    targetDate = new Date(dateInput.getFullYear(), dateInput.getMonth(), dateInput.getDate(), 0, 0, 0, 0);
  }

  const subset = getFlightSubsetForDate(targetDate);

  const flights = subset.map((bp) => {
    const flight = buildFlightRecordForDate(bp, targetDate);

    // Multi-day mapping around today and this date
    const multiDayMap: Record<number, FlightRecord> = {
      0: buildFlightRecordForDate(bp, getRelativeDate(0)),
      1: buildFlightRecordForDate(bp, getRelativeDate(1)),
      2: buildFlightRecordForDate(bp, getRelativeDate(2)),
    };
    if (flight.dayOffset !== undefined) {
      multiDayMap[flight.dayOffset] = flight;
    }
    flight.multiDaySchedules = multiDayMap;
    return flight;
  });

  // Sort chronologically by scheduled departure time
  flights.sort((a, b) => {
    const aTime = a.scheduledDepartureIso ? new Date(a.scheduledDepartureIso).getTime() : 0;
    const bTime = b.scheduledDepartureIso ? new Date(b.scheduledDepartureIso).getTime() : 0;
    return aTime - bTime;
  });

  return flights;
}

/**
 * Retrieve the complete daily flight schedule for any given Date or ISO string (YYYY-MM-DD).
 * Dynamically generates date-bound flight records with full timestamp synchronization.
 */
export function getDailySchedule(targetDateInput: Date | string): DailyScheduleResponse {
  let targetDate: Date;
  if (typeof targetDateInput === 'string') {
    const parts = targetDateInput.split('-').map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      targetDate = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    } else {
      targetDate = new Date(targetDateInput);
    }
  } else {
    targetDate = new Date(targetDateInput.getFullYear(), targetDateInput.getMonth(), targetDateInput.getDate(), 0, 0, 0, 0);
  }

  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const targetMidnight = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0);
  const diffMs = targetMidnight.getTime() - todayMidnight.getTime();
  const dayOffset = Math.round(diffMs / (1000 * 60 * 60 * 24));

  const isoDateString = toIsoDateString(targetDate);
  const formattedDate = formatDateString(targetDate);
  const fullDateString = formatFullDateString(targetDate);

  const flights = getFlightsForDate(targetDate);

  return {
    date: targetDate,
    dateString: formattedDate,
    fullDateString,
    isoDateString,
    dayOffset,
    isToday: dayOffset === 0,
    isPast: dayOffset < 0,
    isFuture: dayOffset > 0,
    isOutOfRange: false,
    flights,
    totalAvailable: flights.length,
  };
}

/**
 * Dedicated Seeded / Dynamic Date-Aware Schedule Generator.
 * Takes the selected date (YYYY-MM-DD or Date) and produces a unique, realistic flight roster for that day.
 */
export function generateDailySchedule(dateString: string): DailyScheduleResponse {
  return getDailySchedule(dateString);
}

/**
 * Deterministic schedule accessor alias conforming to SRS specifications.
 */
export function getScheduleForDate(selectedDateStr: string): DailyScheduleResponse {
  return getDailySchedule(selectedDateStr);
}

/**
 * Convert a FirestoreFlightDoc into a full FlightRecord bound to targetDateInput,
 * honoring Admin statusOverride, delayMinutes, gates, terminals, and disruptionReason.
 */
export function buildFlightRecordFromDoc(
  docData: FirestoreFlightDoc,
  targetDateInput: Date | string
): FlightRecord {
  const bp: RawFlightBlueprint = {
    flightNumber: docData.flightNumber,
    airlineName: docData.airlineName,
    iata: docData.airlineIata,
    icao: docData.airlineIcao,
    callsign: docData.airlineCallsign || docData.airlineIata,
    accentColor: docData.airlineAccentColor || '#1E293B',
    origin: {
      iata: docData.originIata,
      icao: docData.originIcao,
      name: docData.originName,
      city: docData.originCity,
      country: docData.originCountry,
      terminal: docData.originTerminal || 'Main Terminal',
      gate: docData.originGate || 'Gate 1',
    },
    destination: {
      iata: docData.destinationIata,
      icao: docData.destinationIcao,
      name: docData.destinationName,
      city: docData.destinationCity,
      country: docData.destinationCountry,
      terminal: docData.destinationTerminal || 'Main Terminal',
      gate: docData.destinationGate || 'Gate 1',
    },
    aircraftModel: docData.aircraftModel || 'Commercial Jet',
    registration: docData.registration || 'N/A',
    departureHour: docData.departureHour,
    departureMinute: docData.departureMinute,
    durationMinutes: docData.durationMinutes,
    routeType: docData.routeType,
    distanceKm: docData.distanceKm,
  };

  const matchedBp = BLUEPRINT_BY_NORMALIZED_CODE.get(docData.normalizedCode);
  const isCustomFlight = !matchedBp;
  const hasCustomTime =
    isCustomFlight ||
    docData.departureHour !== matchedBp.departureHour ||
    docData.departureMinute !== matchedBp.departureMinute;
  const hasCustomOriginGate =
    isCustomFlight || docData.originGate !== matchedBp.origin.gate;
  const hasCustomDestGate =
    isCustomFlight || docData.destinationGate !== matchedBp.destination.gate;
  const hasCustomRegistration =
    isCustomFlight || docData.registration !== matchedBp.registration;

  const base = buildFlightRecordForDate(bp, targetDateInput, {
    preserveExactTime: hasCustomTime,
  });
  base.id = docData.id;
  base.statusOverride = docData.statusOverride;

  // Preserve Admin-configured terminals/aircraft, and preserve gates/registration
  // when explicitly customized by Admin; otherwise allow date-seeded daily variations.
  base.origin.terminal = docData.originTerminal || base.origin.terminal;
  if (hasCustomOriginGate && docData.originGate) {
    base.origin.gate = docData.originGate;
  }
  base.destination.terminal = docData.destinationTerminal || base.destination.terminal;
  if (hasCustomDestGate && docData.destinationGate) {
    base.destination.gate = docData.destinationGate;
  }
  base.aircraft.model = docData.aircraftModel || base.aircraft.model;
  if (hasCustomRegistration && docData.registration) {
    base.aircraft.registration = docData.registration;
  }

  // Apply explicit Admin status override when configured
  if (docData.statusOverride && docData.statusOverride !== 'AUTO') {
    const depBase = new Date(base.scheduledDepartureIso);
    const arrBase = new Date(base.scheduledArrivalIso);
    const hoursDur = Math.floor(docData.durationMinutes / 60);
    const minsDur = docData.durationMinutes % 60;
    const formattedDuration = `${hoursDur}h ${minsDur < 10 ? '0' : ''}${minsDur}m`;

    if (docData.statusOverride === 'CANCELLED') {
      base.status = 'CANCELLED';
      base.statusLabel = 'Cancelled';
      base.progressPercent = 0;
      base.elapsedDuration = null;
      base.remainingDuration = null;
      base.departure.actualTime = null;
      base.departure.estimatedTime = null;
      base.arrival.actualTime = null;
      base.arrival.estimatedTime = null;
      base.disruption = {
        isDelayed: false,
        delayMinutes: 0,
        isCancelled: true,
        reason: docData.disruptionReason || 'Flight cancelled by operations control.',
        disruptionType: 'carrier',
      };
    } else if (docData.statusOverride === 'DELAYED') {
      const delayMins = Math.max(15, docData.delayMinutes || 30);
      const adjDep = new Date(depBase.getTime() + delayMins * 60000);
      const adjArr = new Date(arrBase.getTime() + delayMins * 60000);
      base.status = 'DELAYED';
      base.statusLabel = `Delayed (+${delayMins}m)`;
      base.progressPercent = 0;
      base.departure.actualTime = null;
      base.departure.estimatedTime = formatTimeString(adjDep.getHours(), adjDep.getMinutes());
      base.arrival.actualTime = null;
      base.arrival.estimatedTime = formatTimeString(adjArr.getHours(), adjArr.getMinutes());
      base.estimatedDepartureIso = adjDep.toISOString();
      base.estimatedArrivalIso = adjArr.toISOString();
      base.disruption = {
        isDelayed: true,
        delayMinutes: delayMins,
        isCancelled: false,
        reason: docData.disruptionReason || 'Schedule delay updated by flight operations.',
        disruptionType: 'air_traffic',
      };
    } else if (docData.statusOverride === 'DEPARTED') {
      base.status = 'DEPARTED';
      base.statusLabel = 'En Route · In Flight';
      base.progressPercent = 54;
      base.departure.actualTime = base.departure.scheduledTime;
      base.arrival.estimatedTime = base.arrival.scheduledTime;
      base.elapsedDuration = `${Math.floor((docData.durationMinutes * 0.54) / 60)}h ${Math.round((docData.durationMinutes * 0.54) % 60).toString().padStart(2, '0')}m`;
      base.remainingDuration = `${Math.floor((docData.durationMinutes * 0.46) / 60)}h ${Math.round((docData.durationMinutes * 0.46) % 60).toString().padStart(2, '0')}m`;
      base.aircraft.cruisingAltitudeFt = docData.routeType === 'domestic' ? 24000 : 38000;
      base.aircraft.groundSpeedKnots = docData.routeType === 'domestic' ? 320 : 495;
      base.aircraft.currentLocationDesc = `Airborne along ${docData.originIata} → ${docData.destinationIata} air corridor`;
      base.aircraft.elapsedDistanceKm = Math.round(docData.distanceKm * 0.54);
      base.disruption = { isDelayed: false, delayMinutes: 0, isCancelled: false, reason: null, disruptionType: null };
    } else if (docData.statusOverride === 'ARRIVED') {
      base.status = 'ARRIVED';
      base.statusLabel = 'Landed · Arrived';
      base.progressPercent = 100;
      base.departure.actualTime = base.departure.scheduledTime;
      base.arrival.actualTime = base.arrival.scheduledTime;
      base.elapsedDuration = formattedDuration;
      base.remainingDuration = '0m';
      base.destination.baggageClaim = base.destination.baggageClaim || 'Belt 2';
      base.aircraft.elapsedDistanceKm = docData.distanceKm;
      base.aircraft.currentLocationDesc = `Arrived at ${docData.destinationName}`;
      base.disruption = { isDelayed: false, delayMinutes: 0, isCancelled: false, reason: null, disruptionType: null };
    } else {
      base.status = docData.statusOverride;
      base.statusLabel = 'Scheduled · On Time';
      base.progressPercent = 0;
      base.departure.actualTime = null;
      base.departure.estimatedTime = base.departure.scheduledTime;
      base.arrival.actualTime = null;
      base.arrival.estimatedTime = base.arrival.scheduledTime;
      base.disruption = { isDelayed: false, delayMinutes: 0, isCancelled: false, reason: null, disruptionType: null };
    }
  }

  return base;
}

/**
 * Search Firestore-backed flights strictly by normalized code.
 */
export function searchFirestoreFlights(
  docs: FirestoreFlightDoc[],
  rawInput: string,
  dayOffset = 0,
  targetDateInput?: Date | string
): FetchFlightResult {
  const normalized = normalizeFlightCode(rawInput);

  if (normalized === 'ERROR_TEST') {
    return {
      status: 'error',
      errorMessage: 'Flight information service is temporarily unavailable. Upstream air traffic data gateway timed out after multiple attempts.',
    };
  }

  const matchedDoc = docs.find((d) => d.normalizedCode === normalized);
  if (!matchedDoc) {
    return { status: 'not-found' };
  }

  const targetDate = targetDateInput
    ? typeof targetDateInput === 'string'
      ? new Date(`${targetDateInput}T00:00:00`)
      : targetDateInput
    : getRelativeDate(dayOffset);

  const targetFlight = buildFlightRecordFromDoc(matchedDoc, targetDate);

  const multiDayMap: Record<number, FlightRecord> = {
    0: buildFlightRecordFromDoc(matchedDoc, getRelativeDate(0)),
    1: buildFlightRecordFromDoc(matchedDoc, getRelativeDate(1)),
    2: buildFlightRecordFromDoc(matchedDoc, getRelativeDate(2)),
  };
  if (targetFlight.dayOffset !== undefined) {
    multiDayMap[targetFlight.dayOffset] = targetFlight;
  }
  targetFlight.multiDaySchedules = multiDayMap;
  targetFlight.lastUpdated = Date.now();

  return {
    status: 'success',
    data: targetFlight,
  };
}

/**
 * Generate a dynamic, date-seeded daily flight schedule from Firestore flight records.
 * - Deterministically selects a varied subset (12–25 flights) from the seeded catalog
 *   pool for each calendar date (`YYYY-MM-DD`), balanced across domestic & international routes.
 * - Always includes any Admin-created custom flights and Admin-modified flights so CRUD
 *   actions and manual status overrides are 100% visible across dates.
 */
export function generateDailyScheduleFromFlights(
  docs: FirestoreFlightDoc[],
  targetDateInput: Date | string
): DailyScheduleResponse {
  let targetDate: Date;
  if (typeof targetDateInput === 'string') {
    const parts = targetDateInput.split('-').map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      targetDate = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    } else {
      targetDate = new Date(targetDateInput);
    }
  } else {
    targetDate = new Date(
      targetDateInput.getFullYear(),
      targetDateInput.getMonth(),
      targetDateInput.getDate(),
      0,
      0,
      0,
      0
    );
  }

  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const targetMidnight = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0);
  const dayOffset = Math.round((targetMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
  const isoDateString = toIsoDateString(targetDate);

  // Partition Firestore flights into always-included (Admin-created/edited) vs seeded catalog pool
  const alwaysIncluded: FirestoreFlightDoc[] = [];
  const catalogPool: FirestoreFlightDoc[] = [];

  for (const docItem of docs) {
    if (isAdminCustomizedFlightDoc(docItem)) {
      alwaysIncluded.push(docItem);
    } else {
      catalogPool.push(docItem);
    }
  }

  let selectedDocs: FirestoreFlightDoc[];

  if (docs.length <= 12) {
    selectedDocs = [...docs];
  } else {
    const rng = createDateSeededRng(`daily_schedule_roster_${isoDateString}`);
    const minTotal = Math.min(12, docs.length);
    const maxTotal = Math.min(25, docs.length);
    const rangeSize = maxTotal - minTotal + 1;
    const daySerial = Math.floor(
      Date.UTC(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()) / 86400000
    );
    const desiredTotal =
      rangeSize >= 6
        ? minTotal + ((((daySerial * 5 + Math.floor(rng() * 4)) % rangeSize) + rangeSize) % rangeSize)
        : minTotal + Math.floor(rng() * rangeSize);

    const neededFromPool = Math.max(0, desiredTotal - alwaysIncluded.length);

    if (neededFromPool === 0 || catalogPool.length === 0) {
      selectedDocs = [...alwaysIncluded];
    } else if (neededFromPool >= catalogPool.length) {
      selectedDocs = [...alwaysIncluded, ...catalogPool];
    } else {
      // Stable canonical sort before seeded shuffle so Firestore snapshot order never alters results
      const canonicalCatalog = [...catalogPool].sort((a, b) =>
        a.normalizedCode.localeCompare(b.normalizedCode)
      );

      const domesticPool = shuffleWithRng(
        canonicalCatalog.filter((d) => d.routeType === 'domestic'),
        rng
      );
      const internationalPool = shuffleWithRng(
        canonicalCatalog.filter((d) => d.routeType === 'international'),
        rng
      );

      // Balanced domestic/international mix (42%–60% domestic, minimum 4 each when available)
      const domRatio = 0.42 + rng() * 0.18;
      let targetDomestic = Math.min(
        domesticPool.length,
        Math.max(Math.min(4, domesticPool.length), Math.round(neededFromPool * domRatio))
      );
      let targetInternational = Math.min(
        internationalPool.length,
        Math.max(0, neededFromPool - targetDomestic)
      );

      if (targetDomestic + targetInternational < neededFromPool) {
        const deficit = neededFromPool - (targetDomestic + targetInternational);
        if (domesticPool.length - targetDomestic >= deficit) {
          targetDomestic += deficit;
        } else {
          targetInternational = Math.min(internationalPool.length, targetInternational + deficit);
        }
      }

      const pickedCatalog = [
        ...domesticPool.slice(0, targetDomestic),
        ...internationalPool.slice(0, targetInternational),
      ];

      // Deduplicate by id just in case
      const seenIds = new Set<string>();
      selectedDocs = [];
      for (const item of [...alwaysIncluded, ...pickedCatalog]) {
        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          selectedDocs.push(item);
        }
      }
    }
  }

  const flights = selectedDocs.map((docItem) => {
    const flight = buildFlightRecordFromDoc(docItem, targetDate);
    const multiDayMap: Record<number, FlightRecord> = {
      0: buildFlightRecordFromDoc(docItem, getRelativeDate(0)),
      1: buildFlightRecordFromDoc(docItem, getRelativeDate(1)),
      2: buildFlightRecordFromDoc(docItem, getRelativeDate(2)),
    };
    if (flight.dayOffset !== undefined) {
      multiDayMap[flight.dayOffset] = flight;
    }
    flight.multiDaySchedules = multiDayMap;
    return flight;
  });

  flights.sort((a, b) => {
    const aTime = a.scheduledDepartureIso ? new Date(a.scheduledDepartureIso).getTime() : 0;
    const bTime = b.scheduledDepartureIso ? new Date(b.scheduledDepartureIso).getTime() : 0;
    return aTime - bTime;
  });

  return {
    date: targetDate,
    dateString: formatDateString(targetDate),
    fullDateString: formatFullDateString(targetDate),
    isoDateString,
    dayOffset,
    isToday: dayOffset === 0,
    isPast: dayOffset < 0,
    isFuture: dayOffset > 0,
    isOutOfRange: false,
    flights,
    totalAvailable: flights.length,
  };
}


