import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Plane,
  Search,
  Compass,
  Gauge,
  Navigation,
  MapPin,
  ZoomIn,
  ZoomOut,
  Crosshair,
  X,
  Globe,
  Route,
  Activity,
  Info,
  RotateCcw,
  Clock,
} from 'lucide-react';
import {
  AIRCRAFT_MODEL_LIST,
  AircraftDataProvider,
  AircraftFilterCriteria,
  defaultAircraftTrackingProvider,
  evaluateAircraftById,
  filterTrackedAircraft,
  GLOBAL_FLEET_COUNT,
  matchesAircraftFilters,
  SORTED_TRACKING_AIRPORTS,
  TrackedAircraft,
  TrackedFlightStatus,
} from '../services/tracking';

interface MapRegionPreset {
  id: string;
  label: string;
  center: [number, number];
  zoom: number;
}

const REGION_PRESETS: MapRegionPreset[] = [
  { id: 'global', label: 'Global View', center: [20, 15], zoom: 2 },
  { id: 'south-asia', label: 'South Asia', center: [23.8103, 90.4125], zoom: 5 },
  { id: 'middle-east', label: 'Middle East', center: [25.2532, 55.3657], zoom: 5 },
  { id: 'europe', label: 'Europe', center: [49.0, 9.0], zoom: 4 },
  { id: 'north-america', label: 'North America', center: [39.5, -98.35], zoom: 4 },
  { id: 'east-asia', label: 'East Asia', center: [32.0, 121.0], zoom: 4 },
  { id: 'south-america', label: 'South America', center: [-15.0, -58.0], zoom: 4 },
  { id: 'africa', label: 'Africa', center: [2.0, 20.0], zoom: 4 },
  { id: 'oceania', label: 'Oceania', center: [-26.0, 140.0], zoom: 4 },
];

const POSITION_TICK_MS = 120;
const TELEMETRY_UI_TICK_MS = 1000;

export interface MapFocusPoint {
  latitude: number;
  longitude: number;
  label: string;
}

interface LiveFlightMapProps {
  onLookupFlight?: (flightCode: string) => void;
  focusPoint?: MapFocusPoint | null;
  onOpenAbout?: () => void;
  provider?: AircraftDataProvider;
}

interface TrackedMarkerEntry {
  marker: L.Marker;
  onGround: boolean;
  isSelected: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createAirplaneDivIcon(
  headingDeg: number,
  onGround: boolean,
  isSelected: boolean
): L.DivIcon {
  const rotation = Number.isFinite(headingDeg) ? headingDeg : 0;
  const fillColor = isSelected ? '#DC2626' : onGround ? '#64748B' : '#2563EB';
  const strokeColor = '#FFFFFF';
  const size = isSelected ? 30 : 22;
  const ringMarkup = isSelected
    ? `<span style="position:absolute;inset:-4px;border-radius:9999px;border:2px solid rgba(220,38,38,0.45);background:rgba(220,38,38,0.12);"></span>`
    : '';

  return L.divIcon({
    className: 'radar-plane-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
        ${ringMarkup}
        <svg
          data-plane-svg="true"
          width="${size}"
          height="${size}"
          viewBox="0 0 24 24"
          style="transform:rotate(${rotation.toFixed(1)}deg);filter:drop-shadow(0 1px 2px rgba(15,23,42,0.45));transition:transform 0.14s linear;"
          aria-hidden="true"
        >
          <path
            d="M12 2L14.2 8.8L21 12.2L21 14.3L14.2 12.4L14 17.5L16.8 19.6L16.8 21.3L12 20L7.2 21.3L7.2 19.6L10 17.5L9.8 12.4L3 14.3L3 12.2L9.8 8.8L12 2Z"
            fill="${fillColor}"
            stroke="${strokeColor}"
            stroke-width="1.1"
            stroke-linejoin="round"
          />
        </svg>
      </div>
    `,
  });
}

function updateMarkerRotationInPlace(marker: L.Marker, headingDeg: number): void {
  const el = marker.getElement();
  if (!el) return;
  const svg = el.querySelector('svg[data-plane-svg="true"]') as SVGElement | null;
  if (svg) {
    svg.style.transform = `rotate(${headingDeg.toFixed(1)}deg)`;
  }
}

function buildAircraftPopupHtml(ac: TrackedAircraft): string {
  const badgeBg = ac.onGround ? '#F1F5F9' : '#EFF6FF';
  const badgeColor = ac.onGround ? '#475569' : '#1D4ED8';

  return `
    <div style="min-width:205px;font-family:'Plus Jakarta Sans',sans-serif;color:#0F172A;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:3px;">
        <strong style="font-family:'JetBrains Mono',monospace;font-size:13px;">${escapeHtml(ac.flightNumber)}</strong>
        <span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;background:${badgeBg};color:${badgeColor};">${escapeHtml(ac.flightStatus)}</span>
      </div>
      <div style="font-size:11px;font-weight:700;color:#1E293B;margin-bottom:2px;">
        ${escapeHtml(ac.origin.iata)} → ${escapeHtml(ac.destination.iata)} · ${escapeHtml(ac.aircraftModel)}
      </div>
      <div style="font-size:10px;color:#64748B;margin-bottom:6px;">
        ${escapeHtml(ac.callsign)} · ${escapeHtml(ac.registration)}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;font-size:11px;font-family:'JetBrains Mono',monospace;">
        <div><span style="color:#64748B;">ALT</span> ${ac.altitudeFt.toLocaleString()} ft</div>
        <div><span style="color:#64748B;">SPD</span> ${ac.groundSpeedKts} kts</div>
        <div><span style="color:#64748B;">HDG</span> ${Math.round(ac.headingDeg)}° ${escapeHtml(ac.compassDirection)}</div>
        <div><span style="color:#64748B;">PRG</span> ${ac.progressPercent}%</div>
      </div>
    </div>
  `;
}

function getStatusBadgeClass(status: TrackedFlightStatus): string {
  switch (status) {
    case 'Takeoff':
    case 'Climbing':
      return 'bg-sky-600 text-white';
    case 'Cruising':
      return 'bg-blue-600 text-white';
    case 'Descending':
    case 'Approach':
      return 'bg-indigo-600 text-white';
    case 'On Ground':
    default:
      return 'bg-slate-700 text-slate-200';
  }
}

export const LiveFlightMap: React.FC<LiveFlightMapProps> = ({
  focusPoint,
  onOpenAbout,
  provider = defaultAircraftTrackingProvider,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, TrackedMarkerEntry>>(new Map());
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const focusMarkerRef = useRef<L.CircleMarker | null>(null);

  // INPUT State: Regional Navigation & Multi-Criteria Filtering
  const [activeRegionId, setActiveRegionId] = useState<string>('global');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [aircraftModelFilter, setAircraftModelFilter] = useState<string>('ALL');
  const [airportFilter, setAirportFilter] = useState<string>('ALL');
  const [airborneOnly, setAirborneOnly] = useState<boolean>(false);

  // PROCESSING / OUTPUT State: Live Fleet & Active Selection
  const [fleetSnapshot, setFleetSnapshot] = useState<TrackedAircraft[]>(() =>
    provider.getSnapshotSync ? provider.getSnapshotSync(Date.now()).aircraft : []
  );
  const [selectedAircraftId, setSelectedAircraftId] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number>(() => Date.now());

  const filterCriteria: AircraftFilterCriteria = useMemo(
    () => ({
      searchQuery,
      aircraftModel: aircraftModelFilter,
      airportIata: airportFilter,
      airborneOnly,
    }),
    [searchQuery, aircraftModelFilter, airportFilter, airborneOnly]
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    aircraftModelFilter !== 'ALL' ||
    airportFilter !== 'ALL' ||
    airborneOnly;

  // Synced refs for the animation loop (prevents restarting rAF on every filter keystroke)
  const filterCriteriaRef = useRef<AircraftFilterCriteria>(filterCriteria);
  const selectedIdRef = useRef<string | null>(selectedAircraftId);

  useEffect(() => {
    filterCriteriaRef.current = filterCriteria;
  }, [filterCriteria]);

  useEffect(() => {
    selectedIdRef.current = selectedAircraftId;
  }, [selectedAircraftId]);

  const clearMarkersAndRoute = useCallback(() => {
    for (const entry of markersRef.current.values()) {
      entry.marker.remove();
    }
    markersRef.current.clear();
    routeLayerRef.current?.clearLayers();
  }, []);

  // Initialize Leaflet + OpenStreetMap map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = focusPoint
      ? [focusPoint.latitude, focusPoint.longitude]
      : REGION_PRESETS[0].center;
    const initialZoom = focusPoint ? 7 : REGION_PRESETS[0].zoom;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      minZoom: 2,
      maxZoom: 15,
      zoomControl: false,
      worldCopyJump: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors · Smart Flight Tracker',
      maxZoom: 18,
    }).addTo(map);

    L.control.scale({ imperial: true, metric: true, position: 'bottomleft' }).addTo(map);

    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      clearMarkersAndRoute();
      if (routeLayerRef.current) {
        routeLayerRef.current.remove();
        routeLayerRef.current = null;
      }
      if (focusMarkerRef.current) {
        focusMarkerRef.current.remove();
        focusMarkerRef.current = null;
      }
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Optional external focus point (e.g. from Flight Search live position)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (focusMarkerRef.current) {
      focusMarkerRef.current.remove();
      focusMarkerRef.current = null;
    }

    if (focusPoint) {
      map.setView([focusPoint.latitude, focusPoint.longitude], 7, { animate: true });
      focusMarkerRef.current = L.circleMarker([focusPoint.latitude, focusPoint.longitude], {
        radius: 10,
        color: '#059669',
        fillColor: '#10B981',
        fillOpacity: 0.3,
        weight: 2,
      })
        .bindPopup(`<strong>${escapeHtml(focusPoint.label)}</strong><br/>Position Fix`)
        .addTo(map)
        .openPopup();
    }
  }, [focusPoint]);

  // Efficient in-place Leaflet marker sync (zero icon teardown flicker during motion/pan/zoom)
  const syncMarkersOnMap = useCallback(
    (snapshot: ReadonlyArray<TrackedAircraft>, refreshOpenPopup: boolean) => {
      const map = mapRef.current;
      if (!map) return;

      const currentMarkers = markersRef.current;
      const nextIds = new Set<string>();
      const criteria = filterCriteriaRef.current;
      const currentSelectedId = selectedIdRef.current;

      for (const ac of snapshot) {
        if (!matchesAircraftFilters(ac, criteria)) continue;
        nextIds.add(ac.id);

        const isSelected = ac.id === currentSelectedId;
        const existing = currentMarkers.get(ac.id);

        if (existing) {
          existing.marker.setLatLng([ac.latitude, ac.longitude]);
          if (existing.isSelected !== isSelected || existing.onGround !== ac.onGround) {
            existing.marker.setIcon(createAirplaneDivIcon(ac.headingDeg, ac.onGround, isSelected));
            existing.marker.setZIndexOffset(isSelected ? 1000 : ac.onGround ? 0 : 200);
            existing.isSelected = isSelected;
            existing.onGround = ac.onGround;
          } else {
            updateMarkerRotationInPlace(existing.marker, ac.headingDeg);
          }

          if (refreshOpenPopup && existing.marker.isPopupOpen()) {
            existing.marker.setPopupContent(buildAircraftPopupHtml(ac));
          }
        } else {
          const icon = createAirplaneDivIcon(ac.headingDeg, ac.onGround, isSelected);
          const marker = L.marker([ac.latitude, ac.longitude], {
            icon,
            zIndexOffset: isSelected ? 1000 : ac.onGround ? 0 : 200,
          });
          marker.bindPopup(buildAircraftPopupHtml(ac));
          marker.on('click', () => {
            setSelectedAircraftId(ac.id);
            const latest = evaluateAircraftById(ac.id, Date.now());
            if (latest) {
              marker.setPopupContent(buildAircraftPopupHtml(latest));
            }
          });
          marker.addTo(map);
          currentMarkers.set(ac.id, {
            marker,
            onGround: ac.onGround,
            isSelected,
          });
        }
      }

      for (const [id, entry] of currentMarkers.entries()) {
        if (!nextIds.has(id)) {
          entry.marker.remove();
          currentMarkers.delete(id);
        }
      }
    },
    []
  );

  // Single managed animation frame loop (strictly cleaned up on unmount; zero duplicate engines)
  useEffect(() => {
    let rafId = 0;
    let cancelled = false;
    let lastPosTick = 0;
    let lastUiTick = 0;

    const getNowSnapshot = (nowMs: number): TrackedAircraft[] =>
      provider.getSnapshotSync ? provider.getSnapshotSync(nowMs).aircraft : [];

    const now0 = Date.now();
    const initialFleet = getNowSnapshot(now0);
    setFleetSnapshot(initialFleet);
    setLastUpdatedAt(now0);
    syncMarkersOnMap(initialFleet, true);

    const frame = (perfNow: number) => {
      if (cancelled) return;

      const shouldUpdatePos = perfNow - lastPosTick >= POSITION_TICK_MS;
      const shouldUpdateUi = perfNow - lastUiTick >= TELEMETRY_UI_TICK_MS;

      if (shouldUpdatePos || shouldUpdateUi) {
        const nowMs = Date.now();
        const snapshot = getNowSnapshot(nowMs);
        lastPosTick = perfNow;

        syncMarkersOnMap(snapshot, shouldUpdateUi);

        if (shouldUpdateUi) {
          lastUiTick = perfNow;
          setFleetSnapshot(snapshot);
          setLastUpdatedAt(nowMs);
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [provider, syncMarkersOnMap]);

  // Immediately re-sync markers whenever filter inputs or aircraft selection change
  useEffect(() => {
    if (!provider.getSnapshotSync) return;
    const snapshot = provider.getSnapshotSync(Date.now()).aircraft;
    syncMarkersOnMap(snapshot, true);
  }, [provider, filterCriteria, selectedAircraftId, syncMarkersOnMap]);

  const visibleAircraft = useMemo(
    () => filterTrackedAircraft(fleetSnapshot, filterCriteria),
    [fleetSnapshot, filterCriteria]
  );

  const selectedAircraft = useMemo(
    () =>
      selectedAircraftId
        ? fleetSnapshot.find((ac) => ac.id === selectedAircraftId) || null
        : null,
    [fleetSnapshot, selectedAircraftId]
  );

  // Render antimeridian-safe Flight Route + Origin/Destination airport markers for selected aircraft
  useEffect(() => {
    const layer = routeLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    if (!selectedAircraft) return;

    const routeSegments = provider.getFlightRoute(selectedAircraft);
    if (!routeSegments) return;

    for (const seg of routeSegments.completedSegments) {
      if (seg.length > 1) {
        L.polyline(seg, {
          color: '#2563EB',
          weight: 2.8,
          opacity: 0.85,
          interactive: false,
        }).addTo(layer);
      }
    }

    for (const seg of routeSegments.remainingSegments) {
      if (seg.length > 1) {
        L.polyline(seg, {
          color: '#475569',
          weight: 2,
          opacity: 0.7,
          dashArray: '6 6',
          interactive: false,
        }).addTo(layer);
      }
    }

    L.circleMarker([selectedAircraft.origin.latitude, selectedAircraft.origin.longitude], {
      radius: 5.5,
      color: '#FFFFFF',
      weight: 2,
      fillColor: '#059669',
      fillOpacity: 1,
      interactive: false,
    })
      .bindTooltip(`${selectedAircraft.origin.iata} · Departure`, {
        permanent: true,
        direction: 'top',
        offset: [0, -6],
        className: 'text-[10px] font-bold font-mono',
      })
      .addTo(layer);

    L.circleMarker(
      [selectedAircraft.destination.latitude, selectedAircraft.destination.longitude],
      {
        radius: 5.5,
        color: '#FFFFFF',
        weight: 2,
        fillColor: '#DC2626',
        fillOpacity: 1,
        interactive: false,
      }
    )
      .bindTooltip(`${selectedAircraft.destination.iata} · Destination`, {
        permanent: true,
        direction: 'top',
        offset: [0, -6],
        className: 'text-[10px] font-bold font-mono',
      })
      .addTo(layer);
  }, [provider, selectedAircraft]);

  // Reflow Leaflet tiles cleanly when Aircraft Information side panel opens or closes
  const hasSelectedPanel = Boolean(selectedAircraft);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      mapRef.current?.invalidateSize({ animate: false });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [hasSelectedPanel]);

  const handleSelectRegion = (preset: MapRegionPreset) => {
    setActiveRegionId(preset.id);
    const map = mapRef.current;
    if (!map) return;
    map.setView(preset.center, preset.zoom, { animate: true });
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setAircraftModelFilter('ALL');
    setAirportFilter('ALL');
    setAirborneOnly(false);
  };

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleRecenter = () => {
    const preset = REGION_PRESETS.find((r) => r.id === activeRegionId) || REGION_PRESETS[0];
    handleSelectRegion(preset);
  };

  return (
    <section className="space-y-4" aria-label="Global Aircraft Tracking">
      {/* Control Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                Global Aircraft Tracking · Live Radar Map
              </h2>
              <p className="text-xs text-slate-500">
                Interactive global air traffic radar with great-circle routes, regional navigation, and live aircraft telemetry.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
            {onOpenAbout && (
              <button
                type="button"
                onClick={onOpenAbout}
                title="About Global Aircraft Tracking & Data Information"
                aria-label="About Global Aircraft Tracking"
                className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-800 border border-slate-200 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Info className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Regional Navigation Presets (Moves map while keeping global fleet active) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-100">
          {REGION_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectRegion(preset)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeRegionId === preset.id
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* INPUT Controls: Flight Search, Aircraft Model, Airport & Airborne Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-3 border-t border-slate-100 items-center">
          {/* Flight Number / Callsign Search */}
          <div className="relative lg:col-span-4">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search flight #, callsign, registration..."
              aria-label="Search aircraft by flight number or callsign"
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear flight search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Aircraft Model Filter */}
          <div className="lg:col-span-3">
            <select
              value={aircraftModelFilter}
              onChange={(e) => setAircraftModelFilter(e.target.value)}
              aria-label="Filter by aircraft model"
              className="w-full px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Aircraft Models</option>
              {AIRCRAFT_MODEL_LIST.map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
            </select>
          </div>

          {/* Airport Filter */}
          <div className="lg:col-span-3">
            <select
              value={airportFilter}
              onChange={(e) => setAirportFilter(e.target.value)}
              aria-label="Filter by airport"
              className="w-full px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Global Airports ({SORTED_TRACKING_AIRPORTS.length})</option>
              {SORTED_TRACKING_AIRPORTS.map((airport) => (
                <option key={airport.iata} value={airport.iata}>
                  {airport.iata} · {airport.city} ({airport.country})
                </option>
              ))}
            </select>
          </div>

          {/* Airborne Only Toggle */}
          <div className="lg:col-span-2 flex items-center sm:justify-end">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer select-none px-1">
              <input
                type="checkbox"
                checked={airborneOnly}
                onChange={(e) => setAirborneOnly(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Airborne only</span>
            </label>
          </div>
        </div>
      </div>

      {/* Main Map + Aircraft Information Inspector Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Leaflet Map Frame */}
        <div
          className={`${
            hasSelectedPanel ? 'lg:col-span-8' : 'lg:col-span-12'
          } bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden transition-all`}
        >
          <div className="relative w-full h-[460px] sm:h-[560px]">
            <div
              ref={mapContainerRef}
              className="w-full h-full z-10"
              aria-label="Interactive OpenStreetMap live radar map"
            />

            {/* Custom Map Zoom & Recenter Controls */}
            <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={handleZoomIn}
                title="Zoom in"
                aria-label="Zoom in"
                className="w-9 h-9 bg-white/95 hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg shadow-sm flex items-center justify-center transition-colors"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleZoomOut}
                title="Zoom out"
                aria-label="Zoom out"
                className="w-9 h-9 bg-white/95 hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg shadow-sm flex items-center justify-center transition-colors"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRecenter}
                title="Recenter map to selected region"
                aria-label="Recenter map"
                className="w-9 h-9 bg-white/95 hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg shadow-sm flex items-center justify-center transition-colors"
              >
                <Crosshair className="w-4 h-4" />
              </button>
            </div>

            {/* Graceful Empty Filter Results Overlay */}
            {visibleAircraft.length === 0 && hasActiveFilters && (
              <div className="absolute inset-x-4 top-4 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-20 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl shadow-md px-4 py-3 flex flex-wrap items-center justify-between gap-3 max-w-md">
                <div className="text-xs text-slate-700">
                  <strong className="text-slate-900">No matching aircraft</strong> found for the current search or filter criteria.
                </div>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shrink-0"
                >
                  Reset Filters
                </button>
              </div>
            )}

            {/* Dynamic Aircraft Counter & Update Timestamp Footer Bar */}
            <div className="absolute bottom-3 right-3 z-20 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg px-3 py-1.5 shadow-sm text-2xs sm:text-xs text-slate-700 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1 font-bold text-slate-900 font-mono">
                <Plane className="w-3.5 h-3.5 text-blue-600" />
                {visibleAircraft.length}
                {GLOBAL_FLEET_COUNT > visibleAircraft.length ? ` / ${GLOBAL_FLEET_COUNT}` : ''} aircraft
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-slate-500 font-mono">
                Updated{' '}
                {new Date(lastUpdatedAt).toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </div>
          </div>

          {/* Map Legend Bar */}
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                Airborne
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
                On Ground
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
                Selected Aircraft
              </span>
              {selectedAircraft && (
                <span className="inline-flex items-center gap-1.5 font-medium text-blue-700">
                  <span className="w-4 h-0.5 bg-blue-600 inline-block" />
                  Flight Route
                </span>
              )}
            </div>
            <span className="text-slate-500">
              Select any aircraft on the radar to inspect Flight Information, Aircraft Telemetry, and Journey Information.
            </span>
          </div>
        </div>

        {/* Selected Aircraft Information Side Panel */}
        {selectedAircraft && (
          <aside
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-fadeIn"
            aria-label="Aircraft Information"
          >
            {/* Header */}
            <div className="p-4 bg-slate-900 text-white flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                  Aircraft Information
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-lg font-extrabold tracking-tight">
                    {selectedAircraft.flightNumber}
                  </span>
                  <span
                    className={`text-2xs font-bold px-2 py-0.5 rounded uppercase ${getStatusBadgeClass(
                      selectedAircraft.flightStatus
                    )}`}
                  >
                    {selectedAircraft.flightStatus}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  {selectedAircraft.airlineName} ·{' '}
                  <span className="font-mono">{selectedAircraft.callsign}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAircraftId(null)}
                aria-label="Close aircraft information"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5">
              {/* Flight Information */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-2 text-xs">
                <div className="flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-slate-500">
                  <Plane className="w-3.5 h-3.5 text-blue-600" />
                  <span>Flight Information</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <div className="text-2xs text-slate-500">Flight / Callsign</div>
                    <div className="font-mono font-bold text-slate-900">
                      {selectedAircraft.flightNumber} / {selectedAircraft.callsign}
                    </div>
                  </div>
                  <div>
                    <div className="text-2xs text-slate-500">Aircraft Model</div>
                    <div className="font-semibold text-slate-900">
                      {selectedAircraft.aircraftModel}
                    </div>
                  </div>
                  <div>
                    <div className="text-2xs text-slate-500">Aircraft Registration</div>
                    <div className="font-mono font-semibold text-slate-900">
                      {selectedAircraft.registration}
                    </div>
                  </div>
                  <div>
                    <div className="text-2xs text-slate-500">Flight Status</div>
                    <div className="font-semibold text-slate-900">
                      {selectedAircraft.flightStatus}
                    </div>
                  </div>
                  <div>
                    <div className="text-2xs text-slate-500">Origin Airport</div>
                    <div className="font-semibold text-slate-900">
                      <span className="font-mono font-bold">{selectedAircraft.origin.iata}</span> ·{' '}
                      {selectedAircraft.origin.city}
                    </div>
                  </div>
                  <div>
                    <div className="text-2xs text-slate-500">Destination Airport</div>
                    <div className="font-semibold text-slate-900">
                      <span className="font-mono font-bold">{selectedAircraft.destination.iata}</span> ·{' '}
                      {selectedAircraft.destination.city}
                    </div>
                  </div>
                </div>
              </div>

              {/* Aircraft Telemetry */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-slate-500 px-0.5">
                  <Activity className="w-3.5 h-3.5 text-blue-600" />
                  <span>Aircraft Telemetry</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-1 text-2xs font-bold uppercase tracking-wider text-slate-500">
                      <Compass className="w-3.5 h-3.5 text-blue-600" />
                      <span>Altitude</span>
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                      {selectedAircraft.altitudeFt.toLocaleString()} ft
                    </div>
                    <div className="text-2xs font-mono text-slate-500">
                      {selectedAircraft.altitudeM.toLocaleString()} m
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-1 text-2xs font-bold uppercase tracking-wider text-slate-500">
                      <Gauge className="w-3.5 h-3.5 text-blue-600" />
                      <span>Ground Speed</span>
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                      {selectedAircraft.groundSpeedKts} kts
                    </div>
                    <div className="text-2xs font-mono text-slate-500">
                      {selectedAircraft.groundSpeedKmh} km/h
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-1 text-2xs font-bold uppercase tracking-wider text-slate-500">
                      <Navigation className="w-3.5 h-3.5 text-blue-600" />
                      <span>Heading</span>
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                      {Math.round(selectedAircraft.headingDeg)}° {selectedAircraft.compassDirection}
                    </div>
                    <div className="text-2xs text-slate-500">
                      Compass: {selectedAircraft.compassDirection}
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-1 text-2xs font-bold uppercase tracking-wider text-slate-500">
                      <Plane className="w-3.5 h-3.5 text-blue-600" />
                      <span>Vertical Speed</span>
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                      {selectedAircraft.verticalSpeedFpm > 0 ? '+' : ''}
                      {selectedAircraft.verticalSpeedFpm} fpm
                    </div>
                    <div className="text-2xs text-slate-500">
                      {selectedAircraft.verticalSpeedFpm > 100
                        ? 'Climbing'
                        : selectedAircraft.verticalSpeedFpm < -100
                        ? 'Descending'
                        : selectedAircraft.onGround
                        ? 'On ground'
                        : 'Level flight'}
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" /> Current Latitude
                    </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedAircraft.latitude.toFixed(4)}°
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" /> Current Longitude
                    </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedAircraft.longitude.toFixed(4)}°
                    </span>
                  </div>
                </div>
              </div>

              {/* Journey Information & Flight Route */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-2.5 text-xs">
                <div className="flex items-center justify-between text-2xs font-bold uppercase tracking-wider text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <Route className="w-3.5 h-3.5 text-blue-600" />
                    Journey Information
                  </span>
                  <span className="font-mono text-slate-700">
                    {selectedAircraft.progressPercent}% Progress
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-2xs text-slate-400 uppercase font-semibold">Departure</div>
                    <div className="font-mono text-base font-extrabold text-slate-900">
                      {selectedAircraft.origin.iata}
                    </div>
                    <div className="text-2xs text-slate-600 truncate">
                      {selectedAircraft.origin.city}, {selectedAircraft.origin.country}
                    </div>
                    <div className="text-2xs text-slate-400 truncate">
                      {selectedAircraft.origin.name}
                    </div>
                  </div>
                  <div className="text-slate-400 font-mono text-xs shrink-0 px-1">→</div>
                  <div className="min-w-0 text-right">
                    <div className="text-2xs text-slate-400 uppercase font-semibold">Destination</div>
                    <div className="font-mono text-base font-extrabold text-slate-900">
                      {selectedAircraft.destination.iata}
                    </div>
                    <div className="text-2xs text-slate-600 truncate">
                      {selectedAircraft.destination.city}, {selectedAircraft.destination.country}
                    </div>
                    <div className="text-2xs text-slate-400 truncate">
                      {selectedAircraft.destination.name}
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all duration-500"
                    style={{ width: `${selectedAircraft.progressPercent}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <div>
                    <div className="text-2xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" /> Departure Time
                    </div>
                    <div className="font-mono font-bold text-slate-900">
                      {selectedAircraft.departureTimeLabel}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xs text-slate-500">Estimated Arrival</div>
                    <div className="font-mono font-bold text-slate-900">
                      {selectedAircraft.estimatedArrivalLabel}
                    </div>
                  </div>
                  <div>
                    <div className="text-2xs text-slate-500">Flight Route</div>
                    <div className="font-mono font-semibold text-slate-900">
                      {selectedAircraft.origin.iata} → {selectedAircraft.destination.iata} (
                      {selectedAircraft.totalDistanceKm.toLocaleString()} km)
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xs text-slate-500">Remaining Distance</div>
                    <div className="font-mono font-bold text-slate-900">
                      {selectedAircraft.remainingDistanceKm.toLocaleString()} km{' '}
                      <span className="text-2xs font-normal text-slate-500">
                        ({selectedAircraft.remainingDistanceNm.toLocaleString()} nm)
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>
    </section>
  );
};
